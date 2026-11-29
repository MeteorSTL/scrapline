(function (S) {
  'use strict';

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

  function nearestTerrainPoint(point, terrain) {
    let nearest;
    let minimum = Infinity;
    for (const segment of terrain) {
      const points = segment.kind === 'poly' ? segment.points : [[-segment.w / 2, -segment.h / 2], [segment.w / 2, -segment.h / 2],
        [segment.w / 2, segment.h / 2], [-segment.w / 2, segment.h / 2]].map(([x, y]) => {
        const offset = rotate(x, y, segment.angle || 0);
        return [segment.x + offset.x, segment.y + offset.y];
      });
      let within = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [x, y] = points[j];
        const dx = points[i][0] - x;
        const dy = points[i][1] - y;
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
    gridPoint(point, snap) {
      return snap ? { x: Math.round(point.x * 4) / 4, y: Math.round(point.y * 4) / 4 } : point;
    },
  };
})(globalThis.SCRAPLINE);
