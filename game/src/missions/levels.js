(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};

  function part(id, type, x, y, params = {}, options = {}) {
    return { id, type, x, y, angle: 0, params, group: null, invert: false, locked: false, tag: null, ...options };
  }

  function joint(id, type, a, b, ax, ay, options = {}) {
    return { id, type, a, b, ax, ay, bx: ax, by: ay, params: {}, group: null, invert: false, strength: null, ...options };
  }

  function box(x, y, w, h, angle = 0) {
    return { kind: 'box', x, y, w, h, angle };
  }

  function poly(points) {
    return { kind: 'poly', points };
  }

  function design(name, parts = [], joints = []) {
    return { version: 1, name, parts, joints };
  }

  function cargo(id, x, y, size = 0.92, tag = 'cargo') {
    return part(id, 'crate', x, y, { size }, { tag, locked: true });
  }

  function bay(x, y, w, h, label) {
    return { x, y, w, h, label };
  }

  function frame(camX, camY, span, height = 13) {
    return { x: camX - span / 2, y: camY + 0.75 - height / 2, w: span, h: height };
  }

  function delivery(label, zone, count = 1) {
    return { kind: 'deliver', label, tag: 'cargo', zone, count, holdSec: 2, maxSpeed: 0.9 };
  }

  function fieldCart(prefix, x, y, { powered = true, automatic = false, tagged = false } = {}) {
    const back = x - 1.42;
    const front = x + 1.42;
    const bodyY = y + 1.43;
    const wheelY = y + 0.68;
    const body = `${prefix}-bed`;
    const left = `${prefix}-rear`;
    const right = `${prefix}-front`;
    return design('Field cart', [
      part(body, 'beam', x, bodyY, { length: 3.62, height: 0.30 }, { locked: true, tag: tagged ? 'testcar' : null }),
      part(left, 'wheel', back, wheelY, { radius: 0.68 }, { locked: true }),
      part(right, 'wheel', front, wheelY, { radius: 0.68 }, { locked: true })
    ], [
      ...(powered ? [joint(`${prefix}-drive`, 'motor', left, body, back, wheelY, {
        group: automatic ? null : 'AD', params: { speed: automatic ? 5 : 7, torque: 80, brake: !automatic, autorun: automatic }
      })] : []),
      joint(`${prefix}-bearing`, 'hinge', right, body, front, wheelY)
    ]);
  }

  const firstCart = fieldCart('rookie', -10, 0, { powered: false });
  const canyonCart = fieldCart('survey', -10.5, 0);
  const bridgeCart = fieldCart('inspector', -11.5, 0, { automatic: true, tagged: true });

  const firstShift = {
    id: 'first_shift', name: 'FIRST SHIFT', subtitle: 'Engineering induction', difficulty: 1,
    theme: 'proving_ground',
    terrain: [box(-2, -1.6, 39, 3.2), box(14, 1.05, 0.7, 2.1)],
    props: [cargo('shift-cargo', -10, 2.05)],
    propJoints: [joint('shift-cargo-latch', 'weld', 'shift-cargo', 'rookie-bed', -10, 1.58)],
    starter: firstCart,
    buildZone: bay(-18.5, 0, 22.5, 9, 'ASSEMBLY YARD'),
    budget: 250, stars: { cost: 140, time: 24 }, timeLimit: 95, failY: -6,
    camera: frame(-2, 3, 33),
    goals: [delivery('Secure the induction crate in the loading bay', bay(4.6, 0, 9.05, 3.4, 'LOADING BAY'))],
    markers: [{ x: -11.42, y: 0.68, label: 'REAR AXLE', kind: 'socket' }],
    hints: [
      'Fit a Motor between the rear wheel and the steel bed. Pick the wheel first, then the bed.',
      'Run the test and hold D to drive right. Use A to reverse or brake.',
      'Settle the crate inside the marked bay for two seconds. Reset to recover your build.'
    ]
  };

  const canyonTransit = {
    id: 'canyon_transit', name: 'CANYON TRANSIT', subtitle: 'Supply line across the fault', difficulty: 2,
    theme: 'canyon',
    terrain: [
      poly([[-24, -6], [-5.2, -6], [-3.15, -2.9], [-3.15, 0], [-24, 0]]),
      poly([[3.15, -3.2], [5.5, -6], [23, -6], [23, 0], [3.15, 0]]),
      box(0, -13, 51, 2), box(17.7, 1, 0.7, 2)
    ],
    props: [cargo('canyon-cargo', -10.5, 2.05)],
    propJoints: [joint('canyon-cargo-latch', 'weld', 'canyon-cargo', 'survey-bed', -10.5, 1.58)],
    starter: canyonCart,
    buildZone: bay(-19, -6.5, 26, 15, 'FAULT WORKS'),
    budget: 650, stars: { cost: 320, time: 34 }, timeLimit: 105, failY: -9.5,
    camera: frame(0, 1.4, 39, 15),
    goals: [delivery('Bring the survey cargo to the east depot', bay(8, 0, 9.35, 3.6, 'EAST DEPOT'))],
    markers: [
      { x: -3.55, y: -0.02, label: 'WEST PIER', kind: 'anchor' },
      { x: 3.55, y: -0.02, label: 'EAST PIER', kind: 'anchor' }
    ],
    hints: [
      'The survey cart already has a drive motor. Use D to move the cargo once the route is ready.',
      'Set a 7.7 m steel beam across both piers, or reinforce a deck built from shorter sections.',
      'Try a different solution with propulsion or a suspended load. The east depot accepts any safe delivery.'
    ]
  };

  const demolitionOrder = {
    id: 'demolition_order', name: 'DEMOLITION ORDER', subtitle: 'Clear the abandoned pump house', difficulty: 2,
    theme: 'ruins',
    terrain: [
      box(0, -1.65, 46, 3.3), box(15.8, 0.45, 0.65, 0.9),
      box(-19.1, .44, 2.7, .88), poly([[-17.75, 0], [-16.4, 0], [-17.75, .54]]),
      poly([[17.4, 0], [22.6, 0], [22.6, 1.3], [20.2, 1.1]])
    ],
    props: [
      part('tower-west-leg', 'beam', 5, 1.85, { length: 3.7, height: 0.27 }, { angle: Math.PI / 2, locked: true, tag: 'target' }),
      part('tower-east-leg', 'beam', 8.55, 1.85, { length: 3.7, height: 0.27 }, { angle: Math.PI / 2, locked: true, tag: 'target' }),
      part('tower-deck', 'plate', 6.78, 3.79, { length: 4.2, height: 0.19 }, { locked: true, tag: 'target' }),
      part('tower-pump', 'weight', 6.78, 4.37, { size: 0.95, mass: 7.5 }, { locked: true, tag: 'target' }),
      part('tower-stack', 'plank', 7.72, 4.65, { length: 1.54, height: 0.23 }, { angle: Math.PI / 2, locked: true, tag: 'target' }),
      part('tower-attic-west', 'plank', 5.26, 4.93, { length: 2.04, height: .24 }, { angle: Math.PI / 2, locked: true, tag: 'target' }),
      part('tower-attic-east', 'plank', 8.29, 4.93, { length: 2.04, height: .24 }, { angle: Math.PI / 2, locked: true, tag: 'target' }),
      part('tower-roof', 'plank', 6.78, 6.06, { length: 3.9, height: .26 }, { locked: true, tag: 'target' }),
      part('tower-reserve', 'crate', 6.32, 6.52, { size: .63 }, { locked: true, tag: 'target' })
    ],
    propJoints: [
      joint('tower-west-foot', 'weld', 'tower-west-leg', 'ground', 5, 0.12, { strength: 195 }),
      joint('tower-east-foot', 'weld', 'tower-east-leg', 'ground', 8.55, 0.12, { strength: 215 }),
      joint('tower-west-cap', 'weld', 'tower-west-leg', 'tower-deck', 5, 3.67, { strength: 154 }),
      joint('tower-east-cap', 'weld', 'tower-east-leg', 'tower-deck', 8.55, 3.67, { strength: 175 }),
      joint('tower-stack-foot', 'weld', 'tower-stack', 'tower-deck', 7.72, 3.89, { strength: 75 }),
      joint('tower-attic-west-foot', 'weld', 'tower-attic-west', 'tower-deck', 5.26, 3.89, { strength: 85 }),
      joint('tower-attic-east-foot', 'weld', 'tower-attic-east', 'tower-deck', 8.29, 3.89, { strength: 90 }),
      joint('tower-attic-west-cap', 'weld', 'tower-attic-west', 'tower-roof', 5.26, 5.97, { strength: 85 }),
      joint('tower-attic-east-cap', 'weld', 'tower-attic-east', 'tower-roof', 8.29, 5.97, { strength: 90 })
    ],
    starter: null, buildZone: bay(-17, 0, 20.75, 13.6, 'DEMOLITION PAD'),
    budget: 750, stars: { cost: 325, time: 45 }, timeLimit: 120, failY: -7,
    camera: frame(0, 4.05, 34),
    goals: [{ kind: 'demolish', label: 'Drop five sections of the pump house', tag: 'target', belowY: 1.36, share: .55, holdSec: 0.8 }],
    hints: [
      'Watch Load Index to see which of the pump house’s four main steel joints is giving way.',
      'A long lever or powered ram can keep force on the feet long enough for them to fail.',
      'The contract checks how much of the marked structure actually reaches the ground.'
    ]
  };

  const highRiseRecovery = {
    id: 'high_rise_recovery', name: 'HIGH RISE RECOVERY', subtitle: 'Recover equipment from the upper deck', difficulty: 3,
    theme: 'industrial',
    terrain: [
      box(0, -1.6, 45, 3.2),
      box(-10.95, 2.55, 0.78, 5.1), box(-6.6, 2.64, 0.68, 5.28), box(-5.8, 5.25, 11.6, 0.36),
      box(-8.8, 2.92, 4.5, 0.22), box(-9.2, 1.5, 3.15, 0.22, Math.PI / 3),
      box(14.35, 2.60, 0.72, 5.2), box(12.6, 4.78, 3.8, .26, -Math.PI / 16),
      poly([[14.71, 0], [20.8, 0], [20.8, .55], [14.71, 3.3]])
    ],
    props: [cargo('highrise-cargo', -1.4, 5.92)], propJoints: [], starter: null,
    buildZone: bay(-15.5, 0, 26, 14, 'LIFT PERIMETER'),
    budget: 810, stars: { cost: 350, time: 50 }, timeLimit: 135, failY: -6,
    camera: frame(0, 4.75, 35, 14),
    goals: [delivery('Lower the equipment into the ground recovery bay', bay(3.2, 0, 10.8, 2.75, 'RECOVERY BAY'))],
    hints: [
      'The equipment sits on a 5.4 m deck. Build a tall reach or work directly at deck height.',
      'A crane or a pusher with a chute can lower the crate. Release the pusher near the recovery bay so the crate can settle.',
      'Keep the footprint or base anchored when you increase reach.'
    ]
  };

  const lastBridge = {
    id: 'the_last_bridge', name: 'THE LAST BRIDGE', subtitle: 'Certify a crossing under a moving load', difficulty: 4,
    theme: 'canyon',
    terrain: [
      poly([[-24, -7], [-7.8, -7], [-4.3, -3.6], [-4.3, 0], [-24, 0]]),
      poly([[4.3, -3.6], [8.3, -7], [24, -7], [24, 0], [4.3, 0]]),
      box(0, -12.5, 52, 2.2), box(18, 1.2, 0.75, 2.4)
    ],
    props: [...bridgeCart.parts, cargo('bridge-cargo', -11.5, 2.18, 1.18)],
    propJoints: [...bridgeCart.joints, joint('bridge-load-latch', 'weld', 'bridge-cargo', 'inspector-bed', -11.5, 1.58)],
    starter: null, buildZone: bay(-8.5, -9, 17, 14, 'BRIDGE WORKS'),
    budget: 1000, stars: { cost: 410, time: 42 }, timeLimit: 115, failY: -8.8,
    camera: frame(0, 0.7, 41, 15),
    goals: [{
      kind: 'cross', label: 'Certify the loaded inspection cart', tag: 'testcar', cargoTag: 'cargo',
      zone: bay(9.75, 0, 7.85, 3.7, 'INSPECTION POINT'), count: 1, holdSec: 0.25, maxBroken: 2
    }],
    markers: [
      { x: -4.75, y: -0.04, label: 'WEST ABUTMENT', kind: 'anchor' },
      { x: 4.75, y: -0.04, label: 'EAST ABUTMENT', kind: 'anchor' }
    ],
    hints: [
      'The loaded inspection cart leaves the west bank as soon as simulation starts.',
      'Build an anchored deck with room for two axles. Enable Load Index to see the load move across it.',
      'The cart and its crate must reach inspection with at most two broken joints.'
    ]
  };

  const salvageRun = {
    id: 'salvage_run', name: 'SALVAGE RUN', subtitle: 'Recover two loads from broken ground', difficulty: 5,
    theme: 'desert',
    terrain: [
      box(-18, -1.04, 12, 3.92),
      poly([[-12, -3], [-5, -3], [-5, 1.15], [-12, 0.92]]),
      box(-2.4, -0.55, 5.2, 3.4),
      poly([[0.2, -3], [6, -3], [6, -0.55], [0.2, 1.15]]),
      box(7.8, -1.82, 3.6, 2.54),
      poly([[9.6, -3.2], [14.9, -3.2], [14.9, 0.4], [9.6, -0.55]]),
      box(19.45, -1.5, 9.1, 3.8), box(21.5, 1.44, 0.75, 2.08)
    ],
    props: [cargo('salvage-west', -14.2, 1.43), cargo('salvage-east', -1.85, 1.66)],
    propJoints: [], starter: null, buildZone: bay(-22, -0.6, 39, 13, 'SALVAGE ROUTE'),
    budget: 1040, stars: { cost: 625, time: 75 }, timeLimit: 150, failY: -7,
    camera: frame(0, 3, 44),
    goals: [delivery('Recover both marked crates', bay(15.35, 0.4, 5.77, 3.25, 'SALVAGE DEPOT'), 2)],
    hints: [
      'Two marked crates must settle at the east depot. You can bring them in a single haul or separate trips.',
      'The hillside rolls down into a shallow wash, then climbs to the depot. Leave enough wheel clearance.',
      'Use larger wheels for clearance, or balance a lift bag over each load. Assign separate control groups for two rigs.'
    ]
  };

  S.missionData = { part, joint, box, poly, design, cargo, bay, frame, fieldCart };
  S.levels = [firstShift, canyonTransit, demolitionOrder, highRiseRecovery, lastBridge, salvageRun];
}());
