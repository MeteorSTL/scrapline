(function (S) {
  'use strict';

  const G = S.geometry;
  const { overlaps, message: overlapMessage } = S.partOverlap;
  const rigidEnds = new Set(['weld', 'hinge', 'motor']);
  const axleTypes = new Set(['hinge', 'motor']);
  const anchorGap = 0.3 + 1e-7;
  const workAreaMessage = 'Keep the entire part inside the marked work area.';
  const distance = (a, b) => b ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity;
  const midpoint = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const driveGroups = { motor: 'AD', piston: 'WS', thruster: 'AD', charge: 'QE' };

  function wheelFor(type, a, b) {
    return axleTypes.has(type) ? [a, b].find(part => part?.type === 'wheel') : null;
  }

  function closestOn(part, point, terrain) {
    return part ? S.closestPartPoint(point, part) : G.nearestTerrainPoint(point, terrain);
  }

  function mountedWheel(wheel, frame, terrain) {
    // The pivot stays concentric. The mounting face must be within 0.3 m of the tire.
    return distance(wheel, closestOn(frame, wheel, terrain)) <= S.partSpec(wheel).r + anchorGap;
  }

  function rigidAnchor(a, b, terrain, start, rawEnd, end, zone, preferEnd) {
    const fits = point => (b || G.inside(point, zone)) && distance(point, closestOn(a, point, terrain)) <= anchorGap &&
      distance(point, closestOn(b, point, terrain)) <= anchorGap;
    const nearStart = closestOn(a, rawEnd, terrain);
    const nearEnd = closestOn(b, start, terrain);
    const candidates = [end, rawEnd, midpoint(nearStart, rawEnd), start];
    if (start.endpoint && !preferEnd) candidates.unshift(start);
    if (nearEnd) candidates.push(midpoint(start, nearEnd), midpoint(nearEnd, closestOn(a, nearEnd, terrain)));
    return candidates.find(fits);
  }

  function sameConnection(joint, type, a, b, point) {
    if (!(joint.a === a && joint.b === b || joint.a === b && joint.b === a)) return false;
    if (b !== 'ground') {
      // A cylinder and its hinge act at different points on the same pair of links.
      return !(type === 'piston' && joint.type === 'hinge' || type === 'hinge' && joint.type === 'piston');
    }
    return Math.hypot(joint.bx - point.x, joint.by - point.y) < 0.22;
  }

  function nextId(items, prefix) {
    let index = 1;
    const ids = new Set(items.map(item => item.id));
    while (ids.has(prefix + index)) index++;
    return prefix + index;
  }

  function applyPoses(design, base, poses, props) {
    for (const [id, pose] of poses) Object.assign(design.parts.find(part => part.id === id), pose);
    const originals = new Map([...props, ...base.parts].map(part => [part.id, part]));
    const anchor = (id, x, y) => {
      const pose = poses.get(id);
      if (!pose) return { x, y };
      const source = originals.get(id);
      const offset = G.rotate(x - source.x, y - source.y, pose.angle - source.angle);
      return { x: pose.x + offset.x, y: pose.y + offset.y };
    };
    for (const old of base.joints) {
      if (!poses.has(old.a) && !poses.has(old.b)) continue;
      const joint = design.joints.find(item => item.id === old.id);
      let a = anchor(old.a, old.ax, old.ay);
      let b = anchor(old.b, old.bx, old.by);
      if (rigidEnds.has(old.type)) {
        const wheel = wheelFor(old.type, originals.get(old.a), originals.get(old.b));
        if (wheel?.id === old.a || !wheel && poses.has(old.a)) b = a;
        else a = b;
      }
      Object.assign(joint, { ax: a.x, ay: a.y, bx: b.x, by: b.y });
      if (old.type === 'piston' && poses.has(old.a) && Number.isFinite(old.params?.axisAngle)) {
        joint.params.axisAngle = old.params.axisAngle + poses.get(old.a).angle - originals.get(old.a).angle;
      }
    }
  }

  S.createEditor = function (getMission, changed, tell) {
    const history = S.createHistory();
    let design;
    let tool = { kind: 'select' };
    const selection = new Set();
    let selectedJoint = null;
    let selectedTerrain = null;
    let jointDraft = null;
    let placementAngle = 0;
    let hover = null;
    let ghost = null;
    let snapTargets = [];
    let previewInput = null;
    let drag = null;

    function clearSelection() {
      selection.clear();
      selectedJoint = null;
      selectedTerrain = null;
      jointDraft = null;
      drag = null;
    }

    function resetPlacement() {
      placementAngle = 0;
      ghost = null;
      snapTargets = [];
      previewInput = null;
    }

    function replace(next, record = false) {
      if (record) history.record(design);
      else history.clear();
      design = S.copy(next);
      clearSelection();
      resetPlacement();
      hover = null;
      changed();
    }

    function parts() { return [...getMission().props, ...design.parts]; }

    function placementIssue(part, obstacles = parts()) {
      const mission = getMission();
      if (!G.partInside(part, mission.buildZone)) return workAreaMessage;
      if (overlaps([part], obstacles, mission.terrain)) return overlapMessage;
      return '';
    }

    function canClearRig() {
      const starter = getMission().starter;
      const differs = (items, supplied = []) => items.length !== supplied.length ||
        items.some(item => !supplied.some(original => item.id === original.id && item.type === original.type));
      return differs(design.parts, starter?.parts) || differs(design.joints, starter?.joints);
    }

    function clearRig() {
      if (!canClearRig()) return;
      const starter = getMission().starter;
      replace({ ...design, parts: starter?.parts ?? [], joints: starter?.joints ?? [] }, true);
    }

    function setTool(kind, type) {
      tool = { kind, type };
      jointDraft = null;
      resetPlacement();
      changed();
    }

    function partAt(point) { return G.hitPart(point, parts()); }

    function placementPlan(point, snap, free, obstacles = parts()) {
      const type = tool.type;
      const part = {
        id: nextId(parts(), 'p'), type, ...point, angle: placementAngle,
        params: {}, group: driveGroups[type] ?? null, invert: false, locked: false, tag: null,
      };
      if (free) return { part, targets: [] };
      if (G.hasEnds(part)) {
        const match = G.snapEnds([part], [...obstacles.flatMap(G.partEnds), ...G.groundTargets(getMission())]);
        if (match.targets.length) {
          const snapped = { ...part, x: part.x + match.dx, y: part.y + match.dy };
          if (!placementIssue(snapped, obstacles)) return { part: snapped, targets: match.targets };
        }
      }
      return { part: { ...part, ...G.gridPoint(point, snap) }, targets: [] };
    }

    function makePart(point, snap, free = false, obstacles) {
      return placementPlan(point, snap, free, obstacles).part;
    }

    function previewPart(point, snap, free, obstacles) {
      previewInput = { point, snap, free, obstacles };
      const { part, targets } = placementPlan(point, snap, free, obstacles);
      ghost = { ...part, valid: !placementIssue(part, obstacles) };
      snapTargets = ghost.valid ? targets : [];
    }

    function jointPick(point, radius, free) {
      const picked = partAt(point);
      if (free) return { part: picked, anchor: point };
      const from = jointDraft?.id;
      const nearby = picked && picked.id !== from ? G.partEnds(picked) : parts().filter(part => part.id !== from).flatMap(G.partEnds);
      const endpoint = G.closestEnd(point, nearby);
      if (endpoint) return { part: endpoint.part, anchor: { x: endpoint.x, y: endpoint.y }, endpoint };
      if (picked) return { part: picked, anchor: G.anchorPoint(picked, point, radius * 2) };
      const ground = from && G.closestEnd(point, G.groundTargets(getMission()));
      return { part: null, anchor: ground || point, endpoint: ground || null };
    }

    function axleRule(type, a, b, first, second) {
      if (!axleTypes.has(type)) return {};
      if (first?.type === 'wheel' && second?.type === 'wheel') {
        return { refuse: 'Motors and hinges turn a wheel against its frame. Pick the wheel, then the beam or plate it mounts on.' };
      }
      const wheel = wheelFor(type, first, second);
      if (!wheel) return {};
      const frame = wheel === first ? b : a;
      const axles = [...design.joints, ...getMission().propJoints]
        .filter(joint => (joint.type === 'motor' || joint.type === 'hinge') && (joint.a === wheel.id || joint.b === wheel.id));
      const other = axles.find(joint => (joint.a === wheel.id ? joint.b : joint.a) !== frame);
      if (other) return { refuse: 'This wheel already turns on an axle to another part. Mount the motor on that same frame, or remove the old axle first.' };
      if (axles.length && !axles.some(joint => joint.type === 'motor') && type === 'motor') return { hinge: axles[0] };
      return {};
    }

    function groundPick(point, mission) {
      const zone = mission.buildZone;
      // A shallow click into the floor can pick the surface at the lower edge of the yard.
      const floor = { x: point.x, y: zone.y };
      if (point.y < zone.y && zone.y - point.y <= .25 &&
        distance(floor, G.nearestTerrainPoint(floor, mission.terrain)) <= .02) point = floor;
      if (!G.inside(point, zone)) return { issue: 'Place the ground anchor inside the marked work area.' };
      if (distance(point, G.nearestTerrainPoint(point, mission.terrain)) > .15 + 1e-7) {
        return { issue: 'A ground anchor must touch terrain.' };
      }
      return { anchor: point };
    }

    function addJoint(point, radius, free) {
      const { part, anchor, endpoint } = jointPick(point, radius, free);
      if (!jointDraft) {
        if (!part) return tell('Choose a part for the first anchor.');
        jointDraft = { id: part.id, ...anchor, endpoint: Boolean(endpoint) };
        snapTargets = endpoint ? [endpoint] : [];
        changed();
        return;
      }
      const a = jointDraft.id;
      const b = part?.id ?? 'ground';
      if (a === b) return tell('Choose a different part or click the terrain.');
      const mission = getMission();
      if (b === 'ground') {
        const ground = groundPick(anchor, mission);
        if (ground.issue) return tell(ground.issue);
        point = ground.anchor;
      }
      const type = tool.type;
      const first = parts().find(item => item.id === a);
      const axle = axleRule(type, a, b, first, part);
      if (axle.refuse) return tell(axle.refuse);
      if (!axle.hinge && [...design.joints, ...mission.propJoints].some(joint => sameConnection(joint, type, a, b, point))) {
        return tell('A joint already connects these parts or terrain anchors.');
      }
      const wheel = wheelFor(type, first, part);
      let end = part ? anchor : point;
      if (wheel) {
        if (!mountedWheel(wheel, wheel === first ? part : first, mission.terrain)) return tell('Move the tire within 0.3 m of the part or terrain it mounts to.');
        end = wheel;
      } else if (rigidEnds.has(type)) {
        end = rigidAnchor(first, part, mission.terrain, jointDraft, point, end, mission.buildZone, Boolean(endpoint));
        if (!end) return tell('A rigid joint needs one anchor within 0.3 m of both surfaces. Bridge the gap with another part.');
      }
      const start = rigidEnds.has(type) ? end : jointDraft;
      const hinge = axle.hinge;
      const replaceHinge = hinge && !hinge.locked && design.joints.includes(hinge) &&
        !mission.starter?.joints.some(joint => joint.id === hinge.id && joint.type === 'hinge');
      const joint = {
        id: replaceHinge ? hinge.id : nextId([...design.joints, ...mission.propJoints], 'j'), type, a, b,
        ax: start.x, ay: start.y, bx: end.x, by: end.y,
        params: {}, group: driveGroups[type] ?? null, invert: false, strength: replaceHinge ? hinge.strength : null,
      };
      if (!S.groundAnchorInZone(joint, mission.buildZone)) return tell('Place the ground anchor inside the marked work area.');
      if (S.directGroundTow(joint, mission, first, part)) return tell('Attach the contract load to a rig before linking it to terrain.');
      history.record(design);
      if (replaceHinge) design.joints[design.joints.indexOf(hinge)] = joint;
      else design.joints.push(joint);
      clearSelection();
      snapTargets = [];
      selectedJoint = joint.id;
      S.emit('joint:created', { joint });
      changed();
    }

    function fittingChanges(next, moved) {
      const mission = getMission();
      if (next.parts.some(part => moved.has(part.id) && !G.partInside(part, mission.buildZone))) return false;
      const all = new Map([...mission.props, ...next.parts].map(part => [part.id, part]));
      return next.joints.every(joint => {
        if (joint.locked || (!moved.has(joint.a) && !moved.has(joint.b))) return true;
        if (!S.groundAnchorInZone(joint, mission.buildZone)) return false;
        if (!rigidEnds.has(joint.type)) return true;
        const a = all.get(joint.a);
        const b = all.get(joint.b);
        const wheel = wheelFor(joint.type, a, b);
        if (wheel) return mountedWheel(wheel, wheel === a ? b : a, mission.terrain);
        const anchor = { x: joint.ax, y: joint.ay };
        return distance(anchor, closestOn(a, anchor, mission.terrain)) <= anchorGap &&
          distance(anchor, closestOn(b, anchor, mission.terrain)) <= anchorGap;
      });
    }

    function editOverlaps(next, moved, before = design) {
      const mission = getMission();
      return overlaps(next.parts.filter(part => moved.has(part.id)), [...mission.props, ...next.parts], mission.terrain, before.parts);
    }

    function dragPlan(position, moving) {
      const primary = drag.parts[0];
      const poses = new Map(drag.parts.map(part => [part.id, {
        x: part.x + position.x - primary.x, y: part.y + position.y - primary.y, angle: part.angle,
      }]));
      const mission = getMission();
      const next = S.copy(drag.base);
      applyPoses(next, drag.base, poses, mission.props);
      let issue = '';
      if (next.parts.some(part => moving.has(part.id) && !G.partInside(part, mission.buildZone))) issue = workAreaMessage;
      else if (editOverlaps(next, poses, drag.base)) issue = overlapMessage;
      return { next, issue, fits: !issue && fittingChanges(next, poses), primary: poses.get(primary.id) };
    }

    function move(point, snap, radius, obstacles, free = false) {
      const part = partAt(point);
      hover = { point, partId: part?.id };
      snapTargets = [];
      if (tool.kind === 'joint') {
        const pick = jointPick(point, radius, free);
        hover = { point: pick.anchor, partId: pick.part?.id };
        if (!pick.part && jointDraft) {
          const ground = groundPick(pick.anchor, getMission());
          if (ground.anchor) hover = { point: ground.anchor, ground: true };
        } else if (pick.endpoint) snapTargets = [pick.endpoint];
      }
      if (tool.kind === 'part') previewPart(point, snap, free, obstacles);
      if (!drag) return;
      const raw = { x: point.x - drag.point.x, y: point.y - drag.point.y };
      if (!drag.changed && Math.hypot(raw.x, raw.y) < radius / 3) return;
      const primary = drag.parts[0];
      const target = { x: primary.x + raw.x, y: primary.y + raw.y };
      const moving = new Set(drag.parts.map(item => item.id));
      let plan;
      let targets = [];
      if (!free && drag.parts.some(G.hasEnds)) {
        const rawPoses = drag.parts.map(item => ({ ...item, x: item.x + raw.x, y: item.y + raw.y }));
        const external = parts().filter(item => !moving.has(item.id)).flatMap(G.partEnds);
        const match = G.snapEnds(rawPoses, [...external, ...G.groundTargets(getMission())]);
        if (match.targets.length) {
          const snapped = dragPlan({ x: target.x + match.dx, y: target.y + match.dy }, moving);
          if (snapped.fits) {
            plan = snapped;
            targets = match.targets;
          }
        }
      }
      plan ??= dragPlan(G.gridPoint(target, snap && !free), moving);
      if (plan.issue) {
        if (!ghost) tell(plan.issue);
        ghost = { ...primary, ...plan.primary, valid: false };
        return;
      }
      ghost = null;
      if (!plan.fits) return;
      if (!drag.changed) history.record(drag.base);
      drag.changed = true;
      design = plan.next;
      snapTargets = targets;
      changed();
    }

    function press(point, { snap, shift, radius, free = false }) {
      if (tool.kind === 'joint') return addJoint(point, radius, free);
      if (tool.kind === 'part') {
        if (design.parts.length >= 180) return tell('The yard is full. Remove parts to keep the simulation responsive.');
        const part = makePart(point, snap, free);
        const issue = placementIssue(part);
        if (issue) {
          ghost = { ...part, valid: false };
          snapTargets = [];
          return tell(issue);
        }
        history.record(design);
        design.parts.push(part);
        resetPlacement();
        clearSelection();
        selection.add(part.id);
        S.emit('part:placed', { part });
        changed();
        return;
      }
      const joint = G.hitJoint(point, design.joints, radius);
      const part = partAt(point);
      if (joint && (!shift || !part)) {
        clearSelection();
        selectedJoint = joint.id;
      } else if (part) {
        selectedJoint = null;
        selectedTerrain = null;
        if (!shift && !selection.has(part.id)) selection.clear();
        if (shift && selection.has(part.id)) selection.delete(part.id);
        else selection.add(part.id);
        const movable = design.parts.filter(item => selection.has(item.id) && !item.locked);
        if (movable.length && selection.has(part.id) && !part.locked) drag = { point, parts: S.copy(movable), base: S.copy(design), changed: false };
      } else {
        clearSelection();
        if (getMission().sandbox) {
          selectedTerrain = design.terrain?.findLast(block => distance(point, G.nearestTerrainPoint(point, [block])) <= 1e-7) ?? null;
        }
      }
      changed();
    }

    function removeTerrain() {
      const block = selectedTerrain;
      const terrain = getMission().terrain.filter(shape => shape !== block);
      const byId = new Map(parts().map(part => [part.id, part]));
      history.record(design);
      design.terrain = design.terrain.filter(shape => shape !== block);
      design.joints = design.joints.filter(joint => {
        const anchor = S.groundAnchor(joint);
        if (!anchor || joint.locked) return true;
        const wheel = wheelFor(joint.type, byId.get(joint.a), byId.get(joint.b));
        const reach = anchorGap + (wheel ? S.partSpec(wheel).r : 0);
        if (distance(anchor, G.nearestTerrainPoint(anchor, [block])) > reach ||
          distance(anchor, G.nearestTerrainPoint(anchor, terrain)) <= reach) return true;
        S.emit('joint:removed', { joint });
        return false;
      });
      clearSelection();
      changed();
    }

    function remove() {
      if (selectedTerrain) return removeTerrain();
      const ids = new Set(design.parts.filter(part => selection.has(part.id) && !part.locked).map(part => part.id));
      if (!ids.size && !selectedJoint) return;
      history.record(design);
      design.joints = design.joints.filter(joint => {
        if (joint.id !== selectedJoint && !ids.has(joint.a) && !ids.has(joint.b)) return true;
        S.emit('joint:removed', { joint });
        return false;
      });
      design.parts = design.parts.filter(part => {
        if (!ids.has(part.id)) return true;
        S.emit('part:removed', { part });
        return false;
      });
      clearSelection();
      changed();
    }

    function rotate(delta, placing = true) {
      if (tool.kind === 'part' && placing) {
        placementAngle += delta;
        if (previewInput) previewPart(previewInput.point, previewInput.snap, previewInput.free, previewInput.obstacles);
        return;
      }
      const parts = design.parts.filter(part => selection.has(part.id) && !part.locked);
      if (!parts.length) return;
      const center = { x: parts.reduce((sum, part) => sum + part.x, 0) / parts.length,
        y: parts.reduce((sum, part) => sum + part.y, 0) / parts.length };
      const poses = new Map(parts.map(part => {
        const offset = G.rotate(part.x - center.x, part.y - center.y, delta);
        return [part.id, { x: center.x + offset.x, y: center.y + offset.y, angle: part.angle + delta }];
      }));
      const next = S.copy(design);
      applyPoses(next, design, poses, getMission().props);
      if (editOverlaps(next, poses)) return tell(overlapMessage);
      if (!fittingChanges(next, poses)) return tell('Keep rotated parts inside the work area and connected to their mounts.');
      history.record(design);
      design = next;
      changed();
    }

    function duplicate() {
      const copies = design.parts.filter(part => selection.has(part.id) && !part.locked);
      if (!copies.length || design.parts.length + copies.length > 180) return;
      const dx = 0.5;
      const dy = 0.5;
      const shifted = copies.map(part => ({ ...part, x: part.x + dx, y: part.y + dy }));
      const mission = getMission();
      if (shifted.some(part => !G.partInside(part, mission.buildZone))) return tell('Move the selection away from the build boundary first.');
      if (overlaps(shifted, [...parts(), ...shifted], mission.terrain)) return tell(overlapMessage);
      const joints = [...design.joints];
      history.record(design);
      clearSelection();
      const ids = new Map();
      for (const original of copies) {
        const part = { ...S.copy(original), id: nextId(parts(), 'p'), x: original.x + dx, y: original.y + dy, tag: null };
        ids.set(original.id, part.id);
        selection.add(part.id);
        design.parts.push(part);
        S.emit('part:placed', { part });
      }
      for (const joint of joints) {
        if (!ids.has(joint.a) || !ids.has(joint.b)) continue;
        const copy = { ...S.copy(joint), id: nextId([...design.joints, ...getMission().propJoints], 'j'),
          a: ids.get(joint.a), b: ids.get(joint.b), ax: joint.ax + dx, ay: joint.ay + dy, bx: joint.bx + dx, by: joint.by + dy };
        design.joints.push(copy);
        S.emit('joint:created', { joint: copy });
      }
      changed();
    }

    function edit(field, value, parameter) {
      const item = selectedJoint ? design.joints.find(joint => joint.id === selectedJoint)
        : design.parts.find(part => selection.has(part.id) && !part.locked);
      if (!item || item.locked) return;
      if (selectedJoint && field === 'strength' && value !== null) {
        if (!Number.isFinite(value)) return false;
        const max = loadLimit(item);
        if (value > max && !getMission().sandbox) tell(`This joint's material limit is ${max} N. Contracts only allow lower limits.`);
        value = Math.max(1, Math.min(max, value));
        if (item.strength === value) return;
      }
      if (parameter && !selectedJoint) {
        const affected = new Set(design.parts.filter(part => selection.has(part.id) && !part.locked && part.type === item.type).map(part => part.id));
        const next = { ...design, parts: design.parts.map(part => affected.has(part.id) ? { ...part, params: { ...part.params, [field]: value } } : part) };
        if (!fittingChanges(next, affected)) {
          tell('Keep edited parts inside the work area and connected to their mounts.');
          return false;
        }
        if (editOverlaps(next, affected)) {
          tell(overlapMessage);
          return false;
        }
        history.record(design);
        design = next;
        changed();
        return;
      }
      history.record(design);
      if (parameter) item.params[field] = value;
      else item[field] = value;
      changed();
    }

    function loadLimit(joint) {
      if (getMission().sandbox) return 10000;
      const all = parts();
      return S.materialJointStrength(joint.type, all.find(part => part.id === joint.a), all.find(part => part.id === joint.b));
    }

    return {
      replace, setTool, move, press, remove, rotate, duplicate, edit, makePart, resetPlacement, loadLimit, placementIssue, clearRig,
      release() { if (drag) { ghost = null; snapTargets = []; } drag = null; },
      leave() { hover = ghost = previewInput = null; snapTargets = []; },
      cancel() { clearSelection(); setTool('select'); },
      addTerrain(segment) {
        if (overlaps([segment], parts(), getMission().terrain)) return tell(overlapMessage);
        history.record(design);
        (design.terrain ??= []).push(segment);
        changed();
      },
      undo() { design = history.undo(design); clearSelection(); changed(); },
      redo() { design = history.redo(design); clearSelection(); changed(); },
      get canUndo() { return history.canUndo; },
      get canRedo() { return history.canRedo; },
      get canClearRig() { return canClearRig(); },
      get design() { return design; },
      get selection() { return selection; },
      get selectedJoint() { return selectedJoint; },
      get selectedTerrain() { return selectedTerrain; },
      get selectedItem() { return selectedTerrain || design.joints.find(joint => joint.id === selectedJoint) || parts().find(part => selection.has(part.id)); },
      get tool() { return tool; },
      get jointDraft() { return jointDraft; },
      get hover() { return hover; },
      get ghost() { return ghost; },
      get snapTargets() { return snapTargets; },
    };
  };
})(globalThis.SCRAPLINE);
