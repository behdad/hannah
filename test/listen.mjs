// Listen (js/listen.js), offline: made-up piano notes (stretched
// partials, weak low fundamentals, decaying; a room's echo and hiss), fed
// through analysers like the browser's, frame by frame as it would hear
// them.  It hears the note it waits for, once each time it's struck (a
// scale at speed, repeats, a chord, out of tune, quiet, in a noisy
// room), and not a semitone neighbour, an octave above or below, a note
// still ringing, a click, or silence.

import { Listener } from '../js/listen.js';

// (Noise from a fixed seed: the same each run.)
let seed = 12345;
Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SR = 48000, N = 8192, HOP = 720;
const freq = m => 440 * 2 ** ((m - 69) / 12);
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr;
        re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
// A piano-ish note: stretched partials, weak low fundamentals, decays.
function note(buf, m, t0, { amp = 0.3, cents = 0, dur = 2 } = {}) {
  const f = freq(m) * 2 ** (cents / 1200), B = 0.0004;
  const s0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  for (let k = 1; k <= 14; k++) {
    const fk = k * f * Math.sqrt(1 + B * k * k);
    if (fk > SR / 2) break;
    let a = amp / k ** 1.1; if (k === 1 && m < 50) a *= 0.25; if (k === 2 && m < 40) a *= 0.5;
    const dec = 0.6 + 0.25 * k + (m > 72 ? 1 : 0), ph = Math.random() * 6.28;
    for (let i = 0; i < len && s0 + i < buf.length; i++) {
      const t = i / SR, env = Math.min(1, t / 0.004) * Math.exp(-dec * t) * Math.min(1, (len - i) / (0.01 * SR));
      buf[s0 + i] += a * env * Math.sin(2 * Math.PI * fk * t + ph);
    }
  }
}
function noiseBurst(buf, t0, d = 0.03, amp = 0.3) { const s0 = Math.floor(t0 * SR); for (let i = 0; i < d * SR; i++) buf[s0 + i] += amp * (Math.random() * 2 - 1) * Math.exp(-i / SR / 0.008); }
function room(buf) { const out = Float32Array.from(buf); const d = Math.floor(0.023 * SR); for (let i = d; i < buf.length; i++) out[i] += 0.3 * out[i - d]; for (let i = 0; i < out.length; i++) out[i] += 0.0015 * (Math.random() * 2 - 1); return out; }
const mkAn = (getT, buf) => ({ fftSize: 0, get frequencyBinCount() { return this.fftSize / 2; },
  getFloatTimeDomainData(w) { const e = Math.floor(getT() * SR); for (let i = 0; i < w.length; i++) w[i] = buf[e - w.length + i] || 0; },
  getFloatFrequencyData(out) { const n = this.fftSize, e = Math.floor(getT() * SR), re = new Float64Array(n), im = new Float64Array(n), bw = win(n);
    for (let i = 0; i < n; i++) re[i] = (buf[e - n + i] || 0) * bw[i]; fft(re, im);
    for (let k = 0; k < n / 2; k++) out[k] = 20 * Math.log10(Math.hypot(re[k], im[k]) / n + 1e-12); } });
const wins = new Map();
const win = n => { if (!wins.has(n)) wins.set(n, Float64Array.from({ length: n }, (_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / n) + 0.08 * Math.cos(4 * Math.PI * i / n))); return wins.get(n); };
function makeListener(getT, buf) {
  const ctx = { sampleRate: SR, get currentTime() { return getT(); }, createAnalyser: () => mkAn(getT, buf) };
  const L = new Listener(ctx), si = globalThis.setInterval; globalThis.setInterval = () => 0;
  L.attach({ connect() {}, disconnect() {} }); globalThis.setInterval = si;
  return L;
}
// Run the listener over the buffer; returns the heard events.
function run(buf, expect) {
  let t = 0; const heard = [], shown = [];
  const L = makeListener(() => t, buf);
  L.expect = new Set(expect);
  L.onHear = m => heard.push([m, +t.toFixed(2)]); L.onSound = m => shown.push(m);
  for (t = 0.2; t < buf.length / SR; t += HOP / SR) L.frame();
  return { heard, shown };
}
const cases = [];
const T = (name, build, expect, want) => cases.push({ name, build, expect, want });
const mk = (secs, f) => { const b = new Float32Array(secs * SR); f(b); return room(b); };
for (const m of [45, 52, 57, 60, 64, 67, 72, 76, 81, 88])
  T(`right note ${m}`, () => mk(2, b => note(b, m, 0.5)), [m], h => h.length === 1 && h[0][0] === m);
T('semitone off (F4 for E4)', () => mk(2, b => note(b, 65, 0.5)), [64], h => h.length === 0);
T('semitone off (Eb4 for E4)', () => mk(2, b => note(b, 63, 0.5)), [64], h => h.length === 0);
T('octave below (E3 for E4)', () => mk(2, b => note(b, 52, 0.5)), [64], h => h.length === 0);
T('octave above (E5 for E4)', () => mk(2, b => note(b, 76, 0.5)), [64], h => h.length === 0);
T('octave below (C3 for C4)', () => mk(2, b => note(b, 48, 0.5)), [60], h => h.length === 0);
T('octave above (C5 for C4)', () => mk(2, b => note(b, 72, 0.5)), [60], h => h.length === 0);
T('ringing: once', () => mk(3, b => note(b, 64, 0.5, { dur: 2.5 })), [64], h => h.length === 1);
T('repeat with a new attack', () => mk(3, b => { note(b, 64, 0.5, { dur: 0.6 }); note(b, 64, 1.3); }), [64], h => h.length === 2);
T('repeat, quick, still ringing', () => mk(3, b => { note(b, 64, 0.5, { dur: 0.4 }); note(b, 64, 0.9); }), [64], h => h.length === 2);
T('noise click', () => mk(2, b => { for (let i = 0; i < 4; i++) noiseBurst(b, 0.4 + i * 0.4); }), [86, 93, 64, 60], h => h.length === 0);
T('silence', () => mk(2, () => {}), [60, 64, 67], h => h.length === 0);
T('chord C E G', () => mk(2, b => { note(b, 60, 0.5); note(b, 64, 0.5); note(b, 67, 0.5); }), [60, 64, 67], h => h.length >= 1);
T('out of tune +30c', () => mk(2, b => note(b, 64, 0.5, { cents: 30 })), [64], h => h.length === 1);
T('out of tune -30c', () => mk(2, b => note(b, 64, 0.5, { cents: -30 })), [64], h => h.length === 1);
T('next note while last rings (D4 after C4)', () => mk(3, b => { note(b, 60, 0.3); note(b, 62, 1.0); }), [62], h => h.length === 1 && h[0][1] > 0.9);
T('ringing C4, D4 struck: C4 not heard again', () => mk(3, b => { note(b, 60, 0.3); note(b, 62, 1.0); }), [60], h => h.length === 1 && h[0][1] < 0.6);
T('quiet note (amp .05)', () => mk(2, b => note(b, 64, 0.5, { amp: 0.05 })), [64], h => h.length === 1);
T('low semitone (Bb2 for A2)', () => mk(2, b => note(b, 46, 0.5)), [45], h => h.length === 0);
T('low semitone (B2 for C3)', () => mk(2, b => note(b, 47, 0.5)), [48], h => h.length === 0);
T('low octave below (A1 for A2)', () => mk(2, b => note(b, 33, 0.5)), [45], h => h.length === 0);
T('noisy room (noise .02)', () => { const b = mk(2, b => note(b, 64, 0.5, { amp: 0.1 })); for (let i = 0; i < b.length; i++) b[i] += 0.02 * (Math.random() * 2 - 1); return b; }, [64], h => h.length === 1);
T('wrong note in a noisy room', () => { const b = mk(2, b => note(b, 65, 0.5, { amp: 0.1 })); for (let i = 0; i < b.length; i++) b[i] += 0.02 * (Math.random() * 2 - 1); return b; }, [64], h => h.length === 0);
let bad = 0;
// A scale at speed, each next note expected once the last is heard.
{
  const seq = [60, 62, 64, 65, 67, 69, 71, 72, 72, 71, 69, 67, 67, 67, 65, 64];
  // (A note struck again: the same string, its old sound cut.)
  const b = mk(6, b => seq.forEach((m, i) => note(b, m, 0.4 + i * 0.28, { dur: seq.slice(i + 1, i + 3).includes(m) ? 0.28 * (seq.indexOf(m, i + 1) - i) : 0.6 })));
  let t = 0, i = 0; const got = [];
  const L = makeListener(() => t, b);
  L.expect = new Set([seq[0]]);
  L.onHear = m => { got.push(m + '@' + t.toFixed(2)); i++; L.expect = new Set(i < seq.length ? [seq[i]] : []); };
  for (t = 0.2; t < 6; t += HOP / SR) L.frame();
  const ok = got.length === seq.length;
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ` scale at speed (0.28 s a note, repeats): ${got.length}/${seq.length} ` + got.join(' '));
}
for (const c of cases) {
  const { heard, shown } = run(c.build(), c.expect);
  const ok = c.want(heard);
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ' ' + c.name.padEnd(44) + JSON.stringify(heard) + '  shown ' + [...new Set(shown)].join(','));
}
console.log(bad ? `listen: ${bad} bad` : 'listen: all good');
if (bad) process.exit(1);
