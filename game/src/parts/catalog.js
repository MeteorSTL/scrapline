(function (S) {
  'use strict';

  const catalog = {
    beam: { label: 'Steel beam', short: 'Beam', shape: 'box', w: 3, h: 0.28, density: 7, friction: 0.62, restitution: 0.08, strength: 510, cost: 56, material: 'steel', color: '#ab8160' },
    plate: { label: 'Metal plate', short: 'Plate', shape: 'box', w: 2.6, h: 0.54, density: 5.4, friction: 0.58, restitution: 0.10, strength: 380, cost: 68, material: 'steel', color: '#a09a83' },
    plank: { label: 'Salvage plank', short: 'Plank', shape: 'box', w: 3.6, h: 0.22, density: 2.1, friction: 0.72, restitution: 0.12, strength: 115, cost: 30, material: 'wood', color: '#bf8653' },
    wheel: { label: 'Tread wheel', short: 'Wheel', shape: 'circle', r: 0.62, density: 3.5, friction: 1.25, restitution: 0.11, strength: 370, cost: 68, material: 'rubber', color: '#4e4b45' },
    weight: { label: 'Counterweight', short: 'Weight', shape: 'box', w: 0.85, h: 0.85, density: 16, friction: 0.72, restitution: 0.05, strength: 570, cost: 55, material: 'steel', color: '#a38f6a' },
    crate: { label: 'Freight crate', short: 'Crate', shape: 'box', w: 0.94, h: 0.94, density: 3.8, friction: 0.72, restitution: 0.12, strength: 165, cost: 35, material: 'wood', color: '#ca9b54' },
    thruster: { label: 'Vector thruster', short: 'Thrust', shape: 'box', w: 0.62, h: 0.92, density: 4.8, friction: 0.57, restitution: 0.09, strength: 380, cost: 105, material: 'steel', color: '#bb7558' },
    balloon: { label: 'Lift bag', short: 'Lift bag', shape: 'circle', r: 0.76, density: 0.8, friction: 0.38, restitution: 0.33, strength: 125, cost: 85, material: 'rubber', color: '#de9762' },
    charge: { label: 'Impulse pack', short: 'Impulse', shape: 'box', w: 0.62, h: 0.48, density: 4.5, friction: 0.65, restitution: 0.07, strength: 190, cost: 80, material: 'steel', color: '#c46a54' },
  };

  const range = (label, min, max, step, value) => ({ label, min, max, step, value });
  const structure = {
    length: range('Length / m', 0.6, 16, 0.1, 3),
    height: range('Height / m', 0.18, 3, 0.02, 0.28),
  };
  const partParameters = {
    beam: structure,
    plate: { length: { ...structure.length, value: 2.6 }, height: { ...structure.height, value: 0.54 } },
    plank: { length: { ...structure.length, value: 3.6 }, height: { ...structure.height, value: 0.22 } },
    wheel: { radius: range('Radius / m', 0.28, 2.5, 0.02, 0.62) },
    weight: { size: range('Size / m', 0.35, 2.5, 0.05, 0.85), mass: range('Mass / kg', 0.5, 35, 0.25, 11.56) },
    crate: { size: range('Size / m', 0.35, 2.5, 0.05, 0.94) },
    thruster: { thrust: range('Force / N', 1, 300, 1, 85) },
    balloon: { radius: range('Radius / m', 0.28, 2.5, 0.02, 0.76), lift: range('Lift / N', 1, 250, 1, 24) },
    charge: {},
  };

  const jointParameters = {
    weld: {},
    hinge: {},
    motor: { speed: range('Speed / rad/s', 0.1, 28, 0.1, 11), torque: range('Torque / Nm', 1, 420, 1, 100) },
    spring: { length: range('Rest length / m', 0.1, 32, 0.1, 1), stiffness: range('Frequency / Hz', 0.3, 9, 0.1, 3.2), damping: range('Damping ratio', 0, 1, 0.05, 0.48) },
    rope: { length: range('Max. length / m', 0.1, 32, 0.1, 2) },
    piston: { stroke: range('Stroke / m', 0.2, 12, 0.1, 2.4), speed: range('Speed / m/s', 0.1, 9, 0.1, 2), force: range('Force / N', 1, 800, 1, 300) },
  };

  const jointCatalog = {
    weld: { label: 'Fixed weld', short: 'Weld', cost: 18, strength: 1 },
    hinge: { label: 'Hinge', short: 'Hinge', cost: 22, strength: 0.9 },
    motor: { label: 'Rotary motor', short: 'Motor', cost: 64, strength: 1.06 },
    spring: { label: 'Suspension spring', short: 'Spring', cost: 36, strength: 0.94 },
    rope: { label: 'Tow rope', short: 'Rope', cost: 20, strength: 0.76 },
    piston: { label: 'Hydraulic piston', short: 'Piston', cost: 72, strength: 1.06 },
  };

  function bounded(value, spec, fallback = spec.value) {
    const numeric = Number.isFinite(value) ? value : fallback;
    return Math.max(spec.min, Math.min(spec.max, numeric));
  }

  function partSpec(part) {
    if (!Object.hasOwn(catalog, part.type)) return null;
    const base = catalog[part.type];
    const fields = partParameters[part.type];
    const params = part.params ?? {};
    const r = fields.radius ? bounded(params.radius, fields.radius) : 0;
    const size = fields.size ? bounded(params.size, fields.size) : 0;
    const w = r ? r * 2 : size || (fields.length ? bounded(params.length, fields.length) : base.w);
    const h = r ? r * 2 : size || (fields.height ? bounded(params.height, fields.height) : base.h);
    const area = r ? Math.PI * r * r : w * h;
    const originalArea = base.r ? Math.PI * base.r * base.r : base.w * base.h;
    const mass = fields.mass ? bounded(params.mass, fields.mass, area * base.density) : area * base.density;
    const scale = Math.sqrt(area / originalArea);
    return { ...base, r, w, h, mass, density: mass / area, cost: Math.round(base.cost * scale) };
  }

  function jointParam(joint, key, fallback) {
    return bounded(joint.params?.[key], jointParameters[joint.type][key], fallback);
  }

  function closestPartPoint(point, part, pose = part) {
    const { w, h, r } = partSpec(part);
    const dx = point.x - pose.x;
    const dy = point.y - pose.y;
    if (r) {
      const distance = Math.hypot(dx, dy);
      return distance <= r ? point : { x: pose.x + dx * r / distance, y: pose.y + dy * r / distance };
    }
    const sin = Math.sin(pose.angle || 0);
    const cos = Math.cos(pose.angle || 0);
    const x = dx * cos + dy * sin;
    const y = -dx * sin + dy * cos;
    if (Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2) return point;
    const u = Math.max(-w / 2, Math.min(w / 2, x));
    const v = Math.max(-h / 2, Math.min(h / 2, y));
    return { x: pose.x + u * cos - v * sin, y: pose.y + u * sin + v * cos };
  }

  Object.assign(S, { catalog, jointCatalog, partParameters, jointParameters, partSpec, jointParam, closestPartPoint });
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
