/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * Procedural vector brand logo and engineering stamp renderer.
 *
 * Uses custom geometric stencil paths for the "SCRAPLINE" wordmark so the
 * silhouette stays crisp and identical across all desktop browsers without
 * loading external font files.
 */

import { PALETTE } from './palette.js';

export const LOGO_BOUNDS = Object.freeze({ width: 540, height: 148 });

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

  // Slotted bolt groove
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

  // Inner cutout ring and hex axle nut
  ctx.fillStyle = PALETTE.bgWell;
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Hex bolt center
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
  // Recessed circular housing
  ctx.fillStyle = PALETTE.bgWell;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.borderStrong;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Blueprint reticle crosshairs inside housing
  ctx.strokeStyle = PALETTE.blueprintMajor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy);
  ctx.lineTo(cx + 38, cy);
  ctx.moveTo(cx, cy - 38);
  ctx.lineTo(cx, cy + 38);
  ctx.stroke();

  // Meshed primary (10-tooth) and secondary (6-tooth) gears
  const mainAngle = timeSec * 0.45;
  const subAngle = -mainAngle * (10 / 6) + 0.26;
  drawGear(ctx, cx - 10, cy + 6, 25, 19.5, 10, mainAngle, PALETTE.amber, PALETTE.bgDeep);
  drawGear(ctx, cx + 18, cy - 14, 15, 11.2, 6, subAngle, PALETTE.teal, PALETTE.bgDeep);

  // Outer flange rim highlight
  ctx.strokeStyle = PALETTE.amberDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, 37, -0.7, 1.1);
  ctx.stroke();
  ctx.restore();
}

/**
 * Custom geometric industrial stencil glyphs for "SCRAPLINE".
 * Each glyph fits inside a normalized box of width w and height h (default 34x48).
 */
function traceIndustrialGlyph(ctx, ch, x, y, w, h) {
  const t = 8.4; // Stroke thickness
  const c = 5.5; // Chamfer cut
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
      // Counter hole (counter-clockwise for even-odd fill)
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
      // Counter hole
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
      // Counter hole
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

  // Metallic brushed-steel gradient for "SCRAP" and warm amber steel for "LINE"
  const scrapGrad = ctx.createLinearGradient(0, topY, 0, topY + glyphH);
  scrapGrad.addColorStop(0, '#f3efe6');
  scrapGrad.addColorStop(0.48, '#c5ccd1');
  scrapGrad.addColorStop(0.52, '#9aa5ad');
  scrapGrad.addColorStop(1, '#dce0e3');

  const lineGrad = ctx.createLinearGradient(0, topY, 0, topY + glyphH);
  lineGrad.addColorStop(0, '#ffe17a');
  lineGrad.addColorStop(0.5, PALETTE.amber);
  lineGrad.addColorStop(1, '#c97c1c');

  // Sweeping sheen position across wordmark
  const sweepCycle = (timeSec * 0.45) % 2.8;
  const sheenX = startX - 60 + sweepCycle * 260;

  let cursorX = startX;
  for (let i = 0; i < letters.length; i += 1) {
    const ch = letters[i];
    const w = widths[ch] || 32;
    const isLineHalf = i >= 5;

    // Extruded shadow pass
    ctx.save();
    ctx.translate(0, 3);
    traceIndustrialGlyph(ctx, ch, cursorX, topY, w, glyphH);
    ctx.fillStyle = PALETTE.bgDeep;
    ctx.fill('evenodd');
    ctx.restore();

    // Main metallic fill pass
    traceIndustrialGlyph(ctx, ch, cursorX, topY, w, glyphH);
    ctx.fillStyle = isLineHalf ? lineGrad : scrapGrad;
    ctx.fill('evenodd');

    // Specular sweep reflection clipped to glyph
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

    // Crisp dark machined outline
    traceIndustrialGlyph(ctx, ch, cursorX, topY, w, glyphH);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = PALETTE.bgDeep;
    ctx.stroke();

    cursorX += w + gap;
  }
}

/**
 * Draws the official SCRAPLINE riveted steel nameplate logo centered at (x, y).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x - Horizontal center in canvas pixels
 * @param {number} y - Vertical center in canvas pixels
 * @param {number} [scale=1] - Uniform scale factor
 * @param {number} [timeSec=0] - Elapsed seconds for subtle gear rotation & metallic sheen
 */
export function drawLogo(ctx, x, y, scale = 1, timeSec = 0) {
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

  // Drop shadow behind armor plate
  ctx.save();
  ctx.translate(0, 6);
  drawChamferRectPath(ctx, left, top, w, h, 16);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fill();
  ctx.restore();

  // Main beveled graphite steel nameplate
  drawChamferRectPath(ctx, left, top, w, h, 16);
  const plateGrad = ctx.createLinearGradient(0, top, 0, top + h);
  plateGrad.addColorStop(0, '#273038');
  plateGrad.addColorStop(0.5, '#1b2228');
  plateGrad.addColorStop(1, '#12171b');
  ctx.fillStyle = plateGrad;
  ctx.fill();

  // Subtle blueprint grid clipped inside plate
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

  // Top & bottom hazard accent bars
  drawHazardStrip(ctx, left + 18, top, w - 36, 7);
  drawHazardStrip(ctx, left + 18, top + h - 7, w - 36, 7);
  ctx.restore();

  // Outer machined border & inner bevel highlight
  drawChamferRectPath(ctx, left, top, w, h, 16);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = PALETTE.borderStrong;
  ctx.stroke();

  drawChamferRectPath(ctx, left + 4, top + 10, w - 8, h - 20, 12);
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(164, 176, 184, 0.16)';
  ctx.stroke();

  // Corner rivets
  drawRivet(ctx, left + 18, top + 22, 4.4);
  drawRivet(ctx, left + w - 18, top + 22, 4.4);
  drawRivet(ctx, left + 18, top + h - 22, 4.4);
  drawRivet(ctx, left + w - 18, top + h - 22, 4.4);

  // Left animated meshed-gear emblem
  drawGearEmblem(ctx, left + 76, 0, t);

  // Wordmark "SCRAPLINE"
  const wordStartX = left + 136;
  drawScraplineWordmark(ctx, wordStartX, -36, t);

  // Telemetry rule beneath wordmark
  const ruleY = 23;
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(wordStartX, ruleY);
  ctx.lineTo(left + w - 30, ruleY);
  ctx.stroke();

  // Glowing teal telemetry indicator dot
  const pulse = 0.65 + 0.35 * Math.sin(t * 3.0);
  ctx.fillStyle = PALETTE.tealBright;
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(wordStartX + 4, ruleY + 18, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Subtitle typography (clean system industrial monospace fallback)
  ctx.fillStyle = PALETTE.textSecondary;
  ctx.font = '700 12.5px "Bahnschrift", "DIN Alternate", "Consolas", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASTELAND ENGINEERING BUREAU', wordStartX + 14, ruleY + 18);

  // Right-aligned division stamp
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '700 11px "Consolas", "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('DIV-09 // STRESS LAB', left + w - 30, ruleY + 18);

  ctx.restore();
}

/**
 * Optional utilitarian inspection stamp badge for mission results screens
 * (e.g., "CERTIFIED", "STRUCTURAL FAIL").
 */
export function drawStampBadge(ctx, x, y, label, color = PALETTE.teal, scale = 1) {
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
