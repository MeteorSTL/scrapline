(function (S) {
  'use strict';

  const OVERLOAD_SECONDS = 0.15;

  function jointStrength(data, bodyA, bodyB) {
    if (Number.isFinite(data.strength) && data.strength > 0) return Math.max(1, data.strength);
    const strengthA = S.catalog[bodyA.getUserData()?.type]?.strength ?? Infinity;
    const strengthB = S.catalog[bodyB.getUserData()?.type]?.strength ?? Infinity;
    return Math.min(strengthA, strengthB) * S.jointCatalog[data.type].strength;
  }

  function measureStress(entry, dt) {
    const { joint, data, strength } = entry;
    const force = joint.getReactionForce(1 / dt);
    const reactionTorque = joint.getReactionTorque(1 / dt);
    const motorTorque = data.type === 'motor' && entry.drive !== 0 ? joint.getMotorTorque(1 / dt) : 0;
    const equivalentForce = Math.hypot(force.x, force.y, (reactionTorque + motorTorque) / 0.8);
    entry.load = equivalentForce / strength;
    entry.overloadTime = entry.load > 1 ? entry.overloadTime + dt : 0;
    if (entry.overloadTime + 1e-9 < OVERLOAD_SECONDS) return null;
    const a = joint.getAnchorA();
    const b = joint.getAnchorB();
    return { joint: data, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, load: entry.load };
  }

  Object.assign(S, { jointStrength, measureStress });
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
