(function (S) {
  'use strict';

  function emit(name, payload) {
    S.emit?.(name, payload);
  }

  function createPhysics(mission, design, options = {}) {
    const engine = globalThis.planck ?? S.rigidBodyEngine;
    const { Vec2 } = engine;
    const world = new engine.World({ gravity: Vec2(0, options.gravity ?? -10), allowSleep: true });
    const ground = S.createTerrain(engine, world, mission.terrain ?? []);
    const bodies = new Map();
    const joints = new Map();
    const drive = new Map();
    const activeParts = new Map();
    const spentImpulsePacks = new Set();
    const broken = [];
    let elapsed = 0;
    let impactAfter = 0;
    let drag = null;

    function addPart(part) {
      if (part.id === 'ground' || bodies.has(part.id)) return null;
      const body = S.createPartBody(engine, world, part);
      if (!body) return null;
      bodies.set(part.id, body);
      if (part.type === 'balloon' || part.type === 'thruster' || part.type === 'charge') activeParts.set(part.id, body);
      return body;
    }

    function addJoint(data) {
      if (joints.has(data.id)) return null;
      const bodyA = data.a === 'ground' ? ground : bodies.get(data.a);
      const bodyB = data.b === 'ground' ? ground : bodies.get(data.b);
      if (!bodyA || !bodyB || bodyA === bodyB || (!bodyA.isDynamic() && !bodyB.isDynamic())) return null;
      const constraint = S.buildConstraint(engine, data, bodyA, bodyB);
      if (!constraint) return null;
      const joint = world.createJoint(constraint);
      const entry = { joint, data, load: 0, drive: null, overloadTime: 0, strength: S.jointStrength(data, bodyA, bodyB) };
      joints.set(data.id, entry);
      return entry;
    }

    function removeJoint(id) {
      const entry = joints.get(id);
      if (!entry) return false;
      world.destroyJoint(entry.joint);
      joints.delete(id);
      return true;
    }

    function removePart(id) {
      const body = bodies.get(id);
      if (!body) return false;
      if (drag?.id === id) endDrag();
      for (const { data } of joints.values()) {
        if (data.a === id || data.b === id) removeJoint(data.id);
      }
      world.destroyBody(body);
      bodies.delete(id);
      activeParts.delete(id);
      spentImpulsePacks.delete(id);
      drive.delete(id);
      return true;
    }

    function startDrag(id, point) {
      endDrag();
      const body = bodies.get(id);
      if (!body?.isDynamic()) return false;
      const target = Vec2(point.x, point.y);
      drag = { id, joint: world.createJoint(new engine.MouseJoint({
        bodyA: ground, bodyB: body, target, maxForce: Math.min(6500, body.getMass() * 135), frequencyHz: 5, dampingRatio: 0.82,
      })) };
      body.setAwake(true);
      return true;
    }

    function moveDrag(point) {
      if (drag) drag.joint.setTarget(Vec2(point.x, point.y));
    }

    function endDrag() {
      if (!drag) return;
      world.destroyJoint(drag.joint);
      drag = null;
    }

    function readImpact(contact, impulse) {
      if (elapsed < impactAfter) return;
      const magnitude = Math.max(0, ...impulse.normalImpulses);
      if (magnitude < 3.8) return;
      const point = contact.getWorldManifold(null)?.points[0];
      if (!point) return;
      const part = contact.getFixtureB().getBody().getUserData();
      const surface = contact.getFixtureA().getBody().getUserData();
      impactAfter = elapsed + 0.1;
      emit('impact', { x: point.x, y: point.y, impulse: magnitude, material: S.catalog[part?.type]?.material ?? S.catalog[surface?.type]?.material ?? 'rock' });
    }

    function impulsePulse(origin) {
      const radius = 3.4;
      for (const body of bodies.values()) {
        if (!body.isDynamic()) continue;
        const point = body.getWorldCenter();
        const dx = point.x - origin.x;
        const dy = point.y - origin.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 0.05 || distance >= radius) continue;
        const magnitude = 34 * (1 - distance / radius);
        body.applyLinearImpulse(Vec2(magnitude * dx / distance, magnitude * dy / distance), point, true);
      }
      emit('charge:fired', { x: origin.x, y: origin.y, radius });
    }

    function activateParts(controls) {
      for (const [id, body] of activeParts) {
        if (!body.isDynamic()) continue;
        const part = body.getUserData();
        const input = S.controlValue(controls, part);
        if (part.type === 'charge') {
          const triggered = part.group ? input > 0 : controls.trigger;
          if (triggered && !spentImpulsePacks.has(id)) {
            spentImpulsePacks.add(id);
            impulsePulse(body.getWorldCenter());
          }
          continue;
        }
        if (part.type === 'balloon') {
          const force = part.params?.lift ?? 24;
          body.applyForceToCenter(Vec2(0, Math.max(1, Math.min(250, Number(force) || 24))), true);
          continue;
        }
        drive.set(id, input);
        if (!input) continue;
        const thrust = Math.max(1, Math.min(300, Number(part.params?.thrust) || 85));
        body.applyForceToCenter(body.getWorldVector(Vec2(0, thrust * input)), true);
      }
    }

    function step(dt, controls = {}) {
      elapsed += dt;
      activateParts(controls);
      for (const entry of joints.values()) S.driveConstraint(entry, controls);
      world.step(dt, 10, 8);
      for (const [id, entry] of joints) {
        const failure = S.measureStress(entry, dt);
        if (!failure) continue;
        removeJoint(id);
        broken.push(failure);
        emit('joint:broken', failure);
      }
    }

    function setGravity(gravity) {
      if (!Number.isFinite(gravity)) return;
      world.setGravity(Vec2(0, Math.max(-40, Math.min(40, gravity))));
      for (const body of bodies.values()) body.setAwake(true);
    }

    for (const part of [...(mission.props ?? []), ...(design.parts ?? [])]) addPart(part);
    for (const joint of [...(mission.propJoints ?? []), ...(design.joints ?? [])]) addJoint(joint);
    world.on('post-solve', readImpact);
    return { world, bodies, joints, broken, drive, step, setGravity, addPart, removePart, addJoint, removeJoint, startDrag, moveDrag, endDrag };
  }

  S.createPhysics = createPhysics;
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
