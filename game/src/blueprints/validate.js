(function (S) {
  'use strict';

  const keys = /^[a-zA-Z0-9_-]{1,64}$/;
  const jointKinds = new Set(S.jointTools.map(tool => tool[0]));
  const groups = new Set(['AD', 'WS', 'QE']);
  const fields = /^[a-zA-Z][a-zA-Z0-9]{0,23}$/;

  function number(value, limit = 1000) {
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > limit) throw new Error('Invalid measurement in blueprint.');
    return value;
  }

  function id(value, used) {
    if (typeof value !== 'string' || !keys.test(value) || value === 'ground' || used.has(value)) throw new Error('Invalid or duplicate blueprint ID.');
    used.add(value);
    return value;
  }

  function params(input) {
    const values = {};
    for (const [field, value] of Object.entries(input ?? {})) {
      if (!fields.test(field) || !Number.isFinite(value)) continue;
      values[field] = number(value, 1e6);
    }
    return values;
  }

  S.validateBlueprint = function (source) {
    if (!source || source.version !== 1 || !Array.isArray(source.parts) || !Array.isArray(source.joints)
      || source.parts.length > 180 || source.joints.length > 360) throw new Error('Expected a version 1 blueprint with up to 180 parts and 360 joints.');
    const name = typeof source.name === 'string' ? source.name.trim().slice(0, 60) : '';
    const partIds = new Set();
    const jointIds = new Set();
    const parts = source.parts.map(part => {
      if (!part || !Object.hasOwn(S.catalog, part.type)) throw new Error('Unknown blueprint part.');
      return { id: id(part.id, partIds), type: part.type, x: number(part.x), y: number(part.y), angle: number(part.angle),
        params: params(part.params), group: groups.has(part.group) ? part.group : null, invert: part.invert === true, locked: false, tag: null };
    });
    const joints = source.joints.map(joint => {
      if (!joint || !jointKinds.has(joint.type) || !partIds.has(joint.a) || !(partIds.has(joint.b) || joint.b === 'ground') || joint.a === joint.b) {
        throw new Error('Blueprint joint connects invalid endpoints.');
      }
      return { id: id(joint.id, jointIds), type: joint.type, a: joint.a, b: joint.b,
        ax: number(joint.ax), ay: number(joint.ay), bx: number(joint.bx), by: number(joint.by),
        params: params(joint.params), group: groups.has(joint.group) ? joint.group : null, invert: joint.invert === true,
        strength: joint.strength == null ? null : Math.max(1, number(joint.strength, 1e6)) };
    });
    const terrain = Array.isArray(source.terrain) ? source.terrain.slice(0, 60).map(segment => {
      if (segment?.kind !== 'box') throw new Error('Blueprint terrain must use terrain blocks.');
      return { kind: 'box', x: number(segment.x), y: number(segment.y), w: Math.max(0.25, number(segment.w, 20)),
        h: Math.max(0.25, number(segment.h, 20)), angle: number(segment.angle || 0) };
    }) : [];
    return { version: 1, name: name || 'Untitled rig', parts, joints, terrain };
  };
})(globalThis.SCRAPLINE);
