/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * Procedural mission thumbnail card renderer for the six engineering contracts.
 *
 * Each card draws a compact, high-readability miniature silhouette of the
 * contract's terrain, key machinery/structure, and primary engineering goal
 * using pure Canvas 2D with zero external assets.
 */

import { PALETTE, getThemePalette } from './palette.js';

export const MISSION_CARD_IDS = Object.freeze([
  'first_shift',
  'canyon_transit',
  'demolition_order',
  'high_rise_recovery',
  'last_bridge',
  'salvage_run',
]);

const MISSION_ALIASES = Object.freeze({
  the_last_bridge: 'last_bridge',
});

const MISSION_THEMES = Object.freeze({
  first_shift: 'proving_ground',
  canyon_transit: 'canyon',
  demolition_order: 'ruins',
  high_rise_recovery: 'industrial',
  last_bridge: 'canyon',
  salvage_run: 'desert',
});

function resolveMissionId(missionId) {
  const raw = String(missionId || '').trim().toLowerCase();
  const normalized = MISSION_ALIASES[raw] || raw;
  return MISSION_THEMES[normalized] ? normalized : 'first_shift';
}

function drawCardBackdrop(ctx, w, h, theme, timeSec) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(0.58, theme.skyMid);
  sky.addColorStop(1, theme.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Soft horizon sun glow
  const sx = w * theme.sunX;
  const sy = h * Math.min(0.42, theme.sunY + 0.08);
  const glowR = Math.max(w, h) * 0.42;
  const halo = ctx.createRadialGradient(sx, sy, 2, sx, sy, glowR);
  halo.addColorStop(0, theme.sunGlow);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Subtle blueprint engineering grid
  const step = Math.max(12, Math.round(Math.min(w, h) * 0.16));
  ctx.strokeStyle = theme.gridTint;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
  }
  for (let y = step; y < h; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
  }
  ctx.stroke();

  // Gentle distant horizon silhouette band
  ctx.fillStyle = theme.farRidge;
  ctx.beginPath();
  ctx.moveTo(0, h);
  const steps = 10;
  for (let i = 0; i <= steps; i += 1) {
    const px = (i / steps) * w;
    const wave = Math.sin(i * 1.15 + timeSec * 0.04) * h * 0.045;
    ctx.lineTo(px, h * 0.68 - wave);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawTerrainPolygon(ctx, points, topColor, bodyColor) {
  if (!points.length) return;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = bodyColor;
  ctx.fill();

  ctx.strokeStyle = PALETTE.rockOutline;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Highlight upper rock crust along leading surface segments
  ctx.strokeStyle = topColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length - 2; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.stroke();
}

function drawDropZone(ctx, x, y, w, h, timeSec) {
  const pulse = 0.72 + 0.28 * Math.sin(timeSec * 3.0);
  ctx.save();
  ctx.fillStyle = PALETTE.parts.goalZoneFill;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = PALETTE.parts.goalZoneStroke;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.setLineDash([]);

  // Bottom amber base strip
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(x, y + h - 3, w, 3);
  ctx.restore();
}

function drawMiniCrate(ctx, cx, cy, size, highlight = false) {
  const half = size * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = PALETTE.parts.crateFill;
  ctx.fillRect(-half, -half, size, size);
  ctx.strokeStyle = highlight ? PALETTE.amberBright : PALETTE.parts.crateFrame;
  ctx.lineWidth = highlight ? 1.6 : 1.2;
  ctx.strokeRect(-half, -half, size, size);

  // Diagonal bracing cross
  ctx.strokeStyle = PALETTE.parts.crateFrame;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-half + 2, -half + 2);
  ctx.lineTo(half - 2, half - 2);
  ctx.moveTo(half - 2, -half + 2);
  ctx.lineTo(-half + 2, half - 2);
  ctx.stroke();
  ctx.restore();
}

function drawMiniCart(ctx, x, groundY, scale, wheelAngle, highlightRearMotor) {
  const wheelR = 6.2 * scale;
  const wheelBase = 21 * scale;
  const deckW = 29 * scale;
  const deckH = 3.4 * scale;
  const deckY = groundY - wheelR * 2.05;

  ctx.save();
  // Chassis steel beam
  ctx.fillStyle = PALETTE.parts.beamFill;
  ctx.strokeStyle = PALETTE.bgDeep;
  ctx.lineWidth = 1.2;
  ctx.fillRect(x - deckW * 0.5, deckY - deckH * 0.5, deckW, deckH);
  ctx.strokeRect(x - deckW * 0.5, deckY - deckH * 0.5, deckW, deckH);

  // Cargo crate latched on deck
  const crateSize = 10.5 * scale;
  drawMiniCrate(ctx, x, deckY - deckH * 0.5 - crateSize * 0.5, crateSize, true);

  // Rear and front wheels
  const wheelOffsets = [-wheelBase * 0.5, wheelBase * 0.5];
  wheelOffsets.forEach((dx, idx) => {
    const wx = x + dx;
    const wy = groundY - wheelR;

    ctx.fillStyle = PALETTE.parts.wheelTire;
    ctx.beginPath();
    ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = idx === 0 && highlightRearMotor ? PALETTE.amberBright : PALETTE.parts.wheelRim;
    ctx.beginPath();
    ctx.arc(wx, wy, wheelR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Rotating wheel spokes
    ctx.strokeStyle = PALETTE.bgDeep;
    ctx.lineWidth = 1.1;
    for (let s = 0; s < 4; s += 1) {
      const a = wheelAngle + (s * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * wheelR * 0.85, wy + Math.sin(a) * wheelR * 0.85);
      ctx.stroke();
    }

    // Highlight socket ring on rear drive wheel
    if (idx === 0 && highlightRearMotor) {
      ctx.strokeStyle = PALETTE.tealBright;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(wx, wy, wheelR + 3.2 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  ctx.restore();
}

function drawFlowArrow(ctx, x1, y1, x2, y2, color, timeSec) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  ctx.lineDashOffset = -timeSec * 18;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);

  const angle = Math.atan2(y2 - y1, x2 - x1);
  const head = 5.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(angle - 0.55) * head, y2 - Math.sin(angle - 0.55) * head);
  ctx.lineTo(x2 - Math.cos(angle + 0.55) * head, y2 - Math.sin(angle + 0.55) * head);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFirstShiftScene(ctx, w, h, timeSec) {
  const groundY = h * 0.78;
  const s = Math.min(w / 220, h / 104);

  // Distant proving ground range gantry silhouette
  ctx.fillStyle = PALETTE.themes.proving_ground.structureFar;
  ctx.fillRect(w * 0.44, groundY - h * 0.34, 4 * s, h * 0.34);
  ctx.fillRect(w * 0.62, groundY - h * 0.34, 4 * s, h * 0.34);
  ctx.fillRect(w * 0.42, groundY - h * 0.36, w * 0.22, 4.5 * s);

  // Flat proving-ground slab + eastern end-stop wall
  drawTerrainPolygon(
    ctx,
    [
      [0, groundY],
      [w * 0.88, groundY],
      [w * 0.88, groundY - h * 0.16],
      [w * 0.915, groundY - h * 0.16],
      [w * 0.915, groundY],
      [w, groundY],
      [w, h],
      [0, h],
    ],
    PALETTE.rockTop,
    PALETTE.rockMid,
  );

  // Loading bay on right
  drawDropZone(ctx, w * 0.64, groundY - h * 0.27, w * 0.23, h * 0.27, timeSec);

  // Rookie field cart with highlighted rear motor mount
  drawMiniCart(ctx, w * 0.27, groundY, s, timeSec * 1.4, true);

  // Blueprint delivery vector
  drawFlowArrow(ctx, w * 0.39, groundY - h * 0.18, w * 0.61, groundY - h * 0.18, PALETTE.teal, timeSec);
}

function drawCanyonTransitScene(ctx, w, h, timeSec) {
  const deckY = h * 0.62;
  const s = Math.min(w / 220, h / 104);

  // Left and right canyon cliffs framing central chasm
  drawTerrainPolygon(
    ctx,
    [
      [0, deckY],
      [w * 0.37, deckY],
      [w * 0.37, deckY + h * 0.16],
      [w * 0.31, h],
      [0, h],
    ],
    PALETTE.sandMid,
    '#3c2520',
  );

  drawTerrainPolygon(
    ctx,
    [
      [w * 0.63, deckY],
      [w, deckY],
      [w, h],
      [w * 0.69, h],
      [w * 0.63, deckY + h * 0.16],
    ],
    PALETTE.sandMid,
    '#3c2520',
  );

  // Chasm depth mist
  const abyss = ctx.createLinearGradient(0, deckY, 0, h);
  abyss.addColorStop(0, 'rgba(30, 16, 14, 0)');
  abyss.addColorStop(1, 'rgba(18, 10, 9, 0.72)');
  ctx.fillStyle = abyss;
  ctx.fillRect(w * 0.31, deckY, w * 0.38, h - deckY);

  // Blueprint ghost bridge span & pier anchors
  ctx.save();
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -timeSec * 12;
  ctx.strokeRect(w * 0.36, deckY - 3 * s, w * 0.28, 6 * s);
  ctx.setLineDash([]);
  for (const ax of [w * 0.365, w * 0.635]) {
    ctx.fillStyle = PALETTE.tealBright;
    ctx.beginPath();
    ctx.arc(ax, deckY, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Survey cart on west bank and east depot zone
  drawMiniCart(ctx, w * 0.19, deckY, s * 0.92, timeSec * 1.1, false);
  drawDropZone(ctx, w * 0.71, deckY - h * 0.25, w * 0.22, h * 0.25, timeSec);
}

function drawDemolitionOrderScene(ctx, w, h, timeSec) {
  const groundY = h * 0.80;
  const s = Math.min(w / 220, h / 104);

  drawTerrainPolygon(
    ctx,
    [[0, groundY], [w, groundY], [w, h], [0, h]],
    PALETTE.rockTop,
    PALETTE.rockMid,
  );

  // Abandoned pump house structure on right (matches levels.js two legs + deck + pump + stack)
  const legW = 4.2 * s;
  const legH = h * 0.36;
  const westX = w * 0.58;
  const eastX = w * 0.77;
  const deckY = groundY - legH;

  ctx.fillStyle = PALETTE.parts.beamFill;
  ctx.strokeStyle = PALETTE.bgDeep;
  ctx.lineWidth = 1.2;
  ctx.fillRect(westX - legW * 0.5, deckY, legW, legH);
  ctx.strokeRect(westX - legW * 0.5, deckY, legW, legH);
  ctx.fillRect(eastX - legW * 0.5, deckY, legW, legH);
  ctx.strokeRect(eastX - legW * 0.5, deckY, legW, legH);

  // Upper deck plate
  ctx.fillStyle = PALETTE.parts.plateFill;
  ctx.fillRect(westX - 7 * s, deckY - 3.5 * s, (eastX - westX) + 14 * s, 4 * s);
  ctx.strokeRect(westX - 7 * s, deckY - 3.5 * s, (eastX - westX) + 14 * s, 4 * s);

  // Heavy pump weight & chimney stack
  ctx.fillStyle = PALETTE.parts.weightFill;
  ctx.fillRect((westX + eastX) * 0.5 - 7 * s, deckY - 15 * s, 14 * s, 11.5 * s);
  ctx.strokeRect((westX + eastX) * 0.5 - 7 * s, deckY - 15 * s, 14 * s, 11.5 * s);
  ctx.fillStyle = PALETTE.parts.plankFill;
  ctx.fillRect(eastX - 6 * s, deckY - 22 * s, 4.5 * s, 18.5 * s);

  // Pulsing red/orange critical stress nodes on structural joints
  const pulse = 0.55 + 0.45 * Math.sin(timeSec * 5.2);
  const joints = [
    [westX, groundY - 2],
    [eastX, groundY - 2],
    [westX, deckY],
    [eastX, deckY],
  ];
  for (const [jx, jy] of joints) {
    ctx.fillStyle = PALETTE.stress.critical;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(jx, jy, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.amberBright;
    ctx.beginPath();
    ctx.arc(jx, jy, 1.7 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blueprint wrecking pendulum arc from left toward pump house
  const pivotX = w * 0.25;
  const pivotY = h * 0.26;
  const swing = Math.sin(timeSec * 2.2) * 0.22;
  const armLen = h * 0.36;
  const bobX = pivotX + Math.sin(0.55 + swing) * armLen;
  const bobY = pivotY + Math.cos(0.55 + swing) * armLen;

  ctx.save();
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(pivotX - 10 * s, groundY);
  ctx.lineTo(pivotX, pivotY);
  ctx.lineTo(pivotX + 10 * s, groundY);
  ctx.stroke();

  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(bobX, bobY);
  ctx.stroke();

  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(bobX, bobY, 5.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawFlowArrow(ctx, bobX + 8 * s, bobY, westX - 8 * s, groundY - legH * 0.45, PALETTE.stress.high, timeSec);
}

function drawHighRiseRecoveryScene(ctx, w, h, timeSec) {
  const groundY = h * 0.82;
  const deckY = h * 0.38;
  const s = Math.min(w / 220, h / 104);

  // Ground floor
  drawTerrainPolygon(
    ctx,
    [[0, groundY], [w, groundY], [w, h], [0, h]],
    PALETTE.rockTop,
    PALETTE.rockMid,
  );

  // Elevated industrial platform column + deck on left
  ctx.fillStyle = PALETTE.steelMid;
  ctx.strokeStyle = PALETTE.bgDeep;
  ctx.lineWidth = 1.3;
  ctx.fillRect(w * 0.16, deckY, 6 * s, groundY - deckY);
  ctx.strokeRect(w * 0.16, deckY, 6 * s, groundY - deckY);
  ctx.fillRect(w * 0.12, deckY, w * 0.30, 5.5 * s);
  ctx.strokeRect(w * 0.12, deckY, w * 0.30, 5.5 * s);

  // Diagonal truss brace under upper deck
  ctx.strokeStyle = PALETTE.steelLight;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(w * 0.16 + 6 * s, groundY - 12 * s);
  ctx.lineTo(w * 0.34, deckY + 5.5 * s);
  ctx.stroke();

  // Equipment crate perched on the 5.4 m upper deck
  const crateSize = 11 * s;
  drawMiniCrate(ctx, w * 0.34, deckY - crateSize * 0.5, crateSize, true);

  // Ground recovery bay on right
  drawDropZone(ctx, w * 0.57, groundY - h * 0.24, w * 0.30, h * 0.24, timeSec);

  // Blueprint crane reach & curved controlled descent trajectory
  ctx.save();
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -timeSec * 16;
  ctx.beginPath();
  ctx.moveTo(w * 0.40, deckY - 4 * s);
  ctx.quadraticCurveTo(w * 0.66, deckY - 6 * s, w * 0.72, groundY - h * 0.18);
  ctx.stroke();
  ctx.setLineDash([]);

  // Downward target chevron at landing point
  const tipX = w * 0.72;
  const tipY = groundY - h * 0.14;
  ctx.fillStyle = PALETTE.tealBright;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(tipX - 4.5 * s, tipY - 6 * s);
  ctx.lineTo(tipX + 4.5 * s, tipY - 6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLastBridgeScene(ctx, w, h, timeSec) {
  const deckY = h * 0.63;
  const s = Math.min(w / 220, h / 104);

  // Wider deep canyon banks
  drawTerrainPolygon(
    ctx,
    [
      [0, deckY],
      [w * 0.28, deckY],
      [w * 0.28, deckY + h * 0.15],
      [w * 0.21, h],
      [0, h],
    ],
    PALETTE.sandMid,
    '#39231f',
  );

  drawTerrainPolygon(
    ctx,
    [
      [w * 0.72, deckY],
      [w, deckY],
      [w, h],
      [w * 0.79, h],
      [w * 0.72, deckY + h * 0.15],
    ],
    PALETTE.sandMid,
    '#39231f',
  );

  // Truss bridge silhouette rendered in STRESS VISION heat colors
  const leftX = w * 0.27;
  const rightX = w * 0.73;
  const bays = 5;
  const bayW = (rightX - leftX) / bays;
  const trussH = h * 0.18;
  const loadWave = (Math.sin(timeSec * 1.9) + 1) * 0.5;

  ctx.save();
  ctx.lineWidth = 2.0 * s;
  for (let i = 0; i < bays; i += 1) {
    const x0 = leftX + i * bayW;
    const x1 = x0 + bayW;
    const centerDist = Math.abs((i + 0.5) / bays - (0.35 + loadWave * 0.3));
    const segColor = centerDist < 0.14
      ? PALETTE.stress.high
      : centerDist < 0.3
        ? PALETTE.stress.warn
        : PALETTE.stress.safe;

    ctx.strokeStyle = segColor;
    // Bottom deck chord
    ctx.beginPath();
    ctx.moveTo(x0, deckY);
    ctx.lineTo(x1, deckY);
    ctx.stroke();

    // Diagonal V-truss struts
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(x0, deckY);
    ctx.lineTo((x0 + x1) * 0.5, deckY - trussH);
    ctx.lineTo(x1, deckY);
    ctx.stroke();

    // Top chord connecting peaks
    if (i < bays - 1) {
      ctx.beginPath();
      ctx.moveTo((x0 + x1) * 0.5, deckY - trussH);
      ctx.lineTo((x0 + x1) * 0.5 + bayW, deckY - trussH);
      ctx.stroke();
    }
    ctx.lineWidth = 2.0 * s;
  }
  ctx.restore();

  // Automated loaded inspection cart crossing onto the bridge
  drawMiniCart(ctx, w * 0.22, deckY, s * 0.88, timeSec * 2.0, false);

  // Inspection checkpoint on east bank
  drawDropZone(ctx, w * 0.77, deckY - h * 0.24, w * 0.18, h * 0.24, timeSec);
}

function drawSalvageRunScene(ctx, w, h, timeSec) {
  const s = Math.min(w / 220, h / 104);

  // Rolling wasteland wash: west bench -> central ridge -> valley dip -> east salvage depot
  const surface = [
    [0, h * 0.67],
    [w * 0.22, h * 0.67],
    [w * 0.38, h * 0.62],
    [w * 0.50, h * 0.62],
    [w * 0.61, h * 0.78],
    [w * 0.70, h * 0.78],
    [w * 0.79, h * 0.68],
    [w, h * 0.68],
  ];

  drawTerrainPolygon(
    ctx,
    [...surface, [w, h], [0, h]],
    PALETTE.sandLight,
    PALETTE.sandDark,
  );

  // Two marked salvage crates along broken ground
  const crateSize = 10 * s;
  drawMiniCrate(ctx, w * 0.16, h * 0.67 - crateSize * 0.5, crateSize, true);
  drawMiniCrate(ctx, w * 0.44, h * 0.62 - crateSize * 0.5, crateSize, true);

  // Pulsing locator diamonds above both crates
  const pulse = 0.6 + 0.4 * Math.sin(timeSec * 3.4);
  ctx.save();
  ctx.fillStyle = PALETTE.amberBright;
  ctx.globalAlpha = pulse;
  for (const [cx, cy] of [[w * 0.16, h * 0.46], [w * 0.44, h * 0.41]]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 4 * s);
    ctx.lineTo(cx + 3.5 * s, cy);
    ctx.lineTo(cx, cy + 4 * s);
    ctx.lineTo(cx - 3.5 * s, cy);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Dotted salvage route hugging the rolling ground toward east depot
  ctx.save();
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -timeSec * 15;
  ctx.beginPath();
  ctx.moveTo(w * 0.20, h * 0.56);
  ctx.quadraticCurveTo(w * 0.34, h * 0.48, w * 0.49, h * 0.52);
  ctx.quadraticCurveTo(w * 0.64, h * 0.66, w * 0.80, h * 0.55);
  ctx.stroke();
  ctx.restore();

  // Salvage depot at east end
  drawDropZone(ctx, w * 0.80, h * 0.68 - h * 0.24, w * 0.17, h * 0.24, timeSec);
}

function drawCardFrameOverlay(ctx, w, h) {
  // Subtle viewfinder corner ticks & crisp inset border
  const tick = Math.max(6, Math.min(w, h) * 0.09);
  ctx.strokeStyle = 'rgba(63, 208, 180, 0.38)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(4, 4 + tick);
  ctx.lineTo(4, 4);
  ctx.lineTo(4 + tick, 4);
  // Top-right
  ctx.moveTo(w - 4 - tick, 4);
  ctx.lineTo(w - 4, 4);
  ctx.lineTo(w - 4, 4 + tick);
  // Bottom-left
  ctx.moveTo(4, h - 4 - tick);
  ctx.lineTo(4, h - 4);
  ctx.lineTo(4 + tick, h - 4);
  // Bottom-right
  ctx.moveTo(w - 4 - tick, h - 4);
  ctx.lineTo(w - 4, h - 4);
  ctx.lineTo(w - 4, h - 4 - tick);
  ctx.stroke();

  // Thin outer metallic border
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
}

/**
 * Draws a miniature procedural scene silhouette for a SCRAPLINE engineering contract.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} missionId - One of first_shift, canyon_transit, demolition_order,
 *   high_rise_recovery, last_bridge (or the_last_bridge), salvage_run
 * @param {number} w - Card width in canvas pixels
 * @param {number} h - Card height in canvas pixels
 * @param {number} [timeSec=0] - Elapsed seconds for subtle live animation
 */
export function drawMissionCard(ctx, missionId, w, h, timeSec = 0) {
  if (!ctx) return;
  const width = Number.isFinite(w) && w > 0 ? w : (ctx.canvas ? ctx.canvas.width : 240);
  const height = Number.isFinite(h) && h > 0 ? h : (ctx.canvas ? ctx.canvas.height : 112);
  const t = Number.isFinite(timeSec) ? timeSec : 0;
  const id = resolveMissionId(missionId);
  const theme = getThemePalette(MISSION_THEMES[id]);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();

  drawCardBackdrop(ctx, width, height, theme, t);

  if (id === 'first_shift') {
    drawFirstShiftScene(ctx, width, height, t);
  } else if (id === 'canyon_transit') {
    drawCanyonTransitScene(ctx, width, height, t);
  } else if (id === 'demolition_order') {
    drawDemolitionOrderScene(ctx, width, height, t);
  } else if (id === 'high_rise_recovery') {
    drawHighRiseRecoveryScene(ctx, width, height, t);
  } else if (id === 'last_bridge') {
    drawLastBridgeScene(ctx, width, height, t);
  } else {
    drawSalvageRunScene(ctx, width, height, t);
  }

  drawCardFrameOverlay(ctx, width, height);
  ctx.restore();
}
