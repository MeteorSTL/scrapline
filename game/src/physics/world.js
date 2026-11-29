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
    const activeBlasts = [];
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

    function addJoint(data, supplied = false) {
      if (joints.has(data.id)) return null;
      if (!supplied && !S.groundAnchorInZone(data, mission.buildZone)) return null;
      const bodyA = data.a === 'ground' ? ground : bodies.get(data.a);
      const bodyB = data.b === 'ground' ? ground : bodies.get(data.b);
      if (!bodyA || !bodyB || bodyA === bodyB || (!bodyA.isDynamic() && !bodyB.isDynamic())) return null;
      if (!supplied && S.directGroundTow(data, mission, bodyA.getUserData(), bodyB.getUserData())) return null;
      const constraint = S.buildConstraint(engine, data, bodyA, bodyB);
      if (!constraint) return null;
      const joint = world.createJoint(constraint);
      const allowReinforcement = supplied || mission.sandbox === true || !mission.goals?.length;
      const entry = { joint, data, load: 0, drive: null, overloadTime: 0, strength: S.jointStrength(data, bodyA, bodyB, allowReinforcement) };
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

    function applyBlastWave(origin, source, radius, impulseMagnitude, excludeSet) {
      for (const body of bodies.values()) {
        if (body === source || !body.isDynamic()) continue;
        if (excludeSet && excludeSet.has(body)) continue;
        const center = body.getWorldCenter();
        const point = S.closestPartPoint(origin, body.getUserData(), { ...center, angle: body.getAngle() });
        let dx = point.x - origin.x;
        let dy = point.y - origin.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= radius) continue;
        if (distance < 1e-7) {
          dx = center.x - origin.x;
          dy = center.y - origin.y;
          if (Math.hypot(dx, dy) < 1e-7) dy = 1;
        }
        const falloff = 1 - distance / radius;
        const dirLen = Math.hypot(dx, dy);
        const mag = impulseMagnitude * falloff / dirLen;
        body.applyLinearImpulse(Vec2(mag * dx, mag * dy), Vec2(point.x, point.y), true);
      }
    }

    function detonateCharges(batch) {
      const radius = 5.4;
      // Snapshot every detonating pack's position before applying any blast force
      // so simultaneous charges never knock each other away or cancel out.
      const batchBodies = new Set(batch.map(item => item.body));
      const snapshots = batch.map(({ body }) => {
        const c = body.getWorldCenter();
        return { body, x: c.x, y: c.y };
      });
      for (const snap of snapshots) {
        applyBlastWave({ x: snap.x, y: snap.y }, snap.body, radius, 96, batchBodies);
        activeBlasts.push({
          x: snap.x, y: snap.y, source: snap.body, excludeSet: batchBodies,
          radius, peakForce: 340, life: 0.25, maxLife: 0.25,
        });
        emit('charge:fired', { x: snap.x, y: snap.y, radius });
      }
    }

    function stepActiveBlasts(dt) {
      for (let i = activeBlasts.length - 1; i >= 0; i--) {
        const b = activeBlasts[i];
        const strength = b.peakForce * (0.35 + 0.65 * (b.life / b.maxLife)) * dt;
        applyBlastWave({ x: b.x, y: b.y }, b.source, b.radius, strength, b.excludeSet);
        b.life -= dt;
        if (b.life <= 0) activeBlasts.splice(i, 1);
      }
    }

    function activateParts(controls) {
      const firingCharges = [];
      for (const [id, body] of activeParts) {
        if (!body.isDynamic()) continue;
        const part = body.getUserData();
        const input = S.controlValue(controls, part);
        if (part.type === 'charge') {
          const triggered = !part.group || input !== 0;
          if (triggered && !spentImpulsePacks.has(id)) {
            spentImpulsePacks.add(id);
            firingCharges.push({ id, body });
          }
          continue;
        }
        if (part.type === 'balloon') {
          const force = Math.max(1, Math.min(250, Number(part.params?.lift) || 24));
          const fraction = Math.max(0, Math.min(1, (22 - body.getPosition().y) / 8));
          // Bleed off upward momentum in the ceiling band so a light bag cannot coast far past it.
          const airResistance = 8 * (1 - fraction) * Math.max(0, body.getLinearVelocity().y) * body.getMass();
          body.applyForceToCenter(Vec2(0, force * fraction - airResistance), true);
          continue;
        }
        drive.set(id, input);
        if (!input) continue;
        const thrust = Math.max(1, Math.min(300, Number(part.params?.thrust) || 85));
        body.applyForceToCenter(body.getWorldVector(Vec2(0, thrust * input)), true);
      }
      if (firingCharges.length) detonateCharges(firingCharges);
    }

    function step(dt, controls = {}) {
      elapsed += dt;
      activateParts(controls);
      stepActiveBlasts(dt);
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

    // Groups the bodies joined to each other (terrain links excluded) and lets the solver drop contacts between
    // members of one structure that already overlap at the start, so a built truss does not tear itself apart. A part
    // welded into the terrain likewise ignores only the rock it starts embedded in, never the rest of the map.
    function ignoreOverlapsWithinAssemblies() {
      if (typeof world.ignoreStartingOverlaps !== 'function') return;
      const parent = new Map();
      const find = body => {
        while (parent.get(body) && parent.get(body) !== body) body = parent.get(body);
        return body;
      };
      const weldedToGround = new Set();
      for (const body of bodies.values()) parent.set(body, body);
      for (const { data } of joints.values()) {
        if (data.a === 'ground' || data.b === 'ground') {
          if (data.type === 'weld') weldedToGround.add(bodies.get(data.a === 'ground' ? data.b : data.a));
          continue;
        }
        const a = bodies.get(data.a);
        const b = bodies.get(data.b);
        if (a && b) parent.set(find(a), find(b));
      }
      // Ground-welded parts already skip terrain through their weld (joints.js), so only part pairs are excused here.
      world.ignoreStartingOverlaps((a, b) => a !== ground && b !== ground && find(a) === find(b) && weldedToGround !== null);
    }

    for (const part of [...(mission.props ?? []), ...(design.parts ?? [])]) addPart(part);
    for (const joint of mission.propJoints ?? []) addJoint(joint, true);
    for (const joint of design.joints ?? []) {
      const supplied = mission.starter?.joints.some(original => original.id === joint.id && original.type === joint.type &&
        original.a === joint.a && original.b === joint.b && original.strength === joint.strength);
      addJoint(joint, supplied);
    }
    ignoreOverlapsWithinAssemblies();
    world.on('post-solve', readImpact);
    return { world, bodies, joints, broken, drive, step, setGravity, addPart, removePart, addJoint,
      removeJoint, startDrag, moveDrag, endDrag, isSpent: id => spentImpulsePacks.has(id) };
  }

  S.createPhysics = createPhysics;
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
