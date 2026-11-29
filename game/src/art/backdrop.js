/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * Procedural multi-layer parallax backdrop renderer for all five game themes.
 *
 * Design rules:
 * - Pure Canvas 2D, zero external assets, deterministic (no per-frame Math.random).
 * - Atmospheric perspective keeps background contrast deliberately lower than
 *   foreground terrain and player-built machinery so nothing is mistaken for an
 *   interactive physics object.
 */

import { getThemePalette } from './palette.js';

export const THEME_IDS = Object.freeze([
  'proving_ground',
  'desert',
  'canyon',
  'industrial',
  'ruins',
]);

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function hash1D(index, seed) {
  const s = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function normalizeView(ctx, view) {
  const canvas = ctx && ctx.canvas;
  const width = (view && Number.isFinite(view.width) && view.width > 0)
    ? view.width
    : (canvas ? canvas.width : 1280);
  const height = (view && Number.isFinite(view.height) && view.height > 0)
    ? view.height
    : (canvas ? canvas.height : 720);
  const camX = (view && Number.isFinite(view.camX)) ? view.camX : 0;
  const camY = (view && Number.isFinite(view.camY)) ? view.camY : 0;
  const zoom = (view && Number.isFinite(view.zoom) && view.zoom > 0) ? view.zoom : 32;
  return { width, height, camX, camY, zoom };
}

function drawSkyLayer(ctx, width, height, theme, timeSec) {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(0.54, theme.skyMid);
  skyGrad.addColorStop(1, theme.skyHorizon);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle celestial disc and atmospheric scatter glow
  const sunX = width * theme.sunX;
  const sunY = height * theme.sunY;
  const glowRadius = Math.max(width, height) * 0.34;

  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, glowRadius);
  halo.addColorStop(0, theme.sunGlow);
  halo.addColorStop(0.45, theme.sunGlow);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);

  // Soft hazy sun disc
  const discRadius = Math.min(width, height) * (theme.id === 'desert' ? 0.052 : 0.036);
  const discGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, discRadius * 1.45);
  discGrad.addColorStop(0, theme.sunCore);
  discGrad.addColorStop(0.65, theme.sunGlow);
  discGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalAlpha = theme.id === 'industrial' || theme.id === 'ruins' ? 0.42 : 0.68;
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, discRadius * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Slow drifting high-altitude dust/cloud bands
  drawCloudBands(ctx, width, height, theme, timeSec);
}

function drawCloudBands(ctx, width, height, theme, timeSec) {
  ctx.save();
  ctx.fillStyle = theme.cloudColor;
  const drift = timeSec * 5.5;
  const bandCount = 5;

  for (let i = 0; i < bandCount; i += 1) {
    const span = width + 420;
    const baseOffset = hash1D(i + 1, 7) * span;
    const cx = ((baseOffset + drift * (0.45 + i * 0.14)) % span) - 210;
    const cy = height * (0.11 + i * 0.075);
    const bandW = 190 + hash1D(i + 3, 19) * 210;
    const bandH = 14 + hash1D(i + 5, 29) * 18;

    ctx.beginPath();
    ctx.ellipse(cx, cy, bandW, bandH, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + bandW * 0.42, cy + 4, bandW * 0.62, bandH * 0.72, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - bandW * 0.36, cy + 3, bandW * 0.55, bandH * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function sampleRidgeHeight(worldX, mode, seed) {
  const x = worldX * 0.0042;
  if (mode === 'dunes') {
    const wave = Math.sin(x * 1.15 + seed) * 0.55
      + Math.sin(x * 2.4 + seed * 1.9) * 0.28
      + Math.cos(x * 0.55 - seed) * 0.17;
    return 0.5 + wave * 0.45;
  }
  if (mode === 'mesas') {
    const raw = Math.sin(x * 1.35 + seed) * 0.6 + Math.sin(x * 3.1 + seed * 2.1) * 0.32;
    // Quantize into stepped flat-top canyon buttes
    const stepped = Math.round((raw + 1) * 2.2) / 4.4;
    const micro = Math.sin(x * 9.5 + seed) * 0.03;
    return clamp(stepped + micro, 0.08, 0.98);
  }
  if (mode === 'skyline') {
    const block = Math.floor(worldX / 68);
    const h = hash1D(block, seed);
    const jagged = hash1D(block * 3 + 1, seed + 5) * 0.14;
    return h > 0.28 ? clamp(0.22 + h * 0.68 + jagged, 0.15, 0.96) : 0.18;
  }
  // Default rolling wasteland hills
  const hills = Math.sin(x * 0.95 + seed) * 0.48
    + Math.sin(x * 2.15 + seed * 1.4) * 0.28
    + Math.sin(x * 4.7 + seed * 2.3) * 0.14;
  return 0.48 + hills * 0.44;
}

function drawParallaxRidge(ctx, width, height, baseHorizonY, camX, zoom, parallax, amplitude, mode, seed, fillColor) {
  const stepPx = mode === 'skyline' ? 16 : 24;
  const scrollX = camX * zoom * parallax;

  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.moveTo(-stepPx, height + 4);

  for (let sx = -stepPx; sx <= width + stepPx; sx += stepPx) {
    const worldSample = sx + scrollX;
    const n = sampleRidgeHeight(worldSample, mode, seed);
    const py = baseHorizonY - n * amplitude;
    ctx.lineTo(sx, py);
  }

  ctx.lineTo(width + stepPx, height + 4);
  ctx.closePath();
  ctx.fill();
}

function drawProvingGroundLandmarks(ctx, width, horizonY, scrollX, theme, timeSec) {
  const spacing = 460;
  const startCell = Math.floor((scrollX - 240) / spacing);
  const endCell = Math.ceil((scrollX + width + 240) / spacing);

  ctx.save();
  for (let cell = startCell; cell <= endCell; cell += 1) {
    const sx = cell * spacing - scrollX;
    const kind = ((cell % 3) + 3) % 3;

    ctx.fillStyle = theme.structureFar;
    ctx.strokeStyle = theme.structureFar;

    if (kind === 0) {
      // Distant proving-ground gantry truss frame
      const h = 112;
      const w = 132;
      ctx.fillRect(sx - w * 0.5, horizonY - h, 10, h + 40);
      ctx.fillRect(sx + w * 0.5 - 10, horizonY - h, 10, h + 40);
      ctx.fillRect(sx - w * 0.58, horizonY - h, w * 1.16, 12);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const x0 = sx - w * 0.5 + 10 + i * ((w - 20) / 4);
        const x1 = x0 + (w - 20) / 4;
        ctx.moveTo(x0, horizonY - h + 12);
        ctx.lineTo(x1, horizonY - h + 32);
        ctx.moveTo(x1, horizonY - h + 12);
        ctx.lineTo(x0, horizonY - h + 32);
      }
      ctx.stroke();
    } else if (kind === 1) {
      // Telemetry radar dome & test hangar
      ctx.beginPath();
      ctx.arc(sx, horizonY - 22, 34, Math.PI, 0);
      ctx.lineTo(sx + 34, horizonY + 30);
      ctx.lineTo(sx - 34, horizonY + 30);
      ctx.closePath();
      ctx.fill();

      // Antenna mast with slow telemetry pulse
      ctx.fillRect(sx + 54, horizonY - 96, 4, 110);
      ctx.fillRect(sx + 44, horizonY - 78, 24, 3);
      const pulse = 0.45 + 0.55 * Math.sin(timeSec * 2.2 + cell);
      ctx.fillStyle = theme.accentLight;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(sx + 56, horizonY - 98, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Sloped concrete testing bunker & range markers
      ctx.beginPath();
      ctx.moveTo(sx - 68, horizonY + 30);
      ctx.lineTo(sx - 56, horizonY - 28);
      ctx.lineTo(sx + 48, horizonY - 28);
      ctx.lineTo(sx + 70, horizonY + 30);
      ctx.closePath();
      ctx.fill();

      // Range mast
      ctx.fillRect(sx - 98, horizonY - 68, 3, 86);
      ctx.fillRect(sx - 104, horizonY - 56, 15, 2);
    }
  }

  // Subtle horizon telemetry reference rule (reinforces engineering blueprint mood)
  ctx.strokeStyle = theme.gridTint;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, horizonY - 12);
  ctx.lineTo(width, horizonY - 12);
  const tickStep = 64;
  const tickStart = -((scrollX % tickStep) + tickStep) % tickStep;
  for (let x = tickStart; x < width; x += tickStep) {
    ctx.moveTo(x, horizonY - 18);
    ctx.lineTo(x, horizonY - 6);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDesertLandmarks(ctx, width, horizonY, scrollX, theme, timeSec) {
  const spacing = 420;
  const startCell = Math.floor((scrollX - 220) / spacing);
  const endCell = Math.ceil((scrollX + width + 220) / spacing);

  ctx.save();
  for (let cell = startCell; cell <= endCell; cell += 1) {
    const sx = cell * spacing - scrollX;
    const kind = ((cell % 3) + 3) % 3;

    ctx.fillStyle = theme.structureFar;
    ctx.strokeStyle = theme.structureFar;

    if (kind === 0) {
      // Weathered wind turbine slowly turning in desert breeze
      const hubY = horizonY - 118;
      ctx.beginPath();
      ctx.moveTo(sx - 6, horizonY + 34);
      ctx.lineTo(sx - 2, hubY);
      ctx.lineTo(sx + 2, hubY);
      ctx.lineTo(sx + 6, horizonY + 34);
      ctx.closePath();
      ctx.fill();

      const bladeAngle = timeSec * 0.38 + cell * 1.3;
      ctx.lineWidth = 3.2;
      for (let b = 0; b < 3; b += 1) {
        const a = bladeAngle + (b * Math.PI * 2) / 3;
        const len = b === 2 ? 32 : 46; // One weathered shorter blade for wasteland character
        ctx.beginPath();
        ctx.moveTo(sx, hubY);
        ctx.lineTo(sx + Math.cos(a) * len, hubY + Math.sin(a) * len);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(sx, hubY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 1) {
      // Distant nodding oil pumpjack silhouette
      const baseY = horizonY + 8;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx - 18, baseY + 22);
      ctx.lineTo(sx, baseY - 36);
      ctx.lineTo(sx + 18, baseY + 22);
      ctx.stroke();

      const rockAngle = Math.sin(timeSec * 0.75 + cell) * 0.22;
      ctx.save();
      ctx.translate(sx, baseY - 36);
      ctx.rotate(rockAngle);
      ctx.fillRect(-34, -3, 66, 6);
      // Horsehead counterweight arc
      ctx.beginPath();
      ctx.arc(32, 0, 12, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.fill();
      ctx.restore();
    } else {
      // Abandoned desert relay tower & water tank
      ctx.fillRect(sx - 44, horizonY - 46, 32, 22);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx - 40, horizonY - 24);
      ctx.lineTo(sx - 46, horizonY + 28);
      ctx.moveTo(sx - 16, horizonY - 24);
      ctx.lineTo(sx - 10, horizonY + 28);
      ctx.moveTo(sx + 28, horizonY + 28);
      ctx.lineTo(sx + 40, horizonY - 82);
      ctx.lineTo(sx + 52, horizonY + 28);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCanyonLandmarks(ctx, width, horizonY, scrollX, theme) {
  const spacing = 540;
  const startCell = Math.floor((scrollX - 280) / spacing);
  const endCell = Math.ceil((scrollX + width + 280) / spacing);

  ctx.save();
  ctx.fillStyle = theme.structureFar;
  ctx.strokeStyle = theme.structureFar;

  for (let cell = startCell; cell <= endCell; cell += 1) {
    const sx = cell * spacing - scrollX;
    const kind = ((cell % 2) + 2) % 2;

    if (kind === 0) {
      // Distant collapsed canyon suspension bridge towers with severed cables
      const towerH = 128;
      const span = 175;
      for (const side of [-1, 1]) {
        const tx = sx + side * (span * 0.5);
        ctx.fillRect(tx - 7, horizonY - towerH, 14, towerH + 48);
        ctx.fillRect(tx - 16, horizonY - towerH + 22, 32, 7);
        ctx.fillRect(tx - 15, horizonY - towerH + 62, 30, 7);
      }
      // Severed drooping cables
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - span * 0.5, horizonY - towerH + 6);
      ctx.quadraticCurveTo(sx - 24, horizonY - 38, sx - 8, horizonY - 12);
      ctx.moveTo(sx + span * 0.5, horizonY - towerH + 6);
      ctx.quadraticCurveTo(sx + 34, horizonY - 52, sx + 18, horizonY - 26);
      ctx.stroke();
    } else {
      // Tall weathered monolith spires
      ctx.beginPath();
      ctx.moveTo(sx - 32, horizonY + 42);
      ctx.lineTo(sx - 20, horizonY - 94);
      ctx.lineTo(sx + 6, horizonY - 102);
      ctx.lineTo(sx + 24, horizonY - 72);
      ctx.lineTo(sx + 36, horizonY + 42);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawIndustrialLandmarks(ctx, width, horizonY, scrollX, theme, timeSec) {
  const spacing = 480;
  const startCell = Math.floor((scrollX - 240) / spacing);
  const endCell = Math.ceil((scrollX + width + 240) / spacing);

  ctx.save();
  for (let cell = startCell; cell <= endCell; cell += 1) {
    const sx = cell * spacing - scrollX;
    const kind = ((cell % 3) + 3) % 3;

    ctx.fillStyle = theme.structureFar;
    ctx.strokeStyle = theme.structureFar;

    if (kind === 0) {
      // Hyperbolic cooling tower + twin exhaust stacks
      ctx.beginPath();
      ctx.moveTo(sx - 56, horizonY + 40);
      ctx.quadraticCurveTo(sx - 32, horizonY - 40, sx - 38, horizonY - 104);
      ctx.lineTo(sx + 38, horizonY - 104);
      ctx.quadraticCurveTo(sx + 32, horizonY - 40, sx + 56, horizonY + 40);
      ctx.closePath();
      ctx.fill();

      // Subtle rising vapor plume
      ctx.save();
      ctx.fillStyle = theme.cloudColor;
      for (let p = 0; p < 3; p += 1) {
        const phase = ((timeSec * 0.18 + p * 0.33 + cell * 0.2) % 1);
        const px = sx + phase * 55 + Math.sin(phase * 5 + cell) * 8;
        const py = horizonY - 112 - phase * 68;
        const pr = 16 + phase * 26;
        ctx.globalAlpha = (1 - phase) * 0.7;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (kind === 1) {
      // Heavy shipyard gantry crane
      ctx.fillRect(sx - 68, horizonY - 116, 12, 152);
      ctx.fillRect(sx + 34, horizonY - 116, 12, 152);
      ctx.fillRect(sx - 96, horizonY - 122, 198, 12);
      // Angled crane jib
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx + 40, horizonY - 120);
      ctx.lineTo(sx + 106, horizonY - 156);
      ctx.lineTo(sx + 84, horizonY - 116);
      ctx.stroke();

      // Slow blinking aviation obstacle beacon
      const blink = Math.sin(timeSec * 2.4 + cell * 1.7) > 0.35 ? 0.85 : 0.15;
      ctx.fillStyle = theme.accentLight;
      ctx.globalAlpha = blink;
      ctx.beginPath();
      ctx.arc(sx + 106, horizonY - 156, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      // Industrial smokestacks & spherical storage tanks
      ctx.fillRect(sx - 62, horizonY - 126, 11, 160);
      ctx.fillRect(sx - 36, horizonY - 102, 10, 136);
      ctx.beginPath();
      ctx.arc(sx + 26, horizonY - 16, 28, 0, Math.PI * 2);
      ctx.arc(sx + 76, horizonY - 12, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRuinsLandmarks(ctx, width, horizonY, scrollX, theme) {
  const spacing = 430;
  const startCell = Math.floor((scrollX - 220) / spacing);
  const endCell = Math.ceil((scrollX + width + 220) / spacing);

  ctx.save();
  ctx.fillStyle = theme.structureFar;
  ctx.strokeStyle = theme.structureFar;

  for (let cell = startCell; cell <= endCell; cell += 1) {
    const sx = cell * spacing - scrollX;
    const kind = ((cell % 3) + 3) % 3;

    if (kind === 0) {
      // Tilted ruined high-rise steel skeleton
      ctx.save();
      ctx.translate(sx, horizonY + 26);
      ctx.rotate(-0.11);
      ctx.fillRect(-34, -124, 68, 128);
      // Hollow broken window bays using sky-tinted cutouts? Avoid cutout overwrite; draw protruding rebar/girders
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-26, -124);
      ctx.lineTo(-28, -146);
      ctx.moveTo(-6, -124);
      ctx.lineTo(-2, -154);
      ctx.moveTo(16, -124);
      ctx.lineTo(22, -140);
      ctx.stroke();
      ctx.restore();
    } else if (kind === 1) {
      // Broken overpass piers with tilted slab
      for (let i = -1; i <= 1; i += 1) {
        ctx.fillRect(sx + i * 54 - 7, horizonY - 56, 14, 92);
      }
      ctx.save();
      ctx.translate(sx - 20, horizonY - 58);
      ctx.rotate(0.08);
      ctx.fillRect(-52, -7, 118, 12);
      ctx.restore();
      ctx.save();
      ctx.translate(sx + 68, horizonY - 46);
      ctx.rotate(-0.24);
      ctx.fillRect(-26, -6, 68, 11);
      ctx.restore();
    } else {
      // Leaning lattice communications mast over scrap mound
      ctx.beginPath();
      ctx.moveTo(sx - 74, horizonY + 34);
      ctx.lineTo(sx - 26, horizonY - 18);
      ctx.lineTo(sx + 22, horizonY - 26);
      ctx.lineTo(sx + 78, horizonY + 34);
      ctx.closePath();
      ctx.fill();

      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx - 8, horizonY - 18);
      ctx.lineTo(sx + 26, horizonY - 128);
      ctx.lineTo(sx + 18, horizonY - 16);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawAtmosphericHaze(ctx, width, height, horizonY, theme) {
  const topY = Math.max(0, horizonY - height * 0.28);
  const bottomY = Math.min(height, horizonY + height * 0.36);
  const haze = ctx.createLinearGradient(0, topY, 0, bottomY);
  haze.addColorStop(0, theme.hazeTop);
  haze.addColorStop(0.55, theme.hazeBottom);
  haze.addColorStop(1, theme.hazeTop);
  ctx.fillStyle = haze;
  ctx.fillRect(0, topY, width, bottomY - topY);
}

function drawDustMotes(ctx, width, height, camX, camY, zoom, theme, timeSec) {
  ctx.save();
  ctx.fillStyle = theme.dustColor;
  const count = 26;
  const parallaxX = camX * zoom * 0.22;
  const parallaxY = -camY * zoom * 0.14;

  for (let i = 0; i < count; i += 1) {
    const seedX = hash1D(i + 1, 41) * (width + 120);
    const seedY = hash1D(i + 1, 73) * (height + 80);
    const speed = 7 + hash1D(i + 1, 97) * 14;
    const radius = 0.9 + hash1D(i + 1, 131) * 1.4;

    const rawX = seedX + timeSec * speed - parallaxX;
    const rawY = seedY + Math.sin(timeSec * 0.55 + i * 1.7) * 14 - parallaxY;

    const x = ((rawX % (width + 40)) + (width + 40)) % (width + 40) - 20;
    const y = ((rawY % (height + 40)) + (height + 40)) % (height + 40) - 20;

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCameraVignette(ctx, width, height) {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const innerR = Math.min(width, height) * 0.42;
  const outerR = Math.hypot(width, height) * 0.58;

  const vignette = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(7, 9, 11, 0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

/**
 * Draws the layered parallax backdrop for the active mission or sandbox theme.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ width: number, height: number, camX: number, camY: number, zoom: number }} view
 * @param {'proving_ground' | 'desert' | 'canyon' | 'industrial' | 'ruins'} themeId
 * @param {number} [timeSec=0]
 */
export function drawBackdrop(ctx, view, themeId, timeSec = 0) {
  if (!ctx) return;
  const { width, height, camX, camY, zoom } = normalizeView(ctx, view);
  const theme = getThemePalette(themeId);
  const t = Number.isFinite(timeSec) ? timeSec : 0;

  // World y is UP: raising camY shifts the distant horizon gently downward
  const horizonBase = clamp(height * 0.64 + camY * zoom * 0.075, height * 0.36, height * 0.84);

  ctx.save();

  // 1. Sky gradient, sun glow, and high-altitude dust clouds
  drawSkyLayer(ctx, width, height, theme, t);

  // 2. Distant ridge silhouette
  const farMode = theme.id === 'desert'
    ? 'dunes'
    : theme.id === 'canyon'
      ? 'mesas'
      : theme.id === 'ruins'
        ? 'skyline'
        : 'hills';
  drawParallaxRidge(
    ctx,
    width,
    height,
    horizonBase - 8,
    camX,
    zoom,
    0.055,
    height * 0.19,
    farMode,
    1.7,
    theme.farRidge,
  );

  // 3. Theme-specific far wasteland/industrial landmarks
  const landmarkScrollX = camX * zoom * 0.105;
  const landmarkHorizonY = horizonBase + 6;
  if (theme.id === 'proving_ground') {
    drawProvingGroundLandmarks(ctx, width, landmarkHorizonY, landmarkScrollX, theme, t);
  } else if (theme.id === 'desert') {
    drawDesertLandmarks(ctx, width, landmarkHorizonY, landmarkScrollX, theme, t);
  } else if (theme.id === 'canyon') {
    drawCanyonLandmarks(ctx, width, landmarkHorizonY, landmarkScrollX, theme);
  } else if (theme.id === 'industrial') {
    drawIndustrialLandmarks(ctx, width, landmarkHorizonY, landmarkScrollX, theme, t);
  } else {
    drawRuinsLandmarks(ctx, width, landmarkHorizonY, landmarkScrollX, theme);
  }

  // 4. Midground ridge silhouette (softly anchors landmarks into the landscape)
  const midMode = theme.id === 'desert'
    ? 'dunes'
    : theme.id === 'canyon'
      ? 'mesas'
      : 'hills';
  drawParallaxRidge(
    ctx,
    width,
    height,
    horizonBase + 46,
    camX,
    zoom,
    0.155,
    height * 0.13,
    midMode,
    5.3,
    theme.midRidge,
  );

  // 5. Atmospheric perspective haze separates background from gameplay parts
  drawAtmosphericHaze(ctx, width, height, horizonBase + 10, theme);

  // 6. Subtle drifting dust motes and gentle console camera vignette
  drawDustMotes(ctx, width, height, camX, camY, zoom, theme, t);
  drawCameraVignette(ctx, width, height);

  ctx.restore();
}
