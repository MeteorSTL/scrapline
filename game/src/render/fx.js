(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};

  function createEffects() {
    const particles = [];
    const pulses = [];
    const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
    let shake = 0;

    function eject(x, y, count, intensity, kind) {
      const amount = reduced ? Math.ceil(count / 4) : count;
      if (particles.length + amount > 250) particles.splice(0, particles.length + amount - 250);
      for (let i = 0; i < amount; i++) {
        const heading = Math.random() * Math.PI;
        const speed = (.3 + Math.random() * .7) * intensity;
        const life = kind === 'dust' ? .45 + Math.random() * .45 : .2 + Math.random() * .54;
        particles.push({
          kind, x, y, life, maxLife: life, size: .8 + Math.random() * 1.7,
          vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
          color: i % 3 === 0 ? '#fff1b7' : i % 3 === 1 ? '#f9b75c' : '#df7b4a',
        });
      }
    }

    function reset() {
      particles.length = 0;
      pulses.length = 0;
      shake = 0;
    }

    const handlers = {
      'joint:broken': ({ x, y }) => {
        eject(x, y, 19, 6, 'spark');
        eject(x, y, 7, 3.6, 'shard');
        pulses.push({ x, y, life: .6, maxLife: .6, radius: 1.4, color: '#ff9781' });
        shake = Math.max(shake, .16);
      },
      impact: ({ x, y, impulse, material }) => {
        if (impulse < 8 || !Number.isFinite(impulse)) return;
        const magnitude = Math.min(1, impulse / 100);
        eject(x, y, Math.ceil(4 + magnitude * 8), 1.2 + magnitude * 4, 'dust');
        if ((material === 'steel' || material === 'metal') && impulse > 21) {
          eject(x, y, 5 + Math.floor(magnitude * 7), 3 + magnitude * 4, 'spark');
        }
        if (magnitude > .55) shake = Math.max(shake, magnitude * .22);
      },
      'charge:fired': ({ x, y, radius }) => {
        eject(x, y, 24, 8, 'dust');
        eject(x, y, 12, 9, 'spark');
        pulses.push({ x, y, life: .46, maxLife: .46, radius: radius || 4, color: '#e8bd80' });
        shake = Math.max(shake, .28);
      },
      'joint:created': ({ joint }) => {
        pulses.push({ x: joint.ax, y: joint.ay, life: .26, maxLife: .26, radius: .6, color: '#89e3c6' });
      },
      'part:placed': ({ part }) => {
        pulses.push({ x: part.x, y: part.y, life: .23, maxLife: .23, radius: .7, color: '#c2ddbf' });
      },
      'sim:reset': reset,
    };
    const release = Object.entries(handlers).map(([name, handler]) => S.on?.(name, handler));

    function update(dt) {
      shake = Math.max(0, shake - dt);
      for (let i = particles.length - 1; i >= 0; i--) {
        const particle = particles[i];
        particle.life -= dt;
        if (particle.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += (particle.kind === 'dust' ? .8 : -7.2) * dt;
        particle.vx *= Math.pow(.62, dt);
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].life -= dt;
        if (pulses[i].life <= 0) pulses.splice(i, 1);
      }
    }

    function draw(ctx, project, view) {
      ctx.save();
      for (const pulse of pulses) {
        const p = project(pulse.x, pulse.y);
        const remaining = pulse.life / pulse.maxLife;
        ctx.globalAlpha = remaining * .72;
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = pulse.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, view.zoom * pulse.radius * (1 - remaining * .88)), 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const particle of particles) {
        const p = project(particle.x, particle.y);
        if (p.x < -30 || p.x > view.width + 30 || p.y < -30 || p.y > view.height + 30) continue;
        const remaining = particle.life / particle.maxLife;
        ctx.globalAlpha = remaining;
        if (particle.kind === 'dust') {
          ctx.globalAlpha *= .29;
          ctx.fillStyle = '#c5b18c';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, 2 + particle.size * (2 - remaining) * 3, 1 + particle.size * (2 - remaining) * 2, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (particle.kind === 'shard') {
          ctx.fillStyle = '#ac9d83';
          ctx.fillRect(p.x, p.y, particle.size * 1.6, particle.size);
        } else {
          const tail = project(particle.x - particle.vx * .035, particle.y - particle.vy * .035);
          ctx.lineWidth = particle.size * .8;
          ctx.strokeStyle = particle.color;
          ctx.beginPath();
          ctx.moveTo(tail.x, tail.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function offset(time) {
      const strength = reduced ? 0 : Math.min(3, shake * 15);
      return { x: Math.sin(time * 73) * strength, y: Math.cos(time * 84) * strength * .62 };
    }

    function destroy() {
      for (const unsubscribe of release) if (typeof unsubscribe === 'function') unsubscribe();
      reset();
    }

    return { update, draw, reset, offset, destroy };
  }

  S.createEffects = createEffects;
})();
