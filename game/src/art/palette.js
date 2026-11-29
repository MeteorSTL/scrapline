/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * Master color palette, stress-vision scale, part material swatches, and
 * backdrop theme palettes.
 *
 * Palette pillars:
 * - Graphite slate (console housing, deep shadows)
 * - Oxidized metal & rust (structural steel, weathered machinery)
 * - Wasteland dust brown (terrain, desert/canyon earth)
 * - Amber industrial yellow (primary warnings, active tools, brand accent)
 * - Industrial teal (blueprint grid, telemetry, safe structural load)
 */

export const PALETTE = Object.freeze({
  // Graphite console housing & UI surfaces
  bgDeep: '#111518',
  bgPanel: '#191f24',
  bgPanelAlpha: 'rgba(22, 27, 32, 0.90)',
  bgElevated: '#232b32',
  bgWell: '#0d1013',
  border: '#34404a',
  borderStrong: '#50606e',
  borderSubtle: 'rgba(130, 152, 168, 0.18)',

  // Oxidized metal & iron
  steelBright: '#a4b0b8',
  steelLight: '#85929c',
  steelMid: '#5a6670',
  steelDark: '#353e46',
  steelShadow: '#20262c',
  rustBright: '#c96d40',
  rustMid: '#964a28',
  rustDark: '#5d2b16',
  copper: '#c4814b',

  // Wasteland dust & terrain
  sandLight: '#cfb084',
  sandMid: '#a07d56',
  sandDark: '#6b4f35',
  earthDark: '#2b231d',
  rockTop: '#786d61',
  rockMid: '#463f38',
  rockDeep: '#26221e',
  rockOutline: '#1a1714',

  // Brand & industrial accents
  amberBright: '#f7ca48',
  amber: '#e5a324',
  amberDark: '#996712',
  amberGlow: 'rgba(229, 163, 36, 0.24)',
  hazardYellow: '#e8b32a',
  hazardBlack: '#171a1c',

  // Industrial teal & blueprint telemetry
  tealBright: '#58ebd0',
  teal: '#3fd0b4',
  tealDark: '#1e6e60',
  tealGlow: 'rgba(63, 208, 180, 0.22)',
  blueprintLine: 'rgba(63, 208, 180, 0.12)',
  blueprintMajor: 'rgba(63, 208, 180, 0.24)',

  // Text & semantic UI states
  textPrimary: '#e9e5dc',
  textSecondary: '#9ca8b2',
  textMuted: '#6a7680',
  success: '#3fd0b4',
  warning: '#f2c14e',
  caution: '#f08a3c',
  danger: '#e5483b',

  // STRESS VISION thresholds (matches docs/CONTRACT.md §4)
  stress: Object.freeze({
    safe: '#3fd0b4',     // load < 0.50
    warn: '#f2c14e',     // 0.50 <= load < 0.75
    high: '#f08a3c',     // 0.75 <= load < 0.90
    critical: '#e5483b', // load >= 0.90
  }),

  // Recommended procedural part material colors (high readability over backdrops)
  parts: Object.freeze({
    beamFill: '#64727d',
    beamHighlight: '#94a3ae',
    beamStroke: '#1c2227',
    plateFill: '#7a6354',
    plateHighlight: '#a58976',
    plateStroke: '#221c18',
    plankFill: '#a87d4f',
    plankGrain: '#7c5832',
    plankStroke: '#2b1e11',
    wheelTire: '#24292e',
    wheelTread: '#394149',
    wheelRim: '#c98b34',
    wheelHub: '#e5e0d5',
    motorBody: '#485763',
    motorFin: '#2c353d',
    motorCoil: '#d97a36',
    weightFill: '#3b4248',
    weightStripe: '#e8b32a',
    crateFill: '#b88346',
    crateFrame: '#734b22',
    crateStencil: '#f0e2c6',
    thrusterBody: '#5b656e',
    thrusterNozzle: '#32383e',
    thrusterFlameCore: '#fff3c4',
    thrusterFlameOuter: '#f07c2e',
    balloonFill: '#c95c3f',
    balloonHighlight: '#e88b6b',
    chargeBody: '#b83c32',
    chargeBand: '#f5c542',
    springCoil: '#9cb0bd',
    ropeStroke: '#b89a6e',
    pistonCylinder: '#4e5d68',
    pistonRod: '#cad4db',
    jointWeld: '#e5a324',
    jointHinge: '#3fd0b4',
    jointMotor: '#f08a3c',
    jointSpring: '#7de0c8',
    jointRope: '#c7aa7c',
    jointPiston: '#8fa9ba',
    buildZoneFill: 'rgba(63, 208, 180, 0.08)',
    buildZoneStroke: 'rgba(63, 208, 180, 0.55)',
    goalZoneFill: 'rgba(242, 193, 78, 0.12)',
    goalZoneStroke: 'rgba(242, 193, 78, 0.78)',
    selectionGlow: '#58ebd0',
    invalidGlow: '#e5483b',
  }),

  // Five distinct wasteland environment themes (deliberately lower contrast than gameplay parts)
  themes: Object.freeze({
    proving_ground: Object.freeze({
      id: 'proving_ground',
      label: 'Proving Ground',
      skyTop: '#162028',
      skyMid: '#243540',
      skyHorizon: '#485554',
      sunCore: '#f2d99d',
      sunGlow: 'rgba(242, 207, 132, 0.16)',
      sunX: 0.74,
      sunY: 0.25,
      cloudColor: 'rgba(176, 196, 204, 0.08)',
      farRidge: '#222e36',
      midRidge: '#2b363c',
      nearRidge: '#1f282e',
      structureFar: '#27343d',
      structureMid: '#212b31',
      accentLight: 'rgba(63, 208, 180, 0.38)',
      hazeTop: 'rgba(72, 85, 84, 0.0)',
      hazeBottom: 'rgba(34, 46, 52, 0.42)',
      dustColor: 'rgba(216, 232, 228, 0.22)',
      gridTint: 'rgba(63, 208, 180, 0.055)',
    }),

    desert: Object.freeze({
      id: 'desert',
      label: 'Scrap Wastes',
      skyTop: '#2a2422',
      skyMid: '#594232',
      skyHorizon: '#9e754d',
      sunCore: '#fce09b',
      sunGlow: 'rgba(247, 196, 102, 0.22)',
      sunX: 0.68,
      sunY: 0.28,
      cloudColor: 'rgba(235, 196, 145, 0.10)',
      farRidge: '#694d38',
      midRidge: '#523b2c',
      nearRidge: '#3b2a20',
      structureFar: '#594030',
      structureMid: '#433024',
      accentLight: 'rgba(245, 197, 66, 0.35)',
      hazeTop: 'rgba(158, 117, 77, 0.0)',
      hazeBottom: 'rgba(84, 59, 40, 0.44)',
      dustColor: 'rgba(240, 206, 152, 0.26)',
      gridTint: 'rgba(242, 193, 78, 0.035)',
    }),

    canyon: Object.freeze({
      id: 'canyon',
      label: 'Fractured Canyon',
      skyTop: '#211c24',
      skyMid: '#4a2f2b',
      skyHorizon: '#8a523c',
      sunCore: '#f6c38d',
      sunGlow: 'rgba(235, 145, 92, 0.20)',
      sunX: 0.30,
      sunY: 0.26,
      cloudColor: 'rgba(219, 156, 126, 0.09)',
      farRidge: '#57352c',
      midRidge: '#412621',
      nearRidge: '#2e1b18',
      structureFar: '#4c2d26',
      structureMid: '#37201c',
      accentLight: 'rgba(240, 138, 60, 0.38)',
      hazeTop: 'rgba(138, 82, 60, 0.0)',
      hazeBottom: 'rgba(66, 36, 30, 0.46)',
      dustColor: 'rgba(235, 174, 138, 0.22)',
      gridTint: 'rgba(240, 138, 60, 0.035)',
    }),

    industrial: Object.freeze({
      id: 'industrial',
      label: 'Rustworks Sector',
      skyTop: '#171b1f',
      skyMid: '#2d3338',
      skyHorizon: '#594a3d',
      sunCore: '#e8b97a',
      sunGlow: 'rgba(218, 146, 78, 0.16)',
      sunX: 0.78,
      sunY: 0.32,
      cloudColor: 'rgba(158, 150, 142, 0.10)',
      farRidge: '#2c3034',
      midRidge: '#23272b',
      nearRidge: '#1a1e22',
      structureFar: '#272b30',
      structureMid: '#1f2328',
      accentLight: 'rgba(229, 72, 59, 0.55)',
      hazeTop: 'rgba(89, 74, 61, 0.0)',
      hazeBottom: 'rgba(38, 34, 32, 0.48)',
      dustColor: 'rgba(214, 188, 160, 0.20)',
      gridTint: 'rgba(63, 208, 180, 0.035)',
    }),

    ruins: Object.freeze({
      id: 'ruins',
      label: 'Iron Ruins',
      skyTop: '#1d2022',
      skyMid: '#3a3b39',
      skyHorizon: '#6b6255',
      sunCore: '#e3d5b8',
      sunGlow: 'rgba(215, 200, 172, 0.15)',
      sunX: 0.26,
      sunY: 0.29,
      cloudColor: 'rgba(182, 176, 164, 0.10)',
      farRidge: '#3c3a37',
      midRidge: '#2f2d2a',
      nearRidge: '#22211f',
      structureFar: '#363431',
      structureMid: '#292725',
      accentLight: 'rgba(242, 193, 78, 0.34)',
      hazeTop: 'rgba(107, 98, 85, 0.0)',
      hazeBottom: 'rgba(46, 42, 38, 0.48)',
      dustColor: 'rgba(216, 208, 194, 0.22)',
      gridTint: 'rgba(232, 224, 212, 0.03)',
    }),
  }),
});

/**
 * Returns the STRESS VISION color for a normalized joint load value (0..1+).
 * Matches CONTRACT.md §4 thresholds.
 */
export function getStressColor(load) {
  if (load >= 0.9) return PALETTE.stress.critical;
  if (load >= 0.75) return PALETTE.stress.high;
  if (load >= 0.5) return PALETTE.stress.warn;
  return PALETTE.stress.safe;
}

/**
 * Resolves a backdrop theme palette with safe fallback to proving_ground.
 */
export function getThemePalette(themeId) {
  return PALETTE.themes[themeId] || PALETTE.themes.proving_ground;
}
