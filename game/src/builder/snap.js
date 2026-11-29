(function (S) {
  'use strict';

  function rotate(x, y, angle) {
    return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
  }

  function inside(point, zone) {
    return point.x >= zone.x && point.x <= zone.x + zone.w && point.y >= zone.y && point.y <= zone.y + zone.h;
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
    rotate, inside, hitPart, hitJoint, anchorPoint,
    gridPoint(point, snap) {
      return snap ? { x: Math.round(point.x * 4) / 4, y: Math.round(point.y * 4) / 4 } : point;
    },
  };
})(globalThis.SCRAPLINE);
