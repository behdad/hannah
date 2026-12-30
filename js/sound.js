// The sounds, made on the device with Web Audio (no recordings to
// download): a piano, or another instrument (instruments.js).  The piano:
// each note's overtones as strong as a real piano string's, a quick
// strike, and each overtone fading at its own pace, the higher the sooner.
// A note struck softer is duller, harder brighter.

import { frequency } from './music.js';
import { INSTRUMENTS, RECIPES, LEVELS } from './instruments.js';

let ctx, master, speaker;

// The audio has to be started by a tap (iPad Safari); call from one.
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // (Interactive: the smallest buffer that the browser thinks is safe.
    // The smallest of all, a hint of 0, broke the sound up on an old
    // Android tablet: see Sound in DESIGN.md.)
    // (On the speakers chosen, or, if they aren't there, the computer's own.)
    ctx = new AC({ latencyHint: 'interactive', ...(sink && { sinkId: sink }) });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.5;
    // (The volume comes last, or the compressor would make up for it.)
    speaker = ctx.createGain();
    speaker.gain.value = loudness();
    // (As it is up to 0.7 of the most a speaker takes, then bent, never
    // cut: a big chord struck hard would crackle.  A curve, not a second
    // compressor, which would come 6 ms late.)
    const guard = ctx.createWaveShaper();
    guard.curve = Float32Array.from({ length: 8193 }, (_, i) => {
      const x = (i / 4096 - 1) * ROOM, a = Math.abs(x);
      return a <= KNEE ? x : Math.sign(x) * (KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE)));
    });
    master.connect(comp).connect(speaker).connect(guard).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export const audioContext = () => ctx;

// How loud all of it is: the volume in Settings, and a MIDI keyboard's
// slider (1 till it's moved), each 0 to 1.  Squared, as the ear hears it:
// halfway sounds about half.  Notes are made quiet, with room for many at
// once: LOUDEST is what brings a song up to about as loud as other music.
// Softer (HEARD, 9 dB) while the microphone's open: it hears this too, and
// a player's own notes were lost under it.
const LOUDEST = 4, ROOM = 8, KNEE = 0.7, HEARD = 0.35;
let level = 1, chosen = 0.85;
const loudness = () => LOUDEST / ROOM * (chosen * level) ** 2 * (overheard() ? HEARD : 1);
export const louder = () => speaker?.gain.setTargetAtTime(loudness(), ctx.currentTime, 0.015);   // (not at once: it would crackle as it's slid)
export const volume = () => level;
export function setVolume(v) { level = v; louder(); }
export function setLoudness(v) { chosen = v; louder(); }

// Which speakers it's played on: '' the computer's own choice, else one by
// its id.  Only where the browser can send Web Audio to one (Chrome and
// Edge, on a computer).
let sink = '';
export const canChooseSpeakers = !!window.AudioContext && 'setSinkId' in AudioContext.prototype
  && !!navigator.mediaDevices?.enumerateDevices && !/Android/.test(navigator.userAgent);
// True if they're there.  If not, the computer's own: heard somewhere.
export async function setSpeakers(id) {
  sink = id;
  if (!ctx || !canChooseSpeakers || ctx.sinkId === id) return true;
  try { await ctx.setSinkId(id); return true; }
  catch { if (ctx.sinkId) await ctx.setSinkId('').catch(() => {}); return false; }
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

// Which instrument plays, all over the app.
let instrument = 'piano';
export const setInstrument = name => { instrument = INSTRUMENTS.includes(name) ? name : 'piano'; };
// (The cats' mouths move, then.)
export const meowing = () => instrument === 'cats';

// Whether the microphone's listening (Listen).  Then what swells again as
// it's held is kept steady: it would be heard as a new note, an octave up or
// more (the accordion was, three times in every note held).
let overheard = () => false;
export const setOverheard = is => { overheard = is; };

// One note: from `when` (audio clock, seconds) for `dur` seconds.
// Returns a function that stops it early.
export function playNote(midi, when = 0, dur = 0.5, velocity = 0.8) {
  if (!ctx) return () => {};
  return (instrument === 'piano' ? playPiano : instrument === 'cats' ? playCat : playRecipe)(midi, when, dur, velocity);
}

// A key held down: till it's let go (what this returns), or it has died
// away; an organ's pipe, or a cat, goes on, though not for ever.
export const holdNote = (midi, velocity) => playNote(midi, 0, instrument === 'cats' || RECIPES[instrument]?.holds ? 12 : RECIPES[instrument]?.rings || 4, velocity);

function playPiano(midi, when, dur, velocity) {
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
  return finish({ out, oscs, t0, end, release });
}

// How long after it's let go a note's over: 60 dB down, or more.
const tail = release => Math.min(release * 3, 3.6);

// What any note does once it's going: joins the wheels, clears up after
// itself, and can be stopped (what this returns), sooner or before it's
// begun.  oscs: the first the last to end; others: what has no pitch.
function finish({ out, oscs, others = [], t0, end, release, letGo, off }) {
  const g = out.gain, last = off?.(end);   // (what's heard as it's let go)
  const note = byKeyboard && { oscs, joined: false };
  if (note) {
    ringing.add(note);
    if (turned.bend || turned.wobble) join(note);
  }
  const all = [...oscs, ...others];
  oscs[0].onended = () => {
    out.disconnect();
    ringing.delete(note);
    if (note.joined) for (const o of oscs) wheels.sum.disconnect(o.detune);
  };
  return () => {
    const now = ctx.currentTime;
    if (now >= end) return;
    try { last?.stop(); } catch {}
    if (now < t0) { for (const o of all) { try { o.stop(); } catch {} } return; }   // (not begun: else a blip, its gain not yet set)
    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(now); else g.cancelScheduledValues(now);
    g.setTargetAtTime(0.0001, now, release / 3);
    letGo?.(now);
    off?.(now);
    for (const o of all) { try { o.stop(now + tail(release)); } catch {} }
  };
}

// What makes this note as loud as the piano's.
const evenly = (name, midi) => {
  const x = Math.max(0, Math.min(LEVELS[name].length - 1, (midi - 33) / 3)), i = Math.floor(x);
  return gain(mix(LEVELS[name][i], LEVELS[name][i + 1] ?? LEVELS[name][i], x - i));
};

// The overtones too many for an oscillator each share one, a few together:
// as strong beside the first of them as in the nearest row.
const shared = {};
function groupWave(name, from, to, row, db, sharp) {
  return shared[`${name} ${from} ${row}`] ||= (() => {
    const re = new Float32Array(to + 1), im = new Float32Array(to + 1);
    for (let k = from; k <= to; k++) {
      const a = gain((db[k - 1] ?? NONE) - db[from - 1]);
      re[k] = sharp ? 0 : -a * Math.sin(phase(k)); im[k] = sharp ? a : a * Math.cos(phase(k));
    }
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  })();
}
// And a wave of the overtones from one to another, all starting together.
const wave = (name, from, to, strength) => shared[name] ||= ctx.createPeriodicWave(new Float32Array(to + 1),
  Float32Array.from({ length: to + 1 }, (_, k) => k < from ? 0 : strength(k)), { disableNormalization: true });

// What strikes or plucks it: a burst of noise.
let hiss;
function knock(out, { hz, q, db, for: long }, amp, t0) {
  if (!hiss) {
    hiss = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.2), ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), v = ctx.createGain();
  src.buffer = hiss;
  bp.type = 'bandpass'; bp.frequency.value = hz; bp.Q.value = q;
  v.gain.setValueAtTime(amp * gain(db) * 3, t0);
  v.gain.setTargetAtTime(0, t0 + 0.001, long / 2);
  src.connect(bp).connect(v).connect(out);
  src.start(t0, Math.random() * 0.08);
  src.stop(t0 + Math.min(0.11, long * 5));
  return src;
}

// A guitar's amplifier, turned up far too high: whatever goes in comes out
// nearly as loud, its tops cut off, which is the growl.  Each note has its
// own, or a chord would be mud; what they share is the speaker, which
// hardly sounds above 5 kHz (without it, it's a wasp), and, wilder, a second
// amplifier, where they do growl at each other.
const HOT = 0.25, amps = {};
const bent = (much, lean) => Float32Array.from({ length: 16385 }, (_, i) => Math.tanh((i / 8192 - 1) * much + lean) - Math.tanh(lean));
function speakerOf(name, { grit }) {
  return amps[name] ||= (() => {
    const low = ctx.createBiquadFilter(), bark = ctx.createBiquadFilter(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter();
    low.type = 'highpass'; low.frequency.value = 85;
    bark.type = 'peaking'; bark.frequency.value = 2300; bark.Q.value = 0.9; bark.gain.value = 6;
    a.type = b.type = 'lowpass'; a.frequency.value = 4600; b.frequency.value = 5400; a.Q.value = 1; b.Q.value = 0;
    let first = low;
    if (grit) {
      first = ctx.createWaveShaper();
      first.curve = bent(grit, 0.1).map(x => x / grit); first.oversample = '2x';
      first.connect(low);
    }
    low.connect(bark).connect(a).connect(b).connect(master);
    return first;
  })();
}

function playRecipe(midi, when, dur, velocity) {
  const name = instrument, r = RECIPES[name], t0 = Math.max(when, ctx.currentTime), end = t0 + dur, f = frequency(midi), hard = velocity / 0.8;
  const out = ctx.createGain(), g = out.gain;
  // (Through an amplifier, how loud it is is set after it: before it, that's how much it growls.)
  const steady = overheard(), apart = steady ? Math.min(r.apart, 3.2) : r.apart;
  const amp = r.amp, even = 0.176 * hard ** r.loudness * evenly(name, midi), into = amp ? ctx.createGain() : out;
  g.setValueAtTime(0.0001, t0);
  g.exponentialRampToValueAtTime(amp ? even : 1, t0 + r.attack);
  g.setTargetAtTime(0.0001, end, r.release / 3);
  out.connect(amp ? speakerOf(name, amp) : master);
  if (amp) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = shared[`${name} curve`] ||= bent(gain(amp.drive) / HOT, amp.lean); shaper.oversample = '2x';
    into.gain.value = HOT * hard ** 0.6 * 2 ** (-Math.max(0, midi - 52) / 18);
    into.connect(shaper).connect(out);
  }

  const count = r.rows[0][1].length, strong = Array.from({ length: count }, (_, i) => {
    const db = at(r.rows, midi, i);
    return db > -38 ? gain(db) : 0;
  });
  const loud = (amp ? 1 : even) / Math.hypot(...strong);
  const oscs = [];
  const add = (hz, cents, amp, k, wave, fade = r.fade, begin = t0) => {
    const o = ctx.createOscillator(), v = ctx.createGain();
    if (wave) o.setPeriodicWave(wave);
    if (r.uneven) amp *= gain(r.uneven * (2 * Math.random() - 1));
    o.frequency.value = hz; o.detune.value = cents;
    if (r.glide) { o.detune.setValueAtTime(cents + r.glide.cents, begin); o.detune.linearRampToValueAtTime(cents, begin + r.glide.for); }
    v.gain.setValueAtTime(amp, begin);
    if (fade(1, k, midi)) for (const t of r.times || [0.04, 0.12, 0.35, 1, 2.5, 6, 12]) {
      v.gain.exponentialRampToValueAtTime(amp * gain(-Math.min(80, fade(t, k, midi))), begin + t);
      if (t > dur + r.release * 3) break;
    }
    o.connect(v).connect(into);
    o.start(begin);
    // (Once it's too faint to hear it stops: a dozen for each note, all
    // running to the end, are a lot for an old tablet.  The first stays:
    // the note's over when it is.)
    // (Let go, all of it fades besides: a bowl's for seconds.)
    const last = dur + tail(r.release);
    let gone = 0.1;
    while (oscs.length && gone < last && fade(gone, k, midi) + 26 * Math.max(0, gone - dur) / r.release - 20 * Math.log10(amp / loud) < (r.amp ? 58 + r.amp.drive : 58)) gone += 0.1;
    o.stop(t0 + (oscs.length ? Math.min(gone, last) : last));
    oscs.push(o);
  };
  const brighter = k => hard ** (r.touch * Math.min(1.5, (k - 1) / 3));
  for (let k = 1; k <= Math.min(r.alone, count); k++) {
    const hz = f * (r.ratio?.[k - 1] ?? k), amp = loud * strong[k - 1] * brighter(k);
    if (!amp || hz > 13000) continue;
    const beats = r.beats?.[k - 1];
    if (beats) { add(hz - beats / 2, 0, amp * 0.65, k); add(hz + beats / 2, 0, amp * 0.35, k); }
    else if (k <= r.pairs) { add(hz, -apart / 2, amp * 0.6, k); add(hz, apart / 2, amp * 0.4, k); }
    else add(hz, 0, amp, k);
  }
  const n = r.rows.findIndex(([m]) => m >= midi), near = n < 0 ? r.rows.length - 1 : n && midi - r.rows[n - 1][0] < r.rows[n][0] - midi ? n - 1 : n;
  for (const [from, to] of r.groups) {
    const amp = loud * strong[from - 1] * brighter(from);
    if (!amp || f * from > 13000) continue;
    const w = groupWave(name, from, to, near, r.rows[near][1], r.sharp), k = (from + to) / 2;
    if (to <= r.pairs) { add(f, -apart / 2, amp * 0.6, k, w); add(f, apart / 2, amp * 0.4, k, w); }
    else add(f, 0, amp, k, w);
  }
  if (r.ting && f * r.ting.ratio < 9000) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.frequency.value = f * r.ting.ratio;
    v.gain.setValueAtTime(loud * gain(r.ting.db) * hard ** 1.5, t0);
    v.gain.setTargetAtTime(0, t0, 8.7 / r.ting.fade);
    o.connect(v).connect(out); o.start(t0); o.stop(end + r.release * 3); oscs.push(o);
  }
  const most = loud * Math.max(...strong);
  if (r.top) for (let from = count + 1, to; f * from < 12500; from = to + 1) {
    to = Math.max(from + 1, Math.floor(from * 1.4));
    // (A little uneven, as where a string's plucked makes them; and
    // softer the more of them there are.)
    const hz = f * (from + to) / 2, db = r.top.db - r.top.slope * Math.log2(hz / 4000) + 10 * Math.log10(f / 262);
    add(f, 0, most * gain(db) * brighter(8), from, wave(`top ${from}`, from, to, k => 0.45 + 0.8 * Math.abs(Math.sin(Math.PI * k * 0.137))), t => r.top.fade(t, hz / 1000));
  }
  if (r.beside) add(f / 2, 1.5, loud * gain(r.beside.db), 1, wave('beside', 3, 9, k => k % 2 ? 1.3 - 0.1 * k : 0), t => r.beside.fade * t);
  if (r.octave) for (const [from, to, k] of [[1, 3, 2], [4, 12, 9]]) {
    if (f * 2 * from < 12000) add(f * 2, 1.2, most * gain(r.octave.db), k, wave(`octave ${from}`, from, to, k => gain(-3.2 * (k - 1) ** 0.7)), r.fade, t0 + r.octave.after);
  }
  // (A plucked one's scratch comes whole: not through the note's own start,
  // which would hush the first of it.)
  const others = [r.knock || []].flat().map(n => knock(amp ? into : r.sharp ? master : out, n, loud * hard, t0));
  if (amp?.below) add(f / 2, 0, most * gain(amp.below), 1, wave('below', 1, 4, k => 1 / k));   // (an octave down, with it)
  if (r.sway) {
    const o = ctx.createOscillator(), depth = ctx.createGain();
    o.frequency.value = 5.6;
    depth.gain.setValueAtTime(0, t0); depth.gain.setTargetAtTime(r.sway, t0 + 0.3, 0.2);
    o.connect(depth); o.start(t0); o.stop(end + tail(r.release)); others.push(o);
    for (const x of oscs) depth.connect(x.detune);
  }
  // Held, the speaker sets the string ringing again: an octave or two up,
  // it swells till it howls.
  if (amp?.howl && dur > 1 && !steady) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.frequency.value = f * 2 ** Math.max(1, Math.round(Math.log2(1100 / f)));
    v.gain.setValueAtTime(0.0005, t0 + 0.7); v.gain.exponentialRampToValueAtTime(gain(amp.howl), t0 + 2.6);
    o.connect(v).connect(into); o.start(t0 + 0.7); o.stop(end + tail(r.release)); oscs.push(o);
  }
  return finish({ out, oscs, others, t0, end, release: r.release, off: r.off && (t => knock(master, r.off, loud, t)) });
}

// A cat: "meow", by a throat's buzz through a nose and a mouth.  What makes
// it an M, and not a V, as measured on people saying "me" and "veal": the
// lips shut, a hum as loud as the vowel for a seventh of a second, with a
// band about 1000 Hz (the nose's) that's gone at once as they open.
const SAYS = { i: [330, 2700, 3500], a: [900, 1500, 2900], u: [400, 800, 2500] }, HUM = 1, NOSE = 0.75;
export const SHUT = 0.14;
// (How much louder the voice is without the note's own tone, in dB, to be as
// loud as with it: every half octave from A1.)
const ALONE = [2, 2, 2.1, 2.3, 2.8, 3.6, 4.6, 6.4, 9, 9.4, 10.7];
let throat, hum;
function playCat(midi, when, dur, velocity) {
  const f = frequency(midi), hard = velocity / 0.8, release = 0.26, now = ctx.currentTime;
  const shut = Math.max(0.055, Math.min(SHUT, dur * 0.3));
  // (A song's note is known ahead: its M comes just before the beat, and
  // the "eow" on it, as when it's sung.  A key's can't.)
  const t0 = Math.max(when - shut * 0.8, now), open = t0 + shut, end = Math.max(when, now) + dur;
  throat ||= (() => {
    const im = new Float32Array(41), re = new Float32Array(41);
    for (let k = 1; k <= 40; k++) { im[k] = Math.cos(phase(k)) / k ** 0.75; re[k] = -Math.sin(phase(k)) / k ** 0.75; }
    hum = ctx.createPeriodicWave(re.slice(0, 2), im.slice(0, 2), { disableNormalization: true });
    re[1] = im[1] = 0;
    return ctx.createPeriodicWave(re, im, { disableNormalization: true });
  })();
  const loud = 0.12 * hard * evenly('cats', midi), size = 2 ** ((midi - 64) / 48);   // (a higher voice, a smaller cat)
  const out = ctx.createGain(), g = out.gain;
  g.setValueAtTime(0.0001, t0);
  g.exponentialRampToValueAtTime(1, t0 + 0.012);
  g.setValueAtTime(1, open + 0.12);
  g.setTargetAtTime(0.65, open + 0.12, 0.25);
  g.setTargetAtTime(0.0001, end, release / 3);
  out.connect(master);
  const o = ctx.createOscillator(), v = ctx.createGain();
  o.setPeriodicWave(throat); o.frequency.value = f;
  o.connect(v);
  // The note's own tone: only in the M, which is nearly all that.  With the
  // mouth open it was heard as another instrument playing along, so there
  // the voice is without it.  (But not while Listen's on: without it, a
  // note's taken for the one an octave up.)
  const h = ctx.createOscillator(), own = ctx.createGain(), keep = overheard();
  const x = Math.max(0, Math.min(ALONE.length - 1, (midi - 33) / 6)), i = Math.floor(x), alone = keep ? 0 : mix(ALONE[i], ALONE[i + 1] ?? ALONE[i], x - i);
  h.setPeriodicWave(hum); h.frequency.value = f; h.connect(own).connect(v);
  own.gain.setValueAtTime(1, open); own.gain.linearRampToValueAtTime(keep ? 1 : 0, open + 0.03);
  v.gain.setValueAtTime(loud, t0); v.gain.setValueAtTime(loud, open); v.gain.linearRampToValueAtTime(loud * gain(alone), open + 0.03);
  const part = (type, q) => { const b = ctx.createBiquadFilter(), a = ctx.createGain(); b.type = type; b.Q.value = q; v.connect(b).connect(a).connect(out); return [b.frequency, a.gain]; };
  // The nose: shut in an instant.
  const [N, n] = part('bandpass', 3);
  N.value = Math.max(1000 * size, f * 1.9);
  n.setValueAtTime(NOSE, t0); n.setValueAtTime(NOSE, open); n.linearRampToValueAtTime(0, open + 0.012);
  // The throat, and the mouth.
  const uAt = dur < 3 ? Math.max(open + 0.13, open + (end - open) * 0.5) : end - 0.05;
  const mouths = [0, 1, 2].map(i => {
    const [F, a] = i ? part('bandpass', [0, 7, 8][i]) : part('lowpass', 5);
    const hz = s => Math.min(10000, Math.max(SAYS[s][i] * size, i ? 0 : f * 1.05)), wide = [1, 1.9, 1.2][i];
    a.setValueAtTime(i ? 0.006 : HUM, t0); a.setValueAtTime(i ? 0.006 : HUM, open); a.linearRampToValueAtTime(wide, open + 0.012);
    F.setValueAtTime(i ? hz('i') : Math.max(260 * size, f * 1.05), t0);
    if (!i) { F.setValueAtTime(Math.max(260 * size, f * 1.05), open); F.linearRampToValueAtTime(hz('i'), open + 0.02); }
    // "ee" for a moment, "ah" as long as it's held, then "ow".
    const eh = Math.min(0.075, (end - open) * 0.25), ah = open + eh + 0.07;
    F.setValueAtTime(hz('i'), open + Math.max(0.021, eh));
    F.exponentialRampToValueAtTime(hz('a'), ah);
    F.setValueAtTime(hz('a'), Math.max(ah, uAt));
    F.exponentialRampToValueAtTime(hz('u'), Math.max(ah, uAt) + 0.14);
    return { F, to: hz('u') };
  });
  const sway = ctx.createOscillator(), depth = ctx.createGain();
  sway.frequency.value = 5.2;
  depth.gain.setValueAtTime(0, t0); depth.gain.setTargetAtTime(14, open + 0.35, 0.25);
  sway.connect(depth); depth.connect(o.detune); depth.connect(h.detune);
  for (const x of [o, sway]) { x.start(t0); x.stop(end + release * 3); }
  h.start(t0); h.stop(keep ? end + release * 3 : open + 0.04);
  return finish({ out, oscs: [o, h], others: [sway], t0, end, release, letGo: at => {
    for (const { F, to } of mouths) { if (F.cancelAndHoldAtTime) F.cancelAndHoldAtTime(at); else F.cancelScheduledValues(at); F.setTargetAtTime(to, at, 0.04); }
  } });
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
