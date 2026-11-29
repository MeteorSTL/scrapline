(function () {
  'use strict';

  const S = globalThis.SCRAPLINE;
  const { part, joint, design, fieldCart } = S.missionData;

  function demo(id, name, description, rig, controls, missionId = 'sandbox') {
    return { id, name, description, design: rig, controls, missionId };
  }

  const fieldHauler = fieldCart('hauler', -5, 0);
  fieldHauler.name = 'FIELD HAULER';
  for (const component of fieldHauler.parts) component.locked = false;
  fieldHauler.parts.push(part('hauler-load', 'crate', -5, 2.05));
  fieldHauler.joints.push(joint('hauler-saddle', 'weld', 'hauler-load', 'hauler-bed', -5, 1.58));

  const suspensionRig = design('DUNE RUNNER', [
    part('dune-frame', 'beam', -5.8, 1.92, { length: 4.55, height: 0.27 }),
    part('dune-load', 'crate', -5.8, 2.56, { size: 0.96 })
  ], [joint('dune-tie-down', 'weld', 'dune-load', 'dune-frame', -5.8, 2.05)]);

  for (const axle of [{ name: 'rear', x: -7.56 }, { name: 'front', x: -4.04 }]) {
    const hub = `dune-${axle.name}-hub`;
    const wheel = `dune-${axle.name}-wheel`;
    const springChart = `dune-${axle.name}-mount`;
    suspensionRig.parts.push(
      part(hub, 'weight', axle.x, 0.77, { mass: 1.4, size: 0.35 }),
      part(wheel, 'wheel', axle.x, 0.77, { radius: 0.76 }),
      part(springChart, 'plate', axle.x, 1.75, { length: 0.47, height: 0.2 })
    );
    suspensionRig.joints.push(
      joint(`${hub}-guide`, 'piston', hub, 'dune-frame', axle.x, 0.77, { params: { axisAngle: Math.PI / 2, stroke: 0.75, force: 1, passive: true } }),
      joint(`${hub}-coil`, 'spring', hub, springChart, axle.x, 0.77, { bx: axle.x, by: 1.75, params: { length: 0.98, stiffness: 4.2, damping: 0.62 } }),
      joint(`${hub}-mount`, 'weld', springChart, 'dune-frame', axle.x, 1.83),
      joint(`${hub}-drive`, 'motor', wheel, hub, axle.x, 0.77, { group: 'AD', params: { speed: 11, torque: 100, brake: true } })
    );
  }

  const breakerRig = design('PENDULUM BREAKER', [
    part('breaker-base', 'beam', -6.95, 0.2, { length: 4.2, height: 0.4 }),
    part('breaker-mast', 'beam', -6.95, 3.45, { length: 6.26, height: 0.42 }, { angle: Math.PI / 2 }),
    part('breaker-arm', 'beam', -6, 4.73, { length: 3.62, height: 0.24 }, { angle: -Math.PI / 2 }),
    part('breaker-head', 'weight', -6, 2.92, { size: 0.89, mass: 6.5 }),
    part('breaker-target-left', 'beam', -3.02, 2.17, { length: 4.34, height: 0.22 }, { angle: Math.PI / 2 }),
    part('breaker-target-right', 'beam', -0.22, 2.17, { length: 4.34, height: 0.22 }, { angle: Math.PI / 2 }),
    part('breaker-target-deck', 'plate', -1.62, 4.46, { length: 3.35, height: 0.24 }),
    part('breaker-scrap', 'crate', -1.6, 5.05, { size: 0.94 })
  ], [
    joint('breaker-ground', 'weld', 'breaker-base', 'ground', -6.95, 0.08, { strength: 4200 }),
    joint('breaker-mast-foot', 'weld', 'breaker-mast', 'breaker-base', -6.95, 0.37, { strength: 3100 }),
    joint('breaker-swing', 'motor', 'breaker-arm', 'breaker-mast', -6, 6.51, { group: 'QE', invert: true, strength: 850, params: { speed: 4.8, torque: 380 } }),
    joint('breaker-head-pin', 'weld', 'breaker-head', 'breaker-arm', -6, 2.98, { strength: 1650 }),
    joint('breaker-west-foot', 'weld', 'breaker-target-left', 'ground', -3.02, 0.12, { strength: 130 }),
    joint('breaker-east-foot', 'weld', 'breaker-target-right', 'ground', -0.22, 0.12, { strength: 145 }),
    joint('breaker-west-cap', 'weld', 'breaker-target-left', 'breaker-target-deck', -3.02, 4.34, { strength: 91 }),
    joint('breaker-east-cap', 'weld', 'breaker-target-right', 'breaker-target-deck', -0.22, 4.34, { strength: 100 })
  ]);

  const recoveryCrane = design('CANTILEVER CRANE', [
    part('crane-foot', 'beam', -3.5, 0.22, { length: 4.4, height: 0.44 }),
    part('crane-mast', 'beam', -3.5, 2.88, { length: 5.25, height: 0.38 }, { angle: Math.PI / 2 }),
    part('crane-jib', 'beam', -1.8, 5.5, { length: 6.9, height: 0.28 }),
    part('crane-balance', 'weight', -4.77, 5.94, { size: 0.63, mass: 15 }),
    part('crane-payload', 'crate', 1.44, 0.52, { size: 1.02 })
  ], [
    joint('crane-anchor', 'weld', 'crane-foot', 'ground', -3.5, 0.1, { strength: 4000 }),
    joint('crane-mast-foot', 'weld', 'crane-mast', 'crane-foot', -3.5, 0.35, { strength: 3100 }),
    joint('crane-pitch', 'motor', 'crane-jib', 'crane-mast', -3.5, 5.5, {
      group: 'QE', invert: true, strength: 900, params: { speed: 1.1, torque: 280, brake: true }
    }),
    joint('crane-ballast', 'weld', 'crane-balance', 'crane-jib', -4.77, 5.63, { strength: 1000 }),
    joint('crane-sling', 'rope', 'crane-jib', 'crane-payload', 1.44, 5.5, {
      bx: 1.44, by: 0.97, params: { length: 4.54 }, strength: 500
    })
  ]);

  S.demos = [
    demo('field_hauler', fieldHauler.name, 'A two-axle cart with a secured work crate.', fieldHauler, 'Hold D for forward, A for reverse.'),
    demo('dune_runner', suspensionRig.name, 'Guided spring travel keeps a driven wheel at each end.', suspensionRig, 'Drive with A and D. Try the berm east of the test pad.'),
    demo('pendulum_breaker', breakerRig.name, 'A motor swings a weight into a welded test frame.', breakerRig, 'Hold E toward the test frame or Q to swing back.'),
    demo('cantilever_crane', recoveryCrane.name, 'A rope sling hangs from a pivoting, counterweighted jib.', recoveryCrane, 'Use E to raise the jib, Q to lower it.')
  ];
}());
