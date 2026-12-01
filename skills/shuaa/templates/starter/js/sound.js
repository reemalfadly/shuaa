// sound.js: the sounds of a checkout lane, synthesized in the browser (no audio files). OFF by default:
// nothing plays until the visitor presses the sound button. METAPHOR HOOK: retune for your medium.
(function () {
  'use strict';
  let ctx = null, on = false, noise = null, master = null, last = 0;
  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
      const len = ctx.sampleRate * 0.4;
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  // One enveloped oscillator through a gentle low-pass (square waves are harsh without it).
  function tone(freq, dur, { type = 'square', gain = 0.05, at = 0, slide = 0 } = {}) {
    if (!on) return;
    ensure();
    const t = ctx.currentTime + at;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 5200;
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  // Low-passed noise burst: an object landing in a paper bag, a sticker slapped on.
  function thud(at = 0, gain = 0.25) {
    if (!on) return;
    ensure();
    const t = ctx.currentTime + at;
    const s = ctx.createBufferSource(); s.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.16);
  }
  window.IWD.sound = {
    get on() { return on; },
    toggle() { on = !on; if (on) ensure(); return on; },
    // The scanner beep: 1880 Hz square, 90 ms. Rate-limited so a burst of scans never buzzes.
    beep() { const n = performance.now(); if (n - last < 60) return; last = n; tone(1880, 0.09, { gain: 0.035 }); },
    drop() { thud(0, 0.22); tone(520, 0.08, { type: 'sine', gain: 0.05, at: 0.01, slide: 0.6 }); },
    slap() { thud(0, 0.3); tone(240, 0.05, { type: 'triangle', gain: 0.06 }); },
    ok() { tone(1320, 0.08, { gain: 0.03 }); tone(1760, 0.12, { gain: 0.03, at: 0.09 }); },
    // Scan rejected: two low square pulses.
    reject() { tone(220, 0.09, { gain: 0.05 }); tone(196, 0.12, { gain: 0.05, at: 0.13 }); },
    chime() { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.35, { type: 'sine', gain: 0.04, at: i * 0.07 })); },
    // A thermal printer: 14 tiny high ticks.
    print() { if (!on) return; ensure(); for (let i = 0; i < 14; i++) tone(2600 + Math.random() * 400, 0.02, { gain: 0.012, at: i * 0.06 }); },
    pop() { tone(880, 0.06, { type: 'sine', gain: 0.05, slide: 1.6 }); },
  };
})();
