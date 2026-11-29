(function (S) {
  'use strict';

  const keys = /^[a-zA-Z0-9_-]{1,64}$/;
  const jointKinds = new Set(S.jointTools.map(tool => tool[0]));
  const groups = new Set(['AD', 'WS', 'QE']);
  const tags = new Set(['cargo', 'target', 'testcar']);
  const blueprintFields = new Set(['version', 'name', 'parts', 'joints', 'terrain']);
  const partFields = new Set(['id', 'type', 'x', 'y', 'angle', 'params', 'group', 'invert', 'locked', 'tag']);
  const jointFields = new Set(['id', 'type', 'a', 'b', 'ax', 'ay', 'bx', 'by', 'params', 'group', 'invert', 'strength', 'locked']);
  const terrainFields = new Set(['kind', 'x', 'y', 'w', 'h', 'angle']);
  const jointFlags = {
    motor: { autorun: true, brake: true },
    piston: { autorun: true, oneWay: true, passive: true, axisAngle: { min: -1000, max: 1000 } },
  };

  function number(value, label, min = -1000, max = 1000) {
    if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number.`);
    if (value < min || value > max) throw new Error(`${label} must be between ${min} and ${max}.`);
    return value;
  }

  function record(value, label, allowed) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} must be an object.`);
    if (allowed && Object.keys(value).some(key => !allowed.has(key))) throw new Error(`${label} contains an unsupported field.`);
  }

  function options(item, label, strict) {
    if (strict && item.group != null && !groups.has(item.group)) throw new Error(`${label} has an invalid control group.`);
    if (strict && item.invert !== undefined && typeof item.invert !== 'boolean') throw new Error(`${label} invert must be true or false.`);
    if (strict && item.locked !== undefined && typeof item.locked !== 'boolean') throw new Error(`${label} locked must be true or false.`);
    return { group: groups.has(item.group) ? item.group : null, invert: item.invert === true };
  }

  function id(value, used) {
    if (typeof value !== 'string' || !keys.test(value) || value === 'ground' || used.has(value)) throw new Error('Invalid or duplicate blueprint ID.');
    used.add(value);
    return value;
  }

  function params(input, specs, label, strict, legacyShortPlate = false) {
    if (input === undefined || !strict && input === null) return {};
    if (strict) record(input, `${label} parameters`);
    const values = {};
    for (const [field, value] of Object.entries(input)) {
      const spec = Object.hasOwn(specs, field) ? specs[field] : null;
      if (spec === true) {
        if (typeof value === 'boolean') values[field] = value;
        else if (strict) throw new Error(`${label} ${field} must be true or false.`);
      } else if (spec) {
        // The original Dune Runner used 0.47 m plates, physically clamped to 0.6 m.
        if (legacyShortPlate && field === 'length' && value === 0.47) values[field] = spec.min;
        else if (strict) values[field] = number(value, `${label} ${field}`, spec.min, spec.max);
        else if (Number.isFinite(value)) values[field] = Math.max(spec.min, Math.min(spec.max, value));
      } else if (strict) {
        throw new Error(`${label} contains an unsupported parameter.`);
      }
    }
    return values;
  }

  S.validateBlueprint = function (source, { strict = false } = {}) {
    if (strict) record(source, 'Blueprint', blueprintFields);
    if (!source || source.version !== 1 || !Array.isArray(source.parts) || !Array.isArray(source.joints)
      || source.parts.length > 180 || source.joints.length > 360) throw new Error('Expected a version 1 blueprint with up to 180 parts and 360 joints.');
    if (strict && source.name !== undefined && typeof source.name !== 'string') throw new Error('Blueprint name must be text.');
    const name = typeof source.name === 'string' ? source.name.trim().slice(0, 60) : '';
    const partIds = new Set();
    const jointIds = new Set();
    const parts = source.parts.map((part, index) => {
      const label = `Part ${index + 1}`;
      if (strict) record(part, label, partFields);
      if (!part || typeof part.type !== 'string' || !Object.hasOwn(S.catalog, part.type)) throw new Error(`${label} has an unknown part type.`);
      if (strict && part.tag != null && !tags.has(part.tag)) throw new Error(`${label} has an invalid tag.`);
      return { id: id(part.id, partIds), type: part.type,
        x: number(part.x, `${label} x`), y: number(part.y, `${label} y`), angle: number(part.angle, `${label} angle`),
        params: params(part.params, S.partParameters[part.type], label, strict, part.type === 'plate'),
        ...options(part, label, strict), locked: false, tag: null };
    });
    const joints = source.joints.map((joint, index) => {
      const label = `Joint ${index + 1}`;
      if (strict) record(joint, label, jointFields);
      if (!joint || !jointKinds.has(joint.type) || !partIds.has(joint.a) || !(partIds.has(joint.b) || joint.b === 'ground') || joint.a === joint.b) {
        throw new Error(`${label} has an unknown type or invalid endpoints.`);
      }
      const specs = { ...S.jointParameters[joint.type], ...jointFlags[joint.type] };
      const strength = joint.strength == null ? null : strict ? number(joint.strength, `${label} load limit`, 1, 10000)
        : Math.max(1, number(joint.strength, `${label} load limit`, -1e6, 1e6));
      return { id: id(joint.id, jointIds), type: joint.type, a: joint.a, b: joint.b,
        ax: number(joint.ax, `${label} ax`), ay: number(joint.ay, `${label} ay`),
        bx: number(joint.bx, `${label} bx`), by: number(joint.by, `${label} by`),
        params: params(joint.params, specs, label, strict), ...options(joint, label, strict), strength };
    });
    if (strict && source.terrain !== undefined && (!Array.isArray(source.terrain) || source.terrain.length > 60)) {
      throw new Error('Blueprint terrain must contain up to 60 blocks.');
    }
    const terrain = Array.isArray(source.terrain) ? source.terrain.slice(0, 60).map((segment, index) => {
      const label = `Terrain block ${index + 1}`;
      if (strict) record(segment, label, terrainFields);
      if (segment?.kind !== 'box') throw new Error(`${label} must use the box shape.`);
      const dimension = key => Math.max(0.25, number(segment[key], `${label} ${key}`, strict ? 0.25 : -20, 20));
      return { kind: 'box', x: number(segment.x, `${label} x`), y: number(segment.y, `${label} y`),
        w: dimension('w'), h: dimension('h'), angle: number(segment.angle ?? 0, `${label} angle`) };
    }) : [];
    return { version: 1, name: name || 'Untitled rig', parts, joints, terrain };
  };
})(globalThis.SCRAPLINE);
