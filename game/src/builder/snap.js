(function (S) {
  'use strict';

  const longParts = new Set(['beam', 'plank', 'plate']);
  const hasEnds = part => longParts.has(part.type);
  const reach = .4;

  function rotate(x, y, angle) {
    return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
  }

  function inside(point, zone) {
    return point.x >= zone.x && point.x <= zone.x + zone.w && point.y >= zone.y && point.y <= zone.y + zone.h;
  }

  function partInside(part, zone) {
    const { w, h, r } = S.partSpec(part);
    const cos = Math.abs(Math.cos(part.angle));
    const sin = Math.abs(Math.sin(part.angle));
    const x = (r || (w * cos + h * sin) / 2) - 1e-7;
    const y = (r || (w * sin + h * cos) / 2) - 1e-7;
    return inside({ x: part.x - x, y: part.y - y }, zone) && inside({ x: part.x + x, y: part.y + y }, zone);
  }

  function terrainCorners(segment) {
    if (segment.kind === 'poly') return segment.points.map(([x, y]) => ({ x, y }));
    return [[-segment.w / 2, -segment.h / 2], [segment.w / 2, -segment.h / 2],
      [segment.w / 2, segment.h / 2], [-segment.w / 2, segment.h / 2]].map(([x, y]) => {
      const offset = rotate(x, y, segment.angle || 0);
      return { x: segment.x + offset.x, y: segment.y + offset.y };
    });
  }

  function partEnds(part) {
    if (!hasEnds(part)) return [];
    const radius = S.partSpec(part).w / 2;
    const offset = rotate(radius, 0, part.angle || 0);
    return [{ x: part.x - offset.x, y: part.y - offset.y, part }, { x: part.x + offset.x, y: part.y + offset.y, part }];
  }

  function groundTargets(mission) {
    const corners = mission.terrain.flatMap(terrainCorners).map(corner => ({ ...corner, terrainCorner: true }));
    return [...(mission.markers || []).filter(marker => marker.kind === 'anchor'), ...corners];
  }

  function closestEnd(point, targets) {
    let nearest;
    let best = reach;
    for (const target of targets) {
      const distance = Math.hypot(target.x - point.x, target.y - point.y);
      if (distance >= best) continue;
      nearest = target;
      best = distance;
    }
    return nearest;
  }

  function snapEnds(parts, targets) {
    const ends = parts.filter(hasEnds).flatMap(part => {
      const angle = part.angle || 0;
      const halfHeight = S.partSpec(part).h / 2;
      const bottom = rotate(0, Math.cos(angle) < 0 ? halfHeight : -halfHeight, angle);
      return partEnds(part).map(end => ({ ...end, bottom: { x: end.x + bottom.x, y: end.y + bottom.y } }));
    });
    const contact = (end, target) => target.terrainCorner ? end.bottom : end;
    let best = reach;
    let dx = 0;
    let dy = 0;
    let picked = null;
    for (const end of ends) {
      for (const target of targets) {
        const point = contact(end, target);
        const distance = Math.hypot(target.x - point.x, target.y - point.y);
        if (distance >= best) continue;
        best = distance;
        dx = target.x - point.x;
        dy = target.y - point.y;
        picked = target;
      }
    }
    const aligned = [];
    if (picked) {
      aligned.push(picked);
      for (const end of ends) {
        const match = targets.find(target => {
          const point = contact(end, target);
          return Math.hypot(target.x - point.x - dx, target.y - point.y - dy) < 1e-7;
        });
        if (match &&
          !aligned.some(target => Math.hypot(target.x - match.x, target.y - match.y) < 1e-7)) aligned.push(match);
      }
    }
    return { dx, dy, targets: aligned };
  }

  function nearestTerrainPoint(point, terrain) {
    let nearest;
    let minimum = Infinity;
    for (const segment of terrain) {
      const points = terrainCorners(segment);
      let within = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const { x, y } = points[j];
        const dx = points[i].x - x;
        const dy = points[i].y - y;
        if ((y > point.y) !== (y + dy > point.y) && point.x < x + dx * (point.y - y) / dy) within = !within;
        const t = Math.max(0, Math.min(1, ((point.x - x) * dx + (point.y - y) * dy) / (dx * dx + dy * dy || 1)));
        const q = { x: x + t * dx, y: y + t * dy };
        const distance = Math.hypot(q.x - point.x, q.y - point.y);
        if (distance < minimum) {
          nearest = q;
          minimum = distance;
        }
      }
      if (within) return point;
    }
    return nearest;
  }

  function hitPart(point, parts) {
    for (const part of parts.toReversed()) {
      const { x, y } = rotate(point.x - part.x, point.y - part.y, -part.angle);
      const { w, h, r, shape } = S.partSpec(part);
      if (shape === 'circle' ? Math.hypot(x, y) <= r : Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2) return part;
    }
    return null;
  }

  function hitJoint(point, joints, radius) {
    return joints.find(joint => {
      const dx = joint.bx - joint.ax;
      const dy = joint.by - joint.ay;
      const lengthSquared = dx * dx + dy * dy;
      const fraction = lengthSquared ? Math.max(0, Math.min(1, ((point.x - joint.ax) * dx + (point.y - joint.ay) * dy) / lengthSquared)) : 0;
      return Math.hypot(point.x - joint.ax - fraction * dx, point.y - joint.ay - fraction * dy) < radius;
    });
  }

  function anchorPoint(part, point, radius) {
    const { w, h, shape } = S.partSpec(part);
    const anchors = shape === 'circle' ? [[0, 0]] : [[0, 0], [-w / 2, 0], [w / 2, 0], [0, -h / 2], [0, h / 2]];
    let distance = radius;
    let best = point;
    for (const [x, y] of anchors) {
      const offset = rotate(x, y, part.angle);
      const anchor = { x: part.x + offset.x, y: part.y + offset.y };
      const d = Math.hypot(anchor.x - point.x, anchor.y - point.y);
      if (d > distance) continue;
      distance = d;
      best = anchor;
    }
    return best;
  }

  S.geometry = {
    rotate, inside, partInside, nearestTerrainPoint, hitPart, hitJoint, anchorPoint,
    hasEnds, partEnds, groundTargets, closestEnd, snapEnds,
    gridPoint(point, snap) {
      return snap ? { x: Math.round(point.x * 4) / 4, y: Math.round(point.y * 4) / 4 } : point;
    },
  };
})(globalThis.SCRAPLINE);
