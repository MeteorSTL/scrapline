(function (S) {
  'use strict';

  const { vec, add, sub, mul, dot, cross, perpendicular, magnitude, unit, clamp, pointVelocity, inverseMass, applyPairImpulse } = S.bodyMath;
  const horizontal = vec(1, 0);
  const vertical = vec(0, 1);

  class Constraint {
    constructor(options, kind) {
      const { enableMotor, ...geometry } = options;
      Object.assign(this, geometry);
      this.kind = kind;
      this.referenceAngle = this.bodyB.angle - this.bodyA.angle;
      this.motor = enableMotor === true;
      this.motorSpeed = options.motorSpeed ?? 0;
      this.reaction = vec();
      this.reactionTorque = 0;
      this.motorTorque = 0;
    }

    getAnchorA() { return this.kind === 'mouse' ? this.target : this.bodyA.getWorldPoint(this.localAnchorA); }
    getAnchorB() { return this.bodyB.getWorldPoint(this.localAnchorB); }
    getReactionForce(invDt) { return mul(this.reaction, invDt); }
    getReactionTorque(invDt) { return this.reactionTorque * invDt; }
    getMotorTorque(invDt) { return this.motorTorque * invDt; }
    enableMotor(value) { this.motor = value; }
    setMotorSpeed(value) { this.motorSpeed = value; }
    setTarget(value) { this.target = value; }

    beginStep() {
      this.reaction = vec();
      this.reactionTorque = 0;
      this.motorTorque = 0;
    }

    linear(axis, rA, rB, error, params = {}) {
      const { dt, bodyA, bodyB } = this;
      const k = inverseMass(bodyA, bodyB, rA, rB, axis);
      if (k < 1e-9) return null;
      const row = { axis, rA, rB, k, impulse: 0, gamma: 0, bias: clamp(0.22 * error / dt, -8, 8), min: -Infinity, max: Infinity, ...params };
      if (row.frequency) {
        const omega = 2 * Math.PI * row.frequency;
        const stiffness = omega * omega / k;
        const damping = 2 * omega * row.damping / k;
        row.gamma = 1 / (dt * (damping + dt * stiffness));
        row.bias = clamp(error * dt * stiffness * row.gamma, -15, 15);
      }
      return row;
    }

    angular(error, params = {}) {
      const k = this.bodyA.invInertia + this.bodyB.invInertia;
      return { k, impulse: 0, gamma: 0, bias: clamp(0.22 * error / this.dt, -8, 8), min: -Infinity, max: Infinity, ...params };
    }

    prepare(dt) {
      this.dt = dt;
      const a = this.getAnchorA();
      const b = this.getAnchorB();
      const d = sub(b, a);
      const rA = sub(a, this.bodyA.position);
      const rB = sub(b, this.bodyB.position);
      const length = magnitude(d);
      const axis = length > 1e-8 ? unit(d) : this.bodyA.getWorldVector(horizontal);
      const angleError = Math.atan2(Math.sin(this.bodyB.angle - this.bodyA.angle - this.referenceAngle), Math.cos(this.bodyB.angle - this.bodyA.angle - this.referenceAngle));
      const rows = [];
      switch (this.kind) {
        case 'weld':
          rows.push(this.angular(angleError));
          // Fall through to constrain the shared pivot too.
        case 'revolute':
          rows.push(this.linear(horizontal, rA, rB, d.x), this.linear(vertical, rA, rB, d.y));
          if (this.kind === 'revolute' && this.motor) {
            const limit = this.maxMotorTorque * dt;
            rows.push(this.angular(0, { bias: -this.motorSpeed, min: -limit, max: limit, motor: true }));
          }
          break;
        case 'distance':
          rows.push(this.linear(axis, rA, rB, length - this.length, { frequency: this.frequencyHz, damping: this.dampingRatio }));
          break;
        case 'rope':
          rows.push(this.linear(axis, rA, rB, length - this.maxLength, { max: 0, bias: length < this.maxLength ? (length - this.maxLength) / dt : Math.min(8, 0.25 * (length - this.maxLength) / dt) }));
          break;
        case 'actuator': {
          // A hydraulic cylinder can turn at both pins. It only drives the distance between them.
          if (length < this.minLength) rows.push(this.linear(axis, rA, rB, length - this.minLength, { min: 0 }));
          else if (length > this.maxLength) rows.push(this.linear(axis, rA, rB, length - this.maxLength, { max: 0 }));
          else if (this.motor) {
            const limit = this.maxMotorForce * dt;
            const requested = this.motorSpeed || clamp(.16 * (this.restLength - length) / dt, -1, 1);
            const speed = clamp(requested, (this.minLength - length) / dt, (this.maxLength - length) / dt);
            rows.push(this.linear(axis, rA, rB, 0, { bias: -speed, min: -limit, max: limit }));
          }
          break;
        }
        case 'prismatic': {
          const slide = this.bodyA.getWorldVector(this.localAxisA);
          const normal = perpendicular(slide);
          const projected = dot(d, slide);
          const slideArm = add(rA, d);
          rows.push(this.angular(angleError), this.linear(normal, slideArm, rB, dot(d, normal)));
          const limit = this.maxMotorForce * dt;
          if (this.motor) rows.push(this.linear(slide, slideArm, rB, 0, { bias: -this.motorSpeed, min: -limit, max: limit }));
          if (projected < this.lowerTranslation) rows.push(this.linear(slide, slideArm, rB, projected - this.lowerTranslation, { min: 0 }));
          if (projected > this.upperTranslation) rows.push(this.linear(slide, slideArm, rB, projected - this.upperTranslation, { max: 0 }));
          break;
        }
        case 'mouse': {
          const limit = this.maxForce * dt / Math.SQRT2;
          const soft = { frequency: this.frequencyHz, damping: this.dampingRatio, min: -limit, max: limit };
          rows.push(this.linear(horizontal, rA, rB, d.x, soft), this.linear(vertical, rA, rB, d.y, soft));
          break;
        }
      }
      this.rows = rows.filter(row => row && row.k > 1e-9);
    }

    solveVelocity() {
      const { bodyA: a, bodyB: b } = this;
      for (const row of this.rows) {
        const { axis, rA, rB } = row;
        const speed = axis ? dot(sub(pointVelocity(b, rB), pointVelocity(a, rA)), axis) : b.spin - a.spin;
        const delta = -(speed + row.bias + row.gamma * row.impulse) / (row.k + row.gamma);
        const next = clamp(row.impulse + delta, row.min, row.max);
        const impulse = next - row.impulse;
        row.impulse = next;
        if (axis) applyPairImpulse(a, b, rA, rB, mul(axis, impulse));
        else {
          a.spin -= impulse * a.invInertia;
          b.spin += impulse * b.invInertia;
        }
      }
    }

    finishSubstep() {
      for (const row of this.rows) {
        if (row.axis) this.reaction = add(this.reaction, mul(row.axis, row.impulse));
        else if (row.motor) this.motorTorque += row.impulse;
        else this.reactionTorque += row.impulse;
      }
    }

    correctAnchor(axis, rA, rB, error) {
      const { bodyA: a, bodyB: b } = this;
      const k = inverseMass(a, b, rA, rB, axis);
      if (k < 1e-9 || Math.abs(error) < 0.003) return;
      const impulse = mul(axis, clamp(-error * 0.33, -0.1, 0.1) / k);
      a.position = sub(a.position, mul(impulse, a.invMass));
      a.angle -= a.invInertia * cross(rA, impulse);
      b.position = add(b.position, mul(impulse, b.invMass));
      b.angle += b.invInertia * cross(rB, impulse);
    }

    solvePosition() {
      if (this.kind === 'distance' || this.kind === 'mouse') return;
      const { bodyA: a, bodyB: b } = this;
      const pivotA = this.getAnchorA();
      const pivotB = this.getAnchorB();
      const d = sub(pivotB, pivotA);
      const rA = sub(pivotA, a.position);
      const rB = sub(pivotB, b.position);
      if (this.kind === 'rope') {
        const length = magnitude(d);
        if (length > this.maxLength) this.correctAnchor(unit(d), rA, rB, length - this.maxLength);
        return;
      }
      if (this.kind === 'actuator') {
        const length = magnitude(d);
        const error = length - clamp(length, this.minLength, this.maxLength);
        if (Math.abs(error) >= .003) {
          const axis = length > 1e-8 ? unit(d) : a.getWorldVector(horizontal);
          this.correctAnchor(axis, rA, rB, error);
        }
        return;
      }
      if (this.kind === 'weld' || this.kind === 'prismatic') {
        const k = a.invInertia + b.invInertia;
        const angle = b.angle - a.angle - this.referenceAngle;
        const impulse = clamp(-Math.atan2(Math.sin(angle), Math.cos(angle)) * 0.29, -0.12, 0.12) / (k || 1);
        a.angle -= a.invInertia * impulse;
        b.angle += b.invInertia * impulse;
      }
      if (this.kind === 'prismatic') {
        const slide = a.getWorldVector(this.localAxisA);
        const normal = perpendicular(slide);
        const along = dot(d, slide);
        this.correctAnchor(normal, add(rA, d), rB, dot(d, normal));
        this.correctAnchor(slide, add(rA, d), rB, along - clamp(along, this.lowerTranslation, this.upperTranslation));
        return;
      }
      this.correctAnchor(horizontal, rA, rB, d.x);
      this.correctAnchor(vertical, rA, rB, d.y);
    }
  }

  class WeldJoint extends Constraint { constructor(options) { super(options, 'weld'); } }
  class RevoluteJoint extends Constraint { constructor(options) { super(options, 'revolute'); } }
  class DistanceJoint extends Constraint { constructor(options) { super(options, 'distance'); } }
  class RopeJoint extends Constraint { constructor(options) { super(options, 'rope'); } }
  class ActuatorJoint extends Constraint {
    constructor(options) { super(options, 'actuator'); }
    setMotorSpeed(speed) {
      if (!speed && this.motorSpeed) {
        const length = magnitude(sub(this.getAnchorB(), this.getAnchorA()));
        this.restLength = clamp(length, this.minLength, this.maxLength);
      }
      super.setMotorSpeed(speed);
    }
  }
  class PrismaticJoint extends Constraint { constructor(options) { super(options, 'prismatic'); } }
  class MouseJoint extends Constraint {
    constructor(options) {
      super({ ...options, localAnchorB: options.bodyB.getLocalPoint(options.target), collideConnected: true }, 'mouse');
    }
  }

  S.rigidJoints = { WeldJoint, RevoluteJoint, DistanceJoint, RopeJoint, ActuatorJoint, PrismaticJoint, MouseJoint };
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
