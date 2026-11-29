(function (S) {
  'use strict';

  const vec = (x = 0, y = 0) => ({ x, y });
  const add = (a, b) => vec(a.x + b.x, a.y + b.y);
  const sub = (a, b) => vec(a.x - b.x, a.y - b.y);
  const mul = (a, k) => vec(a.x * k, a.y * k);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const perpendicular = a => vec(-a.y, a.x);
  const magnitude = a => Math.hypot(a.x, a.y);
  const unit = a => mul(a, 1 / (magnitude(a) || 1));
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  function rotate(a, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return vec(c * a.x - s * a.y, s * a.x + c * a.y);
  }

  function collisionShape(fixture) {
    const { body, shape } = fixture;
    if (shape.radius) {
      const { x, y } = body.position;
      const r = shape.radius;
      return { center: body.position, radius: r, minX: x - r, maxX: x + r, minY: y - r, maxY: y + r };
    }
    const vertices = shape.vertices.map(v => body.getWorldPoint(v));
    const xs = vertices.map(v => v.x);
    const ys = vertices.map(v => v.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const normals = vertices.map((p, i) => unit(perpendicular(sub(vertices[(i + 1) % vertices.length], p))));
    return { vertices, normals, minX, maxX, minY, maxY };
  }

  function projection(shape, axis) {
    if (shape.radius) {
      const center = dot(shape.center, axis);
      return [center - shape.radius, center + shape.radius];
    }
    const coordinates = shape.vertices.map(vertex => dot(vertex, axis));
    return [Math.min(...coordinates), Math.max(...coordinates)];
  }

  function cornerAxis(circle, polygon) {
    let best = Infinity;
    let closest;
    for (const vertex of polygon.vertices) {
      const delta = sub(vertex, circle.center);
      const distanceSquared = dot(delta, delta);
      if (distanceSquared >= best) continue;
      best = distanceSquared;
      closest = delta;
    }
    return best > 1e-10 ? unit(closest) : null;
  }

  function supportInterval(shape, normal, tangent, farEdge) {
    if (shape.radius) {
      const coordinate = dot(shape.center, tangent);
      return [coordinate, coordinate];
    }
    const support = shape.vertices.filter(vertex => Math.abs(dot(vertex, normal) - farEdge) < 0.012);
    const coordinates = support.map(vertex => dot(vertex, tangent));
    return [Math.min(...coordinates), Math.max(...coordinates)];
  }

  function collision(a, b) {
    if (a.maxX <= b.minX || b.maxX <= a.minX || a.maxY <= b.minY || b.maxY <= a.minY) return null;
    if (a.radius && b.radius) {
      const delta = sub(b.center, a.center);
      const distance = magnitude(delta);
      const depth = a.radius + b.radius - distance;
      if (depth <= 0) return null;
      const normal = distance > 1e-8 ? mul(delta, 1 / distance) : vec(1, 0);
      return { normal, depth, points: [add(a.center, mul(normal, a.radius - depth / 2))] };
    }
    const axes = [...(a.normals ?? []), ...(b.normals ?? [])];
    const radial = a.radius ? cornerAxis(a, b) : b.radius ? cornerAxis(b, a) : null;
    if (radial) axes.push(radial);
    let depth = Infinity;
    let normal;
    for (const axis of axes) {
      if (dot(axis, axis) < 0.5) continue;
      const [loA, hiA] = projection(a, axis);
      const [loB, hiB] = projection(b, axis);
      const forward = hiA - loB;
      const backward = hiB - loA;
      const overlap = Math.min(forward, backward);
      if (overlap <= 0) return null;
      if (overlap >= depth - 1e-7) continue;
      depth = overlap;
      normal = forward <= backward ? axis : mul(axis, -1);
    }
    if (!normal) return null;
    const tangent = perpendicular(normal);
    const [, hiA] = projection(a, normal);
    const [loB] = projection(b, normal);
    const [minA, maxA] = supportInterval(a, normal, tangent, hiA);
    const [minB, maxB] = supportInterval(b, normal, tangent, loB);
    const start = Math.max(minA, minB);
    const end = Math.min(maxA, maxB);
    const middle = (hiA + loB) / 2;
    const coordinates = end - start > 0.05 ? [start, end] : [(start + end) / 2];
    return { normal, depth, points: coordinates.map(t => add(mul(tangent, t), mul(normal, middle))) };
  }

  function pointVelocity(body, r) {
    return add(body.velocity, mul(perpendicular(r), body.spin));
  }

  function inverseMass(a, b, rA, rB, axis) {
    return a.invMass + b.invMass + a.invInertia * cross(rA, axis) ** 2 + b.invInertia * cross(rB, axis) ** 2;
  }

  function applyPairImpulse(a, b, rA, rB, impulse) {
    a.velocity.x -= a.invMass * impulse.x;
    a.velocity.y -= a.invMass * impulse.y;
    a.spin -= a.invInertia * cross(rA, impulse);
    b.velocity.x += b.invMass * impulse.x;
    b.velocity.y += b.invMass * impulse.y;
    b.spin += b.invInertia * cross(rB, impulse);
  }

  class Contact {
    constructor(fixtureA, fixtureB, geometry) {
      this.fixtureA = fixtureA;
      this.fixtureB = fixtureB;
      this.a = fixtureA.body;
      this.b = fixtureB.body;
      this.depth = geometry.depth;
      this.normal = geometry.normal;
      this.tangent = perpendicular(this.normal);
      this.points = geometry.points;
      this.friction = Math.sqrt(fixtureA.friction * fixtureB.friction);
      const restitution = Math.max(fixtureA.restitution, fixtureB.restitution);
      this.rows = this.points.map(p => {
        const rA = sub(p, this.a.position);
        const rB = sub(p, this.b.position);
        const rate = dot(sub(pointVelocity(this.b, rB), pointVelocity(this.a, rA)), this.normal);
        return { rA, rB, normalImpulse: 0, tangentImpulse: 0, bounce: rate < -1.6 ? -restitution * rate : 0 };
      });
    }

    getWorldManifold() { return this; }
    getFixtureA() { return this.fixtureA; }
    getFixtureB() { return this.fixtureB; }

    solveVelocity() {
      const { a, b, normal, tangent, friction } = this;
      for (const row of this.rows) {
        const { rA, rB } = row;
        const rate = sub(pointVelocity(b, rB), pointVelocity(a, rA));
        const normalMass = inverseMass(a, b, rA, rB, normal);
        const impulse = (row.bounce - dot(rate, normal)) / normalMass;
        const nextNormal = Math.max(0, row.normalImpulse + impulse);
        applyPairImpulse(a, b, rA, rB, mul(normal, nextNormal - row.normalImpulse));
        row.normalImpulse = nextNormal;

        const tangentMass = inverseMass(a, b, rA, rB, tangent);
        const slip = dot(sub(pointVelocity(b, rB), pointVelocity(a, rA)), tangent);
        const limit = friction * nextNormal;
        const nextTangent = clamp(row.tangentImpulse - slip / tangentMass, -limit, limit);
        applyPairImpulse(a, b, rA, rB, mul(tangent, nextTangent - row.tangentImpulse));
        row.tangentImpulse = nextTangent;
      }
    }

    separate() {
      const { a, b, normal } = this;
      const depth = Math.max(0, this.depth - 0.006);
      const distance = Math.min(0.25, depth * 0.67) / (a.invMass + b.invMass);
      a.position = sub(a.position, mul(normal, distance * a.invMass));
      b.position = add(b.position, mul(normal, distance * b.invMass));
    }
  }

  S.bodyMath = { vec, add, sub, mul, dot, cross, perpendicular, magnitude, unit, clamp, rotate, pointVelocity, inverseMass, applyPairImpulse };
  S.rigidContacts = { Contact, collisionShape, collision };
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
