(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};
  const STEEL = ['#a8a89a', '#626c65', '#303b3a'];
  const BRASS = ['#f5c972', '#a7733c', '#564936'];
  const TEAL = ['#75bfb1', '#397f77', '#263f40'];
  const CARGO = ['#f2ba67', '#ab692c', '#5b4630'];
  const INK = '#131b1e';
  const TAU = Math.PI * 2;

  function segment(ctx, color, width, x1, y1, x2, y2) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function circle(ctx, x, y, r, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(.1, r), 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function bolt(ctx, x, y, r) {
    circle(ctx, x, y, r, '#b1ae94', '#242c2b');
    segment(ctx, '#49524b', .75, x - r * .45, y + r * .45, x + r * .45, y - r * .45);
  }

  function casePath(ctx, w, h, cut) {
    const x = w / 2;
    const y = h / 2;
    ctx.beginPath();
    ctx.moveTo(-x + cut, -y);
    ctx.lineTo(x - cut, -y);
    ctx.lineTo(x, -y + cut);
    ctx.lineTo(x, y - cut);
    ctx.lineTo(x - cut, y);
    ctx.lineTo(-x + cut, y);
    ctx.lineTo(-x, y - cut);
    ctx.lineTo(-x, -y + cut);
    ctx.closePath();
  }

  function coating(ctx, h, colors) {
    const paint = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    paint.addColorStop(0, colors[0]);
    paint.addColorStop(.2, colors[1]);
    paint.addColorStop(.8, colors[1]);
    paint.addColorStop(1, colors[2]);
    return paint;
  }

  function shell(ctx, w, h, colors) {
    const cut = Math.min(5, h * .26, w * .2);
    casePath(ctx, w, h, cut);
    ctx.fillStyle = coating(ctx, h, colors);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.min(2, h * .18);
    ctx.stroke();
    if (h < 7 || w < 10) return;
    segment(ctx, '#fff0cd65', 1, -w / 2 + cut + 1, -h / 2 + 1.5, w / 2 - cut - 1, -h / 2 + 1.5);
    segment(ctx, '#11191c8c', 1, -w / 2 + cut + 1, h / 2 - 1.5, w / 2 - cut - 1, h / 2 - 1.5);
  }

  function drawBeam(ctx, w, h, type) {
    const wood = type === 'plank';
    const palette = wood ? ['#d4a871', '#926a43', '#57412e'] : type === 'plate' ? TEAL : STEEL;
    shell(ctx, w, h, palette);
    if (w < 17 || h < 7) return;
    const trim = Math.min(12, h * .56, w * .15);
    const inset = Math.min(4, h * .24);
    if (wood) {
      for (let i = 1; i <= 3; i++) {
        const y = (i / 4 - .5) * h;
        segment(ctx, i === 2 ? '#e8b57a8f' : '#3f2d1c8c', .8, -w / 2 + trim, y, w / 2 - trim, y + (i % 2 ? 1 : -1));
      }
    } else {
      ctx.fillStyle = type === 'plate' ? '#204e4d80' : '#1d2b2c86';
      ctx.fillRect(-w / 2 + trim, -h / 2 + inset, w - trim * 2, h - inset * 2);
      const bays = Math.min(12, Math.max(1, Math.round(w / 30)));
      for (let i = 0; i < bays; i++) {
        const x = -w / 2 + trim + (w - 2 * trim) * i / bays;
        const end = -w / 2 + trim + (w - 2 * trim) * (i + 1) / bays;
        segment(ctx, '#b7b7a568', 1, x, h / 2 - inset, end, -h / 2 + inset);
      }
    }
    bolt(ctx, -w / 2 + trim / 2 + 1, 0, Math.min(2.4, h * .16));
    bolt(ctx, w / 2 - trim / 2 - 1, 0, Math.min(2.4, h * .16));
  }

  function drawWheel(ctx, r) {
    const tire = ctx.createLinearGradient(-r * .8, -r, r * .8, r);
    tire.addColorStop(0, '#5a6060');
    tire.addColorStop(.4, '#343c3d');
    tire.addColorStop(1, '#20292b');
    circle(ctx, 0, 0, r, tire, '#11171a', Math.min(2, r * .24));
    if (r < 5) return;
    const treads = Math.max(8, Math.min(28, Math.floor(r * 1.17)));
    for (let i = 0; i < treads; i++) {
      ctx.save();
      ctx.rotate(i * TAU / treads);
      segment(ctx, i % 2 ? '#171f21' : '#7980808c', Math.max(1, r * .055), -r * .08, -r * .98, r * .11, -r * .80);
      ctx.restore();
    }
    circle(ctx, 0, 0, r * .71, '#202a2c', '#7a827a');
    circle(ctx, 0, 0, r * .62, coating(ctx, r * 1.25, BRASS), '#20272a', Math.max(1, r * .075));
    for (let i = 0; i < 5; i++) {
      const angle = i * TAU / 5;
      circle(ctx, Math.cos(angle) * r * .43, Math.sin(angle) * r * .43, r * .092, '#33352d', '#d7ad66');
    }
    circle(ctx, 0, 0, r * .23, '#9cb1a6', '#26302f');
    circle(ctx, 0, 0, r * .1, '#1c2a2b');
  }

  function stripes(ctx, left, top, w, h, colors) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, w, h);
    ctx.clip();
    ctx.fillStyle = colors[0];
    ctx.fillRect(left, top, w, h);
    ctx.fillStyle = colors[1];
    for (let x = left - h; x < left + w; x += h * 2) {
      ctx.beginPath();
      ctx.moveTo(x, top + h);
      ctx.lineTo(x + h, top);
      ctx.lineTo(x + h * 2, top);
      ctx.lineTo(x + h, top + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCrate(ctx, w, h, tag) {
    const marked = tag === 'cargo';
    shell(ctx, w, h, marked ? CARGO : tag === 'target' ? BRASS : ['#c0a579', '#806f57', '#4f493e']);
    if (w < 13 || h < 13) return;
    const inset = Math.max(2, Math.min(w, h) * .16);
    ctx.fillStyle = '#2c211b7e';
    ctx.fillRect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2);
    ctx.strokeStyle = '#e4b36f81';
    ctx.lineWidth = 1;
    ctx.strokeRect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2);
    if (marked && w > 23) {
      stripes(ctx, -w / 2 + inset, -h * .17, w - inset * 2, h * .34, ['#eeb565', '#4a352c']);
      ctx.fillStyle = '#2d2923';
      ctx.fillRect(-w * .17, -h * .18, w * .34, h * .36);
      ctx.fillStyle = '#ffdf9a';
      ctx.font = `bold ${Math.max(7, Math.min(14, h * .29))}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('◆', 0, 0);
    } else {
      segment(ctx, '#b69a6d', Math.max(2, inset * .65), -w / 2 + inset, h / 2 - inset, w / 2 - inset, -h / 2 + inset);
      segment(ctx, '#b69a6d', Math.max(2, inset * .65), -w / 2 + inset, -h / 2 + inset, w / 2 - inset, h / 2 - inset);
    }
    for (const x of [-w / 2 + inset / 2, w / 2 - inset / 2]) {
      bolt(ctx, x, -h / 2 + inset / 2, Math.min(2.3, inset * .31));
      bolt(ctx, x, h / 2 - inset / 2, Math.min(2.3, inset * .31));
    }
  }

  function drawWeight(ctx, w, h) {
    shell(ctx, w, h, ['#949c94', '#515b5a', '#283131']);
    if (w < 12 || h < 12) return;
    ctx.fillStyle = '#273132';
    ctx.fillRect(-w * .36, -h * .13, w * .72, h * .26);
    for (let i = -1; i <= 1; i++) {
      segment(ctx, '#cbd2ab9f', 1.2, i * w * .135 - w * .04, h * .04, i * w * .135 + w * .04, -h * .04);
    }
    bolt(ctx, -w * .34, h * .28, 2);
    bolt(ctx, w * .34, h * .28, 2);
  }

  function drawThruster(ctx, w, h, power, time) {
    const nozzle = w * .32;
    if (power && w > 7) {
      ctx.save();
      if (power < 0) ctx.scale(1, -1);
      const length = h * (1.7 + Math.sin(time * 78) * .28) * Math.abs(power);
      const heat = ctx.createLinearGradient(0, h * .42, 0, h * .42 + length);
      heat.addColorStop(0, '#dcfff8');
      heat.addColorStop(.25, '#62e9d8');
      heat.addColorStop(.56, '#f5b65a');
      heat.addColorStop(1, '#dc724000');
      ctx.beginPath();
      ctx.moveTo(-nozzle * .62, h * .42);
      ctx.quadraticCurveTo(-nozzle * .62, h * .42 + length * .6, 0, h * .42 + length);
      ctx.quadraticCurveTo(nozzle * .62, h * .42 + length * .6, nozzle * .62, h * .42);
      ctx.closePath();
      ctx.fillStyle = heat;
      ctx.fill();
      ctx.restore();
    }
    shell(ctx, w, h, TEAL);
    if (w < 9 || h < 9) return;
    ctx.fillStyle = '#283939';
    ctx.fillRect(-w * .29, -h * .31, w * .58, h * .39);
    for (let i = 0; i < 4; i++) {
      const y = -h * .28 + h * .09 * i;
      segment(ctx, '#91beb097', 1, -w * .25, y, w * .25, y);
    }
    stripes(ctx, -w * .40, h * .23, w * .8, h * .17, ['#dba854', '#3d3b2d']);
  }

  function drawBalloon(ctx, w, h) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, TAU);
    ctx.fillStyle = coating(ctx, h, ['#e8b177', '#b46d51', '#754b3b']);
    ctx.fill();
    ctx.strokeStyle = '#362e2c';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    if (w < 10 || h < 10) return;
    ctx.beginPath();
    ctx.ellipse(0, 0, w * .26, h * .48, 0, 0, TAU);
    ctx.strokeStyle = '#5c453caa';
    ctx.lineWidth = 1;
    ctx.stroke();
    segment(ctx, '#ffcf9caa', 1, -w * .33, -h * .22, w * .33, -h * .22);
    ctx.fillStyle = '#514439';
    ctx.fillRect(-w * .16, h * .28, w * .32, h * .13);
  }

  function drawCharge(ctx, w, h) {
    shell(ctx, w, h, ['#d09676', '#966152', '#553f39']);
    if (w < 10 || h < 10) return;
    stripes(ctx, -w * .41, -h * .19, w * .82, h * .38, ['#dea253', '#483239']);
    circle(ctx, 0, 0, Math.min(4, h * .16), '#e88361', '#452b2a');
    bolt(ctx, -w * .27, -h * .31, 1.6);
    bolt(ctx, w * .27, -h * .31, 1.6);
  }

  function drawPart(ctx, part, pose, zoom, x, y, options = {}) {
    const spec = S.partSpec(part);
    const radius = spec.radius ?? spec.r ?? 0;
    const w = (spec.w ?? spec.width ?? radius * 2) * zoom;
    const h = (spec.h ?? spec.height ?? radius * 2) * zoom;
    if (!(w > 0 && h > 0)) return;
    const r = radius > 0 ? radius * zoom : Math.min(w, h) / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-(pose.angle || 0));
    if (options.ghost) ctx.globalAlpha = .60;
    if (part.type === 'wheel') drawWheel(ctx, r);
    else if (part.type === 'crate') drawCrate(ctx, w, h, part.tag);
    else if (part.type === 'weight') drawWeight(ctx, w, h);
    else if (part.type === 'thruster') drawThruster(ctx, w, h, options.power ?? 0, options.time ?? 0);
    else if (part.type === 'balloon') drawBalloon(ctx, w, h);
    else if (part.type === 'charge') drawCharge(ctx, w, h);
    else drawBeam(ctx, w, h, part.type);
    if (options.selected || options.hovered || options.ghost) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = options.invalid ? '#ff7c69' : options.selected ? '#f5c874' : '#9deddb';
      ctx.lineWidth = options.selected || options.invalid ? 2 : 1;
      if (!options.selected) ctx.setLineDash([4, 3]);
      if (part.type === 'wheel' || part.type === 'balloon') {
        ctx.beginPath();
        ctx.ellipse(0, 0, w / 2 + 3, h / 2 + 3, 0, 0, TAU);
      } else {
        casePath(ctx, w + 5, h + 5, Math.min(5, h * .28));
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  S.drawPart = drawPart;
  S.drawHazardStripes = stripes;
})();
