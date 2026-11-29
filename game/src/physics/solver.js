(function (S) {
  'use strict';

  const { vec, add, sub, mul, dot, cross, magnitude, rotate, clamp } = S.bodyMath;
  const { Contact, collisionShape, collision } = S.rigidContacts;
  // Fast bodies use four substeps at 60 Hz. This keeps linear travel per substep at or below 0.075 m.
  const maxBodySpeed = 18;

  function polygonMass(vertices, density) {
    let area = 0;
    let inertia = 0;
    vertices.forEach((a, i) => {
      const b = vertices[(i + 1) % vertices.length];
      const edge = cross(a, b);
      area += edge / 2;
      inertia += edge * (dot(a, a) + dot(a, b) + dot(b, b)) / 12;
    });
    return { mass: Math.abs(area) * density, inertia: Math.abs(inertia) * density };
  }

  const circle = radius => ({ radius });
  const polygon = vertices => ({ vertices });

  function box(hw, hh, center = vec(), angle = 0) {
    const corners = [vec(-hw, -hh), vec(hw, -hh), vec(hw, hh), vec(-hw, hh)];
    return polygon(corners.map(point => add(center, rotate(point, angle))));
  }

  class Fixture {
    constructor(body, shape, options) {
      this.body = body;
      this.shape = shape;
      this.friction = options.friction ?? 0.5;
      this.restitution = options.restitution ?? 0;
    }

    getBody() { return this.body; }
  }

  class Body {
    constructor(id, options) {
      this.id = id;
      this.options = options;
      this.position = options.position ?? vec();
      this.angle = options.angle ?? 0;
      this.velocity = vec();
      this.spin = 0;
      this.force = vec();
      this.fixtures = [];
      this.mass = 0;
      this.inertia = 0;
      this.invMass = 0;
      this.invInertia = 0;
    }

    isDynamic() { return this.options.type === 'dynamic'; }
    getUserData() { return this.options.userData; }
    getPosition() { return this.position; }
    getWorldCenter() { return this.position; }
    getAngle() { return this.angle; }
    getMass() { return this.mass; }
    getLinearVelocity() { return this.velocity; }
    getAngularVelocity() { return this.spin; }
    getWorldVector(local) { return rotate(local, this.angle); }
    getLocalVector(world) { return rotate(world, -this.angle); }
    getWorldPoint(local) { return add(this.position, this.getWorldVector(local)); }
    getLocalPoint(world) { return this.getLocalVector(sub(world, this.position)); }
    setAwake() { /* Bodies currently integrate on all active simulation ticks. */ }

    createFixture(shape, options = {}) {
      const fixture = new Fixture(this, shape, options);
      this.fixtures.push(fixture);
      if (!this.isDynamic()) return fixture;
      const density = options.density ?? 1;
      if (shape.radius) {
        const mass = Math.PI * shape.radius ** 2 * density;
        this.mass += mass;
        this.inertia += 0.5 * mass * shape.radius ** 2;
      } else {
        const { mass, inertia } = polygonMass(shape.vertices, density);
        this.mass += mass;
        this.inertia += inertia;
      }
      this.invMass = 1 / (this.mass || 1);
      this.invInertia = 1 / (this.inertia || 1);
      return fixture;
    }

    applyForceToCenter(force) { this.force = add(this.force, force); }

    applyLinearImpulse(impulse, point) {
      this.velocity = add(this.velocity, mul(impulse, this.invMass));
      this.spin += cross(sub(point, this.position), impulse) * this.invInertia;
    }

    integrateForces(gravity, dt) {
      const acceleration = add(gravity, mul(this.force, this.invMass));
      this.velocity = mul(add(this.velocity, mul(acceleration, dt)), 1 / (1 + dt * (this.options.linearDamping ?? 0)));
      this.spin /= 1 + dt * (this.options.angularDamping ?? 0);
    }

    limitSpeed() {
      const speed = magnitude(this.velocity);
      if (speed > maxBodySpeed) this.velocity = mul(this.velocity, maxBodySpeed / speed);
      this.spin = clamp(this.spin, -45, 45);
    }

    integratePose(dt) {
      this.limitSpeed();
      this.position = add(this.position, mul(this.velocity, dt));
      this.angle += this.spin * dt;
    }
  }

  class World {
    constructor(options) {
      this.gravity = options.gravity;
      this.bodies = new Set();
      this.constraints = new Set();
      this.listeners = new Map();
      this.nextId = 1;
    }

    setGravity(gravity) { this.gravity = gravity; }

    createBody(options) {
      const body = new Body(this.nextId++, options);
      this.bodies.add(body);
      return body;
    }

    destroyBody(body) {
      this.bodies.delete(body);
      for (const joint of this.constraints) {
        if (joint.bodyA === body || joint.bodyB === body) this.constraints.delete(joint);
      }
    }

    createJoint(joint) {
      this.constraints.add(joint);
      return joint;
    }

    destroyJoint(joint) { this.constraints.delete(joint); }

    on(name, handler) {
      if (!this.listeners.has(name)) this.listeners.set(name, new Set());
      this.listeners.get(name).add(handler);
    }

    // Fixture pairs that already overlap when the simulation starts and that `sameAssembly` says are held together
    // (one jointed structure, or a part welded into the terrain) stop colliding: a brace laid across a neighbouring
    // deck plate, or a beam bolted into rock, would otherwise fight its own welds from the first step. Only those
    // exact fixtures are excused, and only until they separate: gatherContacts drops a pair once it no longer
    // overlaps, so pieces that break apart and fall back together collide again.
    ignoreStartingOverlaps(sameAssembly) {
      this.ignoredFixtures = new Map();
      const shapes = [];
      for (const body of this.bodies) {
        for (const fixture of body.fixtures) shapes.push({ fixture, body, geometry: collisionShape(fixture) });
      }
      for (let i = 0; i < shapes.length; i++) {
        for (let j = i + 1; j < shapes.length; j++) {
          const a = shapes[i];
          const b = shapes[j];
          if (a.body === b.body || (!a.body.invMass && !b.body.invMass) || !sameAssembly(a.body, b.body)) continue;
          if (collision(a.geometry, b.geometry)) this.setFixturePairIgnored(a.fixture, b.fixture, true);
        }
      }
    }

    setFixturePairIgnored(a, b, ignored) {
      for (const [x, y] of [[a, b], [b, a]]) {
        if (ignored) {
          if (!this.ignoredFixtures.has(x)) this.ignoredFixtures.set(x, new Set());
          this.ignoredFixtures.get(x).add(y);
        } else {
          const partners = this.ignoredFixtures.get(x);
          partners?.delete(y);
          if (!partners?.size) this.ignoredFixtures.delete(x);
        }
      }
    }

    forgetSeparatedFixtures(shapes) {
      if (!this.ignoredFixtures?.size) return;
      const geometry = new Map(shapes.map(({ fixture, geometry }) => [fixture, geometry]));
      const checked = new Set();
      // Once a pair separates, a later broad-phase pass may never enumerate it at all.
      for (const [fixture, partners] of this.ignoredFixtures) {
        const first = geometry.get(fixture);
        for (const partner of partners) {
          if (checked.has(partner)) continue;
          const second = geometry.get(partner);
          if (!first || !second || !collision(first, second)) this.setFixturePairIgnored(fixture, partner, false);
        }
        checked.add(fixture);
      }
    }

    gatherContacts() {
      const exclusions = new Map();
      for (const joint of this.constraints) {
        if (joint.collideConnected) continue;
        if (!exclusions.has(joint.bodyA)) exclusions.set(joint.bodyA, new Set());
        exclusions.get(joint.bodyA).add(joint.bodyB);
      }
      const shapes = [];
      for (const body of this.bodies) {
        for (const fixture of body.fixtures) shapes.push({ fixture, geometry: collisionShape(fixture) });
      }
      this.forgetSeparatedFixtures(shapes);
      shapes.sort((a, b) => a.geometry.minX - b.geometry.minX);
      const contacts = [];
      for (let i = 0; i < shapes.length; i++) {
        const first = shapes[i];
        const a = first.fixture.body;
        for (let j = i + 1; j < shapes.length; j++) {
          const second = shapes[j];
          if (second.geometry.minX >= first.geometry.maxX) break;
          const b = second.fixture.body;
          if (a === b || (!a.invMass && !b.invMass) || exclusions.get(a)?.has(b) || exclusions.get(b)?.has(a)) continue;
          if (this.ignoredFixtures?.get(first.fixture)?.has(second.fixture)) continue;
          const geometry = collision(first.geometry, second.geometry);
          if (geometry) contacts.push(new Contact(first.fixture, second.fixture, geometry));
        }
      }
      return contacts;
    }

    step(dt, velocityIterations, positionIterations) {
      const dynamic = [...this.bodies].filter(body => body.isDynamic());
      const joints = [...this.constraints];
      const activeSpeed = dynamic.reduce((speed, body) => Math.max(speed, magnitude(body.velocity)), 0);
      const substeps = activeSpeed > 15 ? 4 : 2;
      const interval = dt / substeps;
      for (const joint of joints) joint.beginStep();
      for (let k = 0; k < substeps; k++) {
        for (const body of dynamic) {
          body.integrateForces(this.gravity, interval);
          body.integratePose(interval);
        }
        const contacts = this.gatherContacts();
        for (const joint of joints) joint.prepare(interval);
        for (let i = 0; i < velocityIterations; i++) {
          for (const joint of joints) joint.solveVelocity();
          for (const contact of contacts) contact.solveVelocity();
        }
        for (const body of dynamic) body.limitSpeed();
        for (const joint of joints) joint.finishSubstep();
        for (const contact of contacts) contact.separate();
        for (let i = 0; i < positionIterations; i++) {
          for (const joint of joints) joint.solvePosition();
        }
        for (const handler of this.listeners.get('post-solve') ?? []) {
          for (const contact of contacts) handler(contact, { normalImpulses: contact.rows.map(row => row.normalImpulse) });
        }
      }
      for (const body of dynamic) body.force = vec();
    }
  }

  S.rigidBodyEngine = { Vec2: vec, Circle: circle, Polygon: polygon, Box: box, World, ...S.rigidJoints };
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
