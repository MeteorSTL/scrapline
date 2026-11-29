(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};
  const TAU = Math.PI * 2;
  const ACCENT = '#f5cb82';
  const GRID_INK = '#1b292b';
  const JOINT_COLORS = { weld: '#b9d3c0', hinge: '#a2dacb', motor: '#f0c273', spring: '#a9d5d1', rope: '#d1b58b', piston: '#d0baa0' };
  const GOAL_TITLES = { deliver: 'DELIVERY BAY', cross: 'RECEIVING PLATFORM' };

  function stroke(ctx, color, width, from, to) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  function badge(ctx, text, x, y, color, align = 'left') {
    ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    const w = Math.ceil(ctx.measureText(text).width + 12);
    const left = align === 'center' ? x - w / 2 : x;
    ctx.fillStyle = '#1c2c2eea';
    ctx.fillRect(left, y - 12, w, 17);
    ctx.fillStyle = color;
    ctx.fillRect(left, y - 12, 2, 17);
    ctx.fillText(text, left + 6, y);
    return w;
  }

  function polygon(ctx, x, y, radius, sides, angle = 0) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const heading = angle + TAU * i / sides;
      const px = x + Math.cos(heading) * radius;
      const py = y + Math.sin(heading) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function loadColor(load) {
    if (S.art?.getStressColor) return S.art.getStressColor(load);
    if (load < .5) return '#3fd0b4';
    if (load < .75) return '#f2c14e';
    if (load < .9) return '#f08a3c';
    return '#e5483b';
  }

  function drawLink(ctx, a, b, type, color) {
    const distance = Math.hypot(b.x - a.x, b.y - a.y);
    if (distance < 3) return;
    if (type === 'spring') {
      const dx = (b.x - a.x) / distance;
      const dy = (b.y - a.y) / distance;
      const turns = Math.max(3, Math.min(12, Math.round(distance / 8)));
      const extent = Math.min(4, distance / 7);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      for (let i = 1; i <= turns * 2; i++) {
        const length = distance * i / (turns * 2 + 1);
        const side = i % 2 === 0 ? extent : -extent;
        ctx.lineTo(a.x + dx * length - dy * side, a.y + dy * length + dx * side);
      }
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = GRID_INK;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      return;
    }
    if (type === 'piston') {
      const end = { x: a.x + (b.x - a.x) * .61, y: a.y + (b.y - a.y) * .61 };
      stroke(ctx, GRID_INK, 7, a, b);
      stroke(ctx, color, 3, a, b);
      stroke(ctx, GRID_INK, 9, a, end);
      stroke(ctx, color, 5, a, end);
      stroke(ctx, '#f0dec5', 1, a, end);
      return;
    }
    stroke(ctx, GRID_INK, 4, a, b);
    if (type === 'rope') ctx.setLineDash([3, 2]);
    stroke(ctx, color, 1.75, a, b);
    ctx.setLineDash([]);
  }

  function drawSocket(ctx, position, type, color, selected, drive, time) {
    ctx.save();
    const radius = type === 'motor' ? 7 : selected ? 6 : 4.5;
    if (selected) {
      ctx.beginPath();
      ctx.arc(position.x, position.y, radius + 3, 0, TAU);
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (type === 'weld') polygon(ctx, position.x, position.y, radius * 1.12, 4, Math.PI * .25);
    else if (type === 'motor') polygon(ctx, position.x, position.y, radius, 6, time * drive * 9);
    else {
      ctx.beginPath();
      ctx.arc(position.x, position.y, radius, 0, TAU);
    }
    ctx.fillStyle = GRID_INK;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = type === 'motor' ? 1.8 : 1.35;
    ctx.stroke();
    ctx.fillStyle = color;
    if (type === 'motor') {
      ctx.beginPath();
      ctx.arc(position.x, position.y, 2.35, 0, TAU);
      ctx.fill();
      if (drive) {
        ctx.beginPath();
        ctx.arc(position.x, position.y, radius + 3, time * drive * 9, time * drive * 9 + Math.PI * .7);
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    } else if (type === 'weld') {
      ctx.fillRect(position.x - 1, position.y - 1, 2, 2);
    }
    ctx.restore();
  }

  function drawGroundPin(ctx, p, color) {
    const foot = { x: p.x, y: p.y + 5 };
    stroke(ctx, color, 1.25, p, foot);
    stroke(ctx, color, 1.25, { x: p.x - 6, y: foot.y }, { x: p.x + 6, y: foot.y });
    for (let i = -1; i <= 1; i++) {
      const x = p.x + i * 4;
      stroke(ctx, color, 1, { x: x - 2, y: foot.y + 4 }, { x, y: foot.y });
    }
  }

  function interpolateAnchor(anchor, id, frame) {
    const pose = frame.poses?.get(id);
    const body = frame.physics?.bodies.get(id);
    if (!pose || !body) return anchor;
    const position = body.getPosition();
    const angle = pose.angle - body.getAngle();
    const x = anchor.x - position.x;
    const y = anchor.y - position.y;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return { x: pose.x + x * cos - y * sin, y: pose.y + x * sin + y * cos };
  }

  function drawJointCracks(ctx, p, color, load) {
    const rays = load >= .92 ? 4 : 3;
    const reach = load >= .92 ? 13 : 9.5;
    ctx.save();
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * TAU + .42;
      const midR = reach * .52;
      const mx = p.x + Math.cos(a + .22) * midR;
      const my = p.y + Math.sin(a + .22) * midR;
      const ex = p.x + Math.cos(a) * reach;
      const ey = p.y + Math.sin(a) * reach;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.strokeStyle = '#1b1110d8';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = load >= .92 ? '#fff2b8' : color;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawJoint(ctx, entry, project, view, frame, isSelected, labels) {
    const data = entry.data;
    const actual = entry.joint;
    const anchorA = interpolateAnchor(actual?.getAnchorA() || { x: data.ax, y: data.ay }, data.a, frame);
    const anchorB = interpolateAnchor(actual?.getAnchorB() || { x: data.bx ?? data.ax, y: data.by ?? data.ay }, data.b, frame);
    const a = project(anchorA.x, anchorA.y);
    const b = project(anchorB.x, anchorB.y);
    if (Math.max(a.x, b.x) < -30 || Math.min(a.x, b.x) > view.width + 30 || Math.max(a.y, b.y) < -30 || Math.min(a.y, b.y) > view.height + 30) return;
    const load = Number.isFinite(entry.load) ? entry.load : 0;
    const color = frame.stress && actual ? loadColor(load) : JOINT_COLORS[data.type] || '#b9d3c0';
    const drive = (frame.running ?? frame.mode === 'simulate') ? entry.drive || 0 : 0;
    drawLink(ctx, a, b, data.type, color);
    if (data.b === 'ground') drawGroundPin(ctx, b, color);
    if (data.a === 'ground') drawGroundPin(ctx, a, color);
    drawSocket(ctx, a, data.type, color, isSelected, drive, frame.time || 0);
    if (Math.hypot(b.x - a.x, b.y - a.y) > 12) drawSocket(ctx, b, data.type, color, isSelected, 0, 0);
    if (frame.stress && actual && load >= .8) drawJointCracks(ctx, a, color, load);
    if (frame.stress && actual) labels.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, load, color, isSelected });
  }

  function drawLoadLabels(ctx, labels, view) {
    const lanes = [];
    labels.sort((a, b) => Number(b.isSelected) - Number(a.isSelected) || b.load - a.load);
    for (const label of labels) {
      if (label.x < 10 || label.x > view.width - 10 || label.y < 7 || label.y > view.height - 5) continue;
      const dx = label.x > view.width - 66 ? -54 : 8;
      const x = label.x + dx;
      let y = label.y - 10;
      for (let count = 0; count < 4; count++, y -= 19) {
        if (y < 19) break;
        if (lanes.some(lane => Math.abs(lane.x - x) < 49 && Math.abs(lane.y - y) < 16)) continue;
        if (count > 0) stroke(ctx, '#293638a0', 1, { x: label.x, y: label.y - 5 }, { x, y });
        badge(ctx, `${Math.round(label.load * 100)}%`, x, y, label.color);
        lanes.push({ x, y });
        break;
      }
    }
  }

  function drawBrokenJoints(ctx, physics, project, view) {
    for (const entry of physics.broken || []) {
      const p = project(entry.x, entry.y);
      if (p.x < 6 || p.x > view.width - 6 || p.y < 6 || p.y > view.height - 6) continue;
      const color = '#ffae90';
      const segment = (dx, dy) => ({ x: p.x + dx, y: p.y + dy });
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, TAU);
      ctx.fillStyle = '#492d2ce0';
      ctx.fill();
      stroke(ctx, color, 2, segment(-4, -4), segment(4, 4));
      stroke(ctx, color, 2, segment(-4, 4), segment(4, -4));
    }
  }

  function drawCargoBeacon(ctx, p, view, part, pose, active) {
    if (part.tag !== 'cargo') return;
    const spec = S.partSpec(part);
    const top = p.y - Math.max(spec.h, spec.w * Math.abs(Math.sin(pose.angle || 0))) * view.zoom / 2 - 8;
    const color = active ? '#b3ffe2' : '#f5d499';
    polygon(ctx, p.x, top, 4, 4);
    ctx.fillStyle = GRID_INK;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawMarkers(ctx, mission, frame, project, view) {
    if (frame.mode !== 'build') return;
    for (const marker of mission.markers || []) {
      const p = project(marker.x, marker.y);
      if (p.x < 35 || p.x > view.width - 35 || p.y < 35 || p.y > view.height - 5) continue;
      const color = marker.kind === 'dock' ? '#b1eed7' : '#f3d19a';
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, marker.r ? marker.r * view.zoom : 7, 0, TAU);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
      if (marker.label) badge(ctx, marker.label, p.x, p.y - 22, color, 'center');
    }
  }

  function drawSpan(ctx, view) {
    const meters = view.zoom >= 34 ? 2 : 5;
    const length = meters * view.zoom;
    const x = Math.floor((view.width - length) / 2);
    const y = view.height - 17;
    ctx.fillStyle = '#1b2a2bca';
    ctx.fillRect(x - 5, y - 16, length + 11, 24);
    stroke(ctx, '#e4ddbd9a', 1, { x, y }, { x: x + length, y });
    for (let i = 0; i <= meters; i++) {
      const tick = x + i * view.zoom;
      stroke(ctx, '#e4ddbd9a', 1, { x: tick, y: y - (i === 0 || i === meters ? 4 : 2) }, { x: tick, y: y + 2 });
    }
    ctx.font = '9px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f0e4c7';
    ctx.fillText(`${meters} m`, x + length, y - 6);
  }

  function drawDemolitionTarget(ctx, goal, project, view) {
    if (!Number.isFinite(goal.belowY)) return;
    const p = project(0, goal.belowY);
    if (p.y <= 24 || p.y >= view.height - 24) return;
    ctx.save();
    ctx.setLineDash([6, 6]);
    stroke(ctx, '#ffc79d70', 1, { x: 0, y: p.y }, { x: view.width, y: p.y });
    ctx.restore();
    badge(ctx, 'CLEARANCE LINE', view.width - 112, p.y - 7, '#ffd5a6');
  }

  function outlineSection(ctx, p, pose, spec, zoom, down) {
    const w = spec.w * zoom;
    const h = spec.h * zoom;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-pose.angle);
    if (down) {
      ctx.fillStyle = '#14262196';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#6cf5ad';
      ctx.lineWidth = 2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
    } else {
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#332016c8';
      ctx.lineWidth = 3.2;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#ffc95c';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawSectionMarkers(ctx, sections, view) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minTop = Infinity;
    let standing = 0;

    for (const { p, top, down } of sections) {
      if (p.x < 12 || p.x > view.width - 12 || p.y < 12 || p.y > view.height - 12) continue;
      if (down) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9.5, 0, TAU);
        ctx.fillStyle = '#143829eb';
        ctx.fill();
        ctx.strokeStyle = '#6cf5ad';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        const green = '#96ffc2';
        stroke(ctx, green, 2.2, { x: p.x - 4, y: p.y }, { x: p.x - 1, y: p.y + 3 });
        stroke(ctx, green, 2.2, { x: p.x - 1, y: p.y + 3 }, { x: p.x + 5, y: p.y - 4 });
        continue;
      }
      standing++;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (top < minTop) minTop = top;
    }

    // Draw a single clean TARGET banner above the entire standing target structure
    if (standing > 0 && Number.isFinite(minTop)) {
      const cx = Math.max(40, Math.min(view.width - 40, (minX + maxX) * 0.5));
      const labelY = Math.max(26, minTop - 16);
      stroke(ctx, '#ffce76a8', 1.2, { x: cx, y: labelY + 5 }, { x: cx, y: Math.max(labelY + 5, minTop - 2) });
      badge(ctx, 'TARGET', cx, labelY, '#ffd285', 'center');
    }
  }

  function drawDraft(ctx, draft, hover, project, tool) {
    const start = draft?.anchor || draft?.point || draft;
    const end = hover?.anchor || hover?.point || hover;
    if ((!start || !Number.isFinite(start.x)) && hover?.partId && end && Number.isFinite(end.x)) {
      drawSocket(ctx, project(end.x, end.y), 'hinge', '#9af3cf', true, 0, 0);
      return;
    }
    if (!start || !Number.isFinite(start.x) || !Number.isFinite(start.y)) return;
    const a = project(start.x, start.y);
    const b = end && Number.isFinite(end.x) ? project(end.x, end.y) : a;
    ctx.save();
    ctx.setLineDash([4, 4]);
    stroke(ctx, ACCENT, 1.5, a, b);
    ctx.restore();
    drawSocket(ctx, a, typeof tool === 'object' ? tool.type : tool, ACCENT, true, 0, 0);
    if (hover?.ground) {
      drawSocket(ctx, b, tool.type, '#65fff0', false, 0, 0);
      drawGroundPin(ctx, b, '#65fff0');
      const width = ctx.canvas.clientWidth || ctx.canvas.width;
      badge(ctx, 'Ground anchor', Math.max(54, Math.min(width - 54, b.x)), Math.max(16, b.y - 14), '#65fff0', 'center');
    } else if (end) drawSocket(ctx, b, 'hinge', '#9af3cf', false, 0, 0);
  }

  function selectContains(selection, id) {
    if (typeof selection === 'string') return selection === id;
    if (Array.isArray(selection)) return selection.includes(id);
    return selection?.has?.(id) || false;
  }

  function getPose(part, body, poses) {
    const interpolated = poses?.get(part.id);
    if (interpolated) return interpolated;
    if (!body) return part;
    const position = body.getPosition();
    return { x: position.x, y: position.y, angle: body.getAngle() };
  }

  function drawCenterOfMass(ctx, points, project) {
    if (points.mass <= 0) return;
    const p = project(points.x / points.mass, points.y / points.mass);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, TAU);
    ctx.fillStyle = '#213539b0';
    ctx.fill();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    stroke(ctx, ACCENT, 1, { x: p.x - 12, y: p.y }, { x: p.x + 12, y: p.y });
    stroke(ctx, ACCENT, 1, { x: p.x, y: p.y - 12 }, { x: p.x, y: p.y + 12 });
    badge(ctx, 'CENTER OF MASS', p.x + 13, p.y - 7, ACCENT);
  }

  function isPointNearTerrain(wx, wy, terrain) {
    if (!Array.isArray(terrain)) return false;
    const tol = .22;
    for (let i = 0; i < terrain.length; i++) {
      const seg = terrain[i];
      if (!seg) continue;
      if (seg.kind === 'box') {
        const angle = -(seg.angle || 0);
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const dx = wx - seg.x;
        const dy = wy - seg.y;
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) <= seg.w * .5 + tol && Math.abs(ly) <= seg.h * .5 + tol) return true;
      } else if (seg.kind === 'poly' && Array.isArray(seg.points) && seg.points.length >= 3) {
        const pts = seg.points;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let k = 0; k < pts.length; k++) {
          if (pts[k][0] < minX) minX = pts[k][0];
          if (pts[k][0] > maxX) maxX = pts[k][0];
          if (pts[k][1] < minY) minY = pts[k][1];
          if (pts[k][1] > maxY) maxY = pts[k][1];
        }
        if (wx < minX - tol || wx > maxX + tol || wy < minY - tol || wy > maxY + tol) continue;
        // Check distance to any polygon edge or point inside
        let inside = false;
        for (let k = 0, j = pts.length - 1; k < pts.length; j = k++) {
          const [x1, y1] = pts[k];
          const [x2, y2] = pts[j];
          if ((y1 > wy) !== (y2 > wy) && wx < ((x2 - x1) * (wy - y1)) / ((y2 - y1) || 1e-9) + x1) inside = !inside;
          const ex = x2 - x1;
          const ey = y2 - y1;
          const lenSq = ex * ex + ey * ey;
          const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((wx - x1) * ex + (wy - y1) * ey) / lenSq)) : 0;
          if (Math.hypot(wx - (x1 + ex * t), wy - (y1 + ey * t)) <= tol) return true;
        }
        if (inside) return true;
      }
    }
    return false;
  }

  function drawMotionStreak(ctx, pose, body, spec, project, view) {
    const vel = body.getLinearVelocity();
    const speed = Math.hypot(vel.x, vel.y);
    if (speed < 5.5) return;
    const nx = vel.x / speed;
    const ny = vel.y / speed;
    const px = -ny;
    const py = nx;
    const trailLen = Math.min(1.65, (speed - 4.2) * .16);
    const spread = Math.min(.42, Math.max(.14, Math.min(spec.w, spec.h) * .35));
    const alpha = Math.min(.34, (speed - 5.2) * .034);
    ctx.save();
    ctx.lineWidth = Math.max(1.4, Math.min(2.8, view.zoom * .055));
    for (const side of [-1, 1]) {
      const start = project(pose.x + px * spread * side, pose.y + py * spread * side);
      const end = project(pose.x - nx * trailLen + px * spread * side, pose.y - ny * trailLen + py * spread * side);
      const grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
      grad.addColorStop(0, `rgba(255, 241, 204, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 241, 204, 0)');
      ctx.strokeStyle = grad;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    const effects = S.createEffects();
    let previousTime = null;
    let previousMission = null;
    const wheelDustAt = new Map();

    function draw(frame) {
      const { view, mission, design, physics, selection, hover, ghost, grid = true, time = 0, poses } = frame;
      if (!view?.width || !view.height || !(view.zoom > 0)) return;
      const scale = Math.min(2.5, globalThis.devicePixelRatio || 1);
      const width = Math.round(view.width * scale);
      const height = Math.round(view.height * scale);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (previousMission !== mission?.id) {
        effects.reset();
        wheelDustAt.clear();
      }
      if (frame.mode === 'build') wheelDustAt.clear();
      effects.update(previousTime === null ? 0 : Math.min(.05, Math.max(0, time - previousTime)));
      previousTime = time;
      previousMission = mission?.id;
      const offset = effects.offset(time);
      const project = (x, y) => {
        const p = S.screenPoint(view, x, y);
        return { x: p.x + offset.x, y: p.y + offset.y };
      };

      ctx.save();
      const drawBackdrop = S.art?.drawBackdrop || S.drawBackdrop || S.drawFallbackBackdrop;
      drawBackdrop(ctx, view, mission?.theme || 'proving_ground', time);
      ctx.restore();
      if (!mission) return;
      const building = frame.mode === 'build';
      if (building && grid) S.drawBuildGrid(ctx, view, mission.buildZone, project);
      S.drawTerrain(ctx, view, mission.terrain || [], mission.theme, project, frame.selectedTerrain);
      S.art?.drawGroundProps?.(ctx, view, mission.theme, mission.terrain || [], time, mission, design);
      if (building && mission.buildZone && !mission.sandbox && !mission.isSandbox) {
        S.drawZone(ctx, mission.buildZone, mission.buildZone.label || 'FABRICATION AREA', project, view, 'build');
      }
      const goals = mission.goals || [];
      const demolition = goals.find(goal => goal.kind === 'demolish');
      const targetIds = demolition && new Set([...(mission.props || []), ...(mission.starter?.parts || [])]
        .filter(part => part.tag === demolition.tag).map(part => part.id));
      for (const goal of goals) {
        if (goal.zone) S.drawZone(ctx, goal.zone, goal.zone.label || goal.label || GOAL_TITLES[goal.kind], project, view, 'goal');
        else if (goal.kind === 'demolish') drawDemolitionTarget(ctx, goal, project, view);
      }

      const partPairs = physics
        ? Array.from(physics.bodies, ([id, body]) => [body.getUserData(), body, id])
        : [...(mission.props || []), ...(design?.parts || [])].map(part => [part, null, part.id]);
      const jointsList = physics
        ? Array.from(physics.joints.values())
        : [...(mission.propJoints || []), ...(design?.joints || [])].map(data => ({ data }));
      const simulating = (frame.running ?? frame.mode === 'simulate') && Boolean(physics);
      const partPeakLoad = frame.stress && physics ? new Map() : null;
      const drivenWheelIds = simulating ? new Set() : null;
      if (partPeakLoad || drivenWheelIds) {
        for (const entry of jointsList) {
          const data = entry.data;
          if (partPeakLoad && entry.joint) {
            const load = Number.isFinite(entry.load) ? entry.load : 0;
            if (data.a && data.a !== 'ground' && load > (partPeakLoad.get(data.a) || 0)) partPeakLoad.set(data.a, load);
            if (data.b && data.b !== 'ground' && load > (partPeakLoad.get(data.b) || 0)) partPeakLoad.set(data.b, load);
          }
          if (drivenWheelIds && data.type === 'motor' && (Math.abs(entry.drive || 0) > 0 || data.params?.autorun)) {
            drivenWheelIds.add(data.a);
            drivenWheelIds.add(data.b);
          }
        }
      }
      const cacheScale = physics && partPairs.length >= 120 ? scale : 0;
      const cargo = [];
      const sections = [];
      let downCount = 0;
      const center = { x: 0, y: 0, mass: 0 };
      const rigIds = frame.showMass ? new Set(design?.parts.map(part => part.id) || []) : null;
      for (const [part, body, id] of partPairs) {
        if (!part?.type) continue;
        const pose = getPose(part, body, poses);
        const p = project(pose.x, pose.y);
        const spec = S.partSpec(part);
        if (!spec) continue;
        const target = targetIds?.has(id);
        const down = target && body && S.demolitionSectionDown(demolition, body);
        if (down) downCount++;
        const selectionMatch = selectContains(selection, id);
        if (rigIds?.has(id)) {
          const mass = body?.getMass() || spec.mass;
          center.x += pose.x * mass;
          center.y += pose.y * mass;
          center.mass += mass;
        }
        const extent = (Math.max(spec.w, spec.h) || 2) * view.zoom + 24;
        if (p.x < -extent || p.x > view.width + extent || p.y < -extent || p.y > view.height + extent) continue;
        if (simulating && body) {
          drawMotionStreak(ctx, pose, body, spec, project, view);
          if (part.type === 'wheel' && drivenWheelIds.has(id)) {
            const spin = body.getAngularVelocity();
            const vel = body.getLinearVelocity();
            if (Math.abs(spin) >= 1.2 && isPointNearTerrain(pose.x, pose.y - spec.r, mission.terrain)) {
              const lastDust = wheelDustAt.get(id) ?? -Infinity;
              if (time - lastDust >= .065) {
                wheelDustAt.set(id, time);
                const dirVx = Math.abs(vel.x) > .3 ? vel.x : -spin * spec.r;
                effects.emitWheelDust(pose.x, pose.y - spec.r + .03, dirVx, mission.theme);
              }
            }
          }
        }
        const power = simulating ? physics?.drive?.get(id) || 0 : 0;
        const stressLoad = partPeakLoad ? partPeakLoad.get(id) || 0 : 0;
        S.drawPart(ctx, part, pose, view.zoom, p.x, p.y, {
          selected: selectionMatch, hovered: hover?.partId === id, power, time, spec, cacheScale,
          spent: part.type === 'charge' && physics?.isSpent?.(id),
          stressLoad,
          stressColor: stressLoad > .03 ? loadColor(stressLoad) : null,
        });
        if (part.tag === 'cargo') cargo.push({ p, part, pose });
        if (target) {
          outlineSection(ctx, p, pose, spec, view.zoom, down);
          const halfHeight = (spec.w * Math.abs(Math.sin(pose.angle)) + spec.h * Math.abs(Math.cos(pose.angle))) * view.zoom / 2;
          sections.push({ p, top: p.y - halfHeight, down });
        }
      }

      const stressLabels = [];
      for (const entry of jointsList) {
        const selected = frame.selectedJoint === entry.data.id || selectContains(selection, entry.data.id);
        drawJoint(ctx, entry, project, view, frame, selected, stressLabels);
      }
      drawLoadLabels(ctx, stressLabels, view);
      if (frame.stress && physics) drawBrokenJoints(ctx, physics, project, view);
      for (const { p, part, pose } of cargo) {
        const docked = goals.some(goal => goal.tag === part.tag && goal.zone && pose.x >= goal.zone.x && pose.x <= goal.zone.x + goal.zone.w && pose.y >= goal.zone.y && pose.y <= goal.zone.y + goal.zone.h);
        drawCargoBeacon(ctx, p, view, part, pose, docked);
      }

      drawMarkers(ctx, mission, frame, project, view);
      if (frame.showMass) drawCenterOfMass(ctx, center, project);
      if (building && (frame.jointDraft || frame.tool?.kind === 'joint')) drawDraft(ctx, frame.jointDraft, hover, project, frame.tool);
      if (ghost) {
        const p = project(ghost.x, ghost.y);
        S.drawPart(ctx, ghost, ghost, view.zoom, p.x, p.y, { ghost: true, invalid: ghost.valid === false });
      }
      if (frame.snapTargets?.length) {
        ctx.save();
        for (const target of frame.snapTargets) {
          const p = project(target.x, target.y);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7, 0, TAU);
          ctx.strokeStyle = '#103438';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.strokeStyle = '#65fff0';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }
      effects.draw(ctx, project, view);
      if (demolition) {
        drawSectionMarkers(ctx, sections, view);
        const progress = frame.goalProgress?.[goals.indexOf(demolition)] ?? { current: downCount };
        badge(ctx, S.demolitionLabel(mission, demolition, progress), view.width / 2, 47, '#ffd285', 'center');
      }
      if (view.width >= 330 && view.height >= 120) drawSpan(ctx, view);
      for (const [index, goal] of goals.entries()) {
        const progress = frame.goalProgress?.[index];
        if (goal.kind === 'deliver' && progress?.inZone > 0 && !progress.complete) {
          S.drawDeliveryCountdown(ctx, goal.zone, progress, frame, project);
        }
      }
    }

    return { draw, destroy: effects.destroy };
  }

  S.createRenderer = createRenderer;
})();
