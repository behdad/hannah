// Listening: her real piano, heard through the microphone, so the song
// can wait for it as it waits for the keys on screen.  What the
// microphone hears is processed here, on the device, as it comes: never
// recorded, stored or sent anywhere.
//
// It doesn't work out what she played: the song knows which note comes
// next, so it only asks "did that note just sound?" — a much easier
// question.  Each moment, a spectrum (an AnalyserNode's); for each note,
// how much of the spectrum is its harmonics (a piano's, which run a
// little sharp up the series); a note is heard when that rises sharply
// (a new strike, not one still ringing), stands out from its neighbours
// a semitone either side, and isn't the octave below or above.

import { frequency } from './music.js';

const LOW = 28, HIGH = 103;        // the notes scored (E1 to G7)
const PARTIALS = 6;
const RISE = 1.8;                  // a strike: its score this many times its lowest of late,
const JUMP = 1.4;                  // or this many times its lowest just before (STEP back)
const STEP = 0.03;                 // s  (struck again while it still rings)
const JUST = 0.12;                 // s: "just before"
const ARMED = 0.25;                // s: a strike, then its pitch heard within this
const ATTACK = 0.22;               // the spectrum's rise, of its whole, that's an attack (at least; and
                                   // well over its usual)
const SHORT = 2048, LONG = 8192;   // the two windows: strikes (43 ms), pitches (170 ms)
const BACK = 0.25;                 // s: "of late"

// One moment's spectrum (magnitudes, linear, as many as the analyser's
// bins) → each note's score, and what's needed to judge it.
export function scores(mags, sampleRate, fftSize) {
  const hz = sampleRate / fftSize, n = mags.length;
  // The noise floor: the median magnitude between 60 Hz and 5 kHz.
  const lo = Math.max(1, Math.floor(60 / hz)), hi = Math.min(n - 1, Math.ceil(5000 / hz));
  const band = Array.from(mags.subarray(lo, hi)).sort((a, b) => a - b);
  const floor = band[band.length >> 1] || 1e-9;
  // The strongest bin near f (± cents, at least a bin either side).
  const peak = (f, cents) => {
    const a = Math.floor(f * 2 ** (-cents / 1200) / hz), b = Math.ceil(f * 2 ** (cents / 1200) / hz);
    let m = 0;
    for (let i = Math.max(1, Math.min(a, Math.round(f / hz) - 1)); i <= Math.min(n - 1, Math.max(b, Math.round(f / hz) + 1)); i++) if (mags[i] > m) m = mags[i];
    return m;
  };
  const notes = new Map();
  for (let m = LOW; m <= HIGH; m++) {
    const f = frequency(m), p = [];
    let s = 0;
    for (let k = 1; k <= PARTIALS; k++) {
      const fk = k * f * Math.sqrt(1 + 0.0004 * k * k);   // (strings stretch)
      if (fk > sampleRate / 2 - hz) break;
      p[k] = peak(fk, 35 + 3 * k);
      s += p[k] / Math.sqrt(k);
    }
    // (Told from a neighbour a semitone off only by the partials far
    // enough apart to be told apart, past a window's spread: a low note's
    // first few aren't.)
    const sharp = [];
    for (let k = 1; k <= PARTIALS; k++) if (k * f * 0.0595 > 4 * hz && p[k] !== undefined) sharp.push(k);
    // (Its own, for a strike: the partials at least two bins from a
    // semitone neighbour's, so a neighbour's attack isn't its; a low
    // note's highest, if none is.)
    let own = 0;
    for (let k = 1; k <= PARTIALS; k++) if (k * f * 0.0595 > 2 * hz && p[k] !== undefined) own += p[k] / Math.sqrt(k);
    if (!own) for (let k = PARTIALS; k >= 1 && !own; k--) own = (p[k] || 0) / Math.sqrt(k);
    // (How much its strongest low partial stands out from the spectrum
    // about it: a tone's partial is a sharp peak, noise isn't.)
    let k0 = 1;
    for (let k = 2; k <= 3; k++) if ((p[k] || 0) > (p[k0] || 0)) k0 = k;
    const c = Math.round(k0 * f / hz), around = [];
    for (let i = c - 12; i <= c + 12; i++) if (i > 0 && i < n && Math.abs(i - c) > 3) around.push(mags[i]);
    around.sort((a, b) => a - b);
    const tone = (p[k0] || 0) / (around[around.length >> 1] || 1e-9);
    notes.set(m, { s, p, sharp, own, tone, sub: peak(f / 2, 40) + peak(1.5 * f, 40) + peak(2.5 * f, 45) });
  }
  return { notes, floor };
}

// What's new since `base` (an earlier moment's scores): each partial's
// rise, none for one ringing on or fading (a note held from before
// counts for nothing, and a new one is judged by itself).
export function since({ notes, floor }, base) {
  const out = new Map();
  for (const [m, x] of notes) {
    const b = base.notes.get(m), p = x.p.map((v, k) => Math.max(0, v - (b?.p[k] || 0)));
    let s = 0;
    for (let k = 1; k < p.length; k++) if (p[k] !== undefined) s += p[k] / Math.sqrt(k);
    out.set(m, { ...x, p, s, sub: Math.max(0, x.sub - (b?.sub || 0)) });
  }
  return { notes: out, floor };
}

// Is note m sounding, by these scores (a moment's, or what's new since
// one)?
export function sounds(m, { notes, floor }) {
  const x = notes.get(m);
  if (!x) return false;
  const [, p1 = 0, p2 = 0, p3 = 0, p4 = 0] = x.p;
  // Loud enough: a low partial well above the noise.
  if (Math.max(p1, p2, p3) < floor * 8) return false;
  // A tone, not noise.
  if (x.tone < 6) return false;
  // Not a neighbour a semitone off (by the partials that tell them apart).
  const by = (y, ks) => ks.reduce((a, k) => a + (y?.p[k] || 0) / Math.sqrt(k), 0);
  const ks = x.sharp.length ? x.sharp : [PARTIALS];
  if (by(x, ks) < 1.3 * Math.max(by(notes.get(m - 1), ks), by(notes.get(m + 1), ks))) return false;
  // Not a lower note's overtone (the octave, twelfth, two octaves, …
  // below, sounding more, with its own fundamental: not a chord's notes
  // only looking like a lower one's overtones).
  for (const d of [12, 19, 24, 28, 31, 36]) {
    const y = notes.get(m - d);
    if (y && y.s > x.s && (y.p[1] || 0) > 0.1 * y.s) return false;
  }
  // Its own: its first two partials there, not only higher ones (a
  // lower note's overtones would be).
  if (p1 + p2 < 0.25 * x.s) return false;
  // Not the octave below (its odd partials fall between ours).
  if (x.sub > 0.45 * (p1 + p2 + p3)) return false;
  // Not the octave above (all its partials are our even ones).
  if (p1 + p3 < 0.2 * (p2 + p4)) return false;
  return true;
}

// The listener: fed by an audio node (the microphone, or a test's
// tones), it calls onHear(midi) for a note of `expect` newly struck,
// and onSound(midi) for any it hears (what it heard, to show).  Two
// windows on the sound: a short one sees a strike (its partials rising
// sharply), then a long one, fine enough to tell a semitone, says
// whether it's that note.
export class Listener {
  constructor(ctx) {
    this.ctx = ctx;
    this.expect = new Set();
    this.level = 0;
    this.history = [];       // [{ t, scores }]
    this.heardAt = new Map();  // midi → when last heard (as hers)
    this.shownAt = new Map();  // midi → when last shown
    this.quiet = new Map();  // midi → audio time till which it's the app's own
  }

  // The microphone, asked for as it is (no echo cancelling, noise
  // suppression or gain control: they spoil a piano's sound).  Rejected
  // when it isn't allowed.
  async start() {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.attach(this.ctx.createMediaStreamSource(this.stream));
  }
  // (Never to the speakers: only to the analyser.)
  attach(node) {
    this.detach();
    this.node = node;
    const analyser = size => {
      const a = this.ctx.createAnalyser();
      a.fftSize = size;
      a.smoothingTimeConstant = 0;
      node.connect(a);
      return { a, db: new Float32Array(a.frequencyBinCount), mags: new Float32Array(a.frequencyBinCount) };
    };
    this.short = analyser(SHORT);
    this.an = this.long = analyser(LONG);
    this.wave = new Float32Array(SHORT);
    this.history = [];
    this.armed = new Map();  // midi → till when a strike of it waits for its pitch
    this.showArmed = new Map();
    this.timer = setInterval(() => this.frame(), 15);
  }
  detach() {
    clearInterval(this.timer);
    try { this.node?.disconnect(); } catch {}
    this.node = this.an = this.short = this.long = null;
  }
  stop() {
    this.detach();
    for (const t of this.stream?.getTracks() || []) t.stop();
    this.stream = null;
    this.level = 0;
  }
  get on() { return !!this.an; }
  // A note the app itself sounds (a key tapped here): not heard as hers
  // for a moment.
  hush(midi, seconds = 0.5) { this.quiet.set(midi, this.ctx.currentTime + seconds); }

  frame() {
    if (!this.an) return;
    const now = this.ctx.currentTime;
    if (this.want) this.expect = this.want();
    this.short.a.getFloatTimeDomainData(this.wave);
    let e = 0;
    for (const v of this.wave) e += v * v;
    this.level = Math.min(1, Math.sqrt(e / this.wave.length) * 8);
    const spectrum = ({ a, db, mags }) => {
      a.getFloatFrequencyData(db);
      for (let i = 0; i < db.length; i++) mags[i] = 10 ** (db[i] / 20);
      return scores(mags, this.ctx.sampleRate, a.fftSize);
    };
    const quick = spectrum(this.short), sc = spectrum(this.long);
    // An attack: the short window's spectrum, against the last, risen
    // all over (a hammer; two notes beating don't).
    const mags = this.short.mags, prev = this.prevMags || mags;
    let up = 0, all = 0;
    for (let i = 1; i < mags.length; i++) { up += Math.max(0, mags[i] - prev[i]); all += mags[i]; }
    this.prevMags = Float32Array.from(mags);
    const flux = up / (all + 1e-9);
    // (Against how much it moves of late: noise moves a lot, notes
    // ringing a little.)
    this.fluxes = (this.fluxes || []).concat(flux).slice(-20);
    const usual = [...this.fluxes].sort((a, b) => a - b)[this.fluxes.length >> 1];
    if (flux > Math.max(ATTACK, 1.8 * usual)) this.attackAt = now;
    this.flux = flux;
    this.history.push({ t: now, sc: quick, long: sc });
    while (this.history.length && this.history[0].t < now - BACK) this.history.shift();
    // (The long window as it was before the last attack: what was
    // sounding already.)
    const before = () => {
      let b = this.history[0];
      for (const h of this.history) if (h.t < (this.attackAt ?? now) - 0.01) b = h;
      return b.long;
    };
    // (What's new since a moment: once a frame for each, however many
    // notes it armed.)
    const news = new Map();
    const fresh = base => { if (!news.has(base)) news.set(base, since(sc, base)); return news.get(base); };
    // Risen: its score now, against its lowest of late, since it was last
    // heard (a note still ringing isn't struck again).
    // (In the short window, and loud there: a low partial well above
    // its noise, not a flicker in the quiet.)
    const risen = (m, since) => {
      if (now - (this.attackAt ?? -1) > JUST) return false;
      const x = quick.notes.get(m);
      if (!x || Math.max(x.p[1] || 0, x.p[2] || 0, x.p[3] || 0) < quick.floor * 6) return false;
      let low = Infinity, before = Infinity;
      for (const h of this.history) {
        if (h.t <= since) continue;
        const v = h.sc.notes.get(m)?.own ?? Infinity;
        low = Math.min(low, v);
        if (h.t >= now - JUST && h.t <= now - STEP) before = Math.min(before, v);
      }
      return x.own >= RISE * low || x.own >= JUMP * before;
    };
    // A strike (in the short window, since its last was heard and the
    // window had filled with it) arms a note; armed, its pitch heard in
    // the long window makes it heard.
    const win = SHORT / this.ctx.sampleRate;
    for (const m of this.expect) {
      const at = this.heardAt.get(m) ?? -1;
      if (now - at > win + STEP && risen(m, at + win) && !this.armed.has(m)) this.armed.set(m, { till: now + ARMED, base: before() });
      const a = this.armed.get(m);
      if (a && a.till < now) this.armed.delete(m);
      else if (a && now > (this.quiet.get(m) ?? -1) && sounds(m, fresh(a.base))) {
        this.armed.delete(m); this.heardAt.set(m, now); this.onHear?.(m);
      }
    }
    // What it hears (any note), for the readout: the strongest newly
    // struck, armed and heard the same way.
    let best = null, top = 0;
    for (const x of sc.notes.values()) top = Math.max(top, x.s);
    for (const [m, x] of sc.notes) {
      const at = this.shownAt.get(m) ?? -1;
      if (now - at > win + STEP && risen(m, at + win) && !this.showArmed.has(m)) this.showArmed.set(m, { till: now + ARMED, base: before() });
      const a = this.showArmed.get(m);
      if (a && a.till < now) { this.showArmed.delete(m); continue; }
      if (!a || x.s < 0.5 * top || (best && x.s <= best.s)) continue;
      if (sounds(m, fresh(a.base))) best = { m, s: x.s };
    }
    if (best) { this.showArmed.delete(best.m); this.shownAt.set(best.m, now); this.onSound?.(best.m); }
  }
}
