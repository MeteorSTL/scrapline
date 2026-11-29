(function (S) {
  'use strict';

  const { rotate } = S.geometry;
  const limit = .35;
  const epsilon = 1e-8;
  const message = "Parts can't share the same space. Move it so it only touches.";
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const delta = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const polygonArea = points => Math.abs(points.reduce((sum, p, i) => sum + cross(p, points[(i + 1) % points.length]), 0)) / 2;

  function footprint(item) {
    if (item.kind === 'poly') {
      return polygonFootprint(S.terrainPolygons(item.points).map(poly => poly.map(([x, y]) => ({ x, y }))));
    }
    const { w, h, r } = item.kind === 'box' ? item : S.partSpec(item);
    if (r) return { ...item, r, area: Math.PI * r * r, left: item.x - r, right: item.x + r, bottom: item.y - r, top: item.y + r };
    const points = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => {
      const p = rotate(x, y, item.angle || 0);
      return { x: p.x + item.x, y: p.y + item.y };
    });
    return polygonFootprint([points]);
  }

  function polygonFootprint(pieces) {
    const points = pieces.flat();
    return {
      pieces, area: pieces.reduce((area, poly) => area + polygonArea(poly), 0),
      left: Math.min(...points.map(p => p.x)), right: Math.max(...points.map(p => p.x)),
      bottom: Math.min(...points.map(p => p.y)), top: Math.max(...points.map(p => p.y)),
    };
  }

  function convexIntersection(subject, clip) {
    for (const [i, a] of clip.entries()) {
      if (!subject.length) break;
      const edge = delta(clip[(i + 1) % clip.length], a);
      const input = subject;
      subject = [];
      let previous = input.at(-1);
      let before = cross(edge, delta(previous, a));
      for (const point of input) {
        const after = cross(edge, delta(point, a));
        if ((before >= 0) !== (after >= 0)) subject.push(mix(previous, point, before / (before - after)));
        if (after >= 0) subject.push(point);
        previous = point;
        before = after;
      }
    }
    return polygonArea(subject);
  }

  function circlePolygonArea(circle, polygon) {
    const squaredRadius = circle.r ** 2;
    let twiceArea = 0;
    for (const [i, point] of polygon.entries()) {
      const a = delta(point, circle);
      const b = delta(polygon[(i + 1) % polygon.length], circle);
      const edge = delta(b, a);
      const lengthSquared = dot(edge, edge);
      if (lengthSquared <= epsilon) continue;
      const along = dot(a, edge);
      const discriminant = along ** 2 - lengthSquared * (dot(a, a) - squaredRadius);
      const cuts = [0];
      if (discriminant > 0) {
        const root = Math.sqrt(discriminant);
        for (const t of [(-along - root) / lengthSquared, (-along + root) / lengthSquared]) if (t > 0 && t < 1) cuts.push(t);
      }
      cuts.push(1);
      for (let j = 1; j < cuts.length; j++) {
        const p = mix(a, b, cuts[j - 1]);
        const q = mix(a, b, cuts[j]);
        const center = mix(p, q, .5);
        twiceArea += dot(center, center) < squaredRadius ? cross(p, q) : squaredRadius * Math.atan2(cross(p, q), dot(p, q));
      }
    }
    return Math.abs(twiceArea) / 2;
  }

  function circleIntersection(a, b) {
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d >= a.r + b.r) return 0;
    if (d <= Math.abs(a.r - b.r)) return Math.min(a.area, b.area);
    const segment = (r, edge) => r ** 2 * Math.acos(Math.max(-1, Math.min(1, edge / r))) - edge * Math.sqrt(Math.max(0, r ** 2 - edge ** 2));
    const split = (d ** 2 + a.r ** 2 - b.r ** 2) / (2 * d);
    return segment(a.r, split) + segment(b.r, d - split);
  }

  function overlapFraction(a, b) {
    if (!a.area || !b.area || a.right <= b.left || b.right <= a.left || a.top <= b.bottom || b.top <= a.bottom) return 0;
    let overlap;
    if (a.r && b.r) overlap = circleIntersection(a, b);
    else if (a.r || b.r) {
      const [circle, poly] = a.r ? [a, b] : [b, a];
      overlap = poly.pieces.reduce((sum, piece) => sum + circlePolygonArea(circle, piece), 0);
    } else {
      overlap = 0;
      for (const subject of a.pieces) for (const clip of b.pieces) overlap += convexIntersection(subject, clip);
    }
    return overlap / Math.min(a.area, b.area);
  }

  function overlaps(candidates, parts, terrain, before = []) {
    const items = [...parts, ...terrain].map(item => ({ item, shape: footprint(item) }));
    const originals = new Map(before.map(part => [part.id, part]));
    return candidates.some(part => {
      const shape = footprint(part);
      return items.some(({ item, shape: other }) => {
        if (part === item) return false;
        const fraction = overlapFraction(shape, other);
        if (fraction <= limit + epsilon) return false;
        const start = originals.get(part.id);
        const previous = originals.get(item.id);
        return !start || fraction > overlapFraction(footprint(start), previous ? footprint(previous) : other) + epsilon;
      });
    });
  }

  S.partOverlap = { overlaps, message };
})(globalThis.SCRAPLINE);
