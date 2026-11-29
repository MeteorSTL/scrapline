(function (S) {
  'use strict';

  function signedArea(points) {
    let twiceArea = 0;
    points.forEach(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length];
      twiceArea += x * ny - y * nx;
    });
    return twiceArea / 2;
  }

  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

  function terrainPolygons(points) {
    const vertices = [...points];
    if (vertices.length < 3) return [];
    if (signedArea(vertices) < 0) vertices.reverse();
    if (vertices.length <= 8 && vertices.every((b, i) => turn(vertices.at(i - 1), b, vertices[(i + 1) % vertices.length]) >= 0)) {
      return [vertices];
    }
    const polygons = [];
    while (vertices.length > 3) {
      const ear = vertices.findIndex((b, i) => {
        const a = vertices.at(i - 1);
        const c = vertices[(i + 1) % vertices.length];
        return turn(a, b, c) > 1e-6 && vertices.every(p => p === a || p === b || p === c ||
          turn(a, b, p) < 0 || turn(b, c, p) < 0 || turn(c, a, p) < 0);
      });
      if (ear < 0) return polygons;
      polygons.push([vertices.at(ear - 1), vertices[ear], vertices[(ear + 1) % vertices.length]]);
      vertices.splice(ear, 1);
    }
    polygons.push(vertices);
    return polygons;
  }

  function createTerrain(engine, world, terrain) {
    const ground = world.createBody({ userData: { id: 'ground', material: 'rock' } });
    const fixture = { friction: 0.84, restitution: 0.06 };
    for (const shape of terrain) {
      if (shape.kind === 'box') {
        const center = engine.Vec2(shape.x, shape.y);
        ground.createFixture(engine.Box(shape.w / 2, shape.h / 2, center, shape.angle || 0), fixture);
      }
      if (shape.kind === 'poly') {
        for (const points of terrainPolygons(shape.points)) {
          ground.createFixture(engine.Polygon(points.map(([x, y]) => engine.Vec2(x, y))), fixture);
        }
      }
    }
    return ground;
  }

  function createPartBody(engine, world, part) {
    const spec = S.partSpec(part);
    if (!spec) return null;
    const body = world.createBody({
      type: part.params?.fixed === true ? 'static' : 'dynamic',
      position: engine.Vec2(part.x, part.y),
      angle: part.angle || 0,
      linearDamping: part.type === 'balloon' ? 0.36 : 0.025,
      angularDamping: part.type === 'wheel' ? 0.025 : 0.16,
      bullet: spec.w < 0.8 || spec.h < 0.4,
      userData: part,
    });
    const shape = spec.r ? engine.Circle(spec.r) : engine.Box(spec.w / 2, spec.h / 2);
    body.createFixture(shape, { density: spec.density, friction: spec.friction, restitution: spec.restitution });
    return body;
  }

  Object.assign(S, { createTerrain, createPartBody, terrainPolygons });
}(globalThis.SCRAPLINE = globalThis.SCRAPLINE || {}));
