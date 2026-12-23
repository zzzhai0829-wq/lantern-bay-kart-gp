// Tiny synthesized sound: engine hum, pickups, boosts and fanfares.
// Everything is generated with WebAudio, no audio files needed.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(speedFrac, racing) {
      if (!ctx || !engineOsc) return;
      const target = muted || !racing ? 0 : 0.028 + speedFrac * 0.035;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speedFrac * 165, ctx.currentTime, 0.06);
    },
    beep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.12); },
    pickup() { [660, 880, 1320].forEach((f, i) => tone(f, 0.14, 'triangle', 0.16, i * 0.07)); },
    boost() { tone(220, 0.55, 'sawtooth', 0.1, 0, 990); },
    shield() { tone(520, 0.3, 'sine', 0.14, 0, 780); },
    firework() { tone(900, 0.4, 'triangle', 0.12, 0, 1800); },
    pop() { tone(180, 0.25, 'square', 0.14, 0, 60); },
    spin() { tone(700, 0.6, 'triangle', 0.14, 0, 140); },
    bump() { tone(120, 0.16, 'square', 0.16, 0, 70); },
    lap(final) { [523, 659, 784, final ? 1046 : 880].forEach((f, i) => tone(f, 0.22, 'triangle', 0.15, i * 0.1)); },
    fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.17, i * 0.16)); },
  };
}
