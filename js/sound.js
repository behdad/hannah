// A piano-like sound, made on the device with Web Audio (no recordings to
// download): a few harmonics, a quick strike and a decay that is faster
// for higher notes, slightly detuned pairs for the warmth of a string
// choir, through a gentle low-pass filter that closes as the note fades.
// Low notes have many more overtones than high ones, as a piano's do, and
// a note struck softer is duller, harder brighter.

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

const HARMONICS = [1, 0.42, 0.22, 0.12, 0.06, 0.04];
// What they are by C2, from middle C down more and more: a low string's
// sound is mostly its overtones, and a tablet's small speaker plays little else.
const LOW = [0.65, 0.52, 0.4, 0.3, 0.22, 0.18];
// How much more than the note itself each changes with how hard it's
// struck (as a power of it), as measured on a real piano.
const TOUCH = [0, 0.4, 0.5, 0.9, 1, 1], TOUCH_HIGH = 1.2;
// The overtones above those, up to the 40th, in three waves (an oscillator
// each, not 34), each a little sharper than the last, as a string's are:
// exactly in tune, they'd buzz like an organ's.
const HIGHER = [[7, 11, 7], [12, 18, 20], [19, 40, 60]];   // from, to, cents sharp
let waves;
const higher = () => waves ||= HIGHER.map(([from, to]) => {
  const re = new Float32Array(to + 1), im = new Float32Array(to + 1);
  for (let k = from; k <= to; k++) {
    // (Each starts almost with the note, the higher a little later: apart
    // at random, a low note's strike would come late in its first swing,
    // which is heard as lag; all at once, it would be a click.)
    const a = 0.15 * (7 / k) ** 1.5, ph = 0.4 * k + 0.012 * k * k;
    re[k] = -a * Math.sin(ph); im[k] = a * Math.cos(ph);
  }
  return ctx.createPeriodicWave(re, im, { disableNormalization: true });
});

// One note: from `when` (audio clock, seconds) for `dur` seconds.
// Returns a function that stops it early.
export function playNote(midi, when = 0, dur = 0.5, velocity = 0.8) {
  if (!ctx) return () => {};
  const t0 = Math.max(when, ctx.currentTime);
  const f = frequency(midi);
  // Low notes ring longer, as on a piano.
  const decay = Math.max(0.6, 3.2 - (midi - 40) * 0.05);
  const end = t0 + dur;
  const low = Math.max(0, Math.min(1, (60 - midi) / 24));   // 0 from middle C up, 1 from C2 down
  const hard = velocity / 0.8;                              // 1: the app's own notes, and a key tapped
  const release = 0.12;   // let go: down 40 dB within about 0.2 s, so notes don't smear

  const out = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  const open = hard ** 0.7;
  filter.frequency.setValueAtTime(Math.min(12000, (low ? Math.max(f * 9, 2300) : f * 9) * open), t0);
  filter.frequency.exponentialRampToValueAtTime(Math.min(8000, (low ? Math.max(f * 3, 750) : f * 3) * open), t0 + decay);
  filter.Q.value = 0.3;
  filter.connect(out).connect(master);

  const g = out.gain;
  const peak = 0.22 * velocity;
  // (A low note's faster, else its first swing, the loudest, is lost in it,
  // and it's heard a whole swing late: 30 ms at the bottom.)
  const strike = 0.006 - 0.0045 * low;
  // Strike, quick drop, long decay: only as far as the note lasts, then
  // the release from where it got to.  (A ramp scheduled past `end` would
  // override the release, and the note would ring on into the next.)
  const env = [[t0, 0.0001], [t0 + strike, peak], [t0 + 0.12, peak * 0.45], [t0 + decay, peak * 0.02]];
  g.setValueAtTime(0.0001, t0);
  for (let i = 1; i < env.length; i++) {
    const [ta, va] = env[i - 1], [tb, vb] = env[i];
    if (tb < end) { g.exponentialRampToValueAtTime(vb, tb); continue; }
    if (end > ta) g.exponentialRampToValueAtTime(va * (vb / va) ** ((end - ta) / (tb - ta)), end);
    break;
  }
  g.setTargetAtTime(0.0001, end, release / 3);

  const oscs = [];
  const add = (hz, cents, amp, wave) => {
    const o = ctx.createOscillator();
    if (wave) o.setPeriodicWave(wave);   // (else a sine)
    o.frequency.value = hz;
    o.detune.value = cents;
    const og = ctx.createGain();
    og.gain.value = amp;
    o.connect(og).connect(filter);
    o.start(t0);
    o.stop(end + release * 3);
    oscs.push(o);
  };
  HARMONICS.forEach((h, i) => {
    const hf = f * (i + 1), amp = h * (LOW[i] / h) ** low * hard ** TOUCH[i];
    if (hf > 14000) return;
    // (Piano strings are a touch sharp up the series.)
    if (i) add(hf, i * 0.8, amp);
    else { add(hf, -3, amp / 2); add(hf, 3, amp / 2); }
  });
  // The higher ones: a low note's, and the edge of any note struck hard.
  const deep = low ** 1.5 * hard ** TOUCH_HIGH, edge = 0.7 * Math.max(0, hard ** 2 - 1);
  HIGHER.forEach(([from, , cents], i) => {
    const amp = deep + (i ? 0 : edge);
    if (amp > 0.01 && f * from < 14000) add(f, cents, amp, higher()[i]);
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
