// Listen (js/listen.js), offline: made-up piano notes (stretched
// partials, weak low fundamentals, decaying; a room's echo and hiss), fed
// through analysers like the browser's, frame by frame as it would hear
// them.  It hears the note it waits for, once each time it's struck (a
// scale at speed, repeats, a chord, out of tune, quiet, in a noisy
// room), and not a semitone neighbour, an octave above or below, a note
// still ringing, a click, or silence.  And made-up voices (exact
// harmonics, a soft start, vibrato and a little wobble, held): sung or
// hummed, in any octave, once each time (again after a break); in her
// own key, a semitone off isn't the next note and the right step is; a
// note left out, the song goes on to where she is.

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
function note(buf, m, t0, { amp = 0.3, cents = 0, dur = 2, swell = 0, stretch = 0.0004 } = {}) {
  const f = freq(m) * 2 ** (cents / 1200), B = stretch;
  const s0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
  for (let k = 1; k <= 14; k++) {
    const fk = k * f * Math.sqrt(1 + B * k * k);
    if (fk > SR / 2) break;
    let a = amp / k ** 1.1; if (k === 1 && m < 50) a *= 0.25; if (k === 2 && m < 40) a *= 0.5;
    const dec = 0.6 + 0.25 * k + (m > 72 ? 1 : 0), ph = Math.random() * 6.28;
    for (let i = 0; i < len && s0 + i < buf.length; i++) {
      const t = i / SR, env = Math.min(1, t / 0.004) * Math.exp(-dec * t * (swell ? 0.3 : 1)) * (1 - swell * Math.sin(2 * Math.PI * Math.min(t, 0.4) / 0.4) ** 2 * (t < 0.2 ? 1 : 0)) * Math.min(1, (len - i) / (0.01 * SR));
      buf[s0 + i] += a * env * Math.sin(2 * Math.PI * fk * t + ph);
    }
  }
}
// A voice: exact harmonics (a vowel's, or a hum's: mostly the first),
// a soft start, vibrato and a wobble in pitch, held, a soft end.
// (dips: [t, d] where it all but stops, as a consonant does.)
function voice(buf, m, t0, { amp = 0.2, dur = 0.8, cents = 0, hum = false, vibrato = 25, slide = 0, dips = [] } = {}) {
  const s0 = Math.floor(t0 * SR), len = Math.floor(dur * SR), ph = [];
  let wob = 0;
  for (let i = 0, phase = 0; i < len && s0 + i < buf.length; i++) {
    const t = i / SR;
    if (i % 480 === 0) wob = 0.8 * wob + 4 * (Math.random() * 2 - 1);
    const c = cents + wob + vibrato * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t / 0.3) - slide * 100 * Math.max(0, 1 - t / 0.08);
    phase += 2 * Math.PI * freq(m) * 2 ** (c / 1200) / SR;
    let env = Math.min(1, t / 0.05) * Math.min(1, (dur - t) / 0.05);
    for (const [dt, dd] of dips) if (t >= dt && t < dt + dd) env *= 0.08;
    let v = 0;
    for (let k = 1; k <= (hum ? 3 : 10); k++) {
      ph[k] ??= Math.random() * 6.28;
      const a = hum ? [0, 1, 0.25, 0.06][k] : (1 / k) * (k >= 2 && k <= 4 ? 1.6 : 1);
      if (k * freq(m) < SR / 2) v += a * Math.sin(k * phase + ph[k]);
    }
    buf[s0 + i] += amp * env * v;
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
function run(buf, expect, also = []) {
  let t = 0; const heard = [], shown = [];
  const L = makeListener(() => t, buf);
  L.expect = new Set(expect); L.also = new Set(also);
  L.onHear = m => heard.push([m, +t.toFixed(2)]); L.onSound = m => shown.push(m);
  for (t = 0.2; t < buf.length / SR; t += HOP / SR) L.frame();
  return { heard, shown };
}
const cases = [];
const T = (name, build, expect, want, also) => cases.push({ name, build, expect, want, also });
const mk = (secs, f) => { const b = new Float32Array(secs * SR); f(b); return room(b); };
for (const m of [45, 52, 57, 60, 64, 67, 72, 76, 81, 88])
  T(`right note ${m}`, () => mk(2, b => note(b, m, 0.5)), [m], h => h.length === 1 && h[0][0] === m);
T('semitone off (F4 for E4)', () => mk(2, b => note(b, 65, 0.5)), [64], h => h.length === 0);
T('semitone off (Eb4 for E4)', () => mk(2, b => note(b, 63, 0.5)), [64], h => h.length === 0);
T('octave below (E3 for E4)', () => mk(2, b => note(b, 52, 0.5)), [64], h => h.length === 0);
T('octave above (E5 for E4)', () => mk(2, b => note(b, 76, 0.5)), [64], h => h.length === 0);
T('octave below (C3 for C4)', () => mk(2, b => note(b, 48, 0.5)), [60], h => h.length === 0);
T('octave above (C5 for C4)', () => mk(2, b => note(b, 72, 0.5)), [60], h => h.length === 0);
// (A real string's sound swells and beats as it dies away: still a
// piano's, not a voice's, which may be in any octave.)
for (const [m, e] of [[69, 57], [69, 81], [72, 60], [72, 84], [72, 71]]) T(`swelling: ${m} for ${e}`, () => mk(2.5, b => note(b, m, 0.5, { swell: 0.35 })), [e], h => h.length === 0);
T('swelling: the right one', () => mk(2.5, b => note(b, 72, 0.5, { swell: 0.35 })), [72], h => h.length === 1);
// (Both hands, the same note an octave apart: the top one, hidden in the
// lower one's sound, isn't missed when both are due.)
for (const [lo, hi] of [[60, 72], [57, 69], [72, 84]]) T(`octaves together (${lo} and ${hi})`, () => mk(2, b => { note(b, lo, 0.5, { amp: 0.25 }); note(b, hi, 0.5, { amp: 0.15 }); }), [hi], h => h.length >= 1, [lo]);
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
for (const m of [31, 32, 33]) T(`lowest, right note ${m}`, () => mk(2, b => note(b, m, 0.5, { stretch: 0.0002 })), [m], h => h.length >= 1);
T('lowest, semitone off (Ab1 for A1)', () => mk(2, b => note(b, 32, 0.5, { stretch: 0.0002 })), [33], h => h.length === 0);
T('low semitone (Bb2 for A2)', () => mk(2, b => note(b, 46, 0.5)), [45], h => h.length === 0);
T('low semitone (B2 for C3)', () => mk(2, b => note(b, 47, 0.5)), [48], h => h.length === 0);
T('low octave below (A1 for A2)', () => mk(2, b => note(b, 33, 0.5)), [45], h => h.length === 0);
T('noisy room (noise .02)', () => { const b = mk(2, b => note(b, 64, 0.5, { amp: 0.1 })); for (let i = 0; i < b.length; i++) b[i] += 0.02 * (Math.random() * 2 - 1); return b; }, [64], h => h.length === 1);
T('wrong note in a noisy room', () => { const b = mk(2, b => note(b, 65, 0.5, { amp: 0.1 })); for (let i = 0; i < b.length; i++) b[i] += 0.02 * (Math.random() * 2 - 1); return b; }, [64], h => h.length === 0);
T('sung (E4)', () => mk(2, b => voice(b, 64, 0.4)), [64], h => h.length === 1);
T('sung an octave below (E3 for E4)', () => mk(2, b => voice(b, 52, 0.4)), [64], h => h.length === 1 && h[0][0] === 64);
T('sung two octaves below (C3 for C5)', () => mk(2, b => voice(b, 48, 0.4)), [72], h => h.length === 1 && h[0][0] === 72);
T('sung an octave above (C5 for C4)', () => mk(2, b => voice(b, 72, 0.4)), [60], h => h.length === 1 && h[0][0] === 60);
T('hummed (G3 for G4)', () => mk(2, b => voice(b, 55, 0.4, { hum: true })), [67], h => h.length === 1);
T('sung, no vibrato', () => mk(2, b => voice(b, 52, 0.4, { vibrato: 0 })), [64], h => h.length === 1);
T('sung 40 cents flat', () => mk(2, b => voice(b, 64, 0.4, { cents: -40 })), [64], h => h.length === 1);
T('sung, sliding up into it', () => mk(2, b => voice(b, 64, 0.4, { slide: 2 })), [64], h => h.length === 1);
T('sung, held long: once', () => mk(3, b => voice(b, 64, 0.4, { dur: 2.2 })), [64], h => h.length === 1);
T('sung, quiet (amp .03)', () => mk(2, b => voice(b, 52, 0.4, { amp: 0.03 })), [64], h => h.length === 1);
T('sung first, in her own key (F4 for E4)', () => mk(2, b => voice(b, 65, 0.4)), [64], h => h.length === 1);
T('sung "do, do, do": three', () => mk(3, b => voice(b, 60, 0.4, { dur: 1.6, dips: [[0.5, 0.06], [1.0, 0.06]] })), [60], h => h.length === 3);
T('sung in a noisy room', () => { const b = mk(2, b => voice(b, 52, 0.4, { amp: 0.08 })); for (let i = 0; i < b.length; i++) b[i] += 0.02 * (Math.random() * 2 - 1); return b; }, [64], h => h.length === 1);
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
// Sung, a tune with repeats (Twinkle, a man's voice an octave below,
// each note its own: 0.35 s), each next note expected once the last is
// heard.
{
  const seq = [60, 60, 67, 67, 69, 69, 67, 65, 65, 64, 64, 62, 62, 60];
  const beats = [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2], at = beats.map((_, i) => 0.4 + 0.35 * beats.slice(0, i).reduce((a, b) => a + b, 0));
  const b = mk(7, b => seq.forEach((m, i) => voice(b, m - 12, at[i], { dur: 0.35 * beats[i] - 0.03 })));
  let t = 0, i = 0; const got = [];
  const L = makeListener(() => t, b);
  L.expect = new Set([seq[0]]);
  L.onHear = m => { got.push(m + '@' + t.toFixed(2)); i++; L.expect = new Set(i < seq.length ? [seq[i]] : []); };
  for (t = 0.2; t < 7; t += HOP / SR) L.frame();
  const ok = got.length === seq.length;
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ` sung tune with repeats (0.35 s a note): ${got.length}/${seq.length} ` + got.join(' '));
}
// Sung, one note in tune and then the next: a semitone off isn't it
// (in tune, or in her own key), the right step is.
for (const [name, first, next, want] of [['the next a semitone off (F4 for E4, after C4)', 60, 65, 1], ['the next a semitone off (Eb3 for E4, after C3)', 48, 51, 1],
  ['in her own key, the next a semitone off (Gb for F, after D)', 62, 66, 1], ['in her own key (D for C), the right step (F# for E)', 62, 66, 2]]) {
  const exp = name.includes('right step') ? [60, 64] : name.includes('own key') ? [60, 65] : [60, 64];
  const b = mk(3, b => { voice(b, first, 0.4, { dur: 0.7 }); voice(b, next, 1.4, { dur: 0.8 }); });
  let t = 0, i = 0; const got = [];
  const L = makeListener(() => t, b);
  L.expect = new Set([exp[0]]);
  L.onHear = m => { got.push(m); i++; L.expect = new Set(i < exp.length ? [exp[i]] : []); };
  for (t = 0.2; t < 3; t += HOP / SR) L.frame();
  const ok = got.length === want;
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ` sung: ${name}: ${got.join(' ')}`);
}
// Sung, a note left out (D, of C D E F G): the song goes on to where
// she is (a leap), not stuck waiting for it.
{
  const seq = [60, 62, 64, 65, 67], sung = [60, 64, 65, 67];
  const b = mk(4, b => sung.forEach((m, i) => voice(b, m, 0.4 + i * 0.5, { dur: 0.45 })));
  let t = 0, i = 0; const got = [];
  const L = makeListener(() => t, b);
  const set = () => { L.expect = new Set(i < seq.length ? [seq[i]] : []); };
  set();
  L.ahead = () => seq.slice(i + 1, i + 3);
  L.onHear = m => { got.push(m); i++; set(); };
  L.onLeap = m => { const j = seq.indexOf(m, i + 1); if (j < 0 || j > i + 2) return false; got.push('→' + m); i = j + 1; set(); return true; };
  for (t = 0.2; t < 4; t += HOP / SR) L.frame();
  const ok = i === seq.length && got.join() === '60,→64,65,67';
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ` sung, a note left out: on to where she is: ${got.join(' ')}`);
}
// Sung, do re mi: a scale (an octave below), legato, each next note
// expected once the last is heard.
{
  const seq = [60, 62, 64, 65, 67, 65, 64, 62, 60];
  const b = mk(5, b => seq.forEach((m, i) => voice(b, m - 12, 0.4 + i * 0.4, { dur: 0.42 })));
  let t = 0, i = 0; const got = [];
  const L = makeListener(() => t, b);
  L.expect = new Set([seq[0]]);
  L.onHear = m => { got.push(m + '@' + t.toFixed(2)); i++; L.expect = new Set(i < seq.length ? [seq[i]] : []); };
  for (t = 0.2; t < 5; t += HOP / SR) L.frame();
  const ok = got.length === seq.length;
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ` sung scale, do re mi (0.4 s a note): ${got.length}/${seq.length} ` + got.join(' '));
}
// For rhythm: struck, any note, a little off the beat, over the app's own
// clicks (louder than the piano): each heard once, when it was struck (the
// microphone's own delay apart), no click taken for one; and let go.
for (const [name, same, loud] of [['many keys', false, 1], ['one key', true, 1], ['many keys, loud clicks', false, 2]]) {
  const q = 0.75, beats = [0, 1, 2, 2.5, 3, 5, 7, 8, 9.5, 10, 11], keys = [60, 62, 64, 65, 67];
  const at = beats.map(x => 0.6 + x * q + (Math.random() - 0.5) * 0.12);
  const b = mk(11, b => {
    at.forEach((t, i) => note(b, same ? 60 : keys[(i * 3) % 5], t, { dur: Math.min(0.5, (at[i + 1] ?? 99) - t) }));
    for (let i = 0; i < 24; i++) noiseBurst(b, 0.6 + i * q / 2, 0.035, 0.3 * loud * (i % 2 ? 0.5 : 1));
  });
  let t = 0; const got = [], off = [];
  const L = makeListener(() => t, b);
  L.pianoOnly = true;
  L.onStrike = (m, ago) => got.push(t - ago);
  L.onLetGo = () => off.push(t);
  for (t = 0.2; t < 11; t += HOP / SR) L.frame();
  const late = got.map((g, i) => g - at[i]), mid = [...late].sort((a, b) => a - b)[late.length >> 1], out = Math.max(...late.map(x => Math.abs(x - mid)));
  const last = off.find(x => x > at.at(-1)) - at.at(-1) - 0.5;
  const ok = got.length === at.length && out < 0.09 && last > -0.05 && last < 0.2;
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ` struck in rhythm, over clicks, ${name}: ${got.length}/${at.length}, ${Math.round(mid * 1000)} ms late ± ${Math.round(out * 1000)}, let go ${Math.round(last * 1000)} ms after`);
}
for (const c of cases) {
  const { heard, shown } = run(c.build(), c.expect, c.also);
  const ok = c.want(heard);
  if (!ok) bad++;
  console.log((ok ? '✓' : '✗') + ' ' + c.name.padEnd(44) + JSON.stringify(heard) + '  shown ' + [...new Set(shown)].join(','));
}
console.log(bad ? `listen: ${bad} bad` : 'listen: all good');
if (bad) process.exit(1);
