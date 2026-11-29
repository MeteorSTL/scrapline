/**
 * SCRAPLINE — Wasteland Engineering Bureau
 * Procedural 60-second looping wasteland industrial ambient BGM synthesizer.
 *
 * Pure Web Audio API, zero external audio files:
 * - Distant desert wind (pink-filtered noise with slow LFO sweep)
 * - Low industrial machinery drone (detuned D-Dorian analog hum)
 * - Metallic percussion & anvil hits (inharmonic FM bell/clank + muted kick)
 * - Sparse weathered synth plucks routed through a warm echo delay line
 *
 * Tempo: 64 BPM -> 16 bars (128 eighth-note steps) = exact 60.00 s loop.
 */

(function registerWastelandMusic(root) {
  'use strict';

  const S = root.SCRAPLINE = root.SCRAPLINE || {};

  const TOTAL_STEPS = 128;       // 16 bars * 8 eighth-note steps
  const STEP_SEC = 60 / 128;     // 0.46875 s per eighth note -> 60.00 s full cycle
  const LOOKAHEAD_MS = 120;
  const SCHEDULE_AHEAD_SEC = 0.35;

  // D-Dorian harmonic foundation (root frequency per 2-bar segment)
  const DRONE_ROOTS = [
    73.42, 73.42, // Bars 0-3: D2
    65.41, 65.41, // Bars 4-7: C2
    58.27, 65.41, // Bars 8-11: Bb1 -> C2
    73.42, 55.00, // Bars 12-15: D2 -> A1 turnaround
  ];

  // Sparse wasteland melody table: step index (0..127) -> frequency in Hz
  const MELODY_NOTES = new Map([
    [16, 293.66], [22, 349.23], [28, 329.63],
    [36, 261.63], [44, 293.66],
    [52, 440.00], [58, 392.00], [62, 349.23],
    [68, 293.66], [74, 329.63], [78, 349.23],
    [84, 440.00], [90, 523.25], [94, 440.00],
    [100, 392.00], [108, 329.63],
    [116, 293.66],
  ]);

  function createPinkNoiseBuffer(context, seconds) {
    const sampleRate = context.sampleRate || 44100;
    const length = Math.max(1, Math.floor(sampleRate * seconds));
    const buffer = context.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Paul Kellet pink-noise approximation for warm desert wind texture
    let b0 = 0; let b1 = 0; let b2 = 0; let b3 = 0; let b4 = 0; let b5 = 0; let b6 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
      // Seamless short fade at buffer boundaries so looping never clicks
      let env = 1;
      const edge = Math.min(2048, length >> 3);
      if (i < edge) env = i / edge;
      else if (i > length - edge) env = (length - i) / edge;
      data[i] = pink * env;
    }
    return buffer;
  }

  function createMusic() {
    let context = null;
    let masterGain = null;
    let echoInput = null;
    let noiseBuffer = null;
    let droneNodes = null;
    let windNodes = null;
    let schedulerId = null;

    let enabled = true;
    let muted = false;
    let volume = 0.35;
    let hidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
    let stepIndex = 0;
    let nextStepTime = 0;
    let destroyed = false;

    function targetGainValue() {
      if (!enabled || muted || hidden) return 0;
      // Gentle internal ceiling so default 0.35 sits comfortably underneath SFX
      return Math.max(0, Math.min(1, volume)) * 0.44;
    }

    function applyGain(timeConstant = 0.12) {
      if (!context || !masterGain) return;
      const now = context.currentTime;
      masterGain.gain.setTargetAtTime(targetGainValue(), now, timeConstant);
    }

    function buildWindBed() {
      const source = context.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      const bandpass = context.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.value = 340;
      bandpass.Q.value = 1.65;

      const lowpass = context.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 1050;

      const windGain = context.createGain();
      windGain.gain.value = 0.28;

      // Slow desert wind gust modulation (~18 s cycle)
      const lfo = context.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.055;
      const lfoFreqDepth = context.createGain();
      lfoFreqDepth.gain.value = 135;
      const lfoAmpDepth = context.createGain();
      lfoAmpDepth.gain.value = 0.09;

      lfo.connect(lfoFreqDepth).connect(bandpass.frequency);
      lfo.connect(lfoAmpDepth).connect(windGain.gain);

      source.connect(bandpass).connect(lowpass).connect(windGain).connect(masterGain);
      source.start();
      lfo.start();
      return { source, lfo, bandpass, windGain };
    }

    function buildDroneBed() {
      const subOsc = context.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = DRONE_ROOTS[0] * 0.5;

      const sawOsc = context.createOscillator();
      sawOsc.type = 'sawtooth';
      sawOsc.frequency.value = DRONE_ROOTS[0];
      sawOsc.detune.value = -5;

      const fifthOsc = context.createOscillator();
      fifthOsc.type = 'triangle';
      fifthOsc.frequency.value = DRONE_ROOTS[0] * 1.5;
      fifthOsc.detune.value = 4;

      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 195;
      filter.Q.value = 1.4;

      const subGain = context.createGain();
      subGain.gain.value = 0.22;
      const bodyGain = context.createGain();
      bodyGain.gain.value = 0.14;
      const fifthGain = context.createGain();
      fifthGain.gain.value = 0.07;

      const breathLfo = context.createOscillator();
      breathLfo.type = 'sine';
      breathLfo.frequency.value = 0.083; // ~12 s mechanical breathing
      const breathDepth = context.createGain();
      breathDepth.gain.value = 65;
      breathLfo.connect(breathDepth).connect(filter.frequency);

      subOsc.connect(subGain).connect(masterGain);
      sawOsc.connect(bodyGain).connect(filter);
      fifthOsc.connect(fifthGain).connect(filter);
      filter.connect(masterGain);

      subOsc.start();
      sawOsc.start();
      fifthOsc.start();
      breathLfo.start();
      return { subOsc, sawOsc, fifthOsc, breathLfo, filter };
    }

    function buildEchoBus() {
      const input = context.createGain();
      input.gain.value = 0.55;

      const delay = context.createDelay(1.0);
      delay.delayTime.value = STEP_SEC * 0.75; // Dotted-sixteenth atmospheric slapback

      const damp = context.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 1450;

      const feedback = context.createGain();
      feedback.gain.value = 0.32;

      const wet = context.createGain();
      wet.gain.value = 0.42;

      input.connect(delay);
      delay.connect(damp);
      damp.connect(feedback);
      feedback.connect(delay);
      damp.connect(wet);
      wet.connect(masterGain);
      return input;
    }

    function playIndustrialKick(atTime, accent) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(accent ? 94 : 80, atTime);
      osc.frequency.exponentialRampToValueAtTime(34, atTime + 0.19);

      gain.gain.setValueAtTime(0.0001, atTime);
      gain.gain.exponentialRampToValueAtTime(accent ? 0.24 : 0.16, atTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, atTime + 0.26);

      osc.connect(gain).connect(masterGain);
      osc.start(atTime);
      osc.stop(atTime + 0.28);
    }

    function playMetallicClank(atTime, baseFreq, strength, decay) {
      // Inharmonic FM pair mimics struck salvage steel pipe / distant anvil
      const carrier = context.createOscillator();
      const mod = context.createOscillator();
      const modGain = context.createGain();
      const bp = context.createBiquadFilter();
      const env = context.createGain();

      carrier.type = 'triangle';
      carrier.frequency.setValueAtTime(baseFreq, atTime);
      mod.type = 'sine';
      mod.frequency.setValueAtTime(baseFreq * 2.41, atTime);
      modGain.gain.setValueAtTime(baseFreq * 1.65, atTime);
      modGain.gain.exponentialRampToValueAtTime(12, atTime + decay * 0.65);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(baseFreq * 1.45, atTime);
      bp.Q.value = 2.4;

      env.gain.setValueAtTime(0.0001, atTime);
      env.gain.exponentialRampToValueAtTime(strength, atTime + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, atTime + decay);

      mod.connect(modGain).connect(carrier.frequency);
      carrier.connect(bp).connect(env);
      env.connect(masterGain);
      if (echoInput) env.connect(echoInput);

      carrier.start(atTime);
      mod.start(atTime);
      carrier.stop(atTime + decay + 0.02);
      mod.stop(atTime + decay + 0.02);
    }

    function playRatchetTick(atTime, strength) {
      if (!noiseBuffer) return;
      const src = context.createBufferSource();
      src.buffer = noiseBuffer;
      const hp = context.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2900, atTime);
      hp.Q.value = 3.2;

      const env = context.createGain();
      env.gain.setValueAtTime(0.0001, atTime);
      env.gain.exponentialRampToValueAtTime(strength, atTime + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, atTime + 0.055);

      src.connect(hp).connect(env).connect(masterGain);
      src.start(atTime, Math.random() * 2.5);
      src.stop(atTime + 0.065);
    }

    function playWastelandPluck(atTime, freq) {
      const osc = context.createOscillator();
      const filter = context.createBiquadFilter();
      const env = context.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, atTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1150, atTime);
      filter.frequency.exponentialRampToValueAtTime(320, atTime + 0.9);

      env.gain.setValueAtTime(0.0001, atTime);
      env.gain.exponentialRampToValueAtTime(0.11, atTime + 0.022);
      env.gain.exponentialRampToValueAtTime(0.0001, atTime + 1.15);

      osc.connect(filter).connect(env);
      env.connect(masterGain);
      if (echoInput) env.connect(echoInput);

      osc.start(atTime);
      osc.stop(atTime + 1.2);
    }

    function scheduleStep(step, atTime) {
      const bar = step >> 3;          // 0..15
      const beatInBar = step & 7;     // 0..7 (eighth notes)

      // Shift harmonic drone smoothly every 2 bars
      if (step % 16 === 0 && droneNodes) {
        const rootFreq = DRONE_ROOTS[(step >> 4) % DRONE_ROOTS.length];
        droneNodes.subOsc.frequency.setTargetAtTime(rootFreq * 0.5, atTime, 0.35);
        droneNodes.sawOsc.frequency.setTargetAtTime(rootFreq, atTime, 0.35);
        droneNodes.fifthOsc.frequency.setTargetAtTime(rootFreq * 1.5, atTime, 0.35);
      }

      // Intro (bars 0-3): sparse distant steel clangs over wind & drone
      if (bar < 4) {
        if (beatInBar === 0 && bar % 2 === 1) {
          playMetallicClank(atTime, 310, 0.075, 0.52);
        }
        return;
      }

      // Outro (bars 14-15): strip back percussion for seamless loop breath
      if (bar >= 14) {
        if (bar === 14 && beatInBar === 0) playIndustrialKick(atTime, true);
        if (bar === 15 && beatInBar === 4) playMetallicClank(atTime, 265, 0.08, 0.72);
        return;
      }

      // Active industrial groove (bars 4-13)
      if (beatInBar === 0 || (bar >= 8 && beatInBar === 5)) {
        playIndustrialKick(atTime, beatInBar === 0);
      }
      if (beatInBar === 4) {
        const pitch = bar % 2 === 0 ? 370 : 418;
        playMetallicClank(atTime, pitch, bar >= 8 ? 0.11 : 0.085, 0.36);
      }
      if (bar >= 6 && (beatInBar === 2 || beatInBar === 6)) {
        playRatchetTick(atTime, 0.048);
      }
      if (bar >= 8 && beatInBar === 7 && bar % 2 === 1) {
        playMetallicClank(atTime, 560, 0.06, 0.24);
      }

      const melodyFreq = MELODY_NOTES.get(step);
      if (melodyFreq) {
        playWastelandPluck(atTime, melodyFreq);
      }
    }

    function tickScheduler() {
      if (!context || context.state !== 'running' || !enabled || muted || hidden) return;
      const horizon = context.currentTime + SCHEDULE_AHEAD_SEC;
      if (nextStepTime < context.currentTime - 0.5) {
        nextStepTime = context.currentTime + 0.05;
      }
      while (nextStepTime < horizon) {
        scheduleStep(stepIndex, nextStepTime);
        stepIndex = (stepIndex + 1) % TOTAL_STEPS;
        nextStepTime += STEP_SEC;
      }
    }

    async function enable() {
      if (destroyed) return false;
      try {
        if (!context) {
          const AudioCtx = root.AudioContext || root.webkitAudioContext;
          if (!AudioCtx) return false;
          context = new AudioCtx();

          masterGain = context.createGain();
          masterGain.gain.value = 0;

          const compressor = context.createDynamicsCompressor();
          compressor.threshold.value = -16;
          compressor.ratio.value = 4;

          masterGain.connect(compressor).connect(context.destination);

          noiseBuffer = createPinkNoiseBuffer(context, 4.0);
          echoInput = buildEchoBus();
          windNodes = buildWindBed();
          droneNodes = buildDroneBed();

          nextStepTime = context.currentTime + 0.08;
          schedulerId = setInterval(tickScheduler, LOOKAHEAD_MS);
        }
        if (context.state === 'suspended') {
          await context.resume();
        }
        applyGain(0.25);
        return context.state === 'running';
      } catch {
        return false;
      }
    }

    function setEnabled(value) {
      enabled = Boolean(value);
      if (enabled && context?.state === 'running') {
        nextStepTime = Math.max(nextStepTime, context.currentTime + 0.05);
      }
      applyGain(0.12);
    }

    function setMuted(value) {
      muted = Boolean(value);
      applyGain(0.08);
    }

    function setVolume(value) {
      if (!Number.isFinite(value)) return;
      volume = Math.max(0, Math.min(1, value));
      applyGain(0.08);
    }

    function handleVisibility() {
      hidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;
      applyGain(0.12);
    }

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    function destroy() {
      destroyed = true;
      if (schedulerId != null) {
        clearInterval(schedulerId);
        schedulerId = null;
      }
      if (typeof document !== 'undefined' && document.removeEventListener) {
        document.removeEventListener('visibilitychange', handleVisibility);
      }
      try {
        windNodes?.source?.stop();
        windNodes?.lfo?.stop();
        droneNodes?.subOsc?.stop();
        droneNodes?.sawOsc?.stop();
        droneNodes?.fifthOsc?.stop();
        droneNodes?.breathLfo?.stop();
        context?.close?.();
      } catch {}
      context = null;
      masterGain = null;
      echoInput = null;
      windNodes = null;
      droneNodes = null;
    }

    return {
      enable,
      setEnabled,
      setMuted,
      setVolume,
      destroy,
      get loopSeconds() { return TOTAL_STEPS * STEP_SEC; },
      get enabled() { return enabled; },
      get volume() { return volume; },
    };
  }

  S.createMusic = createMusic;
})(globalThis);
