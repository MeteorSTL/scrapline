(function (S) {
  'use strict';

  const OVERLOAD_SECONDS = 0.15;

  // A joint anchored into terrain is bolted into bedrock rather than into another salvaged part, so it holds this
  // many times the part's own rating. Without it a single ground weld could barely carry one cantilevered beam.
  const BEDROCK_FACTOR = 2.5;

  function materialJointStrength(type, partA, partB) {
    const strengthA = S.catalog[partA?.type]?.strength ?? Infinity;
    const strengthB = S.catalog[partB?.type]?.strength ?? Infinity;
    const bedrock = !S.catalog[partA?.type] || !S.catalog[partB?.type] ? BEDROCK_FACTOR : 1;
    return Number((Math.min(strengthA, strengthB) * S.jointCatalog[type].strength * bedrock).toFixed(2));
  }

  function jointStrength(data, bodyA, bodyB, allowReinforcement = true) {
    const material = materialJointStrength(data.type, bodyA.getUserData(), bodyB.getUserData());
    if (!Number.isFinite(data.strength) || data.strength <= 0) return material;
    const custom = Math.max(1, data.strength);
    return allowReinforcement ? custom : Math.min(custom, material);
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

  Object.assign(S, { materialJointStrength, jointStrength, measureStress });
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
