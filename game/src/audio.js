// AURORA GP — sound. One job: WebAudio synth, no audio files.
// Engine hum (oscillator pitch follows speed), skid noise, countdown beeps,
// nitro whoosh, finish fanfare. Mute with M. DOM-side (AudioContext only).
export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseBuf = null;
  let skidSrc = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 900;
      engineOsc.connect(filt);
      filt.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      // Shared noise buffer for skid.
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = noiseBuf;
      skidSrc.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, type = 'sine', vol = 0.25, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  return {
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; },
    isMuted() { return muted; },
    update(speedRatio, drifting, nitro) {
      if (!ctx || muted) return;
      if (ctx.state === 'suspended') return;
      engineOsc.frequency.value = 55 + speedRatio * 165 + (nitro > 0 ? 40 : 0);
      engineGain.gain.value = 0.045 + speedRatio * 0.05;
      skidGain.gain.value = drifting ? 0.12 : 0;
    },
    beepCount(n) { // countdown: 3 low beeps, then a high GO beep is separate
      beep(440, 0.16, 'square', 0.2);
    },
    beepGo() {
      beep(880, 0.4, 'square', 0.25);
      beep(1320, 0.3, 'sine', 0.15, 0.05);
    },
    beepLap() { beep(660, 0.12, 'sine', 0.2); beep(990, 0.18, 'sine', 0.2, 0.1); },
    whoosh() {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(4000, t + 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      src.connect(f); f.connect(g); g.connect(ctx.destination);
      src.start(t); src.stop(t + 0.6);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.35, 'triangle', 0.22, i * 0.13));
    },
    bump() { beep(140, 0.12, 'sawtooth', 0.2); },
  };
}
