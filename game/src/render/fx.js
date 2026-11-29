(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};
  const TAU = Math.PI * 2;
  const particleLimit = 420;
  const pulseLimit = 22;
  const sparkColors = ['#fff3b3', '#ffd36a', '#ff9843'];

  function createEffects() {
    const particles = [];
    const pulses = [];
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
    let shake = 0;
    let blastShake = 0;
    let screenFlash = 0;

    function eject(x, y, count, intensity, kind, fracture = false, blast = false) {
      const amount = reduced ? Math.ceil(count / 4) : count;
      const excess = particles.length + amount - particleLimit;
      if (excess > 0) particles.splice(0, excess);
      for (let i = 0; i < amount; i++) {
        const heading = Math.random() * (kind === 'dust' ? Math.PI : TAU);
        const speed = (.3 + Math.random() * .7) * intensity;
        const life = kind === 'dust' ? .45 + Math.random() * .55 + (blast ? .55 : 0) : .24 + Math.random() * .56;
        particles.push({
          kind, x, y, life, maxLife: life, fracture, blast,
          size: (.8 + Math.random() * 1.7) * (blast && kind === 'dust' ? 1.55 : 1),
          vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
          color: sparkColors[i % sparkColors.length],
          angle: heading, spin: (Math.random() - .5) * 17,
        });
      }
    }

    function pulse(x, y, life, radius, color, fracture = false, blast = false) {
      if (pulses.length === pulseLimit) pulses.shift();
      pulses.push({ x, y, life, maxLife: life, radius, color, fracture, blast });
    }

    function emitWheelDust(x, y, vx, themeId) {
      if (reduced) return;
      const amount = 2;
      const excess = particles.length + amount - particleLimit;
      if (excess > 0) particles.splice(0, excess);
      const dir = vx >= 0 ? 1 : -1;
      const warmDust = themeId === 'desert' || themeId === 'canyon' ? '#d8b282' : '#c6baa3';
      for (let i = 0; i < amount; i++) {
        const life = .36 + Math.random() * .26;
        particles.push({
          kind: 'dust', x: x - dir * (.08 + Math.random() * .22), y: y + Math.random() * .1,
          life, maxLife: life, fracture: false, blast: false, wheel: true,
          size: .85 + Math.random() * .95,
          vx: -dir * (1.1 + Math.random() * 1.8),
          vy: .65 + Math.random() * 1.15,
          color: warmDust, angle: 0, spin: 0,
        });
      }
    }

    function reset() {
      particles.length = 0;
      pulses.length = 0;
      shake = 0;
      blastShake = 0;
      screenFlash = 0;
    }

    const handlers = {
      'joint:broken': ({ x, y, load }) => {
        const force = Math.min(1.4, Math.max(1, Number.isFinite(load) ? load : 1));
        eject(x, y, 10, 2.3 * force, 'dust', true);
        eject(x, y, 14, 5.5 * force, 'shard', true);
        eject(x, y, 23, 8.5 * force, 'spark', true);
        pulse(x, y, .42, 1.55 * force, '#ffad55', true);
        shake = Math.min(1, shake + .42 * force);
      },
      impact: ({ x, y, impulse, material }) => {
        if (impulse < 8 || !Number.isFinite(impulse)) return;
        const magnitude = Math.min(1, impulse / 100);
        eject(x, y, Math.ceil(4 + magnitude * 8), 1.2 + magnitude * 4, 'dust');
        if ((material === 'steel' || material === 'metal') && impulse > 21) {
          eject(x, y, 5 + Math.floor(magnitude * 7), 3 + magnitude * 4, 'spark');
        }
        if (magnitude > .55) shake = Math.max(shake, magnitude * .28);
      },
      'charge:fired': ({ x, y, radius }) => {
        eject(x, y, 44, 6.4, 'dust', true, true);
        eject(x, y, 38, 12.2, 'shard', true, true);
        eject(x, y, 68, 17.5, 'spark', true, true);
        pulse(x, y, .78, radius, '#fff4b8', false, true);
        pulse(x, y, .46, radius * .68, '#ffffff', false, true);
        blastShake = 1;
        screenFlash = .13;
      },
      'joint:created': ({ joint }) => {
        pulse(joint.ax, joint.ay, .26, .6, '#89e3c6');
      },
      'part:placed': ({ part }) => {
        pulse(part.x, part.y, .23, .7, '#c2ddbf');
      },
      'sim:reset': reset,
    };
    const release = Object.entries(handlers).map(([name, handler]) => S.on?.(name, handler));

    function update(dt) {
      shake = Math.max(0, shake - dt * 2.15);
      blastShake = Math.max(0, blastShake - dt * 2.25);
      screenFlash = Math.max(0, screenFlash - dt);
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.life -= dt;
        if (particle.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.angle += particle.spin * dt;
        particle.vy += (particle.kind === 'dust' ? .4 : -10) * dt;
        particle.vx *= Math.pow(.62, dt);
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].life -= dt;
        if (pulses[i].life <= 0) pulses.splice(i, 1);
      }
    }

    function drawDust(ctx, particle, p, remaining, scale) {
      const radius = (2 + particle.size * (2 - remaining) * (particle.fracture ? 8 : particle.wheel ? 4.4 : 3)) * scale;
      ctx.globalAlpha = remaining * (particle.fracture ? .42 : particle.wheel ? .36 : .29);
      ctx.fillStyle = particle.blast ? '#3d302a' : particle.fracture ? '#57483d' : particle.wheel ? particle.color : '#bfb099';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, radius, radius * .70, .15, 0, TAU);
      ctx.fill();
      if (!particle.fracture) return;
      ctx.globalAlpha *= .8;
      ctx.fillStyle = particle.blast ? '#e9bd8b' : '#e5b683';
      ctx.beginPath();
      ctx.ellipse(p.x - radius * .19, p.y - radius * .20, radius * .78, radius * .53, -.12, 0, TAU);
      ctx.fill();
    }

    function drawFragment(ctx, particle, p, remaining, scale) {
      const size = (2.8 + particle.size * 2) * scale;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(particle.angle);
      ctx.globalAlpha = Math.min(1, remaining * 1.7);
      ctx.fillStyle = '#e6af76';
      ctx.strokeStyle = '#332b28';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-size, size * .35);
      ctx.lineTo(-size * .43, -size * .55);
      ctx.lineTo(size * .8, -size * .15);
      ctx.lineTo(size * .4, size * .4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function drawSpark(ctx, particle, p, remaining, project) {
      const tailSeconds = particle.fracture ? .09 : .035;
      const tail = project(particle.x - particle.vx * tailSeconds, particle.y - particle.vy * tailSeconds);
      const width = particle.size * (particle.fracture ? 1.4 : .8);
      ctx.beginPath();
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(p.x, p.y);
      if (particle.fracture) {
        ctx.globalAlpha = remaining * .65;
        ctx.lineWidth = width + 3;
        ctx.strokeStyle = '#8b3b1e';
        ctx.stroke();
      }
      ctx.globalAlpha = Math.min(1, remaining * 1.35);
      ctx.lineWidth = width;
      ctx.strokeStyle = particle.color;
      ctx.stroke();
    }

    function drawPulse(ctx, item, project, view) {
      const p = project(item.x, item.y);
      const remaining = item.life / item.maxLife;
      if (item.blast) {
        drawBlast(ctx, p, item.radius * view.zoom, remaining);
        return;
      }
      const radius = Math.max(1, view.zoom * item.radius * (1 - remaining * (item.fracture ? .61 : .88)));
      if (p.x < -radius || p.x > view.width + radius || p.y < -radius || p.y > view.height + radius) return;
      const flash = Math.max(0, 1 - (item.maxLife - item.life) / .18);
      if (item.fracture && !reduced && flash > 0) {
        const flare = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(14, radius));
        flare.addColorStop(0, '#fffbd5');
        flare.addColorStop(.32, '#ffdf83');
        flare.addColorStop(.73, '#ff962780');
        flare.addColorStop(1, '#ff632800');
        ctx.globalAlpha = flash * .88;
        ctx.fillStyle = flare;
        const spread = Math.max(14, radius);
        ctx.fillRect(p.x - spread, p.y - spread, spread * 2, spread * 2);
      }
      ctx.globalAlpha = remaining * (reduced && item.fracture ? .30 : .76);
      ctx.lineWidth = item.fracture ? 2.8 : 1.5;
      ctx.strokeStyle = item.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, TAU);
      ctx.stroke();
    }

    function drawBlast(ctx, p, reach, remaining) {
      const age = 1 - remaining;
      const radius = reach * (.16 + .84 * (1 - remaining * remaining));
      const flash = Math.max(0, 1 - age / .44);
      if (flash && !reduced) {
        const spread = Math.max(18, reach * (.38 + .78 * age));
        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, spread);
        gradient.addColorStop(0, '#ffffff');
        gradient.addColorStop(.28, '#fffcc8');
        gradient.addColorStop(.54, '#ffbf48e6');
        gradient.addColorStop(.78, '#ff7d2674');
        gradient.addColorStop(1, '#ff5b1700');
        ctx.globalAlpha = flash;
        ctx.fillStyle = gradient;
        ctx.fillRect(p.x - spread, p.y - spread, spread * 2, spread * 2);
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1, radius), 0, TAU);
      ctx.globalAlpha = remaining * (reduced ? .55 : .96);
      ctx.strokeStyle = '#ff8a2a';
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 6.2;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

    function draw(ctx, project, view) {
      const scale = Math.max(.8, Math.min(1.35, view.zoom / 42));
      ctx.save();
      for (const particle of particles) {
        if (particle.kind !== 'dust') continue;
        const p = project(particle.x, particle.y);
        if (p.x < -75 || p.x > view.width + 75 || p.y < -75 || p.y > view.height + 75) continue;
        drawDust(ctx, particle, p, particle.life / particle.maxLife, scale);
      }
      for (const item of pulses) drawPulse(ctx, item, project, view);
      for (const particle of particles) {
        if (particle.kind === 'dust') continue;
        const p = project(particle.x, particle.y);
        if (p.x < -75 || p.x > view.width + 75 || p.y < -75 || p.y > view.height + 75) continue;
        const remaining = particle.life / particle.maxLife;
        if (particle.kind === 'shard') drawFragment(ctx, particle, p, remaining, scale);
        else drawSpark(ctx, particle, p, remaining, project);
      }
      if (screenFlash > 0 && !reduced) {
        const flashAlpha = Math.min(1, screenFlash / .13) * .46;
        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(0, 0, view.width, view.height);
      }
      ctx.restore();
    }

    function offset(time) {
      const strength = reduced ? 0 : Math.max(8 * shake * shake, 21 * blastShake * blastShake);
      return { x: Math.sin(time * 63) * strength, y: Math.cos(time * 77) * strength * .58 };
    }

    function destroy() {
      for (const unsubscribe of release) if (typeof unsubscribe === 'function') unsubscribe();
      reset();
    }

    return { update, draw, reset, offset, destroy, emitWheelDust };
  }

  S.createEffects = createEffects;
})();
