// Synthesized sound: every noise the archive makes is generated here with
// oscillators and filtered noise. No audio files, nothing fetched.

export function createArchiveSoundBank() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (!context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      context = new AudioCtor();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, start, length, type, volume, slideTo) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + start;
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + length);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume || 0.12, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + length + 0.05);
  }

  function splashNoise(start, length, volume) {
    const ctx = ensureContext();
    if (!ctx || muted) return;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = volume || 0.05;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + start);
  }

  const voices = {
    footstep() { splashNoise(0, 0.09, 0.035); },
    bump() { tone(90, 0, 0.12, 'triangle', 0.10, 60); },
    sealChime() { tone(880, 0, 0.35, 'sine', 0.14); tone(1318, 0.09, 0.45, 'sine', 0.12); },
    falseBell() { tone(1568, 0, 0.8, 'sine', 0.16); tone(2093, 0.02, 0.6, 'sine', 0.08); },
    gateUnlock() {
      tone(196, 0, 0.3, 'triangle', 0.14);
      tone(294, 0.14, 0.3, 'triangle', 0.14);
      tone(392, 0.28, 0.55, 'triangle', 0.16);
      splashNoise(0.1, 0.4, 0.04);
    },
    keyPickup() { tone(1175, 0, 0.2, 'square', 0.05); tone(1568, 0.08, 0.3, 'square', 0.05); },
    oilPickup() { tone(523, 0, 0.18, 'sine', 0.10, 784); },
    chalkMark() { splashNoise(0, 0.06, 0.06); tone(2400, 0, 0.05, 'sine', 0.03); },
    flareWhoosh() { splashNoise(0, 0.5, 0.10); tone(330, 0, 0.4, 'sine', 0.06, 660); },
    wardenWarning() { tone(110, 0, 0.5, 'sawtooth', 0.10, 82); tone(116, 0.05, 0.5, 'sawtooth', 0.08, 87); },
    tideAlarm() { tone(1046, 0, 0.16, 'square', 0.06); tone(1046, 0.22, 0.16, 'square', 0.06); },
    winArpeggio() {
      [523, 659, 784, 1046, 1318].forEach((freq, i) => tone(freq, i * 0.13, 0.55, 'triangle', 0.14));
    },
    tideOut() { tone(392, 0, 0.7, 'sine', 0.13, 196); splashNoise(0.2, 1.1, 0.09); },
  };

  return {
    play(name) {
      if (voices[name]) voices[name]();
    },
    unlock() { ensureContext(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
  };
}
