/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * Unified procedural art runtime registered onto globalThis.SCRAPLINE.art.
 *
 * Works as a standard <script defer src="src/art/classic.js"> under both
 * local file opening and local HTTP servers, and also serves as the single
 * source of truth re-exported by palette.js, backdrop.js, logo.js, and
 * mission-cards.js ES module wrappers.
 *
 * Pure Canvas 2D, zero external assets, deterministic per-frame rendering.
 */

(function registerScraplineArt(root) {
  'use strict';

  const namespace = root.SCRAPLINE = root.SCRAPLINE || {};
  if (namespace.art && namespace.art.__ready) {
    return;
  }

  /* ========================================================================
     1. Master Color Palette & Theme Tokens
     ======================================================================== */

  const PALETTE = Object.freeze({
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

    // STRESS VISION thresholds (CONTRACT.md §4)
    stress: Object.freeze({
      safe: '#3fd0b4',
      warn: '#f2c14e',
      high: '#f08a3c',
      critical: '#e5483b',
    }),

    // Procedural part material colors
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

    // Five wasteland environment themes (bright warm daylight/dusk skies + desaturated far ridges so dark steel rigs pop)
    themes: Object.freeze({
      proving_ground: Object.freeze({
        id: 'proving_ground',
        label: 'Proving Ground',
        skyTop: '#8aa4aa',
        skyMid: '#dfc498',
        skyHorizon: '#f4ddb2',
        sunCore: '#fff9e6',
        sunGlow: 'rgba(255, 232, 168, 0.42)',
        sunX: 0.74,
        sunY: 0.22,
        cloudColor: 'rgba(255, 246, 224, 0.28)',
        farRidge: '#c6b69d',
        midRidge: '#b1a089',
        nearRidge: '#9c8b75',
        structureFar: '#b8a892',
        structureMid: '#a3937e',
        accentLight: 'rgba(229, 130, 36, 0.65)',
        hazeTop: 'rgba(244, 221, 178, 0.0)',
        hazeBottom: 'rgba(245, 223, 182, 0.50)',
        dustColor: 'rgba(255, 245, 218, 0.38)',
        gridTint: 'rgba(56, 78, 84, 0.11)',
      }),

      desert: Object.freeze({
        id: 'desert',
        label: 'Scrap Wastes',
        skyTop: '#a4b2ac',
        skyMid: '#e6be82',
        skyHorizon: '#f8e0ae',
        sunCore: '#fffbe8',
        sunGlow: 'rgba(255, 225, 145, 0.48)',
        sunX: 0.68,
        sunY: 0.24,
        cloudColor: 'rgba(255, 242, 210, 0.26)',
        farRidge: '#cfb38e',
        midRidge: '#bc9e79',
        nearRidge: '#a78865',
        structureFar: '#c2a683',
        structureMid: '#ae9170',
        accentLight: 'rgba(232, 152, 36, 0.60)',
        hazeTop: 'rgba(248, 224, 174, 0.0)',
        hazeBottom: 'rgba(248, 224, 174, 0.54)',
        dustColor: 'rgba(255, 243, 210, 0.42)',
        gridTint: 'rgba(110, 78, 42, 0.09)',
      }),

      canyon: Object.freeze({
        id: 'canyon',
        label: 'Fractured Canyon',
        skyTop: '#8f8896',
        skyMid: '#e2a373',
        skyHorizon: '#f6cfa0',
        sunCore: '#fff4dc',
        sunGlow: 'rgba(255, 198, 132, 0.44)',
        sunX: 0.30,
        sunY: 0.23,
        cloudColor: 'rgba(255, 232, 206, 0.26)',
        farRidge: '#c59f88',
        midRidge: '#b18a74',
        nearRidge: '#9a7562',
        structureFar: '#b8927c',
        structureMid: '#a37e69',
        accentLight: 'rgba(235, 120, 48, 0.62)',
        hazeTop: 'rgba(246, 207, 160, 0.0)',
        hazeBottom: 'rgba(244, 204, 158, 0.50)',
        dustColor: 'rgba(255, 236, 208, 0.36)',
        gridTint: 'rgba(112, 66, 48, 0.09)',
      }),

      industrial: Object.freeze({
        id: 'industrial',
        label: 'Rustworks Sector',
        skyTop: '#8d989b',
        skyMid: '#d5bea0',
        skyHorizon: '#edd4b0',
        sunCore: '#fff6df',
        sunGlow: 'rgba(250, 214, 156, 0.38)',
        sunX: 0.78,
        sunY: 0.26,
        cloudColor: 'rgba(248, 238, 220, 0.25)',
        farRidge: '#bab0a2',
        midRidge: '#a59b8e',
        nearRidge: '#8f867a',
        structureFar: '#afa598',
        structureMid: '#9a9083',
        accentLight: 'rgba(229, 72, 59, 0.72)',
        hazeTop: 'rgba(237, 212, 176, 0.0)',
        hazeBottom: 'rgba(236, 212, 178, 0.52)',
        dustColor: 'rgba(252, 240, 216, 0.34)',
        gridTint: 'rgba(64, 78, 82, 0.10)',
      }),

      ruins: Object.freeze({
        id: 'ruins',
        label: 'Iron Ruins',
        skyTop: '#96a09c',
        skyMid: '#d9cbb0',
        skyHorizon: '#efe3c8',
        sunCore: '#fff9ea',
        sunGlow: 'rgba(250, 236, 198, 0.36)',
        sunX: 0.26,
        sunY: 0.24,
        cloudColor: 'rgba(252, 246, 232, 0.26)',
        farRidge: '#bfb7a6',
        midRidge: '#aba393',
        nearRidge: '#948c7d',
        structureFar: '#b5ad9c',
        structureMid: '#9f9788',
        accentLight: 'rgba(226, 160, 44, 0.58)',
        hazeTop: 'rgba(239, 227, 200, 0.0)',
        hazeBottom: 'rgba(238, 226, 200, 0.54)',
        dustColor: 'rgba(252, 246, 230, 0.34)',
        gridTint: 'rgba(78, 76, 68, 0.09)',
      }),
    }),
  });

  function getStressColor(load) {
    if (load >= 0.9) return PALETTE.stress.critical;
    if (load >= 0.75) return PALETTE.stress.high;
    if (load >= 0.5) return PALETTE.stress.warn;
    return PALETTE.stress.safe;
  }

  function getThemePalette(themeId) {
    return PALETTE.themes[themeId] || PALETTE.themes.proving_ground;
  }

  /* ========================================================================
     2. Shared Math & Geometry Helpers
     ======================================================================== */

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function hash1D(index, seed) {
    const s = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function drawChamferRectPath(ctx, x, y, w, h, cut) {
    ctx.beginPath();
    ctx.moveTo(x + cut, y);
    ctx.lineTo(x + w - cut, y);
    ctx.lineTo(x + w, y + cut);
    ctx.lineTo(x + w, y + h - cut);
    ctx.lineTo(x + w - cut, y + h);
    ctx.lineTo(x + cut, y + h);
    ctx.lineTo(x, y + h - cut);
    ctx.lineTo(x, y + cut);
    ctx.closePath();
  }

  /* ========================================================================
     3. Multi-Layer Parallax Backdrop Renderer (5 Themes)
     ======================================================================== */

  const THEME_IDS = Object.freeze([
    'proving_ground',
    'desert',
    'canyon',
    'industrial',
    'ruins',
  ]);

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

  function drawCloudBands(ctx, width, height, theme, timeSec) {
    ctx.save();
    const drift = timeSec * 4.5;
    for (let i = 0; i < 6; i += 1) {
      const span = width + 520;
      const baseOffset = hash1D(i + 1, 7) * span;
      const cx = ((baseOffset + drift * (0.35 + i * 0.11)) % span) - 260;
      const cy = height * (0.08 + i * 0.064);
      const bandW = 220 + hash1D(i + 3, 19) * 240;
      const bandH = 11 + hash1D(i + 5, 29) * 14;

      // Soft two-pass vertical feathering removes hard elliptical edges
      for (const pass of [0, 1]) {
        const wMul = pass === 0 ? 1.24 : 0.88;
        const hMul = pass === 0 ? 1.45 : 0.82;
        const cloudGrad = ctx.createLinearGradient(cx - bandW * wMul, cy, cx + bandW * wMul, cy);
        cloudGrad.addColorStop(0, 'rgba(255, 248, 232, 0)');
        cloudGrad.addColorStop(0.3, theme.cloudColor);
        cloudGrad.addColorStop(0.7, theme.cloudColor);
        cloudGrad.addColorStop(1, 'rgba(255, 248, 232, 0)');
        ctx.globalAlpha = pass === 0 ? 0.42 : 0.65;
        ctx.fillStyle = cloudGrad;

        ctx.beginPath();
        ctx.ellipse(cx, cy, bandW * wMul, bandH * hMul, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + bandW * 0.32, cy + 2, bandW * 0.54 * wMul, bandH * 0.72 * hMul, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - bandW * 0.30, cy + 2, bandW * 0.46 * wMul, bandH * 0.66 * hMul, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawSunbeams(ctx, width, height, sunX, sunY, theme) {
    ctx.save();
    const beamLen = Math.hypot(width, height) * 0.95;
    const baseAngle = sunX > width * 0.5 ? Math.PI * 0.68 : Math.PI * 0.32;
    const offsets = [-0.26, -0.09, 0.08, 0.24];

    for (let i = 0; i < offsets.length; i += 1) {
      const angle = baseAngle + offsets[i];
      const spread = 0.065 + (i % 2) * 0.03;
      const endX = sunX + Math.cos(angle) * beamLen;
      const endY = sunY + Math.sin(angle) * beamLen;
      const grad = ctx.createLinearGradient(sunX, sunY, endX, endY);
      grad.addColorStop(0, theme.sunGlow);
      grad.addColorStop(0.55, 'rgba(255, 242, 206, 0.04)');
      grad.addColorStop(1, 'rgba(255, 242, 206, 0)');

      ctx.globalAlpha = 0.22;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(angle - spread) * beamLen, sunY + Math.sin(angle - spread) * beamLen);
      ctx.lineTo(sunX + Math.cos(angle + spread) * beamLen, sunY + Math.sin(angle + spread) * beamLen);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSkyLayer(ctx, width, height, theme, timeSec) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.46, theme.skyMid);
    skyGrad.addColorStop(1, theme.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    const sunX = width * theme.sunX;
    const sunY = height * theme.sunY;
    const glowRadius = Math.max(width, height) * 0.42;

    const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, glowRadius);
    halo.addColorStop(0, theme.sunCore);
    halo.addColorStop(0.24, theme.sunGlow);
    halo.addColorStop(1, 'rgba(255, 240, 200, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);

    drawSunbeams(ctx, width, height, sunX, sunY, theme);

    const discRadius = Math.min(width, height) * (theme.id === 'desert' ? 0.056 : 0.044);
    const discGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, discRadius * 1.55);
    discGrad.addColorStop(0, theme.sunCore);
    discGrad.addColorStop(0.6, theme.sunGlow);
    discGrad.addColorStop(1, 'rgba(255, 245, 215, 0)');
    ctx.save();
    ctx.globalAlpha = theme.id === 'industrial' || theme.id === 'ruins' ? 0.68 : 0.88;
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, discRadius * 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCloudBands(ctx, width, height, theme, timeSec);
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
      const n = sampleRidgeHeight(sx + scrollX, mode, seed);
      ctx.lineTo(sx, baseHorizonY - n * amplitude);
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
        ctx.beginPath();
        ctx.arc(sx, horizonY - 22, 34, Math.PI, 0);
        ctx.lineTo(sx + 34, horizonY + 30);
        ctx.lineTo(sx - 34, horizonY + 30);
        ctx.closePath();
        ctx.fill();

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
        ctx.beginPath();
        ctx.moveTo(sx - 68, horizonY + 30);
        ctx.lineTo(sx - 56, horizonY - 28);
        ctx.lineTo(sx + 48, horizonY - 28);
        ctx.lineTo(sx + 70, horizonY + 30);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(sx - 98, horizonY - 68, 3, 86);
        ctx.fillRect(sx - 104, horizonY - 56, 15, 2);
      }
    }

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
          const len = b === 2 ? 32 : 46;
          ctx.beginPath();
          ctx.moveTo(sx, hubY);
          ctx.lineTo(sx + Math.cos(a) * len, hubY + Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(sx, hubY, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 1) {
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
        ctx.beginPath();
        ctx.arc(32, 0, 12, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.fill();
        ctx.restore();
      } else {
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
        const towerH = 128;
        const span = 175;
        for (const side of [-1, 1]) {
          const tx = sx + side * (span * 0.5);
          ctx.fillRect(tx - 7, horizonY - towerH, 14, towerH + 48);
          ctx.fillRect(tx - 16, horizonY - towerH + 22, 32, 7);
          ctx.fillRect(tx - 15, horizonY - towerH + 62, 30, 7);
        }
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - span * 0.5, horizonY - towerH + 6);
        ctx.quadraticCurveTo(sx - 24, horizonY - 38, sx - 8, horizonY - 12);
        ctx.moveTo(sx + span * 0.5, horizonY - towerH + 6);
        ctx.quadraticCurveTo(sx + 34, horizonY - 52, sx + 18, horizonY - 26);
        ctx.stroke();
      } else {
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
        ctx.beginPath();
        ctx.moveTo(sx - 56, horizonY + 40);
        ctx.quadraticCurveTo(sx - 32, horizonY - 40, sx - 38, horizonY - 104);
        ctx.lineTo(sx + 38, horizonY - 104);
        ctx.quadraticCurveTo(sx + 32, horizonY - 40, sx + 56, horizonY + 40);
        ctx.closePath();
        ctx.fill();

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
        ctx.fillRect(sx - 68, horizonY - 116, 12, 152);
        ctx.fillRect(sx + 34, horizonY - 116, 12, 152);
        ctx.fillRect(sx - 96, horizonY - 122, 198, 12);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sx + 40, horizonY - 120);
        ctx.lineTo(sx + 106, horizonY - 156);
        ctx.lineTo(sx + 84, horizonY - 116);
        ctx.stroke();

        const blink = Math.sin(timeSec * 2.4 + cell * 1.7) > 0.35 ? 0.85 : 0.15;
        ctx.fillStyle = theme.accentLight;
        ctx.globalAlpha = blink;
        ctx.beginPath();
        ctx.arc(sx + 106, horizonY - 156, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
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
        ctx.save();
        ctx.translate(sx, horizonY + 26);
        ctx.rotate(-0.11);
        ctx.fillRect(-34, -124, 68, 128);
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
    const parallaxX = camX * zoom * 0.22;
    const parallaxY = -camY * zoom * 0.14;

    for (let i = 0; i < 26; i += 1) {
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
    const innerR = Math.min(width, height) * 0.52;
    const outerR = Math.hypot(width, height) * 0.62;

    const vignette = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
    vignette.addColorStop(0, 'rgba(42, 30, 20, 0)');
    vignette.addColorStop(1, 'rgba(42, 30, 20, 0.14)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  /* ------------------------------------------------------------------------
     Hero Background Landmarks (one iconic low-saturation vista per theme)
     ------------------------------------------------------------------------ */

  function drawTrussBar(ctx, x0, y0, x1, y1, depth, bays) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * depth;
    const ny = (dx / len) * depth;

    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.moveTo(x0 + nx, y0 + ny);
    ctx.lineTo(x1 + nx, y1 + ny);
    for (let i = 0; i <= bays; i += 1) {
      const f = i / bays;
      const px = x0 + dx * f;
      const py = y0 + dy * f;
      ctx.moveTo(px, py);
      ctx.lineTo(px + nx, py + ny);
      if (i < bays) {
        const nf = (i + 1) / bays;
        const qx = x0 + dx * nf;
        const qy = y0 + dy * nf;
        ctx.moveTo(px, py);
        ctx.lineTo(qx + nx, qy + ny);
      }
    }
    ctx.stroke();
  }

  function drawProvingGroundHeroLandmark(ctx, width, height, baseY, camX, zoom, theme, timeSec) {
    const s = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35) * 0.84;
    const shift = clamp(-camX * zoom * 0.05, -width * 0.14, width * 0.14);
    const cx = width * 0.60 + shift;
    const towerH = 205 * s;
    const span = 250 * s;

    ctx.save();
    // Soften opacity so the proving-ground gantry stays strictly in the distant background
    ctx.globalAlpha = 0.46;
    ctx.fillStyle = theme.structureFar;
    ctx.strokeStyle = theme.structureFar;

    // Monumental twin-leg proving-ground gantry crane with X-bracing
    const leftX = cx - span * 0.5;
    const rightX = cx + span * 0.5;
    const topY = baseY - towerH;

    // Tapered truss legs
    for (const side of [-1, 1]) {
      const lx = side < 0 ? leftX : rightX;
      ctx.lineWidth = 4.2 * s;
      ctx.beginPath();
      ctx.moveTo(lx - 20 * s, baseY + 45 * s);
      ctx.lineTo(lx - 8 * s, topY);
      ctx.moveTo(lx + 20 * s, baseY + 45 * s);
      ctx.lineTo(lx + 8 * s, topY);
      ctx.stroke();

      ctx.lineWidth = 2.1 * s;
      ctx.beginPath();
      for (let tier = 0; tier < 6; tier += 1) {
        const f0 = tier / 6;
        const f1 = (tier + 1) / 6;
        const y0 = baseY + 25 * s - (towerH + 25 * s) * f0;
        const y1 = baseY + 25 * s - (towerH + 25 * s) * f1;
        const w0 = (19 - f0 * 11) * s;
        const w1 = (19 - f1 * 11) * s;
        ctx.moveTo(lx - w0, y0);
        ctx.lineTo(lx + w1, y1);
        ctx.moveTo(lx + w0, y0);
        ctx.lineTo(lx - w1, y1);
        ctx.moveTo(lx - w1, y1);
        ctx.lineTo(lx + w1, y1);
      }
      ctx.stroke();
    }

    // Heavy overhead box-truss bridge girder
    ctx.lineWidth = 3.2 * s;
    drawTrussBar(ctx, leftX - 42 * s, topY + 24 * s, rightX + 42 * s, topY + 24 * s, -26 * s, 11);
    ctx.fillRect(leftX - 46 * s, topY - 4 * s, span + 92 * s, 7 * s);

    // Trolley hoist carriage & distant suspended test cradle
    const hoistX = cx + Math.sin(timeSec * 0.22) * 32 * s;
    ctx.fillRect(hoistX - 18 * s, topY + 22 * s, 36 * s, 12 * s);
    ctx.lineWidth = 1.6 * s;
    ctx.beginPath();
    ctx.moveTo(hoistX - 8 * s, topY + 34 * s);
    ctx.lineTo(hoistX - 8 * s, topY + 96 * s);
    ctx.moveTo(hoistX + 8 * s, topY + 34 * s);
    ctx.lineTo(hoistX + 8 * s, topY + 96 * s);
    ctx.stroke();
    ctx.fillRect(hoistX - 24 * s, topY + 96 * s, 48 * s, 14 * s);

    // Adjacent telemetry control tower + tilted radar dish on right
    const rx = rightX + 108 * s;
    ctx.fillStyle = theme.structureFar;
    ctx.strokeStyle = theme.structureFar;
    ctx.beginPath();
    ctx.moveTo(rx - 26 * s, baseY + 45 * s);
    ctx.lineTo(rx - 18 * s, baseY - 120 * s);
    ctx.lineTo(rx + 18 * s, baseY - 120 * s);
    ctx.lineTo(rx + 26 * s, baseY + 45 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(rx - 30 * s, baseY - 144 * s, 60 * s, 26 * s);
    // Dish arc
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(rx + 4 * s, baseY - 170 * s, 24 * s, Math.PI * 0.15, Math.PI * 1.15);
    ctx.stroke();
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(rx - 4 * s, baseY - 144 * s);
    ctx.lineTo(rx + 4 * s, baseY - 170 * s);
    ctx.lineTo(rx - 14 * s, baseY - 186 * s);
    ctx.stroke();
    ctx.restore();
  }

  function drawDesertHeroLandmark(ctx, width, height, baseY, camX, zoom, theme, timeSec) {
    const s = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35);
    const shift = clamp(-camX * zoom * 0.055, -width * 0.16, width * 0.16);
    const cx = width * 0.46 + shift;

    ctx.save();
    ctx.fillStyle = theme.structureMid;
    ctx.strokeStyle = theme.structureMid;

    // Colossal derelict bucket-wheel mining excavator resting on distant dune ridge
    // Heavy crawler chassis & machinery house
    ctx.fillRect(cx - 72 * s, baseY - 22 * s, 144 * s, 46 * s);
    ctx.fillRect(cx - 48 * s, baseY - 62 * s, 94 * s, 42 * s);
    ctx.fillRect(cx - 26 * s, baseY - 82 * s, 52 * s, 22 * s);

    // Tall central A-frame mast
    const mastTopX = cx - 4 * s;
    const mastTopY = baseY - 215 * s;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 38 * s, baseY - 60 * s);
    ctx.lineTo(mastTopX, mastTopY);
    ctx.lineTo(cx + 34 * s, baseY - 60 * s);
    ctx.stroke();
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 26 * s, baseY - 110 * s);
    ctx.lineTo(cx + 22 * s, baseY - 110 * s);
    ctx.moveTo(cx - 16 * s, baseY - 155 * s);
    ctx.lineTo(cx + 12 * s, baseY - 155 * s);
    ctx.stroke();

    // Long angled bucket-wheel truss boom reaching up-right
    const wheelX = cx + 215 * s;
    const wheelY = baseY - 134 * s;
    ctx.lineWidth = 3 * s;
    drawTrussBar(ctx, cx + 18 * s, baseY - 68 * s, wheelX, wheelY, -22 * s, 9);

    // Counterweight truss boom reaching left
    const cwX = cx - 168 * s;
    const cwY = baseY - 112 * s;
    drawTrussBar(ctx, cx - 22 * s, baseY - 68 * s, cwX, cwY, -18 * s, 6);
    ctx.fillRect(cwX - 24 * s, cwY - 14 * s, 32 * s, 32 * s);

    // Tension stay cables from A-frame peak to both booms
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(mastTopX, mastTopY);
    ctx.lineTo(wheelX - 18 * s, wheelY - 18 * s);
    ctx.moveTo(mastTopX, mastTopY + 12 * s);
    ctx.lineTo(cx + 118 * s, baseY - 114 * s);
    ctx.moveTo(mastTopX, mastTopY);
    ctx.lineTo(cwX + 8 * s, cwY - 16 * s);
    ctx.stroke();

    // Giant spoke-and-bucket excavator wheel (imperceptibly creaking in wind)
    const wheelR = 48 * s;
    const slowAngle = Math.sin(timeSec * 0.25) * 0.04;
    ctx.save();
    ctx.translate(wheelX, wheelY);
    ctx.rotate(slowAngle);
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
      ctx.stroke();
      // Bucket tooth scoop around perimeter
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(wheelR - 2 * s, -4.5 * s, 10 * s, 9 * s);
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawCanyonHeroLandmark(ctx, width, height, baseY, camX, zoom, theme) {
    // Scaled smaller, lifted high above the playable bridge deck, and strongly fogged
    // so it reads unmistakably as a distant ruined viaduct rather than a buildable span.
    const s = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35) * 0.56;
    const shift = clamp(-camX * zoom * 0.035, -width * 0.10, width * 0.10);
    const cx = width * 0.68 + shift;
    const deckY = baseY - 208 * s;
    const halfSpan = 245 * s;
    const leftTowerX = cx - halfSpan;
    const rightTowerX = cx + halfSpan;
    const towerTopY = deckY - 118 * s;

    ctx.save();
    ctx.globalAlpha = 0.40;
    ctx.fillStyle = theme.structureFar;
    ctx.strokeStyle = theme.structureFar;

    // Massive riveted canyon suspension & steel-arch bridge broken at mid-span
    for (const tx of [leftTowerX, rightTowerX]) {
      // Twin-pillar latticed steel bridge tower
      ctx.fillRect(tx - 18 * s, towerTopY, 10 * s, baseY - towerTopY + 70 * s);
      ctx.fillRect(tx + 8 * s, towerTopY, 10 * s, baseY - towerTopY + 70 * s);
      ctx.fillRect(tx - 24 * s, towerTopY, 48 * s, 10 * s);
      ctx.fillRect(tx - 20 * s, towerTopY + 46 * s, 40 * s, 8 * s);
      ctx.fillRect(tx - 20 * s, deckY - 6 * s, 40 * s, 10 * s);

      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      for (let k = 0; k < 5; k += 1) {
        const y0 = towerTopY + 12 * s + k * 40 * s;
        const y1 = y0 + 40 * s;
        ctx.moveTo(tx - 10 * s, y0);
        ctx.lineTo(tx + 10 * s, y1);
        ctx.moveTo(tx + 10 * s, y0);
        ctx.lineTo(tx - 10 * s, y1);
      }
      ctx.stroke();
    }

    // Broken western truss deck + collapsed half-arch dipping into canyon mist
    ctx.lineWidth = 2.8 * s;
    drawTrussBar(ctx, leftTowerX - 110 * s, deckY, leftTowerX + 105 * s, deckY, 18 * s, 9);
    // Snapped plunging left girder section
    drawTrussBar(ctx, leftTowerX + 105 * s, deckY, cx - 54 * s, deckY + 64 * s, 16 * s, 5);

    // Broken eastern truss deck cantilevered out over chasm
    drawTrussBar(ctx, rightTowerX - 118 * s, deckY - 4 * s, rightTowerX + 110 * s, deckY, 18 * s, 9);
    drawTrussBar(ctx, rightTowerX - 118 * s, deckY - 4 * s, cx + 68 * s, deckY + 34 * s, 15 * s, 4);

    // Under-deck fractured steel arch ribs rising from canyon walls
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.moveTo(leftTowerX, baseY + 25 * s);
    ctx.quadraticCurveTo(leftTowerX + 70 * s, deckY + 10 * s, leftTowerX + 148 * s, deckY + 22 * s);
    ctx.moveTo(rightTowerX, baseY + 25 * s);
    ctx.quadraticCurveTo(rightTowerX - 72 * s, deckY + 8 * s, rightTowerX - 152 * s, deckY + 18 * s);
    ctx.stroke();

    // Sweeping back-stay and severed main suspension cables
    ctx.lineWidth = 2.8 * s;
    ctx.beginPath();
    ctx.moveTo(leftTowerX - 160 * s, baseY + 30 * s);
    ctx.quadraticCurveTo(leftTowerX - 70 * s, towerTopY + 82 * s, leftTowerX, towerTopY + 8 * s);
    ctx.quadraticCurveTo(leftTowerX + 90 * s, deckY - 12 * s, cx - 72 * s, deckY + 76 * s);

    ctx.moveTo(rightTowerX + 160 * s, baseY + 30 * s);
    ctx.quadraticCurveTo(rightTowerX + 70 * s, towerTopY + 82 * s, rightTowerX, towerTopY + 8 * s);
    ctx.quadraticCurveTo(rightTowerX - 88 * s, deckY - 18 * s, cx + 56 * s, deckY + 58 * s);
    ctx.stroke();

    // Hanging snapped vertical suspender cables
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    for (let i = 1; i <= 4; i += 1) {
      const lx = leftTowerX + i * 38 * s;
      ctx.moveTo(lx, towerTopY + 24 * s + i * 16 * s);
      ctx.lineTo(lx, deckY + (i === 4 ? 44 : 2) * s);
      const rx = rightTowerX - i * 38 * s;
      ctx.moveTo(rx, towerTopY + 24 * s + i * 16 * s);
      ctx.lineTo(rx, deckY + (i === 4 ? 28 : 0) * s);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawIndustrialHeroLandmark(ctx, width, height, baseY, camX, zoom, theme, timeSec) {
    const s = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35);
    const shift = clamp(-camX * zoom * 0.055, -width * 0.16, width * 0.16);
    const cx = width * 0.56 + shift;

    ctx.save();
    ctx.fillStyle = theme.structureMid;
    ctx.strokeStyle = theme.structureMid;

    // Pair of towering hyperbolic cooling towers (right tower with jagged ruined rim)
    const drawCoolingTower = (tx, towerW, towerH, broken) => {
      const topY = baseY - towerH;
      ctx.beginPath();
      ctx.moveTo(tx - towerW * 0.62, baseY + 48 * s);
      ctx.quadraticCurveTo(tx - towerW * 0.34, topY + towerH * 0.52, tx - towerW * 0.42, topY);
      if (broken) {
        ctx.lineTo(tx - towerW * 0.08, topY);
        ctx.lineTo(tx + towerW * 0.05, topY + 24 * s);
        ctx.lineTo(tx + towerW * 0.24, topY + 14 * s);
        ctx.lineTo(tx + towerW * 0.40, topY + 32 * s);
      } else {
        ctx.lineTo(tx + towerW * 0.42, topY);
      }
      ctx.quadraticCurveTo(tx + towerW * 0.34, topY + towerH * 0.52, tx + towerW * 0.62, baseY + 48 * s);
      ctx.closePath();
      ctx.fill();
    };

    drawCoolingTower(cx - 118 * s, 136 * s, 212 * s, false);
    ctx.fillStyle = theme.structureFar;
    drawCoolingTower(cx + 8 * s, 122 * s, 188 * s, true);

    // Gentle rising vapor plume drifting from intact cooling tower
    ctx.save();
    ctx.fillStyle = theme.cloudColor;
    for (let p = 0; p < 4; p += 1) {
      const phase = ((timeSec * 0.12 + p * 0.25) % 1);
      const px = cx - 118 * s + phase * 95 * s + Math.sin(phase * 4.5) * 10 * s;
      const py = baseY - 220 * s - phase * 76 * s;
      const pr = (26 + phase * 36) * s;
      ctx.globalAlpha = (1 - phase) * 0.55;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Heavy industrial pipe bridge + boiler house silhouette
    ctx.fillStyle = theme.structureMid;
    ctx.fillRect(cx + 76 * s, baseY - 82 * s, 134 * s, 122 * s);
    ctx.fillRect(cx - 60 * s, baseY - 56 * s, 146 * s, 14 * s);

    // Trio of tall furnace smokestacks with maintenance rings & guy wires
    const stacks = [
      { x: cx + 108 * s, w: 16 * s, h: 248 * s },
      { x: cx + 150 * s, w: 14 * s, h: 218 * s },
      { x: cx + 190 * s, w: 13 * s, h: 192 * s },
    ];
    for (let idx = 0; idx < stacks.length; idx += 1) {
      const st = stacks[idx];
      const topY = baseY - st.h;
      ctx.beginPath();
      ctx.moveTo(st.x - st.w * 0.72, baseY + 42 * s);
      ctx.lineTo(st.x - st.w * 0.45, topY);
      ctx.lineTo(st.x + st.w * 0.45, topY);
      ctx.lineTo(st.x + st.w * 0.72, baseY + 42 * s);
      ctx.closePath();
      ctx.fill();
      // Catwalk collar bands
      ctx.fillRect(st.x - st.w * 0.9, topY + 26 * s, st.w * 1.8, 4 * s);
      ctx.fillRect(st.x - st.w * 0.9, topY + 72 * s, st.w * 1.8, 3.5 * s);

      // Slow red aviation obstruction beacon on tallest stack
      if (idx === 0) {
        const blink = Math.sin(timeSec * 2.4) > 0.2 ? 0.85 : 0.2;
        ctx.save();
        ctx.fillStyle = theme.accentLight;
        ctx.globalAlpha = blink;
        ctx.beginPath();
        ctx.arc(st.x, topY - 4 * s, 3.6 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawRuinsHeroLandmark(ctx, width, height, baseY, camX, zoom, theme) {
    const s = clamp(Math.min(width / 1280, height / 720), 0.7, 1.35);
    const shift = clamp(-camX * zoom * 0.055, -width * 0.16, width * 0.16);
    const cx = width * 0.55 + shift;

    ctx.save();
    ctx.fillStyle = theme.structureMid;
    ctx.strokeStyle = theme.structureMid;

    // Massive half-collapsed skyscraper shell: upright lower core + sheared leaning upper half
    const towerW = 104 * s;
    const lowerH = 148 * s;
    const baseBottom = baseY + 48 * s;

    // Upright jagged lower half
    ctx.beginPath();
    ctx.moveTo(cx - towerW * 0.5, baseBottom);
    ctx.lineTo(cx - towerW * 0.5, baseY - lowerH - 18 * s);
    ctx.lineTo(cx - towerW * 0.14, baseY - lowerH + 14 * s);
    ctx.lineTo(cx + towerW * 0.18, baseY - lowerH - 6 * s);
    ctx.lineTo(cx + towerW * 0.5, baseY - lowerH + 22 * s);
    ctx.lineTo(cx + towerW * 0.5, baseBottom);
    ctx.closePath();
    ctx.fill();

    // Sky-lit hollow window grid punched visually using atmospheric sky tone
    ctx.fillStyle = theme.skyHorizon;
    ctx.globalAlpha = 0.55;
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const wx = cx - towerW * 0.39 + col * 21 * s;
        const wy = baseY - lowerH + 28 * s + row * 24 * s;
        if (hash1D(row * 7 + col, 13) > 0.18) {
          ctx.fillRect(wx, wy, 12 * s, 14 * s);
        }
      }
    }
    ctx.globalAlpha = 1;

    // Sheared upper tower section leaning dramatically into an adjacent skeletal block
    ctx.save();
    ctx.translate(cx + 12 * s, baseY - lowerH + 4 * s);
    ctx.rotate(0.27);
    ctx.fillStyle = theme.structureMid;
    ctx.fillRect(-44 * s, -124 * s, 88 * s, 128 * s);
    // Hollow upper window bays
    ctx.fillStyle = theme.skyHorizon;
    ctx.globalAlpha = 0.58;
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        ctx.fillRect(-32 * s + col * 24 * s, -108 * s + row * 24 * s, 14 * s, 14 * s);
      }
    }
    ctx.globalAlpha = 1;
    // Protruding bent roof girders & collapsed radio spire
    ctx.strokeStyle = theme.structureMid;
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.moveTo(-34 * s, -124 * s);
    ctx.lineTo(-42 * s, -152 * s);
    ctx.moveTo(-8 * s, -124 * s);
    ctx.lineTo(-4 * s, -172 * s);
    ctx.moveTo(22 * s, -124 * s);
    ctx.lineTo(30 * s, -148 * s);
    ctx.stroke();
    ctx.restore();

    // Adjacent hollow concrete frame catching the leaning tower
    const adjX = cx + 116 * s;
    ctx.fillStyle = theme.structureFar;
    ctx.strokeStyle = theme.structureFar;
    ctx.lineWidth = 4 * s;
    ctx.strokeRect(adjX - 38 * s, baseY - 178 * s, 76 * s, 210 * s);
    ctx.lineWidth = 2.2 * s;
    for (let floor = 1; floor <= 5; floor += 1) {
      const fy = baseY - 178 * s + floor * 32 * s;
      ctx.beginPath();
      ctx.moveTo(adjX - 38 * s, fy);
      ctx.lineTo(adjX + 38 * s, fy);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(adjX, baseY - 178 * s);
    ctx.lineTo(adjX, baseY + 32 * s);
    ctx.stroke();

    // Collapsed elevated highway ramp stub on the left
    ctx.fillStyle = theme.structureFar;
    for (let p = 0; p < 3; p += 1) {
      ctx.fillRect(cx - 210 * s + p * 54 * s, baseY - 64 * s, 14 * s, 108 * s);
    }
    ctx.save();
    ctx.translate(cx - 156 * s, baseY - 66 * s);
    ctx.rotate(-0.06);
    ctx.fillRect(-72 * s, -8 * s, 146 * s, 14 * s);
    ctx.restore();
    ctx.restore();
  }

  function drawHeroLandmark(ctx, width, height, baseY, camX, zoom, theme, timeSec) {
    if (theme.id === 'proving_ground') {
      drawProvingGroundHeroLandmark(ctx, width, height, baseY, camX, zoom, theme, timeSec);
    } else if (theme.id === 'desert') {
      drawDesertHeroLandmark(ctx, width, height, baseY, camX, zoom, theme, timeSec);
    } else if (theme.id === 'canyon') {
      drawCanyonHeroLandmark(ctx, width, height, baseY, camX, zoom, theme);
    } else if (theme.id === 'industrial') {
      drawIndustrialHeroLandmark(ctx, width, height, baseY, camX, zoom, theme, timeSec);
    } else {
      drawRuinsHeroLandmark(ctx, width, height, baseY, camX, zoom, theme);
    }
  }

  function drawBackdrop(ctx, view, themeId, timeSec = 0) {
    if (!ctx) return;
    const { width, height, camX, camY, zoom } = normalizeView(ctx, view);
    const theme = getThemePalette(themeId);
    const t = Number.isFinite(timeSec) ? timeSec : 0;

    const horizonBase = clamp(height * 0.64 + camY * zoom * 0.075, height * 0.36, height * 0.84);

    ctx.save();
    drawSkyLayer(ctx, width, height, theme, t);

    const farMode = theme.id === 'desert'
      ? 'dunes'
      : theme.id === 'canyon'
        ? 'mesas'
        : theme.id === 'ruins'
          ? 'skyline'
          : 'hills';
    drawParallaxRidge(
      ctx, width, height, horizonBase - 8, camX, zoom, 0.055, height * 0.19, farMode, 1.7, theme.farRidge,
    );

    // Repeating distant industrial/wasteland accents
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

    // One monumental theme-defining low-saturation hero landmark framed above the horizon
    drawHeroLandmark(ctx, width, height, horizonBase + 22, camX, zoom, theme, t);

    const midMode = theme.id === 'desert' ? 'dunes' : theme.id === 'canyon' ? 'mesas' : 'hills';
    drawParallaxRidge(
      ctx, width, height, horizonBase + 54, camX, zoom, 0.155, height * 0.11, midMode, 5.3, theme.midRidge,
    );

    drawAtmosphericHaze(ctx, width, height, horizonBase + 10, theme);
    drawDustMotes(ctx, width, height, camX, camY, zoom, theme, t);
    drawCameraVignette(ctx, width, height);
    ctx.restore();
  }

  /* ========================================================================
     4. Procedural SCRAPLINE Vector Brand Logo & Stamp Badge
     ======================================================================== */

  const LOGO_BOUNDS = Object.freeze({ width: 540, height: 148 });

  function drawRivet(ctx, x, y, radius) {
    ctx.save();
    ctx.fillStyle = PALETTE.steelShadow;
    ctx.beginPath();
    ctx.arc(x, y + 1, radius + 0.8, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, 0.5, x, y, radius);
    grad.addColorStop(0, PALETTE.steelBright);
    grad.addColorStop(0.65, PALETTE.steelMid);
    grad.addColorStop(1, PALETTE.steelDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PALETTE.bgDeep;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x - radius * 0.55, y - radius * 0.25);
    ctx.lineTo(x + radius * 0.55, y + radius * 0.25);
    ctx.stroke();
    ctx.restore();
  }

  function drawHazardStrip(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.fillStyle = PALETTE.hazardBlack;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = PALETTE.hazardYellow;
    const stripeW = 10;
    const pitch = 20;
    for (let sx = x - h - pitch; sx < x + w + pitch; sx += pitch) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + h, y);
      ctx.lineTo(sx + h + stripeW, y);
      ctx.lineTo(sx + stripeW, y + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGear(ctx, cx, cy, outerR, innerR, teeth, angle, fillStyle, strokeStyle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i += 1) {
      const a0 = i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.34;
      const a3 = a0 + step * 0.66;
      const a4 = a0 + step * 0.78;
      const p0x = Math.cos(a0) * innerR;
      const p0y = Math.sin(a0) * innerR;
      if (i === 0) ctx.moveTo(p0x, p0y);
      else ctx.lineTo(p0x, p0y);
      ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
      ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = strokeStyle;
    ctx.stroke();

    ctx.fillStyle = PALETTE.bgWell;
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, innerR * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.steelLight;
    ctx.beginPath();
    const hexR = innerR * 0.25;
    for (let i = 0; i < 6; i += 1) {
      const ha = (i * Math.PI) / 3;
      const hx = Math.cos(ha) * hexR;
      const hy = Math.sin(ha) * hexR;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawGearEmblem(ctx, cx, cy, timeSec) {
    ctx.save();
    ctx.fillStyle = PALETTE.bgWell;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.borderStrong;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = PALETTE.blueprintMajor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy);
    ctx.lineTo(cx + 38, cy);
    ctx.moveTo(cx, cy - 38);
    ctx.lineTo(cx, cy + 38);
    ctx.stroke();

    const mainAngle = timeSec * 0.45;
    const subAngle = -mainAngle * (10 / 6) + 0.26;
    drawGear(ctx, cx - 10, cy + 6, 25, 19.5, 10, mainAngle, PALETTE.amber, PALETTE.bgDeep);
    drawGear(ctx, cx + 18, cy - 14, 15, 11.2, 6, subAngle, PALETTE.teal, PALETTE.bgDeep);

    ctx.strokeStyle = PALETTE.amberDark;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 37, -0.7, 1.1);
    ctx.stroke();
    ctx.restore();
  }

  function traceIndustrialGlyph(ctx, ch, x, y, w, h) {
    const t = 8.4;
    const c = 5.5;
    const midY = y + h * 0.5;

    ctx.beginPath();
    switch (ch) {
      case 'S':
        ctx.moveTo(x + w, y + c);
        ctx.lineTo(x + w - c, y);
        ctx.lineTo(x + c, y);
        ctx.lineTo(x, y + c);
        ctx.lineTo(x, midY - t * 0.25);
        ctx.lineTo(x + c, midY + t * 0.35);
        ctx.lineTo(x + w - t, midY + t * 0.35);
        ctx.lineTo(x + w - t, y + h - t);
        ctx.lineTo(x, y + h - t);
        ctx.lineTo(x, y + h - c);
        ctx.lineTo(x + c, y + h);
        ctx.lineTo(x + w - c, y + h);
        ctx.lineTo(x + w, y + h - c);
        ctx.lineTo(x + w, midY - t * 0.15);
        ctx.lineTo(x + w - c, midY - t * 0.6);
        ctx.lineTo(x + t, midY - t * 0.6);
        ctx.lineTo(x + t, y + t);
        ctx.lineTo(x + w, y + t);
        ctx.closePath();
        break;
      case 'C':
        ctx.moveTo(x + w, y);
        ctx.lineTo(x + c, y);
        ctx.lineTo(x, y + c);
        ctx.lineTo(x, y + h - c);
        ctx.lineTo(x + c, y + h);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + w, y + h - t);
        ctx.lineTo(x + t, y + h - t);
        ctx.lineTo(x + t, y + t);
        ctx.lineTo(x + w, y + t);
        ctx.closePath();
        break;
      case 'R':
        ctx.moveTo(x, y);
        ctx.lineTo(x + w - c, y);
        ctx.lineTo(x + w, y + c);
        ctx.lineTo(x + w, midY + 1);
        ctx.lineTo(x + w - c, midY + 6);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + w - t - 1.5, y + h);
        ctx.lineTo(x + w - t - 7.5, midY + 6);
        ctx.lineTo(x + t, midY + 6);
        ctx.lineTo(x + t, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        ctx.moveTo(x + t, y + t);
        ctx.lineTo(x + t, midY - 2);
        ctx.lineTo(x + w - t, midY - 2);
        ctx.lineTo(x + w - t, y + t);
        ctx.closePath();
        break;
      case 'A':
        ctx.moveTo(x + c + 2, y);
        ctx.lineTo(x + w - c - 2, y);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + w - t - 1, y + h);
        ctx.lineTo(x + w - t - 3, midY + 8);
        ctx.lineTo(x + t + 3, midY + 8);
        ctx.lineTo(x + t + 1, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        ctx.moveTo(x + w * 0.5, y + t + 1);
        ctx.lineTo(x + t + 4.5, midY);
        ctx.lineTo(x + w - t - 4.5, midY);
        ctx.closePath();
        break;
      case 'P':
        ctx.moveTo(x, y);
        ctx.lineTo(x + w - c, y);
        ctx.lineTo(x + w, y + c);
        ctx.lineTo(x + w, midY + 2);
        ctx.lineTo(x + w - c, midY + 7);
        ctx.lineTo(x + t, midY + 7);
        ctx.lineTo(x + t, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        ctx.moveTo(x + t, y + t);
        ctx.lineTo(x + t, midY - 1);
        ctx.lineTo(x + w - t, midY - 1);
        ctx.lineTo(x + w - t, y + t);
        ctx.closePath();
        break;
      case 'L':
        ctx.moveTo(x, y);
        ctx.lineTo(x + t, y);
        ctx.lineTo(x + t, y + h - t);
        ctx.lineTo(x + w, y + h - t);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        break;
      case 'I': {
        const barX = x + (w - t) * 0.5;
        ctx.rect(barX, y, t, h);
        ctx.rect(x + 2, y, w - 4, t * 0.85);
        ctx.rect(x + 2, y + h - t * 0.85, w - 4, t * 0.85);
        break;
      }
      case 'N':
        ctx.moveTo(x, y);
        ctx.lineTo(x + t + 1, y);
        ctx.lineTo(x + w - t, y + h - t - 6);
        ctx.lineTo(x + w - t, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x + w - t - 1, y + h);
        ctx.lineTo(x + t, y + t + 6);
        ctx.lineTo(x + t, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        break;
      case 'E':
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w, y + t);
        ctx.lineTo(x + t, y + t);
        ctx.lineTo(x + t, midY - t * 0.45);
        ctx.lineTo(x + w - 4, midY - t * 0.45);
        ctx.lineTo(x + w - 4, midY + t * 0.45);
        ctx.lineTo(x + t, midY + t * 0.45);
        ctx.lineTo(x + t, y + h - t);
        ctx.lineTo(x + w, y + h - t);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        break;
      default:
        break;
    }
  }

  function drawScraplineWordmark(ctx, startX, topY, timeSec) {
    const letters = 'SCRAPLINE';
    const glyphH = 48;
    const widths = { S: 33, C: 31, R: 34, A: 35, P: 33, L: 28, I: 18, N: 34, E: 31 };
    const gap = 8;

    const scrapGrad = ctx.createLinearGradient(0, topY, 0, topY + glyphH);
    scrapGrad.addColorStop(0, '#f3efe6');
    scrapGrad.addColorStop(0.48, '#c5ccd1');
    scrapGrad.addColorStop(0.52, '#9aa5ad');
    scrapGrad.addColorStop(1, '#dce0e3');

    const lineGrad = ctx.createLinearGradient(0, topY, 0, topY + glyphH);
    lineGrad.addColorStop(0, '#ffe17a');
    lineGrad.addColorStop(0.5, PALETTE.amber);
    lineGrad.addColorStop(1, '#c97c1c');

    const sweepCycle = (timeSec * 0.45) % 2.8;
    const sheenX = startX - 60 + sweepCycle * 260;

    let cursorX = startX;
    for (let i = 0; i < letters.length; i += 1) {
      const ch = letters[i];
      const w = widths[ch] || 32;
      const isLineHalf = i >= 5;

      ctx.save();
      ctx.translate(0, 3);
      traceIndustrialGlyph(ctx, ch, cursorX, topY, w, glyphH);
      ctx.fillStyle = PALETTE.bgDeep;
      ctx.fill('evenodd');
      ctx.restore();

      traceIndustrialGlyph(ctx, ch, cursorX, topY, w, glyphH);
      ctx.fillStyle = isLineHalf ? lineGrad : scrapGrad;
      ctx.fill('evenodd');

      if (sheenX > cursorX - 40 && sheenX < cursorX + w + 40) {
        ctx.save();
        traceIndustrialGlyph(ctx, ch, cursorX, topY, w, glyphH);
        ctx.clip('evenodd');
        const sheenGrad = ctx.createLinearGradient(sheenX - 28, topY, sheenX + 28, topY + glyphH);
        sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sheenGrad.addColorStop(0.5, 'rgba(255, 252, 235, 0.34)');
        sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(cursorX - 4, topY - 4, w + 8, glyphH + 8);
        ctx.restore();
      }

      traceIndustrialGlyph(ctx, ch, cursorX, topY, w, glyphH);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = PALETTE.bgDeep;
      ctx.stroke();

      cursorX += w + gap;
    }
  }

  function drawLogo(ctx, x, y, scale = 1, timeSec = 0) {
    if (!ctx) return;
    const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
    const t = Number.isFinite(timeSec) ? timeSec : 0;
    const w = LOGO_BOUNDS.width;
    const h = LOGO_BOUNDS.height;
    const left = -w * 0.5;
    const top = -h * 0.5;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    ctx.save();
    ctx.translate(0, 6);
    drawChamferRectPath(ctx, left, top, w, h, 16);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fill();
    ctx.restore();

    drawChamferRectPath(ctx, left, top, w, h, 16);
    const plateGrad = ctx.createLinearGradient(0, top, 0, top + h);
    plateGrad.addColorStop(0, '#273038');
    plateGrad.addColorStop(0.5, '#1b2228');
    plateGrad.addColorStop(1, '#12171b');
    ctx.fillStyle = plateGrad;
    ctx.fill();

    ctx.save();
    drawChamferRectPath(ctx, left + 2, top + 2, w - 4, h - 4, 14);
    ctx.clip();

    ctx.strokeStyle = 'rgba(63, 208, 180, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let gx = left + 20; gx < left + w; gx += 20) {
      ctx.moveTo(gx, top);
      ctx.lineTo(gx, top + h);
    }
    for (let gy = top + 20; gy < top + h; gy += 20) {
      ctx.moveTo(left, gy);
      ctx.lineTo(left + w, gy);
    }
    ctx.stroke();

    drawHazardStrip(ctx, left + 18, top, w - 36, 7);
    drawHazardStrip(ctx, left + 18, top + h - 7, w - 36, 7);
    ctx.restore();

    drawChamferRectPath(ctx, left, top, w, h, 16);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = PALETTE.borderStrong;
    ctx.stroke();

    drawChamferRectPath(ctx, left + 4, top + 10, w - 8, h - 20, 12);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(164, 176, 184, 0.16)';
    ctx.stroke();

    drawRivet(ctx, left + 18, top + 22, 4.4);
    drawRivet(ctx, left + w - 18, top + 22, 4.4);
    drawRivet(ctx, left + 18, top + h - 22, 4.4);
    drawRivet(ctx, left + w - 18, top + h - 22, 4.4);

    drawGearEmblem(ctx, left + 76, 0, t);

    const wordStartX = left + 136;
    drawScraplineWordmark(ctx, wordStartX, -36, t);

    const ruleY = 23;
    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(wordStartX, ruleY);
    ctx.lineTo(left + w - 30, ruleY);
    ctx.stroke();

    const pulse = 0.65 + 0.35 * Math.sin(t * 3.0);
    ctx.fillStyle = PALETTE.tealBright;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.arc(wordStartX + 4, ruleY + 18, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = PALETTE.textSecondary;
    ctx.font = '700 12.5px "Bahnschrift", "DIN Alternate", "Consolas", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASTELAND ENGINEERING BUREAU', wordStartX + 14, ruleY + 18);

    ctx.fillStyle = PALETTE.amber;
    ctx.font = '700 11px "Consolas", "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('DIV-09 // STRESS LAB', left + w - 30, ruleY + 18);

    ctx.restore();
  }

  function drawStampBadge(ctx, x, y, label, color = PALETTE.teal, scale = 1) {
    if (!ctx) return;
    const s = Number.isFinite(scale) && scale > 0 ? scale : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.12);
    ctx.scale(s, s);

    ctx.font = '800 18px "Bahnschrift", "Consolas", monospace';
    const textW = Math.max(124, ctx.measureText(String(label || '')).width + 32);
    const boxH = 38;

    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    drawChamferRectPath(ctx, -textW * 0.5, -boxH * 0.5, textW, boxH, 6);
    ctx.stroke();

    ctx.lineWidth = 1;
    drawChamferRectPath(ctx, -textW * 0.5 + 4, -boxH * 0.5 + 4, textW - 8, boxH - 8, 4);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(label || ''), 0, 1);
    ctx.restore();
  }

  /* ========================================================================
     5. Six Contract Mission Thumbnail Cards
     ======================================================================== */

  const MISSION_CARD_IDS = Object.freeze([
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

    const sx = w * theme.sunX;
    const sy = h * Math.min(0.42, theme.sunY + 0.08);
    const glowR = Math.max(w, h) * 0.42;
    const halo = ctx.createRadialGradient(sx, sy, 2, sx, sy, glowR);
    halo.addColorStop(0, theme.sunGlow);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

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

    ctx.fillStyle = theme.farRidge;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i <= 10; i += 1) {
      const px = (i / 10) * w;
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
    const pulse = 0.78 + 0.22 * Math.sin(timeSec * 3.0);
    ctx.save();
    ctx.fillStyle = 'rgba(20, 26, 30, 0.24)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#c97a10';
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = PALETTE.amber;
    ctx.fillRect(x, y + h - 3.5, w, 3.5);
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
    ctx.fillStyle = PALETTE.parts.beamFill;
    ctx.strokeStyle = PALETTE.bgDeep;
    ctx.lineWidth = 1.2;
    ctx.fillRect(x - deckW * 0.5, deckY - deckH * 0.5, deckW, deckH);
    ctx.strokeRect(x - deckW * 0.5, deckY - deckH * 0.5, deckW, deckH);

    const crateSize = 10.5 * scale;
    drawMiniCrate(ctx, x, deckY - deckH * 0.5 - crateSize * 0.5, crateSize, true);

    [-wheelBase * 0.5, wheelBase * 0.5].forEach((dx, idx) => {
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

      ctx.strokeStyle = PALETTE.bgDeep;
      ctx.lineWidth = 1.1;
      for (let s = 0; s < 4; s += 1) {
        const a = wheelAngle + (s * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + Math.cos(a) * wheelR * 0.85, wy + Math.sin(a) * wheelR * 0.85);
        ctx.stroke();
      }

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
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -timeSec * 18;
    // Subtle dark casing so dashed vectors stay sharp over bright warm skies
    ctx.strokeStyle = 'rgba(18, 24, 28, 0.55)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = 6.2;
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(18, 24, 28, 0.75)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(angle - 0.55) * head, y2 - Math.sin(angle - 0.55) * head);
    ctx.lineTo(x2 - Math.cos(angle + 0.55) * head, y2 - Math.sin(angle + 0.55) * head);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawFirstShiftScene(ctx, w, h, timeSec) {
    const groundY = h * 0.78;
    const s = Math.min(w / 220, h / 104);

    ctx.fillStyle = PALETTE.themes.proving_ground.structureFar;
    ctx.fillRect(w * 0.44, groundY - h * 0.34, 4 * s, h * 0.34);
    ctx.fillRect(w * 0.62, groundY - h * 0.34, 4 * s, h * 0.34);
    ctx.fillRect(w * 0.42, groundY - h * 0.36, w * 0.22, 4.5 * s);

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

    drawDropZone(ctx, w * 0.64, groundY - h * 0.27, w * 0.23, h * 0.27, timeSec);
    drawMiniCart(ctx, w * 0.27, groundY, s, timeSec * 1.4, true);
    drawFlowArrow(ctx, w * 0.39, groundY - h * 0.18, w * 0.61, groundY - h * 0.18, PALETTE.teal, timeSec);
  }

  function drawCanyonTransitScene(ctx, w, h, timeSec) {
    const deckY = h * 0.62;
    const s = Math.min(w / 220, h / 104);

    drawTerrainPolygon(
      ctx,
      [[0, deckY], [w * 0.37, deckY], [w * 0.37, deckY + h * 0.16], [w * 0.31, h], [0, h]],
      PALETTE.sandMid,
      '#3c2520',
    );
    drawTerrainPolygon(
      ctx,
      [[w * 0.63, deckY], [w, deckY], [w, h], [w * 0.69, h], [w * 0.63, deckY + h * 0.16]],
      PALETTE.sandMid,
      '#3c2520',
    );

    const abyss = ctx.createLinearGradient(0, deckY, 0, h);
    abyss.addColorStop(0, 'rgba(30, 16, 14, 0)');
    abyss.addColorStop(1, 'rgba(18, 10, 9, 0.72)');
    ctx.fillStyle = abyss;
    ctx.fillRect(w * 0.31, deckY, w * 0.38, h - deckY);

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

    drawMiniCart(ctx, w * 0.19, deckY, s * 0.92, timeSec * 1.1, false);
    drawDropZone(ctx, w * 0.71, deckY - h * 0.25, w * 0.22, h * 0.25, timeSec);
  }

  function drawDemolitionOrderScene(ctx, w, h, timeSec) {
    const groundY = h * 0.80;
    const s = Math.min(w / 220, h / 104);

    drawTerrainPolygon(ctx, [[0, groundY], [w, groundY], [w, h], [0, h]], PALETTE.rockTop, PALETTE.rockMid);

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

    ctx.fillStyle = PALETTE.parts.plateFill;
    ctx.fillRect(westX - 7 * s, deckY - 3.5 * s, (eastX - westX) + 14 * s, 4 * s);
    ctx.strokeRect(westX - 7 * s, deckY - 3.5 * s, (eastX - westX) + 14 * s, 4 * s);

    ctx.fillStyle = PALETTE.parts.weightFill;
    ctx.fillRect((westX + eastX) * 0.5 - 7 * s, deckY - 15 * s, 14 * s, 11.5 * s);
    ctx.strokeRect((westX + eastX) * 0.5 - 7 * s, deckY - 15 * s, 14 * s, 11.5 * s);
    ctx.fillStyle = PALETTE.parts.plankFill;
    ctx.fillRect(eastX - 6 * s, deckY - 22 * s, 4.5 * s, 18.5 * s);

    const pulse = 0.55 + 0.45 * Math.sin(timeSec * 5.2);
    const joints = [[westX, groundY - 2], [eastX, groundY - 2], [westX, deckY], [eastX, deckY]];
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

    drawTerrainPolygon(ctx, [[0, groundY], [w, groundY], [w, h], [0, h]], PALETTE.rockTop, PALETTE.rockMid);

    ctx.fillStyle = PALETTE.steelMid;
    ctx.strokeStyle = PALETTE.bgDeep;
    ctx.lineWidth = 1.3;
    ctx.fillRect(w * 0.16, deckY, 6 * s, groundY - deckY);
    ctx.strokeRect(w * 0.16, deckY, 6 * s, groundY - deckY);
    ctx.fillRect(w * 0.12, deckY, w * 0.30, 5.5 * s);
    ctx.strokeRect(w * 0.12, deckY, w * 0.30, 5.5 * s);

    ctx.strokeStyle = PALETTE.steelLight;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(w * 0.16 + 6 * s, groundY - 12 * s);
    ctx.lineTo(w * 0.34, deckY + 5.5 * s);
    ctx.stroke();

    const crateSize = 11 * s;
    drawMiniCrate(ctx, w * 0.34, deckY - crateSize * 0.5, crateSize, true);
    drawDropZone(ctx, w * 0.57, groundY - h * 0.24, w * 0.30, h * 0.24, timeSec);

    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -timeSec * 16;
    ctx.strokeStyle = 'rgba(18, 24, 28, 0.52)';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(w * 0.40, deckY - 4 * s);
    ctx.quadraticCurveTo(w * 0.66, deckY - 6 * s, w * 0.72, groundY - h * 0.18);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(w * 0.40, deckY - 4 * s);
    ctx.quadraticCurveTo(w * 0.66, deckY - 6 * s, w * 0.72, groundY - h * 0.18);
    ctx.stroke();
    ctx.setLineDash([]);

    const tipX = w * 0.72;
    const tipY = groundY - h * 0.14;
    ctx.fillStyle = PALETTE.tealBright;
    ctx.strokeStyle = PALETTE.bgDeep;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - 4.8 * s, tipY - 6.5 * s);
    ctx.lineTo(tipX + 4.8 * s, tipY - 6.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawLastBridgeScene(ctx, w, h, timeSec) {
    const deckY = h * 0.63;
    const s = Math.min(w / 220, h / 104);

    drawTerrainPolygon(
      ctx,
      [[0, deckY], [w * 0.28, deckY], [w * 0.28, deckY + h * 0.15], [w * 0.21, h], [0, h]],
      PALETTE.sandMid,
      '#39231f',
    );
    drawTerrainPolygon(
      ctx,
      [[w * 0.72, deckY], [w, deckY], [w, h], [w * 0.79, h], [w * 0.72, deckY + h * 0.15]],
      PALETTE.sandMid,
      '#39231f',
    );

    const leftX = w * 0.27;
    const rightX = w * 0.73;
    const bays = 5;
    const bayW = (rightX - leftX) / bays;
    const trussH = h * 0.18;
    const loadWave = (Math.sin(timeSec * 1.9) + 1) * 0.5;

    ctx.save();
    for (let i = 0; i < bays; i += 1) {
      const x0 = leftX + i * bayW;
      const x1 = x0 + bayW;
      const centerDist = Math.abs((i + 0.5) / bays - (0.35 + loadWave * 0.3));
      const segColor = centerDist < 0.14
        ? PALETTE.stress.high
        : centerDist < 0.3
          ? PALETTE.stress.warn
          : PALETTE.stress.safe;

      // Dark backing stroke makes STRESS VISION colors crisp over bright sunset sky
      for (const pass of [0, 1]) {
        ctx.strokeStyle = pass === 0 ? PALETTE.bgDeep : segColor;
        ctx.lineWidth = (pass === 0 ? 3.8 : 2.1) * s;
        ctx.beginPath();
        ctx.moveTo(x0, deckY);
        ctx.lineTo(x1, deckY);
        ctx.stroke();

        ctx.lineWidth = (pass === 0 ? 3.0 : 1.5) * s;
        ctx.beginPath();
        ctx.moveTo(x0, deckY);
        ctx.lineTo((x0 + x1) * 0.5, deckY - trussH);
        ctx.lineTo(x1, deckY);
        ctx.stroke();

        if (i < bays - 1) {
          ctx.beginPath();
          ctx.moveTo((x0 + x1) * 0.5, deckY - trussH);
          ctx.lineTo((x0 + x1) * 0.5 + bayW, deckY - trussH);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    drawMiniCart(ctx, w * 0.22, deckY, s * 0.88, timeSec * 2.0, false);
    drawDropZone(ctx, w * 0.77, deckY - h * 0.24, w * 0.18, h * 0.24, timeSec);
  }

  function drawSalvageRunScene(ctx, w, h, timeSec) {
    const s = Math.min(w / 220, h / 104);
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

    drawTerrainPolygon(ctx, [...surface, [w, h], [0, h]], PALETTE.sandLight, PALETTE.sandDark);

    const crateSize = 10 * s;
    drawMiniCrate(ctx, w * 0.16, h * 0.67 - crateSize * 0.5, crateSize, true);
    drawMiniCrate(ctx, w * 0.44, h * 0.62 - crateSize * 0.5, crateSize, true);

    const pulse = 0.72 + 0.28 * Math.sin(timeSec * 3.4);
    ctx.save();
    ctx.fillStyle = PALETTE.amberBright;
    ctx.strokeStyle = PALETTE.bgDeep;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = pulse;
    for (const [cx, cy] of [[w * 0.16, h * 0.46], [w * 0.44, h * 0.41]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4.2 * s);
      ctx.lineTo(cx + 3.8 * s, cy);
      ctx.lineTo(cx, cy + 4.2 * s);
      ctx.lineTo(cx - 3.8 * s, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -timeSec * 15;
    ctx.strokeStyle = 'rgba(18, 24, 28, 0.52)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(w * 0.20, h * 0.56);
    ctx.quadraticCurveTo(w * 0.34, h * 0.48, w * 0.49, h * 0.52);
    ctx.quadraticCurveTo(w * 0.64, h * 0.66, w * 0.80, h * 0.55);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.20, h * 0.56);
    ctx.quadraticCurveTo(w * 0.34, h * 0.48, w * 0.49, h * 0.52);
    ctx.quadraticCurveTo(w * 0.64, h * 0.66, w * 0.80, h * 0.55);
    ctx.stroke();
    ctx.restore();

    drawDropZone(ctx, w * 0.80, h * 0.68 - h * 0.24, w * 0.17, h * 0.24, timeSec);
  }

  function drawCardFrameOverlay(ctx, w, h) {
    const tick = Math.max(6, Math.min(w, h) * 0.09);
    ctx.strokeStyle = 'rgba(20, 38, 42, 0.48)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(4, 4 + tick);
    ctx.lineTo(4, 4);
    ctx.lineTo(4 + tick, 4);
    ctx.moveTo(w - 4 - tick, 4);
    ctx.lineTo(w - 4, 4);
    ctx.lineTo(w - 4, 4 + tick);
    ctx.moveTo(4, h - 4 - tick);
    ctx.lineTo(4, h - 4);
    ctx.lineTo(4 + tick, h - 4);
    ctx.moveTo(w - 4 - tick, h - 4);
    ctx.lineTo(w - 4, h - 4);
    ctx.lineTo(w - 4, h - 4 - tick);
    ctx.stroke();

    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  function drawMissionCard(ctx, missionId, w, h, timeSec = 0) {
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

  /* ========================================================================
     6. Public Registration onto globalThis.SCRAPLINE.art
     ======================================================================== */

  namespace.art = Object.assign(namespace.art || {}, {
    __ready: true,
    PALETTE,
    getStressColor,
    getThemePalette,
    THEME_IDS,
    drawBackdrop,
    LOGO_BOUNDS,
    drawLogo,
    drawStampBadge,
    MISSION_CARD_IDS,
    drawMissionCard,
  });
})(globalThis);
