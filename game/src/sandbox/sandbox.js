(function () {
  'use strict';

  const S = globalThis.SCRAPLINE;
  const { box, poly, frame } = S.missionData;

  function sandbox(id, name, subtitle, theme, terrain, camera) {
    return {
      id, name, subtitle, theme, terrain, camera,
      sandbox: true, props: [], propJoints: [], starter: null,
      buildZone: { x: -34, y: -12, w: 68, h: 36 }, budget: Infinity, goals: [], hints: [
        'Build freely. Use the demo rack to load a machine you can drive, dismantle or modify.',
        'Change gravity before or during a test to see how the same build reacts.'
      ]
    };
  }

  S.sandboxMissions = [
    sandbox('sandbox', 'PROVING GROUND', 'Open build and test range', 'proving_ground', [
      box(0, -1.6, 66, 3.2),
      poly([[15, 0], [21, 0], [21, 1.5]]),
      box(23, 0.75, 4, 1.5),
      poly([[25, 0], [31, 0], [25, 1.5]])
    ], frame(0, 4, 36)),
    sandbox('sandbox_fault', 'FAULT LINE', 'Canyon and slope test range', 'canyon', [
      poly([[-34, -8], [-10, -8], [-6, -4], [-6, 0], [-34, 0]]),
      poly([[6, -4], [10, -8], [33, -8], [33, 1.2], [6, 0]]),
      box(0, -13, 70, 2.4)
    ], frame(0, 1, 43, 16)),
    sandbox('sandbox_foundry', 'OLD FOUNDRY', 'Industrial rigging test range', 'industrial', [
      box(0, -1.7, 66, 3.4), box(-21, 0.65, 7, 1.3),
      box(14, 2.25, 0.7, 4.5), box(19.5, 4.5, 11.7, 0.4), box(25, 2.25, 0.7, 4.5)
    ], frame(0, 3.8, 40))
  ];

  S.sandboxMission = S.sandboxMissions[0];
}());
