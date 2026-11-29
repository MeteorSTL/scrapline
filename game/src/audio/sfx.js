(function () {
  'use strict';

  const S = globalThis.SCRAPLINE = globalThis.SCRAPLINE || {};

  function createAudio() {
    let context;
    let output;
    let noise;
    let engine;
    let muted = false;
    let volume = .7;
    let lastImpact = -Infinity;
    let lastBlast = -Infinity;
    let engineLevel = 0;

    function makeNoise() {
      const sampleCount = context.sampleRate;
      const buffer = context.createBuffer(1, sampleCount, sampleCount);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      return buffer;
    }

    function makeEngine() {
      const osc = context.createOscillator();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 48;
      filter.type = 'lowpass';
      filter.frequency.value = 200;
      gain.gain.value = 0;
      osc.connect(filter).connect(gain).connect(output);
      osc.start();
      return { osc, filter, gain };
    }

    async function enable() {
      try {
        if (!context) {
          const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!Context) return false;
          context = new Context();
          output = context.createGain();
          const limiter = context.createDynamicsCompressor();
          limiter.threshold.value = -14;
          output.gain.value = muted ? 0 : volume;
          output.connect(limiter).connect(context.destination);
          noise = makeNoise();
          engine = makeEngine();
        }
        if (context.state === 'suspended') await context.resume();
        return context.state === 'running';
      } catch {
        return false;
      }
    }

    function changeOutputGain() {
      if (context && output) output.gain.setTargetAtTime(muted ? 0 : volume, context.currentTime, .035);
    }

    function setMuted(value) {
      muted = Boolean(value);
      changeOutputGain();
    }

    function setVolume(value) {
      if (!Number.isFinite(value)) return;
      volume = Math.max(0, Math.min(1, value));
      changeOutputGain();
    }

    function tone(frequency, endFrequency, length, strength, type = 'triangle', delay = 0) {
      if (context?.state !== 'running' || muted) return;
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + length);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(Math.max(.001, strength), start + .008);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
      oscillator.connect(envelope).connect(output);
      oscillator.start(start);
      oscillator.stop(start + length + .018);
    }

    function burst(frequency, endFrequency, length, strength, quality = .85, delay = 0) {
      if (context?.state !== 'running' || muted) return;
      const start = context.currentTime + delay;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      source.buffer = noise;
      filter.type = 'bandpass';
      filter.Q.value = quality;
      filter.frequency.setValueAtTime(frequency, start);
      filter.frequency.exponentialRampToValueAtTime(endFrequency, start + length);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(Math.max(.001, strength), start + .006);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
      source.connect(filter).connect(envelope).connect(output);
      source.start(start, Math.random() * Math.min(.65, Math.max(0, noise.duration - length)));
      source.stop(start + length + .01);
    }

    function update({ power = 0, running = false } = {}) {
      if (!engine || context.state !== 'running') return;
      const target = running ? Math.max(0, Math.min(1, Math.abs(power))) : 0;
      if (target === engineLevel) return;
      engineLevel = target;
      const now = context.currentTime;
      engine.gain.gain.setTargetAtTime(target * .085, now, target ? .085 : .055);
      engine.osc.frequency.setTargetAtTime(43 + target * 33, now, .09);
      engine.filter.frequency.setTargetAtTime(155 + target * 200, now, .09);
    }

    const handlers = {
      'part:placed': ({ part } = {}) => {
        const low = part?.type === 'weight' || part?.type === 'wheel';
        tone(low ? 142 : 251, low ? 68 : 167, .077, .10);
        burst(low ? 370 : 1050, 270, .067, .14);
      },
      'part:removed': () => burst(1250, 570, .07, .14, 1.4),
      'joint:created': ({ joint } = {}) => {
        const motor = joint?.type === 'motor';
        tone(motor ? 604 : 536, 390, .066, .095);
        burst(1950, 290, .086, .15, 1.5);
        if (motor) tone(277, 235, .095, .075, 'triangle', .041);
      },
      'joint:removed': () => burst(750, 480, .061, .12),
      'joint:broken': () => {
        burst(1770, 410, .18, .48, 1.4);
        tone(130, 58, .19, .12);
        tone(366, 177, .17, .09, 'triangle', .018);
      },
      impact: ({ impulse, material }) => {
        if (context?.state !== 'running' || !Number.isFinite(impulse) || impulse < 6) return;
        const now = context.currentTime;
        if (now - lastImpact < .085) return;
        lastImpact = now;
        const strength = Math.min(.26, impulse / 280);
        const metal = material === 'metal' || material === 'steel';
        burst(metal ? 1370 : 560, 280, .092, strength, metal ? 1.9 : .95);
        if (metal && impulse > 23) tone(461, 330, .10, strength * .32);
      },
      'charge:fired': () => {
        if (context?.state !== 'running' || muted || context.currentTime - lastBlast < .06) return;
        lastBlast = context.currentTime;
        tone(94, 33, .58, .65, 'sine');
        burst(285, 62, .69, .62, .65, .009);
        burst(2280, 840, .10, .34, .60);
        burst(700, 180, .31, .24, 1.15, .16);
      },
      'sim:start': () => {
        tone(183, 215, .14, .11);
        burst(690, 420, .09, .11, 1.1, .04);
      },
      'sim:pause': () => update(),
      'sim:reset': () => {
        update();
        tone(225, 138, .082, .08);
      },
      'mission:complete': () => {
        update();
        for (const [i, pitch] of [293.66, 369.99, 440, 587.33].entries()) {
          tone(pitch, pitch * .997, .23, .12, 'triangle', i * .081);
        }
      },
      'mission:failed': () => {
        update();
        tone(234, 195, .19, .115);
        tone(157, 117, .25, .11, 'triangle', .13);
      },
    };
    const release = Object.entries(handlers).map(([name, handler]) => S.on?.(name, handler));

    function destroy() {
      for (const unsubscribe of release) if (typeof unsubscribe === 'function') unsubscribe();
      if (context?.state !== 'closed') context?.close().catch(() => {});
      context = null;
      output = null;
      engine = null;
    }

    return { enable, setMuted, setVolume, update, destroy };
  }

  S.createAudio = createAudio;
})();
