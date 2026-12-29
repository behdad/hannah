// A piano-like sound, made on the device with Web Audio (no recordings to
// download): each note's overtones as strong as a real piano string's, a
// quick strike, and each overtone fading at its own pace, the higher the
// sooner.  A note struck softer is duller, harder brighter.

import { frequency } from './music.js';

let ctx, master, speaker, level = 1;

// The audio has to be started by a tap (iPad Safari); call from one.
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // (Interactive: the smallest buffer that the browser thinks is safe.
    // The smallest of all, a hint of 0, broke the sound up on an old
    // Android tablet: see Sound in DESIGN.md.)
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.5;
    // (The volume comes last, or the compressor would make up for it.)
    speaker = ctx.createGain();
    speaker.gain.value = level ** 2;
    master.connect(comp).connect(speaker).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const audioContext = () => ctx;

// How loud all of it is, 0 to 1 (1 till it's set: a MIDI keyboard's
// slider).  Squared, as the ear hears it: halfway sounds about half.
export const volume = () => level;
export function setVolume(v) {
  level = v;
  speaker?.gain.setTargetAtTime(v ** 2, ctx.currentTime, 0.015);   // (not at once: it would crackle as it's slid)
}

// A MIDI keyboard's two wheels, for the notes played on it (not the app's
// own): one bends them, up or down as far as a whole tone, the other
// makes them wobble.  Joined to a note only once a wheel's turned: till
// then they cost nothing.
export const turned = { bend: 0, wobble: 0 };   // -1 to 1; 0 to 1
const BEND = 200, WOBBLE = 50, RATE = 5.5;      // cents, cents, a second
const ringing = new Set();                      // the notes played on it, sounding: { oscs, joined }
let wheels, byKeyboard = false;
export function fromKeyboard(play) {
  byKeyboard = true;
  try { return play(); } finally { byKeyboard = false; }
}
function join(note) {
  if (!wheels) {
    const bend = ctx.createConstantSource(), swing = ctx.createOscillator(), depth = ctx.createGain(), sum = ctx.createGain();
    bend.offset.value = BEND * turned.bend;
    swing.frequency.value = RATE;
    depth.gain.value = WOBBLE * turned.wobble;
    bend.connect(sum);
    swing.connect(depth).connect(sum);
    bend.start(); swing.start();
    wheels = { bend: bend.offset, wobble: depth.gain, sum };
  }
  note.joined = true;
  for (const o of note.oscs) wheels.sum.connect(o.detune);
}
export function turn(wheel, v) {
  turned[wheel] = v;
  if (!ctx) return;
  // (Not at once: it would be heard in steps.)
  wheels?.[wheel].setTargetAtTime((wheel === 'bend' ? BEND : WOBBLE) * v, ctx.currentTime, 0.01);
  for (const note of ringing) if (!note.joined) join(note);
}

// Each overtone's strength when struck, in dB under the strongest, as
// measured on a real piano (the Salamander Grand Piano's recordings) every
// few notes from C2 to A4.  (The 8th is all
// but missing: the hammer strikes there.)
const NONE = -99;
const STRING = [
  [39, [-3, 0, -5, -12, -14, -16, -17, NONE, -23, -21, -21, -21, -20, -21, -22]],
  [50, [0, -3, -9, -14, -16, -17, -16, NONE, -22, -22, -26, -26, -28, -27, -28]],
  [59, [0, -1, -7, -12, -14, -19, -18, -34, -30, -31, -36, -35, -36, -41, -46]],
  [69, [0, -13, -18, -26, -32, -31, -32, -32, -47, -50, -60, -60, -60, -60, -60]],
];
// Those above the 6th, softer than measured: as they are, too bright.
const darker = k => k > 6 ? 3 + 0.6 * (k - 6) : 0;
// From C5 up a plainer sound, six harmonics; from middle C one turns into the other.
const PLAIN = [0, -7.5, -13.2, -18.4, -24.4, -28];
// What makes a low note as loud to the ear as the rest, in dB.
const LEVEL = [[36, [-0.9]], [39, [-2.6]], [42, [-3.7]], [46, [-4.2]], [52, [-3.9]], [59, [-3.9]], [60, [-3.5]]];
// How much more than the note itself each changes with how hard it's
// struck (as a power of it), as measured on a real piano.
const TOUCH = [0, 0.4, 0.5, 0.9, 1, 1], TOUCH_HIGH = 1.2;

const mix = (a, b, x) => a + (b - a) * x, clamp = x => Math.max(0, Math.min(1, x)), gain = db => 10 ** (db / 20);
// The i'th number for this note, between the two nearest notes in a table.
function at(table, midi, i = 0) {
  const n = table.findIndex(([m]) => m >= midi);
  if (n <= 0) return table.at(n)[1][i];
  const [a, x] = table[n - 1], [b, y] = table[n];
  return mix(x[i], y[i], (midi - a) / (b - a));
}

// The 7th up don't start with the note's own swing but each a little after
// the last: all at once, they'd be a click; at random, the strike would
// come late, which is heard as lag.
const phase = k => 0.4 * k + 0.012 * k * k;
// The faintest, from the 9th, share an oscillator, a few together (one
// each is too many for an old tablet): as strong beside the first of them
// as in the nearest row of the table.
const SHARED = [[9, 11], [12, 15]];
const waves = {};
function waveOf(from, to, row = 0) {
  return waves[`${from} ${row}`] ||= (() => {
    const re = new Float32Array(to + 1), im = new Float32Array(to + 1), db = STRING[row][1];
    for (let k = from; k <= to; k++) {
      const a = gain(db[k - 1] - darker(k) - db[from - 1] + darker(from));
      re[k] = -a * Math.sin(phase(k)); im[k] = a * Math.cos(phase(k));
    }
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  })();
}

// One note: from `when` (audio clock, seconds) for `dur` seconds.
// Returns a function that stops it early.
export function playNote(midi, when = 0, dur = 0.5, velocity = 0.8) {
  if (!ctx) return () => {};
  const t0 = Math.max(when, ctx.currentTime), end = t0 + dur;
  const f = frequency(midi);
  const low = clamp((60 - midi) / 24);     // 0 from middle C up, 1 from C2 down
  const plain = clamp((midi - 60) / 12);   // 0 up to middle C, 1 from C5
  const hard = velocity / 0.8;             // 1: the app's own notes, and a key tapped
  const release = 0.12;   // let go: down 40 dB within about 0.2 s, so notes don't smear

  // Strike, hold, release; the fading is each overtone's own.
  const out = ctx.createGain(), g = out.gain;
  // (A low note's faster, else its first swing, the loudest, is lost in it,
  // and it's heard a whole swing late: 30 ms at the bottom.)
  g.setValueAtTime(0.0001, t0);
  g.exponentialRampToValueAtTime(1, t0 + 0.006 - 0.0045 * low);
  g.setTargetAtTime(0.0001, end, release / 3);
  out.connect(master);

  // How strong each overtone is, and with them all, how loud.
  const strong = Array.from({ length: 15 }, (_, i) => {
    const db = mix(at(STRING, midi, i) - darker(i + 1), PLAIN[i] ?? -60, plain);
    return db > -40 ? gain(db) : 0;
  });
  const loud = 0.22 * velocity * mix(gain(at(LEVEL, midi)), 1.115, plain) / Math.hypot(...strong);
  // (Struck hard, any note has an edge.)
  const edge = 0.105 * Math.max(0, hard ** 2 - 1);

  // A stiff string's overtones are sharp, the higher the more, and more so
  // on a higher note.
  const stiff = 9e-5 * 2 ** (Math.max(0, midi - 45) / 9.5);
  const sharp = k => Math.sqrt((1 + stiff * k * k) / (1 + stiff));
  // How it fades, in dB a second: at first, then slower, as it sings.  Low
  // notes ring longer.
  const early = 10 * 2 ** ((midi - 42) / 16), late = 5 * 2 ** ((midi - 42) / 24);
  const decay = Math.max(0.6, 3.2 - (midi - 40) * 0.05);
  const faded = (t, k, pace) => {
    const string = (t < 0.6 ? early * t : early * 0.6 + late * (t - 0.6)) * (1 + 0.14 * Math.max(0, k - 3)) * pace;
    const plainly = (t < 0.12 ? 7 * t / 0.12 : 7 + 27 * (t - 0.12) / (decay - 0.12)) + 1.5 * (k - 1) * Math.min(1, t / decay);
    return gain(-Math.min(80, mix(string, plainly, plain)));
  };

  const oscs = [];
  const add = (hz, cents, amp, k, wave, pace = 1) => {
    if (hz * (wave ? k : 1) > 12000) return;
    const o = ctx.createOscillator();
    if (wave) o.setPeriodicWave(wave);   // (else a sine)
    o.frequency.value = hz;
    o.detune.value = cents;
    const v = ctx.createGain();
    v.gain.setValueAtTime(amp, t0);
    for (const t of [0.12, 0.6, 1.5, 4, 12]) {
      v.gain.exponentialRampToValueAtTime(amp * faded(t, k, pace), t0 + t);
      if (t > dur + release * 3) break;
    }
    o.connect(v).connect(out);
    o.start(t0);
    o.stop(end + release * 3);
    oscs.push(o);
  };
  for (let k = 1; k <= 8; k++) {
    const amp = loud * (strong[k - 1] + (k === 7 ? edge : 0)) * hard ** (TOUCH[k - 1] ?? TOUCH_HIGH);
    if (!amp) continue;
    // (The strongest are two or three strings, not quite in tune: they
    // swell a little as they sing.)
    if (k <= 3) { add(f * k * sharp(k), -0.7, amp * 0.72, k); add(f * k * sharp(k), 0.9, amp * 0.28, k, null, 0.6); }
    else if (k <= 6) add(f * k * sharp(k), 0, amp, k);
    else add(f * sharp(k), 0, amp, k, waveOf(k, k));
  }
  const row = midi < 44.5 ? 0 : midi < 54.5 ? 1 : 2;
  SHARED.forEach(([from, to], i) => {
    const amp = loud * (strong[from - 1] + (i ? 0 : 0.7 * edge)) * hard ** TOUCH_HIGH, k = (from + to) / 2;
    if (amp) add(f * sharp(k), 0, amp, k, waveOf(from, to, row));
  });
  const note = byKeyboard && { oscs, joined: false };
  if (note) {
    ringing.add(note);
    if (turned.bend || turned.wobble) join(note);
  }
  oscs[0].onended = () => {
    out.disconnect();
    ringing.delete(note);
    if (note.joined) for (const o of oscs) wheels.sum.disconnect(o.detune);
  };
  return () => {
    const now = ctx.currentTime;
    if (now >= end) return;
    if (now < t0) { for (const o of oscs) o.stop(); return; }   // (not begun: else a blip, its gain not yet set)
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
