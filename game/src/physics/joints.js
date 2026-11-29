(function (S) {
  'use strict';

  const reachJoints = new Set(['spring', 'rope', 'piston']);

  function controlValue(controls, data) {
    const input = data.params?.autorun === true ? 1 : Number(controls[data.group]) || 0;
    return Math.max(-1, Math.min(1, input)) * (data.invert ? -1 : 1);
  }

  function groundAnchor(joint) {
    if (joint.a === 'ground') return { x: joint.ax, y: joint.ay };
    if (joint.b === 'ground') return { x: joint.bx, y: joint.by };
    return null;
  }

  function groundAnchorInZone(joint, zone) {
    const anchor = groundAnchor(joint);
    return !anchor || !zone || anchor.x >= zone.x && anchor.x <= zone.x + zone.w
      && anchor.y >= zone.y && anchor.y <= zone.y + zone.h;
  }

  function directGroundTow(joint, mission, partA, partB) {
    const tag = (joint.a === 'ground' ? partB : partA)?.tag;
    return !mission.sandbox && Boolean(tag) && reachJoints.has(joint.type) && Boolean(groundAnchor(joint)) &&
      mission.goals?.some(goal => goal.kind !== 'demolish' && (goal.tag === tag || goal.cargoTag === tag));
  }

  function buildConstraint(engine, data, bodyA, bodyB) {
    const { Vec2 } = engine;
    const a = Vec2(data.ax, data.ay);
    const b = Vec2(data.bx ?? data.ax, data.by ?? data.ay);
    const distance = Math.max(0.12, Math.hypot(b.x - a.x, b.y - a.y));
    const opts = {
      bodyA,
      bodyB,
      localAnchorA: bodyA.getLocalPoint(a),
      localAnchorB: bodyB.getLocalPoint(b),
      // The virtual ground body owns every terrain fixture, including distant walls, so moving joints keep terrain
      // contact. A weld into the ground cannot move: its contact with the rock it is bolted to only fights the weld,
      // so while the weld holds the part skips terrain contact (known limit: also the far rock; contact returns once
      // the weld breaks). Contracts and demos are balanced on this rule.
      collideConnected: data.type !== 'weld' && (data.a === 'ground' || data.b === 'ground'),
    };
    const param = (key, fallback) => S.jointParam(data, key, fallback);
    switch (data.type) {
      case 'weld':
        return new engine.WeldJoint(opts);
      case 'hinge':
      case 'motor':
        return new engine.RevoluteJoint({ ...opts, enableMotor: false, maxMotorTorque: data.type === 'motor' ? param('torque') : 0 });
      case 'spring':
        return new engine.DistanceJoint({ ...opts, length: param('length', distance), frequencyHz: param('stiffness'), dampingRatio: param('damping') });
      case 'rope':
        return new engine.RopeJoint({ ...opts, maxLength: param('length', distance) });
      case 'piston': {
        const stroke = param('stroke');
        const lower = data.params?.oneWay === true ? 0 : -stroke / 2;
        const upper = data.params?.oneWay === true ? stroke : stroke / 2;
        const motor = {
          enableMotor: data.params?.passive !== true,
          motorSpeed: 0,
          maxMotorForce: param('force'),
        };
        const guided = Number.isFinite(data.params?.axisAngle);
        if (!guided && engine.ActuatorJoint) {
          const length = Math.hypot(b.x - a.x, b.y - a.y);
          return new engine.ActuatorJoint({
            ...opts, ...motor, restLength: length,
            minLength: Math.max(0, length + lower), maxLength: length + upper,
          });
        }
        const angle = guided ? data.params.axisAngle : distance > 0.12 ? Math.atan2(b.y - a.y, b.x - a.x) : bodyA.getAngle();
        return new engine.PrismaticJoint({
          ...opts, ...motor,
          localAxisA: bodyA.getLocalVector(Vec2(Math.cos(angle), Math.sin(angle))),
          enableLimit: true,
          lowerTranslation: lower,
          upperTranslation: upper,
        });
      }
      default:
        return null;
    }
  }

  function driveConstraint(entry, controls) {
    const { joint, data } = entry;
    if (data.type !== 'motor' && data.type !== 'piston') return;
    const drive = controlValue(controls, data);
    if (entry.drive === drive) return;
    entry.drive = drive;
    if (data.type === 'motor') joint.enableMotor(drive !== 0 || data.params?.brake === true);
    joint.setMotorSpeed(S.jointParam(data, 'speed') * drive);
  }

  Object.assign(S, { controlValue, groundAnchor, groundAnchorInZone, directGroundTow, buildConstraint, driveConstraint });
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
