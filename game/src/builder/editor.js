(function (S) {
  'use strict';

  const G = S.geometry;
  const rigidEnds = new Set(['weld', 'hinge', 'motor']);
  const driveGroups = { motor: 'AD', piston: 'WS', thruster: 'AD', charge: 'QE' };

  function sameConnection(joint, a, b, point) {
    if (!(joint.a === a && joint.b === b || joint.a === b && joint.b === a)) return false;
    if (b !== 'ground') return true;
    return Math.hypot(joint.bx - point.x, joint.by - point.y) < 0.22;
  }

  function nextId(items, prefix) {
    let index = 1;
    const ids = new Set(items.map(item => item.id));
    while (ids.has(prefix + index)) index++;
    return prefix + index;
  }

  function applyPoses(design, base, poses) {
    for (const [id, pose] of poses) Object.assign(design.parts.find(part => part.id === id), pose);
    const originals = new Map(base.parts.map(part => [part.id, part]));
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
        if (poses.has(old.a)) b = a;
        else a = b;
      }
      Object.assign(joint, { ax: a.x, ay: a.y, bx: b.x, by: b.y });
    }
  }

  S.createEditor = function (getMission, changed, tell) {
    const history = S.createHistory();
    let design;
    let tool = { kind: 'select' };
    const selection = new Set();
    let selectedJoint = null;
    let jointDraft = null;
    let placementAngle = 0;
    let hover = null;
    let ghost = null;
    let drag = null;

    function clearSelection() {
      selection.clear();
      selectedJoint = null;
      jointDraft = null;
      drag = null;
    }

    function resetPlacement() {
      placementAngle = 0;
      ghost = null;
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

    function setTool(kind, type) {
      tool = { kind, type };
      jointDraft = null;
      resetPlacement();
      changed();
    }

    function partAt(point) { return G.hitPart(point, parts()); }

    function makePart(point, snap) {
      const location = G.gridPoint(point, snap);
      const type = tool.type;
      return {
        id: nextId(parts(), 'p'), type, ...location, angle: placementAngle,
        params: {}, group: driveGroups[type] ?? null, invert: false, locked: false, tag: null,
      };
    }

    // A wheel turns on exactly one axle, against the frame it is mounted on. Motors and hinges between two wheels
    // or a second axle to another part fight each other in the solver, so they are refused; a motor laid over an
    // existing hinge on the same wheel and frame powers that axle (the two pins share one point, so they agree).
    function axleRule(type, a, b) {
      if (type !== 'motor' && type !== 'hinge') return {};
      const all = parts();
      const first = all.find(item => item.id === a);
      const second = all.find(item => item.id === b);
      if (first?.type === 'wheel' && second?.type === 'wheel') {
        return { refuse: 'Motors and hinges turn a wheel against its frame. Pick the wheel, then the beam or plate it mounts on.' };
      }
      const wheel = first?.type === 'wheel' ? first : second?.type === 'wheel' ? second : null;
      if (!wheel) return {};
      const frame = wheel === first ? b : a;
      const axles = [...design.joints, ...getMission().propJoints]
        .filter(joint => (joint.type === 'motor' || joint.type === 'hinge') && (joint.a === wheel.id || joint.b === wheel.id));
      const other = axles.find(joint => (joint.a === wheel.id ? joint.b : joint.a) !== frame);
      if (other) return { refuse: 'This wheel already turns on an axle to another part. Mount the motor on that same frame, or remove the old axle first.' };
      const same = axles.find(joint => (joint.a === wheel.id ? joint.b : joint.a) === frame);
      if (same && same.type === 'hinge' && type === 'motor') return { poweringHinge: true };
      return {};
    }

    function addJoint(point, radius) {
      const part = partAt(point);
      if (!jointDraft) {
        if (!part) return tell('Choose a part for the first anchor.');
        jointDraft = { id: part.id, ...G.anchorPoint(part, point, radius * 2) };
        changed();
        return;
      }
      const a = jointDraft.id;
      const b = part?.id ?? 'ground';
      if (a === b) return tell('Choose a different part or click the terrain.');
      if (b === 'ground' && !getMission().terrain.some(segment => terrainContains(segment, point))) {
        return tell('A ground anchor must touch terrain.');
      }
      const type = tool.type;
      const axle = axleRule(type, a, b);
      if (axle.refuse) return tell(axle.refuse);
      if (!axle.poweringHinge && [...design.joints, ...getMission().propJoints].some(joint => sameConnection(joint, a, b, point))) {
        return tell('A joint already connects these parts or terrain anchors.');
      }
      const first = parts().find(item => item.id === a);
      const wheel = ['motor', 'hinge'].includes(type) && (first.type === 'wheel' ? first : part?.type === 'wheel' ? part : null);
      const end = wheel || (part ? G.anchorPoint(part, point, radius * 2) : point);
      const start = rigidEnds.has(type) ? end : jointDraft;
      const joint = {
        id: nextId([...design.joints, ...getMission().propJoints], 'j'), type, a, b,
        ax: start.x, ay: start.y, bx: end.x, by: end.y,
        params: {}, group: driveGroups[type] ?? null, invert: false, strength: null,
      };
      history.record(design);
      design.joints.push(joint);
      clearSelection();
      selectedJoint = joint.id;
      S.emit('joint:created', { joint });
      changed();
    }

    function terrainContains(segment, point) {
      if (segment.kind === 'box') {
        const local = G.rotate(point.x - segment.x, point.y - segment.y, -(segment.angle || 0));
        return Math.abs(local.x) <= segment.w / 2 + 0.15 && Math.abs(local.y) <= segment.h / 2 + 0.15;
      }
      let inside = false;
      for (let i = 0, j = segment.points.length - 1; i < segment.points.length; j = i++) {
        const [x1, y1] = segment.points[i];
        const [x2, y2] = segment.points[j];
        if ((y1 > point.y) !== (y2 > point.y) && point.x < (x2 - x1) * (point.y - y1) / (y2 - y1) + x1) inside = !inside;
      }
      return inside;
    }

    function move(point, snap, radius) {
      const part = partAt(point);
      hover = { point, partId: part?.id };
      if (tool.kind === 'joint' && part) hover.point = G.anchorPoint(part, point, radius * 2);
      if (tool.kind === 'part') {
        ghost = makePart(point, snap);
        ghost.valid = G.inside(ghost, getMission().buildZone);
      }
      if (!drag) return;
      const raw = { x: point.x - drag.point.x, y: point.y - drag.point.y };
      if (!drag.changed && Math.hypot(raw.x, raw.y) < radius / 3) return;
      const primary = drag.parts[0];
      const target = G.gridPoint({ x: primary.x + raw.x, y: primary.y + raw.y }, snap);
      const poses = new Map(drag.parts.map(part => [part.id, {
        x: part.x + target.x - primary.x, y: part.y + target.y - primary.y, angle: part.angle,
      }]));
      if ([...poses.values()].some(pose => !G.inside(pose, getMission().buildZone))) return;
      if (!drag.changed) history.record(drag.base);
      drag.changed = true;
      applyPoses(design, drag.base, poses);
      changed();
    }

    function press(point, { snap, shift, radius }) {
      if (tool.kind === 'joint') return addJoint(point, radius);
      if (tool.kind === 'part') {
        if (design.parts.length >= 180) return tell('The yard is full. Remove parts to keep the simulation responsive.');
        const part = makePart(point, snap);
        if (!G.inside(part, getMission().buildZone)) return tell('Place the part inside the marked work area.');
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
        if (!shift && !selection.has(part.id)) selection.clear();
        if (shift && selection.has(part.id)) selection.delete(part.id);
        else selection.add(part.id);
        const movable = design.parts.filter(item => selection.has(item.id) && !item.locked);
        if (movable.length && selection.has(part.id) && !part.locked) drag = { point, parts: S.copy(movable), base: S.copy(design), changed: false };
      } else clearSelection();
      changed();
    }

    function remove() {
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
        if (ghost) ghost.angle = placementAngle;
        return;
      }
      const poses = new Map(design.parts.filter(part => selection.has(part.id) && !part.locked)
        .map(part => [part.id, { x: part.x, y: part.y, angle: part.angle + delta }]));
      if (!poses.size) return;
      history.record(design);
      applyPoses(design, S.copy(design), poses);
      changed();
    }

    function duplicate() {
      const copies = design.parts.filter(part => selection.has(part.id) && !part.locked);
      if (!copies.length || design.parts.length + copies.length > 180) return;
      const dx = 0.5;
      const dy = 0.5;
      if (copies.some(part => !G.inside({ x: part.x + dx, y: part.y + dy }, getMission().buildZone))) return tell('Move the selection away from the build boundary first.');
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
      if (!item) return;
      history.record(design);
      if (parameter) item.params[field] = value;
      else item[field] = value;
      changed();
    }

    return {
      replace, setTool, move, press, remove, rotate, duplicate, edit, makePart, resetPlacement,
      release() { drag = null; },
      leave() { hover = ghost = null; },
      cancel() { clearSelection(); setTool('select'); },
      addTerrain(segment) {
        history.record(design);
        (design.terrain ??= []).push(segment);
        changed();
      },
      undo() { design = history.undo(design); clearSelection(); changed(); },
      redo() { design = history.redo(design); clearSelection(); changed(); },
      get canUndo() { return history.canUndo; },
      get canRedo() { return history.canRedo; },
      get design() { return design; },
      get selection() { return selection; },
      get selectedJoint() { return selectedJoint; },
      get selectedItem() { return design.joints.find(joint => joint.id === selectedJoint) || parts().find(part => selection.has(part.id)); },
      get tool() { return tool; },
      get jointDraft() { return jointDraft; },
      get hover() { return hover; },
      get ghost() { return ghost; },
    };
  };
})(globalThis.SCRAPLINE);
