/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * Procedural non-interactive ground surface scenery props (scrap piles, oil drums,
 * warning signs, industrial pipes, tire stacks, range markers) tailored to each
 * environment theme.
 *
 * Pure Canvas 2D, deterministic placement, zero physics interaction.
 * Automatically clears cliff edges, pier markers, cargo bays, and starting props.
 */

(function registerScraplineProps(root) {
  'use strict';

  const namespace = root.SCRAPLINE = root.SCRAPLINE || {};
  namespace.art = namespace.art || {};

  function hash(index, seed) {
    const s = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  function pointInPoly(px, py, pts) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      const xi = pts[i][0];
      const yi = pts[i][1];
      const xj = pts[j][0];
      const yj = pts[j][1];
      const hit = ((yi > py) !== (yj > py))
        && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
      if (hit) inside = !inside;
    }
    return inside;
  }

  function extractSurfaceSegments(terrain) {
    const segments = [];
    if (!Array.isArray(terrain)) return segments;

    for (let idx = 0; idx < terrain.length; idx += 1) {
      const block = terrain[idx];
      if (!block) continue;

      if (block.kind === 'box') {
        const w = Number(block.w) || 0;
        const h = Number(block.h) || 0;
        const angle = Number(block.angle) || 0;
        if (w < 4.0 || h < 0.8) continue;
        // Only decorate horizontal or gentle top surfaces (skip vertical walls and thin decks)
        if (Math.abs(Math.sin(angle)) > 0.32) continue;

        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const hw = w * 0.5;
        const hh = h * 0.5;
        const p0 = { x: block.x - hw * cos - hh * sin, y: block.y - hw * sin + hh * cos };
        const p1 = { x: block.x + hw * cos - hh * sin, y: block.y + hw * sin + hh * cos };
        const left = p0.x <= p1.x ? p0 : p1;
        const right = p0.x <= p1.x ? p1 : p0;
        segments.push({ x0: left.x, y0: left.y, x1: right.x, y1: right.y, seed: idx + 1 });
      } else if (block.kind === 'poly' && Array.isArray(block.points) && block.points.length >= 3) {
        const pts = block.points;
        for (let i = 0; i < pts.length; i += 1) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          const dx = b[0] - a[0];
          const dy = b[1] - a[1];
          const len = Math.hypot(dx, dy);
          if (len < 3.6 || Math.abs(dx) < 3.0) continue;
          if (Math.abs(dy / dx) > 0.35) continue;

          // Ensure this edge is an upward-facing exposed top crust (empty air just above midpoint)
          const mx = (a[0] + b[0]) * 0.5;
          const my = (a[1] + b[1]) * 0.5;
          if (pointInPoly(mx, my + 0.12, pts)) continue;

          const left = a[0] <= b[0] ? { x: a[0], y: a[1] } : { x: b[0], y: b[1] };
          const right = a[0] <= b[0] ? { x: b[0], y: b[1] } : { x: a[0], y: a[1] };
          segments.push({ x0: left.x, y0: left.y, x1: right.x, y1: right.y, seed: idx * 17 + i + 3 });
        }
      }
    }
    return segments;
  }

  function partFootprintHalfW(part) {
    const p = part && part.params ? part.params : {};
    const radius = Number(p.radius) || 0;
    if (radius > 0) return radius;
    const size = Number(p.size) || 0;
    if (size > 0) return size * 0.55;
    const w = Number(p.length) || 2.6;
    const h = Number(p.height) || 0.4;
    const angle = Number(part.angle) || 0;
    return 0.5 * (Math.abs(w * Math.cos(angle)) + Math.abs(h * Math.sin(angle)));
  }

  let cachedExclusionKey = null;
  let cachedExclusions = [];

  function findMatchingDemo(design) {
    if (!design?.name || !Array.isArray(namespace.demos)) return null;
    for (let i = 0; i < namespace.demos.length; i += 1) {
      const demo = namespace.demos[i];
      if (demo && (demo.design?.name === design.name || demo.name === design.name)) {
        return demo;
      }
    }
    return null;
  }

  function buildExclusionRanges(mission, initialParts) {
    const blocked = [];

    if (mission) {
      for (const goal of mission.goals || []) {
        if (goal?.zone) {
          blocked.push({
            x0: goal.zone.x - 1.1,
            x1: goal.zone.x + goal.zone.w + 1.1,
            y0: goal.zone.y - 1.5,
            y1: goal.zone.y + goal.zone.h + 1.5,
          });
        }
      }
      for (const marker of mission.markers || []) {
        if (Number.isFinite(marker?.x) && Number.isFinite(marker?.y)) {
          blocked.push({ x0: marker.x - 2.0, x1: marker.x + 2.0, y0: marker.y - 2.0, y1: marker.y + 2.0 });
        }
      }
    }

    const items = [
      ...(mission?.props || []),
      ...(mission?.starter?.parts || []),
      ...(initialParts || []),
    ];
    for (const part of items) {
      if (Number.isFinite(part?.x) && Number.isFinite(part?.y)) {
        const halfW = Math.max(0.8, partFootprintHalfW(part));
        blocked.push({
          x0: part.x - halfW - 1.55,
          x1: part.x + halfW + 1.55,
          y0: part.y - 11.0,
          y1: part.y + 2.0,
        });
      }
    }
    return blocked;
  }

  /**
   * Computes prop exclusion ranges once per loaded mission / demo snapshot.
   * Subsequent player edits (placing, dragging, rotating, deleting parts, or
   * running simulation) keep the cached exclusions unchanged so ground props
   * never pop out when parts are placed above or over them.
   */
  function getExclusionRanges(mission, design) {
    if (!mission) {
      cachedExclusionKey = null;
      cachedExclusions = [];
      return cachedExclusions;
    }
    const demo = findMatchingDemo(design);
    const key = `${mission.id || ''}::${demo ? demo.name : ''}`;
    if (key !== cachedExclusionKey) {
      const initialDemoParts = demo ? (demo.design?.parts || []) : [];
      cachedExclusions = buildExclusionRanges(mission, initialDemoParts);
      cachedExclusionKey = key;
    }
    return cachedExclusions;
  }

  function isBlocked(wx, wy, blocked) {
    for (let i = 0; i < blocked.length; i += 1) {
      const b = blocked[i];
      if (wx >= b.x0 && wx <= b.x1 && wy >= b.y0 && wy <= b.y1) return true;
    }
    return false;
  }

  /* ------------------------------------------------------------------------
     Individual Non-Interactive Prop Drawings (origin = ground contact point)
     Units in meters scaled by z (pixels per meter); +y goes DOWN in canvas.
     ------------------------------------------------------------------------ */

  function drawOilDrums(ctx, z, variant, rustTone) {
    const drawSingle = (ox, oy, rot, color) => {
      ctx.save();
      ctx.translate(ox * z, oy * z);
      ctx.rotate(rot);
      const w = 0.48 * z;
      const h = 0.76 * z;
      ctx.fillStyle = color;
      ctx.strokeStyle = '#1b1d1e';
      ctx.lineWidth = Math.max(1.1, 0.036 * z);
      ctx.fillRect(-w * 0.5, -h, w, h);
      ctx.strokeRect(-w * 0.5, -h, w, h);
      // Barrel ribs
      ctx.fillStyle = 'rgba(255, 236, 200, 0.22)';
      ctx.fillRect(-w * 0.48, -h * 0.72, w * 0.96, 0.065 * z);
      ctx.fillRect(-w * 0.48, -h * 0.34, w * 0.96, 0.065 * z);
      // Distinct amber/ochre industrial band
      ctx.fillStyle = 'rgba(229, 163, 36, 0.68)';
      ctx.fillRect(-w * 0.46, -h * 0.56, w * 0.92, 0.12 * z);
      ctx.restore();
    };

    if (variant === 0) {
      drawSingle(-0.46, 0, 0, rustTone);
      drawSingle(0.02, 0, 0.03, '#5a6368');
      drawSingle(0.50, 0, -0.02, '#7b4d32');
      drawSingle(-0.22, -0.76, -0.04, '#6a747a');
    } else if (variant === 1) {
      drawSingle(-0.48, 0, 0, rustTone);
      drawSingle(0.02, 0, 0, '#6a523e');
      drawSingle(-0.24, -0.76, 0.05, '#525c62');
      // Tipped barrel beside stacked pair
      drawSingle(0.68, -0.22, 1.48, '#4e585d');
    } else {
      drawSingle(-0.46, 0, 0, '#5a6368');
      drawSingle(0.02, 0, 0, rustTone);
      drawSingle(0.50, 0, 0.02, '#4c565c');
      drawSingle(-0.22, -0.76, -0.04, '#7c4c34');
      drawSingle(0.28, -0.76, 0.05, '#687378');
    }
  }

  function drawScrapPile(ctx, z, darkTone, rustTone) {
    ctx.save();
    // Substantial mound of wasteland salvage debris
    ctx.fillStyle = darkTone;
    ctx.strokeStyle = '#1b1d1e';
    ctx.lineWidth = Math.max(1.1, 0.036 * z);
    ctx.beginPath();
    ctx.moveTo(-1.05 * z, 0);
    ctx.lineTo(-0.74 * z, -0.46 * z);
    ctx.lineTo(-0.26 * z, -0.66 * z);
    ctx.lineTo(0.22 * z, -0.58 * z);
    ctx.lineTo(0.68 * z, -0.38 * z);
    ctx.lineTo(1.04 * z, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Half-buried rusted gear/wheel rim peeking out of debris
    ctx.fillStyle = '#474f54';
    ctx.beginPath();
    ctx.arc(0.46 * z, -0.14 * z, 0.28 * z, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Angled jagged scrap girder and bent plate sticking out
    ctx.fillStyle = rustTone;
    ctx.save();
    ctx.translate(-0.26 * z, -0.38 * z);
    ctx.rotate(-0.46);
    ctx.fillRect(-0.62 * z, -0.10 * z, 1.24 * z, 0.17 * z);
    ctx.strokeRect(-0.62 * z, -0.10 * z, 1.24 * z, 0.17 * z);
    ctx.restore();

    ctx.fillStyle = '#6c7478';
    ctx.save();
    ctx.translate(0.26 * z, -0.32 * z);
    ctx.rotate(0.58);
    ctx.fillRect(-0.48 * z, -0.08 * z, 0.96 * z, 0.14 * z);
    ctx.strokeRect(-0.48 * z, -0.08 * z, 0.96 * z, 0.14 * z);
    ctx.restore();
    ctx.restore();
  }

  function drawTireStack(ctx, z, buried) {
    ctx.save();
    ctx.lineWidth = Math.max(1.1, 0.036 * z);
    ctx.strokeStyle = '#171a1c';
    const drawTire = (x, y, w, h) => {
      ctx.fillStyle = '#2d3236';
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x - w * 0.5, y - h, w, h, h * 0.35) : ctx.rect(x - w * 0.5, y - h, w, h);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4d555c';
      ctx.fillRect(x - w * 0.34, y - h * 0.65, w * 0.68, h * 0.25);
    };

    if (buried) {
      // Half-buried large desert tire + twin stacked tires beside it
      ctx.fillStyle = '#2b3034';
      ctx.beginPath();
      ctx.arc(-0.36 * z, 0, 0.44 * z, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#73604e';
      ctx.beginPath();
      ctx.arc(-0.36 * z, 0, 0.19 * z, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      drawTire(0.32 * z, 0, 0.68 * z, 0.22 * z);
      drawTire(0.26 * z, -0.21 * z, 0.64 * z, 0.21 * z);
      drawTire(0.34 * z, -0.41 * z, 0.58 * z, 0.19 * z);
    } else {
      // Tall primary tire stack + secondary shorter stack
      drawTire(-0.28 * z, 0, 0.68 * z, 0.22 * z);
      drawTire(-0.20 * z, -0.21 * z, 0.66 * z, 0.21 * z);
      drawTire(-0.26 * z, -0.41 * z, 0.62 * z, 0.20 * z);
      drawTire(-0.18 * z, -0.60 * z, 0.58 * z, 0.19 * z);
      drawTire(0.44 * z, 0, 0.62 * z, 0.21 * z);
      drawTire(0.38 * z, -0.20 * z, 0.58 * z, 0.19 * z);
    }
    ctx.restore();
  }

  function drawSignpost(ctx, z, tilt, style) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.strokeStyle = '#1c1f21';
    ctx.lineWidth = Math.max(1, 0.038 * z);

    // Steel post
    ctx.fillStyle = '#5b6368';
    ctx.fillRect(-0.045 * z, -1.05 * z, 0.09 * z, 1.05 * z);
    ctx.strokeRect(-0.045 * z, -1.05 * z, 0.09 * z, 1.05 * z);

    if (style === 'diamond') {
      ctx.save();
      ctx.translate(0, -0.92 * z);
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = '#c89228';
      ctx.fillRect(-0.22 * z, -0.22 * z, 0.44 * z, 0.44 * z);
      ctx.strokeRect(-0.22 * z, -0.22 * z, 0.44 * z, 0.44 * z);
      ctx.restore();
    } else if (style === 'range') {
      // Proving ground striped distance board
      ctx.fillStyle = '#dcd4c0';
      ctx.fillRect(-0.26 * z, -1.08 * z, 0.52 * z, 0.30 * z);
      ctx.strokeRect(-0.26 * z, -1.08 * z, 0.52 * z, 0.30 * z);
      ctx.fillStyle = '#364147';
      ctx.fillRect(-0.20 * z, -0.97 * z, 0.40 * z, 0.07 * z);
      ctx.fillStyle = '#c98828';
      ctx.fillRect(-0.26 * z, -1.08 * z, 0.11 * z, 0.30 * z);
    } else {
      // Caution placard with hazard bar
      ctx.fillStyle = '#8b5134';
      ctx.fillRect(-0.34 * z, -1.04 * z, 0.68 * z, 0.34 * z);
      ctx.strokeRect(-0.34 * z, -1.04 * z, 0.68 * z, 0.34 * z);
      ctx.fillStyle = '#d8a436';
      ctx.fillRect(-0.30 * z, -0.98 * z, 0.60 * z, 0.08 * z);
      ctx.fillStyle = '#25292c';
      ctx.fillRect(-0.24 * z, -0.84 * z, 0.44 * z, 0.06 * z);
    }
    ctx.restore();
  }

  function drawGroundPipeSegment(ctx, z) {
    ctx.save();
    ctx.strokeStyle = '#1b1e20';
    ctx.lineWidth = Math.max(1, 0.038 * z);

    // Support brackets
    ctx.fillStyle = '#3f474c';
    ctx.fillRect(-0.82 * z, -0.24 * z, 0.12 * z, 0.24 * z);
    ctx.fillRect(0.70 * z, -0.24 * z, 0.12 * z, 0.24 * z);

    // Horizontal industrial pipe + flange collars
    ctx.fillStyle = '#6c777c';
    ctx.fillRect(-1.12 * z, -0.34 * z, 2.24 * z, 0.20 * z);
    ctx.strokeRect(-1.12 * z, -0.34 * z, 2.24 * z, 0.20 * z);

    // Top specular pipe highlight
    ctx.fillStyle = 'rgba(235, 240, 238, 0.24)';
    ctx.fillRect(-1.08 * z, -0.31 * z, 2.16 * z, 0.05 * z);

    // Flange rings
    ctx.fillStyle = '#535d63';
    for (const fx of [-0.46, 0.42]) {
      ctx.fillRect(fx * z, -0.40 * z, 0.10 * z, 0.32 * z);
      ctx.strokeRect(fx * z, -0.40 * z, 0.10 * z, 0.32 * z);
    }

    // Red manual valve stem & wheel
    ctx.fillStyle = '#424a4f';
    ctx.fillRect(-0.03 * z, -0.52 * z, 0.06 * z, 0.18 * z);
    ctx.strokeStyle = '#b44538';
    ctx.lineWidth = Math.max(1.4, 0.065 * z);
    ctx.beginPath();
    ctx.moveTo(-0.18 * z, -0.52 * z);
    ctx.lineTo(0.18 * z, -0.52 * z);
    ctx.stroke();
    ctx.restore();
  }

  function drawCableSpool(ctx, z) {
    ctx.save();
    ctx.strokeStyle = '#1b1d1e';
    ctx.lineWidth = Math.max(1, 0.038 * z);
    const r = 0.34 * z;
    // Wooden spool cheek
    ctx.fillStyle = '#8b6844';
    ctx.beginPath();
    ctx.arc(0, -r, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wound steel cable hub
    ctx.fillStyle = '#4d565c';
    ctx.beginPath();
    ctx.arc(0, -r, r * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Axle hole
    ctx.fillStyle = '#1b1f22';
    ctx.beginPath();
    ctx.arc(0, -r, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSafetyCones(ctx, z) {
    ctx.save();
    ctx.strokeStyle = '#1b1d1e';
    ctx.lineWidth = Math.max(1, 0.035 * z);
    for (const ox of [-0.24, 0.24]) {
      const cx = ox * z;
      ctx.fillStyle = '#c8682c';
      ctx.beginPath();
      ctx.moveTo(cx - 0.15 * z, 0);
      ctx.lineTo(cx - 0.04 * z, -0.44 * z);
      ctx.lineTo(cx + 0.04 * z, -0.44 * z);
      ctx.lineTo(cx + 0.15 * z, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Reflective stripe
      ctx.fillStyle = '#ece3cc';
      ctx.fillRect(cx - 0.085 * z, -0.26 * z, 0.17 * z, 0.08 * z);
    }
    ctx.restore();
  }

  function drawRubbleBlock(ctx, z) {
    ctx.save();
    ctx.strokeStyle = '#1b1c1d';
    ctx.lineWidth = Math.max(1, 0.038 * z);
    // Cracked concrete pier stub
    ctx.fillStyle = '#6c665f';
    ctx.beginPath();
    ctx.moveTo(-0.56 * z, 0);
    ctx.lineTo(-0.46 * z, -0.44 * z);
    ctx.lineTo(-0.04 * z, -0.52 * z);
    ctx.lineTo(0.28 * z, -0.30 * z);
    ctx.lineTo(0.58 * z, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bent rebar rods protruding from slab
    ctx.strokeStyle = '#82462d';
    ctx.lineWidth = Math.max(1.2, 0.045 * z);
    ctx.beginPath();
    ctx.moveTo(-0.22 * z, -0.44 * z);
    ctx.lineTo(-0.34 * z, -0.78 * z);
    ctx.lineTo(-0.18 * z, -0.88 * z);
    ctx.moveTo(0.06 * z, -0.40 * z);
    ctx.lineTo(0.24 * z, -0.74 * z);
    ctx.stroke();
    ctx.restore();
  }

  function drawBollardAnchor(ctx, z) {
    ctx.save();
    ctx.strokeStyle = '#1c1d1e';
    ctx.lineWidth = Math.max(1, 0.038 * z);
    // Steel tie-down mooring bollard with looped chain stub
    ctx.fillStyle = '#535b61';
    ctx.fillRect(-0.24 * z, -0.09 * z, 0.48 * z, 0.09 * z);
    ctx.fillRect(-0.11 * z, -0.48 * z, 0.22 * z, 0.40 * z);
    ctx.fillRect(-0.17 * z, -0.54 * z, 0.34 * z, 0.09 * z);
    ctx.strokeRect(-0.11 * z, -0.48 * z, 0.22 * z, 0.40 * z);
    ctx.fillStyle = '#cfa034';
    ctx.fillRect(-0.10 * z, -0.34 * z, 0.20 * z, 0.08 * z);
    ctx.restore();
  }

  function drawWindVanePost(ctx, z, timeSec) {
    ctx.save();
    ctx.strokeStyle = '#252626';
    ctx.lineWidth = Math.max(1, 0.036 * z);
    ctx.fillStyle = '#686b6d';
    ctx.fillRect(-0.035 * z, -1.16 * z, 0.07 * z, 1.16 * z);
    // Spinning anemometer bar
    const spin = Math.cos(timeSec * 3.2) * 0.24 * z;
    ctx.beginPath();
    ctx.moveTo(-spin, -1.14 * z);
    ctx.lineTo(spin, -1.14 * z);
    ctx.stroke();
    ctx.fillStyle = '#d49a38';
    ctx.beginPath();
    ctx.arc(-spin, -1.14 * z, 0.055 * z, 0, Math.PI * 2);
    ctx.arc(spin, -1.14 * z, 0.055 * z, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawThemeProp(ctx, themeId, kind, z, timeSec) {
    // Scale props up 1.5x-1.9x so clusters read clearly even in thumbnail collages
    const big = z * 1.82;
    const mid = z * 1.56;
    if (themeId === 'proving_ground') {
      if (kind === 0) drawOilDrums(ctx, big, 0, '#8d5334');
      else if (kind === 1) drawTireStack(ctx, big, false);
      else if (kind === 2) drawScrapPile(ctx, big, '#4b504e', '#8d5334');
      else if (kind === 3) drawCableSpool(ctx, big);
      else drawSignpost(ctx, mid, 0, 'range');
    } else if (themeId === 'desert') {
      if (kind === 0) drawTireStack(ctx, big, true);
      else if (kind === 1) drawOilDrums(ctx, big, 1, '#9c5934');
      else if (kind === 2) drawScrapPile(ctx, big, '#5a493a', '#8c5332');
      else if (kind === 3) drawSignpost(ctx, mid, 0.12, 'diamond');
      else drawWindVanePost(ctx, mid, timeSec);
    } else if (themeId === 'canyon') {
      if (kind === 0) drawOilDrums(ctx, big, 1, '#8c4b30');
      else if (kind === 1) drawScrapPile(ctx, big, '#4c3832', '#7f4c38');
      else if (kind === 2) drawTireStack(ctx, big, false);
      else if (kind === 3) drawSignpost(ctx, mid, -0.06, 'diamond');
      else drawCableSpool(ctx, big);
    } else if (themeId === 'industrial') {
      if (kind === 0) drawOilDrums(ctx, big, 2, '#7d4d34');
      else if (kind === 1) drawGroundPipeSegment(ctx, big);
      else if (kind === 2) drawScrapPile(ctx, big, '#444b4d', '#7d5038');
      else if (kind === 3) drawTireStack(ctx, big, false);
      else drawSignpost(ctx, mid, 0, 'caution');
    } else {
      // ruins
      if (kind === 0) drawRubbleBlock(ctx, big);
      else if (kind === 1) drawTireStack(ctx, big, false);
      else if (kind === 2) drawScrapPile(ctx, big, '#4d4843', '#7c4c34');
      else if (kind === 3) drawOilDrums(ctx, big, 1, '#784832');
      else drawSignpost(ctx, mid, -0.18, 'caution');
    }
  }

  /**
   * Draws deterministic, non-interactive ground surface scenery props along the
   * playable terrain crust. Does not affect physics and stays clear of drop zones,
   * piers, starting contract props, and demo/initial rig parts.
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {{ width: number, height: number, camX: number, camY: number, zoom: number }} view
   * @param {string} themeId
   * @param {Array} terrain
   * @param {number} [timeSec=0]
   * @param {object} [mission] - Optional mission metadata used to avoid drop zones and markers
   * @param {object} [design] - Optional initial/demo design snapshot whose parts should stay clear
   */
  function drawGroundProps(ctx, view, themeId, terrain, timeSec = 0, mission = null, design = null) {
    if (!ctx || !view || !(view.zoom > 0) || !Array.isArray(terrain) || !terrain.length) return;
    const z = view.zoom;
    if (z < 10) return;

    const segments = extractSurfaceSegments(terrain);
    if (!segments.length) return;

    const blocked = getExclusionRanges(mission, design);
    const theme = String(themeId || 'proving_ground');
    const t = Number.isFinite(timeSec) ? timeSec : 0;

    ctx.save();
    // Gently muted alpha keeps clusters crisp in thumbnails while separating from foreground steel
    ctx.globalAlpha = 0.80;

    for (let sIdx = 0; sIdx < segments.length; sIdx += 1) {
      const seg = segments[sIdx];
      const dx = seg.x1 - seg.x0;
      const dy = seg.y1 - seg.y0;
      const len = Math.hypot(dx, dy);
      const margin = 1.35;
      if (len <= margin * 2 + 0.5) continue;

      const slopeAngle = Math.atan2(-dy, dx);
      const spacing = theme === 'industrial' ? 3.0 : 3.3;
      const count = Math.max(1, Math.floor((len - margin * 2) / spacing));
      const baseKind = Math.floor(hash(seg.seed, 13) * 5);

      for (let i = 0; i < count; i += 1) {
        const jitter = (hash(i + 1, seg.seed * 7) - 0.5) * 0.85;
        const dist = margin + (i + 0.5) * ((len - margin * 2) / count) + jitter;
        const frac = Math.max(margin / len, Math.min(1 - margin / len, dist / len));
        const wx = seg.x0 + dx * frac;
        const wy = seg.y0 + dy * frac;

        if (isBlocked(wx, wy, blocked)) continue;

        const sx = view.width * 0.5 + (wx - view.camX) * z;
        const sy = view.height * 0.5 - (wy - view.camY) * z;
        if (sx < -3.6 * z || sx > view.width + 3.6 * z || sy < -3.6 * z || sy > view.height + 3.6 * z) continue;

        // Deterministic rotating mix guarantees 2-3 prominent stacks/piles along every horizon
        const kind = (baseKind + i) % 5;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(slopeAngle);
        drawThemeProp(ctx, theme, kind, z, t);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  namespace.art.drawGroundProps = drawGroundProps;
})(globalThis);
