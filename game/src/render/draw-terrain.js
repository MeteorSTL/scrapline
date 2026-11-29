(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};
  const ENVIRONMENTS = {
    proving_ground: { sky: '#293d43', haze: '#7d7760', ground: '#454c46', sediment: '#252f30', crest: '#938a66', tones: ['#696e60', '#555f55', '#3d4d47'] },
    desert: { sky: '#414349', haze: '#a78663', ground: '#695544', sediment: '#372c2d', crest: '#ae906a', tones: ['#8b7961', '#746654', '#5a5043'] },
    canyon: { sky: '#363d47', haze: '#be9471', ground: '#765148', sediment: '#362b32', crest: '#c29472', tones: ['#887263', '#776054', '#614a45'] },
    industrial: { sky: '#27363f', haze: '#86785f', ground: '#465250', sediment: '#232f32', crest: '#8a967a', tones: ['#646b62', '#505b58', '#394d50'] },
    ruins: { sky: '#303f46', haze: '#947a69', ground: '#5f544d', sediment: '#332e31', crest: '#a88d70', tones: ['#776c63', '#646157', '#514d47'] },
  };

  function palette(theme) {
    return ENVIRONMENTS[theme] || ENVIRONMENTS.proving_ground;
  }

  function fieldRandom(value) {
    const offset = Math.sin(value * 34.511 + 16.13) * 12893.761;
    return offset - Math.floor(offset);
  }

  function screenPoint(view, x, y) {
    return { x: view.width / 2 + (x - view.camX) * view.zoom, y: view.height / 2 - (y - view.camY) * view.zoom };
  }

  function path(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
  }

  function drawRidges(ctx, view, base, color, depth, rugged) {
    const step = view.width < 800 ? 77 : 104;
    const offset = view.camX * depth * view.zoom;
    const sequence = Math.floor(offset / step);
    const drift = offset - sequence * step;
    ctx.beginPath();
    ctx.moveTo(-step, view.height);
    for (let i = -1; i < view.width / step + 2; i++) {
      const sample = fieldRandom(i + sequence + depth * 800);
      const x = i * step - drift;
      const crest = base - sample * rugged;
      ctx.lineTo(x, crest);
      ctx.lineTo(x + step * .35, crest + 7 + fieldRandom(i + sequence) * 21);
    }
    ctx.lineTo(view.width + step, view.height);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawFacilities(ctx, view, horizon, theme) {
    const offset = view.camX * view.zoom * .2;
    const spacing = 310;
    const cell = Math.floor(offset / spacing);
    const drift = offset - cell * spacing;
    const industrial = theme === 'industrial' || theme === 'proving_ground';
    ctx.strokeStyle = '#20363864';
    ctx.fillStyle = '#263a3a68';
    ctx.lineWidth = 1;
    for (let i = -1; i < view.width / spacing + 2; i++) {
      const seed = cell + i;
      const x = i * spacing - drift + fieldRandom(seed) * 190;
      const height = 25 + fieldRandom(seed + 1) * 42;
      const top = horizon - height;
      if (industrial) {
        ctx.fillRect(x, top + height * .27, 42, height);
        ctx.fillRect(x + 33, top, 7, height);
        ctx.fillRect(x + 6, top + height * .12, 18, 7);
        ctx.fillRect(x + 55, top + height * .65, 64, height);
        ctx.fillRect(x + 87, top + height * .47, 27, 14);
        ctx.fillRect(x + 40, top + height * .75, 30, 3);
      } else {
        ctx.beginPath();
        ctx.moveTo(x - 6, horizon + 5);
        ctx.lineTo(x, top);
        ctx.lineTo(x + 6, horizon + 5);
        ctx.moveTo(x - 18, top + 11);
        ctx.lineTo(x + 18, top + 11);
        ctx.moveTo(x - 11, top + 16);
        ctx.lineTo(x + 11, top + 16);
        ctx.stroke();
      }
    }
  }

  function drawFallbackBackdrop(ctx, view, theme, time) {
    const { width, height } = view;
    const colors = palette(theme);
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, colors.sky);
    sky.addColorStop(.76, colors.haze);
    sky.addColorStop(1, colors.ground);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const sunX = width * .76 - view.camX * 1.2;
    const sunY = height * .25 + view.camY * .7;
    const radius = Math.max(17, Math.min(46, height * .085));
    const halo = ctx.createRadialGradient(sunX, sunY, radius * .3, sunX, sunY, radius * 4.4);
    halo.addColorStop(0, '#ffc57d52');
    halo.addColorStop(1, '#ffc57d00');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, width, height);
    ctx.beginPath();
    ctx.arc(sunX, sunY, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#e3b479b8';
    ctx.fill();
    ctx.fillStyle = '#e4d1a717';
    for (let i = 0; i < 10; i++) {
      const x = fieldRandom(i + 64) * width;
      const y = height * (.14 + fieldRandom(i + 84) * .33);
      ctx.fillRect(x, y, 34 + fieldRandom(i + 89) * 138, 1 + fieldRandom(i + 33) * 4);
    }

    const horizon = height * .72 + Math.max(-45, Math.min(55, view.camY * view.zoom * .12));
    const rugged = theme === 'canyon' ? 125 : 60;
    drawRidges(ctx, view, horizon - 31, colors.tones[0], .08, rugged * .8);
    drawRidges(ctx, view, horizon + 6, colors.tones[1], .14, rugged * .66);
    drawFacilities(ctx, view, horizon + 8, theme);
    drawRidges(ctx, view, horizon + 53, colors.tones[2], .24, rugged * .44);

    ctx.fillStyle = '#ead8aa18';
    for (let i = 0; i < 24; i++) {
      const x = (fieldRandom(i + 320) * width + time * (4 + (i % 5))) % width;
      const y = height * (.42 + fieldRandom(i + 290) * .4);
      ctx.fillRect(x, y, 1 + i % 3, 1);
    }
    const vignette = ctx.createLinearGradient(0, 0, width, 0);
    vignette.addColorStop(0, '#161f2348');
    vignette.addColorStop(.4, '#161f2300');
    vignette.addColorStop(.8, '#161f2300');
    vignette.addColorStop(1, '#161f2348');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  function pointsForTerrain(shape, project) {
    if (shape.kind === 'poly') {
      return shape.points.map(([x, y]) => project(x, y));
    }
    const angle = shape.angle || 0;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const w = shape.w / 2;
    const h = shape.h / 2;
    return [[-w, h], [w, h], [w, -h], [-w, -h]].map(([x, y]) => project(shape.x + x * c - y * s, shape.y + x * s + y * c));
  }

  function drawTerrain(ctx, view, terrain, theme, project, selected) {
    const colors = palette(theme);
    for (let index = 0; index < terrain.length; index++) {
      const shape = terrain[index];
      const points = pointsForTerrain(shape, project);
      if (points.length < 3) continue;
      const xs = points.map(point => point.x);
      const ys = points.map(point => point.y);
      const left = Math.min(...xs);
      const right = Math.max(...xs);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      if (left > view.width || right < 0 || top > view.height || bottom < 0 || bottom === top) continue;

      path(ctx, points);
      const fill = ctx.createLinearGradient(0, top, 0, Math.min(bottom, top + view.zoom * 7));
      fill.addColorStop(0, colors.ground);
      fill.addColorStop(1, colors.sediment);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.save();
      ctx.clip();
      const start = Math.max(left, -40);
      const end = Math.min(right, view.width + 40);
      const firstLine = Math.max(top, -45);
      const lastLine = Math.min(bottom, view.height + 45);
      const spacing = Math.max(10, view.zoom * .56);
      const skew = shape.kind === 'box' ? .04 : .095;
      // Layered geological strata bands (low-contrast, purely inside clipped rock body)
      const depthSpan = Math.max(1, bottom - top);
      const strataColors = ['#f6dfba18', '#15191b1f', '#0d10122a'];
      const bandFrac = [.18, .44, .74];
      for (let b = 0; b < 3; b++) {
        const yTop = top + depthSpan * bandFrac[b];
        const bandH = Math.max(10, depthSpan * .18);
        ctx.fillStyle = strataColors[b];
        ctx.beginPath();
        ctx.moveTo(start - 10, yTop);
        ctx.lineTo(end + 10, yTop + (end - start) * skew * .65);
        ctx.lineTo(end + 10, yTop + bandH + (end - start) * skew * .65);
        ctx.lineTo(start - 10, yTop + bandH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.lineWidth = 1;
      for (let y = firstLine + spacing; y <= lastLine; y += spacing) {
        ctx.strokeStyle = '#e5cfa529';
        ctx.beginPath();
        ctx.moveTo(start, y);
        for (let x = start; x < end + 80; x += 80) {
          ctx.lineTo(x, y + (x - start) * skew + fieldRandom(index + x * .5 + y * .1) * spacing * .35);
        }
        ctx.stroke();
      }
      // Subtle angled rock fissure seams for cliff faces and deep bedrock
      if (depthSpan > view.zoom * 1.6) {
        ctx.strokeStyle = '#12171936';
        ctx.lineWidth = 1.25;
        const cracks = Math.min(7, Math.max(2, Math.floor((end - start) / (view.zoom * 4.5))));
        for (let c = 0; c < cracks; c++) {
          const cx = start + (end - start) * ((c + .35 + fieldRandom(index * 31 + c) * .4) / cracks);
          const cy = top + depthSpan * (.12 + fieldRandom(index * 53 + c) * .35);
          const ch = Math.min(depthSpan * .45, view.zoom * (1.2 + fieldRandom(index * 71 + c) * 1.4));
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + (c % 2 ? 7 : -7), cy + ch * .48);
          ctx.lineTo(cx + (c % 2 ? 2 : -3), cy + ch);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#d4c3a32e';
      for (let i = 0; i < Math.min(80, (end - start) * .13); i++) {
        const x = start + (end - start) * fieldRandom(index * 100 + i);
        const y = firstLine + (lastLine - firstLine) * fieldRandom(index * 200 + i * 7);
        ctx.fillRect(x, y, 1 + (i % 3), 1);
      }
      ctx.restore();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#262d2e';
      path(ctx, points);
      ctx.stroke();

      const winding = Math.sign(points.reduce((sum, point, i) => {
        const next = points[(i + 1) % points.length];
        return sum + (point.x * next.y - next.x * point.y);
      }, 0));
      for (let i = 0; i < points.length; i++) {
        const a = points[i];
        const b = points[(i + 1) % points.length];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        // Steep cliff face lip shading (keeps canyon drops crisp without adding distracting markers)
        if (Math.abs(dy) > Math.max(18, Math.abs(dx) * 1.25)) {
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#181e2070';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          continue;
        }
        if (dx * winding <= Math.max(1, Math.abs(dy) * .3)) continue;
        // Soft shadow lip directly beneath the top crust
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#171f2052';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y + 4.5);
        ctx.lineTo(b.x, b.y + 4.5);
        ctx.stroke();
        // Main weathered top rock crust
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = colors.crest;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y + 1);
        ctx.lineTo(b.x, b.y + 1);
        ctx.stroke();
        // Warm daylight rim highlight catching the upper edge
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#fff0c894';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y - .5);
        ctx.lineTo(b.x, b.y - .5);
        ctx.stroke();
      }
      if (shape === selected) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffcf80';
        path(ctx, points);
        ctx.stroke();
      }
    }
  }

  function drawBuildGrid(ctx, view, zone, project) {
    const left = view.camX - view.width / 2 / view.zoom;
    const top = view.camY + view.height / 2 / view.zoom;
    const step = view.zoom >= 46 ? .5 : view.zoom >= 19 ? 1 : 2;
    ctx.save();
    if (zone) {
      const a = project(zone.x, zone.y + zone.h);
      ctx.beginPath();
      ctx.rect(a.x, a.y, zone.w * view.zoom, zone.h * view.zoom);
      ctx.clip();
    }
    ctx.strokeStyle = '#c7e7cc25';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.ceil(left / step) * step; x <= left + view.width / view.zoom; x += step) {
      const sx = Math.floor(project(x, 0).x) + .5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, view.height);
    }
    for (let y = Math.floor(top / step) * step; y >= top - view.height / view.zoom; y -= step) {
      const sy = Math.floor(project(0, y).y) + .5;
      ctx.moveTo(0, sy);
      ctx.lineTo(view.width, sy);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawZone(ctx, zone, label, project, view, type) {
    const a = project(zone.x, zone.y + zone.h);
    const b = project(zone.x + zone.w, zone.y);
    const width = b.x - a.x;
    const height = b.y - a.y;
    if (a.x > view.width || b.x < 0 || a.y > view.height || b.y < 0) return;
    const goal = type === 'goal';
    const color = goal ? '#aff1d6' : '#e0d3a5';
    if (goal) {
      const green = ctx.createLinearGradient(0, a.y, 0, b.y);
      green.addColorStop(0, '#63dbab08');
      green.addColorStop(1, '#63dbab37');
      ctx.fillStyle = green;
      ctx.fillRect(a.x, a.y, width, height);
      ctx.fillStyle = '#8fe7b6';
      ctx.fillRect(a.x, b.y - 2, width, 2);
      if (view.zoom >= 19) S.drawHazardStripes(ctx, a.x, b.y + 2, width, 4, ['#263734', '#7bb89a']);
    }
    ctx.save();
    ctx.strokeStyle = goal ? '#9af0c68d' : '#e7d7a96b';
    ctx.lineWidth = 1.15;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(a.x + 1, a.y + 1, width - 2, height - 2);
    ctx.restore();
    if (label && a.y >= 24 && width > 58) {
      const x = Math.max(8, a.x + 2);
      const y = a.y - 6;
      ctx.font = 'bold 10px ui-monospace, Consolas, monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      const labelWidth = Math.min(width - 4, ctx.measureText(label).width + 14);
      ctx.fillStyle = '#243335e8';
      ctx.fillRect(x, y - 13, labelWidth, 18);
      ctx.fillStyle = color;
      ctx.fillRect(x, y - 13, 2, 18);
      ctx.fillText(label, x + 7, y, labelWidth - 9);
    }
  }

  function drawDeliveryCountdown(ctx, zone, progress, frame, project) {
    const { view, controls, mode } = frame;
    const a = project(zone.x, zone.y + zone.h);
    const b = project(zone.x + zone.w, zone.y);
    if (a.x >= view.width || b.x <= 0 || a.y >= view.height || b.y <= 0) return;

    const allInside = progress.inZone >= progress.required;
    const settled = progress.current >= progress.required;
    const held = [
      controls?.AD < 0 ? 'A' : controls?.AD > 0 ? 'D' : '',
      controls?.WS < 0 ? 'S' : controls?.WS > 0 ? 'W' : '',
      controls?.QE < 0 ? 'Q' : controls?.QE > 0 ? 'E' : '',
    ].filter(Boolean);
    const title = !allInside ? `${progress.inZone} / ${progress.required} CARGO IN BAY`
      : mode === 'paused' ? 'PAUSED'
        : held.length ? `RELEASE ${held.join(' / ')}`
          : settled ? 'CARGO STEADY' : 'LET CARGO SETTLE';
    const detail = allInside ? `HOLD STILL  ·  ${S.holdTimeLeft(progress)} s` : 'BRING IN REMAINING CARGO';
    const accent = allInside && settled ? '#a7edcd' : '#ffcf80';
    const width = Math.min(186, view.width - 16);
    const height = 46;
    const x = Math.max(8, Math.min((a.x + b.x - width) / 2, view.width - width - 8));
    const y = Math.max(8, a.y - height - 24);

    ctx.save();
    ctx.fillStyle = '#172022f5';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y, 2, height);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px ui-monospace, Consolas, monospace';
    ctx.fillText(title, x + 9, y + 16, width - 17);
    ctx.fillStyle = '#f0ebd9';
    ctx.font = '11px ui-monospace, Consolas, monospace';
    ctx.fillText(detail, x + 9, y + 32, width - 17);
    ctx.fillStyle = '#43524d';
    ctx.fillRect(x + 9, y + 39, width - 18, 3);
    if (progress.hold > 0) {
      ctx.fillStyle = accent;
      ctx.fillRect(x + 9, y + 39, (width - 18) * progress.hold / progress.holdSec, 3);
    }
    ctx.restore();
  }

  Object.assign(S, { screenPoint, drawFallbackBackdrop, drawTerrain, drawBuildGrid, drawZone, drawDeliveryCountdown });
})();
