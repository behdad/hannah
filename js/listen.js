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
//
// Or a voice: sung, hummed, or sung to do re mi.  One note at a time,
// in whatever octave suits the voice: its pitch (YIN, below), held
// steady a moment, is that note in any octave; the same note again
// needs a break first (a breath, or the dip of a consonant: "do, do").
// A piano's note isn't taken for a voice's (one the piano's test above
// saw struck, as steady as a machine and dying away): the piano is
// held to its octave.

import { frequency } from './music.js';

const LOW = 28, HIGH = 103;        // the notes scored (E1 to G7)
const PARTIALS = 6;
const DEEP = 36;                   // C2: under it, a note's told from its neighbours by its higher partials
const RISE = 1.8;                  // a strike: its score this many times its lowest of late,
const JUMP = 1.4;                  // or this many times its lowest just before (STEP back)
const STEP = 0.03;                 // s  (struck again while it still rings)
const JUST = 0.12;                 // s: "just before"
const ARMED = 0.25;                // s: a strike, then its pitch heard within this
const ATTACK = 0.22;               // the spectrum's rise, of its whole, that's an attack (at least; and
                                   // well over its usual)
const SHORT = 2048, LONG = 8192;   // the two windows: strikes (43 ms), pitches (170 ms)
const BACK = 0.25;                 // s: "of late"
const HOLD = 0.18;                 // s: a voice's note held this long is sung
const FIRST = 0.3;                 // s: her first, setting her key, held this long
const SCOOP = 0.1;                 // s: its start, where a voice slides into it, not judged
const TUNE = 0.6;                  // semitones: how near her note must be to the song's, in her key
const STEADY = 0.036;              // semitones: a pitch that moves less than this is a string's, not a voice's
const VOICED = 0.2;                // YIN's threshold: under it, a pitch
const APART = 0.09;                // s: attacks nearer than this are one strike (for rhythm)
const KEPT = 6;                    // s: a voice's key kept this long without a note sung

// The pitch in a stretch of sound (YIN: de Cheveigné and Kawahara,
// 2002), for a voice: 75 to 1100 Hz, the sound made coarser first (to
// about 12 kHz: quicker, and a voice's pitch is low).  → { f, clarity },
// or null with none.
export function pitch(wave, sampleRate) {
  const D = Math.max(1, Math.round(sampleRate / 12000)), r = sampleRate / D, n = Math.floor(wave.length / D);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < D; j++) s += wave[i * D + j]; x[i] = s / D; }
  const lo = Math.floor(r / 1100), hi = Math.min(Math.floor(r / 75), (n >> 1) - 1), W = n - hi - 1;
  const d = new Float32Array(hi + 2);
  let sum = 0, best = -1;
  for (let t = 1; t <= hi + 1; t++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const v = x[i] - x[i + t]; s += v * v; }
    sum += s;
    d[t] = s * t / (sum || 1e-12);
  }
  for (let t = lo; t <= hi; t++) if (d[t] < VOICED) { while (t < hi && d[t + 1] < d[t]) t++; best = t; break; }
  if (best < 0) return null;
  const a = d[best - 1], b = d[best], c = d[best + 1], bend = a - 2 * b + c;
  const shift = bend > 0 ? Math.max(-1, Math.min(1, (a - c) / (2 * bend))) : 0;
  return { f: r / (best + shift), clarity: 1 - b };
}
const pc = m => ((Math.round(m) % 12) + 12) % 12;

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
    // (The lowest notes' first partials are all too close to a
    // neighbour's; their higher ones aren't.  A long string stretches
    // less.)
    let high = 0;
    if (m <= DEEP) for (let k = 7; k <= 14; k++) high += peak(k * f * Math.sqrt(1 + 0.0002 * k * k), 15) / Math.sqrt(k);
    notes.set(m, { s, p, high, sharp, own, tone, sub: peak(f / 2, 40) + peak(1.5 * f, 40) + peak(2.5 * f, 45) });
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
    out.set(m, { ...x, p, s, high: Math.max(0, x.high - (b?.high || 0)), sub: Math.max(0, x.sub - (b?.sub || 0)) });
  }
  return { notes: out, floor };
}

// Is note m sounding, by these scores (a moment's, or what's new since
// one)?  `also`: the notes to be played with it; an octave under it among
// them hides it (all its partials are that one's too), so isn't held
// against it.
export function sounds(m, { notes, floor }, also = new Set()) {
  const x = notes.get(m);
  if (!x) return false;
  const [, p1 = 0, p2 = 0, p3 = 0, p4 = 0] = x.p;
  // Loud enough: a low partial well above the noise.
  if (Math.max(p1, p2, p3) < floor * 8) return false;
  // A tone, not noise.
  if (x.tone < 6) return false;
  // Not a neighbour a semitone off (by the partials that tell them apart).
  const by = (y, ks) => ks.reduce((a, k) => a + (y?.p[k] || 0) / Math.sqrt(k), 0);
  const ks = x.sharp.length ? x.sharp : [PARTIALS], below = notes.get(m - 1), above = notes.get(m + 1);
  if (m < DEEP ? x.high < 1.15 * Math.max(below?.high || 0, above?.high || 0) : by(x, ks) < 1.3 * Math.max(by(below, ks), by(above, ks))) return false;
  // Not a lower note's overtone (the octave, twelfth, two octaves, …
  // below, sounding more, with its own fundamental: not a chord's notes
  // only looking like a lower one's overtones).
  for (const d of [12, 19, 24, 28, 31, 36]) {
    if (also.has(m - d)) continue;
    const y = notes.get(m - d);
    if (y && y.s > x.s && (y.p[1] || 0) > 0.1 * y.s) return false;
  }
  // Not the note a fifth below, sounding much more (its third, sixth, …
  // partials are our even ones; our odd ones would be missing).
  const [, , , , , p5 = 0, p6 = 0] = x.p, fifth = notes.get(m - 7);
  if (fifth && !also.has(m - 7) && fifth.s > 2.5 * x.s && p1 + p3 + p5 < 0.4 * (p2 + p4 + p6)) return false;
  // Its own: its first two partials there, not only higher ones (a
  // lower note's overtones would be).
  if (p1 + p2 < 0.25 * x.s) return false;
  // Not the octave below (its odd partials fall between ours).
  if (!also.has(m - 12) && x.sub > 0.45 * (p1 + p2 + p3)) return false;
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
    this.also = new Set();   // the other notes due with them (see sounds)
    this.level = 0;
    this.history = [];       // [{ t, scores }]
    this.heardAt = new Map();  // midi → when last heard (as hers)
    this.shownAt = new Map();  // midi → when last shown
    this.quiet = new Map();  // midi → audio time till which it's the app's own
    this.pianoAt = new Map();  // midi → when last heard, by the piano's test
    this.key = null;         // her voice's key (see sing)
    this.pianoOnly = false;  // no voices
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
    this.sing(now, Math.sqrt(e / this.wave.length));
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
      else if (a && now > (this.quiet.get(m) ?? -1) && !this.singing(m) && sounds(m, fresh(a.base), this.also)) {
        this.armed.delete(m); this.heardAt.set(m, now); this.pianoAt.set(m, now); this.onHear?.(m);
        // (A voice heard so, in tune: that's her key.)
        const at = this.voice?.at, d = at === undefined ? 9 : at - m - 12 * Math.round((at - m) / 12);
        if (Math.abs(d) < 0.5) { this.key = d; this.keyAt = now; }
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
      if (!a || x.s < 0.5 * top || (best && x.s <= best.s) || this.singing(m)) continue;
      if (sounds(m, fresh(a.base))) best = { m, s: x.s };
    }
    if (best) { this.showArmed.delete(best.m); this.shownAt.set(best.m, now); this.show(best.m, now); }
    if (this.onStrike) this.beat(best?.m, now);
  }

  // For rhythm (Catwalk): any note struck, and how long ago (its attack
  // is seen at once, and steadily; that it's a note, not a click or a
  // knock, a moment later); and let go, its sound falling fast, not
  // dying away.
  beat(m, now) {
    if (m !== undefined && this.attackAt - (this.struck?.at ?? -1) > APART) {
      this.struck = { m, at: this.attackAt, held: true };
      this.onStrike(m, now - this.attackAt);
      return;
    }
    const s = this.struck, was = this.history.find(h => h.t > now - 0.13);
    if (!s?.held || !was || was.t < s.at + 0.05) return;
    const own = h => h.sc.notes.get(s.m)?.own ?? 0;
    if (own(this.history.at(-1)) < 0.45 * own(was)) { s.held = false; this.onLetGo?.(); }
  }

  // Singing another note than m, as a voice: not m, then (a voice's
  // vibrato can look like a strike of its neighbour, to the piano's test).
  singing(m) { return !!this.voice?.sung && pc(this.voice.held) !== pc(m); }

  // A voice (see the top): each moment's pitch, followed while it stays
  // on a note (in any octave: a pitch found an octave out is the same
  // note); a note held HOLD is sung, once.
  sing(now, rms) {
    // (Quiet: the room's own sound, of late, a little raised; from low,
    // in case she's singing as it starts.)
    this.room = Math.min(rms, (this.room ?? 0.0005) * 1.003 + 1e-6);
    // (How loud of late: the last second and a half.)
    this.loud = (this.loud || []).filter(x => x.t > now - 1.5);
    this.loud.push({ t: now, rms });
    const p = rms > Math.max(0.002, 3 * this.room) ? pitch(this.wave, this.ctx.sampleRate) : null;
    let v = this.voice;
    if (!p) { if (v && ++v.gap >= 2) this.voice = null; return; }
    let m = 69 + 12 * Math.log2(p.f / 440);
    if (v) m += 12 * Math.round((v.at - m) / 12);
    // (Another note, or a dip and up again — a consonant, a breath — is
    // another; a note dying away isn't.  And once judged, a note moved
    // from, for a moment, not a vibrato's swing: gliding from one into
    // the next, legato.)
    if (v && rms < 0.35 * v.peak) v.low = Math.min(v.low ?? rms, rms);
    const dip = v?.low !== undefined && rms > 2 * v.low;
    if (v?.done) v.away = Math.abs(m - v.held) > 0.75 ? (v.away || 0) + 1 : 0;
    if (!v || dip || Math.abs(m - v.at) > 0.9 || v.away >= 4) {
      // (One that follows another without a break is a voice's only if
      // about as loud as of late: notes dying away, in a piano's ringing,
      // can seem to move from one to another.)
      const was = v && !dip ? Math.max(...this.loud.map(x => x.rms)) : 0;
      this.voice = v = { since: now, at: m, mids: [], levels: [], peak: 0, gap: 0, done: false, was };
    }
    v.gap = 0;
    v.at = 0.6 * v.at + 0.4 * m;
    v.peak = Math.max(v.peak, rms);
    v.mids.push(m); v.levels.push(rms);
    if (v.done || now - v.since < HOLD) return;
    // (Where it's held: all of it but its start, a vibrato's swings and
    // all.)
    const body = v.mids.slice(Math.min(Math.round(SCOOP / 0.015), v.mids.length - 4));
    const mid = body.reduce((a, b) => a + b) / body.length;
    v.held = mid;
    this.onJudge?.(mid, now);   // (for tests)
    // (The same as x: within three quarters of a semitone, in any octave.)
    const fold = x => x - 12 * Math.round(x / 12), same = x => Math.abs(fold(x - mid)) < 0.75;
    const near = map => [...map].some(([x, t]) => same(x) && t >= v.since - 0.15);
    // Heard already, as a piano's; or the app's own (in any octave).
    if (near(this.pianoAt) || [...this.quiet].some(([x, t]) => same(x) && now < t)) { v.done = true; return; }
    if (v.peak < 0.6 * v.was) { v.done = true; return; }
    // Like a piano's: steady (past its first moment), and loud from the
    // start or dying away (not always at once: a string's sound swells
    // and beats).  Seen struck, it's the piano's
    // (judged again as it goes on: a voice's vibrato can come late);
    // else held to its own pitch, not her key.
    const past = v.mids.slice(3), mean = past.reduce((a, b) => a + b) / past.length;
    const sd = Math.sqrt(past.reduce((a, b) => a + (b - mean) ** 2, 0) / past.length);
    const last = v.levels.slice(-3).reduce((a, b) => a + b) / Math.min(3, v.levels.length);
    if (now - (this.keyAt ?? -Infinity) > KEPT) this.key = null;
    const like = sd < STEADY && (last < 0.92 * v.peak || v.levels[1] > 0.74 * v.peak);
    if (like) this.string = { at: mid, peak: Math.max(v.peak, this.string?.t > now - 0.1 ? this.string.peak : 0), t: now };
    // (One still ringing, found again after a gap: the same, and quieter.)
    const s = this.string;
    if (!like && s && now - s.t < 4 && Math.abs(mid - s.at) < 0.5 && v.peak < 0.6 * s.peak) { v.done = true; return; }
    if (like && near(this.shownAt)) { if (now - v.since > 0.4) v.done = true; return; }
    // (Her first note, setting her key: in tune, as any; else only a
    // voice's — held a little longer, not dying away; judged again as it
    // goes on.)
    const tuned = [...this.expect].some(e => Math.abs(fold(mid - e)) <= 0.5);
    if (this.key === null && !like && !tuned && (now - v.since < FIRST || last < 0.9 * v.peak)) {
      if (now - v.since > 1.5) v.done = true;
      return;
    }
    v.done = true;
    if (like) {
      // (In its own octave: a piano's an octave off is a wrong note.  But
      // the lowest are under what YIN finds, and read an octave up.  And
      // just struck, not one ringing on.  Or the one an octave under it
      // that's due with it.)
      if ((this.attackAt ?? -1) < v.since - 0.15) { v.done = true; return; }
      for (const e of this.expect) if (Math.abs(mid - e) <= 0.5 || (e < 38 && Math.abs(mid - e - 12) <= 0.5)
        || [12, 24].some(d => this.also.has(e - d) && Math.abs(mid - e + d) <= 0.5)) {
        this.heardAt.set(e, now); this.armed.delete(e); this.onHear?.(e); this.onSound?.(e);
        return;
      }
      return;
    }
    if (this.pianoOnly) return;   // (a voice's first note may be any: no good for reading one)
    v.sung = true;
    this.singer = now;
    // In her own key: how far from the song's notes she sings, set by
    // her first note (any), then followed as she drifts; a note is the
    // one it waits for if it's that far from it (TUNE either way), in any
    // octave.  Not singing for a while, a new start; and the same note
    // sung twice, both not the one it waits for, is her key now (a first
    // note judged wrong, or a jump).
    let got = null, off = Infinity;
    for (const e of this.expect) {
      const d = fold(mid - e), o = this.key === null ? 0 : Math.abs(fold(d - this.key));
      if (o <= TUNE && o < off) { got = { e, d }; off = o; }
    }
    // (Gone on ahead: one of the next few notes, in her key, sung — the
    // song goes on from there.)
    if (!got && this.key !== null && this.ahead) {
      let best = null, o0 = Infinity;
      for (const e of this.ahead()) {
        const o = Math.abs(fold(fold(mid - e) - this.key));
        if (o <= TUNE && o < o0) { best = e; o0 = o; }
      }
      if (best !== null && this.onLeap?.(best)) {
        this.key += 0.5 * fold(fold(mid - best) - this.key);
        this.keyAt = now; this.missed = null;
        this.heardAt.set(best, now); this.onSound?.(best);
        return;
      }
    }
    const again = this.missed && this.missed.t > now - KEPT && this.missed.expect === [...this.expect].join() && Math.abs(fold(mid - this.missed.mid)) < 0.4;
    if (!got && again) {
      const e = [...this.expect][0];
      got = { e, d: fold(mid - e) };
      this.key = null;
    }
    this.missed = got ? null : { t: now, mid, expect: [...this.expect].join() };
    if (got) {
      this.key = this.key === null ? got.d : this.key + 0.5 * fold(got.d - this.key);
      this.keyAt = now;
      this.heardAt.set(got.e, now); this.armed.delete(got.e); this.onHear?.(got.e); this.onSound?.(got.e);
      return;
    }
    // (Not what it waits for: shown.)
    this.show(mid, now);
  }

  // A note heard, shown (onSound): while she sings, in her key and in
  // the octave of what it waits for (a man's voice is an octave or two
  // below the song); a piano's as it is.
  show(m, now) {
    if (now - (this.singer ?? -Infinity) > KEPT) { this.onSound?.(Math.round(m)); return; }
    let shown = Math.round(m - (this.key ?? 0));
    const ref = [...this.expect][0] ?? 60;
    while (shown - ref > 6) shown -= 12;
    while (ref - shown > 6) shown += 12;
    this.onSound?.(shown);
  }

}
