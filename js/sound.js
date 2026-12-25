// A piano-like sound, made on the device with Web Audio (no recordings to
// download): a few harmonics, a quick strike and a decay that is faster
// for higher notes, slightly detuned pairs for the warmth of a string
// choir, through a gentle low-pass filter that closes as the note fades.

import { frequency } from './music.js';

let ctx, master;

// The audio has to be started by a tap (iPad Safari); call from one.
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // (On Android, at 48 kHz, its hardware's rate, mostly: asked for
    // nothing, Chrome there can make it 44.1 and convert, and on an old
    // tablet that made the sound much later after a tap.  iPads and
    // computers choose their own rate, which asking for another would
    // convert in turn.)
    const want = { latencyHint: 'interactive', ...(/Android/.test(navigator.userAgent) ? { sampleRate: 48000 } : {}) };
    try { ctx = new AC(want); } catch { ctx = new AC({ latencyHint: 'interactive' }); }
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const audioContext = () => ctx;

const HARMONICS = [1, 0.42, 0.22, 0.12, 0.06, 0.04];

// One note: from `when` (audio clock, seconds) for `dur` seconds.
// Returns a function that stops it early.
export function playNote(midi, when = 0, dur = 0.5, velocity = 0.8) {
  if (!ctx) return () => {};
  const t0 = Math.max(when, ctx.currentTime);
  const f = frequency(midi);
  // Low notes ring longer, as on a piano.
  const decay = Math.max(0.6, 3.2 - (midi - 40) * 0.05);
  const end = t0 + dur;
  const release = 0.12;   // let go: down 40 dB within about 0.2 s, so notes don't smear

  const out = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(12000, f * 9), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.min(8000, f * 3), t0 + decay);
  filter.Q.value = 0.3;
  filter.connect(out).connect(master);

  const g = out.gain;
  const peak = 0.22 * velocity;
  // Strike, quick drop, long decay: only as far as the note lasts, then
  // the release from where it got to.  (A ramp scheduled past `end` would
  // override the release, and the note would ring on into the next.)
  const env = [[t0, 0.0001], [t0 + 0.006, peak], [t0 + 0.12, peak * 0.45], [t0 + decay, peak * 0.02]];
  g.setValueAtTime(0.0001, t0);
  for (let i = 1; i < env.length; i++) {
    const [ta, va] = env[i - 1], [tb, vb] = env[i];
    if (tb < end) { g.exponentialRampToValueAtTime(vb, tb); continue; }
    if (end > ta) g.exponentialRampToValueAtTime(va * (vb / va) ** ((end - ta) / (tb - ta)), end);
    break;
  }
  g.setTargetAtTime(0.0001, end, release / 3);

  const oscs = [];
  HARMONICS.forEach((amp, i) => {
    const hf = f * (i + 1);
    if (hf > 14000) return;
    for (const detune of i ? [0] : [-3, 3]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = hf;
      o.detune.value = detune + i * 0.8; // piano strings are a touch sharp up the series
      const og = ctx.createGain();
      og.gain.value = amp / (i ? 1 : 2);
      o.connect(og).connect(filter);
      o.start(t0);
      o.stop(end + release * 3);
      oscs.push(o);
    }
  });
  oscs[0].onended = () => out.disconnect();
  return () => {
    const now = ctx.currentTime;
    if (now >= end) return;
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now); else g.cancelScheduledValues(now);
    g.setTargetAtTime(0.0001, now, release / 3);
    for (const o of oscs) { try { o.stop(now + release * 3); } catch {} }
  };
}

// A beat's click: a short burst of noise, filtered, like a wood block,
// brighter on a bar's first beat.  Noise, not a tone, so a microphone
// listening for her notes doesn't take it for one.  From `when` (audio
// clock).  Soft, behind the app's own notes (at full strength a bar's
// first is as loud as one of them, and sharper); else full, to be heard
// over a real piano.  Returns a function that stops it.
let noise;
export function playClick(when = 0, accent = false, soft = false, level = 1) {
  if (!ctx) return () => {};
  if (!noise) {
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.05), ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t0 = Math.max(when, ctx.currentTime);
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise;
  bp.type = 'bandpass';
  bp.frequency.value = accent ? 3200 : 2200;
  bp.Q.value = 1.2;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(level * (soft ? (accent ? 0.7 : 0.55) : accent ? 1.6 : 1.1), t0 + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
  src.connect(bp).connect(g).connect(master);
  src.start(t0);
  src.stop(t0 + 0.05);
  src.onended = () => g.disconnect();
  return () => { try { src.stop(); } catch {} };
}
