// Playing a song: the clock (in beats, at the chosen tempo), the sound when
// the app plays, and telling the views where the song is.  The clock runs
// on the audio clock when there is one, so the sound and the pictures
// agree; else on performance.now().

import { unlock, audioContext, playNote, playClick } from './sound.js';

const LEAD_IN = 3; // clicks before the first note, counted down 3 2 1 (app.js)
const STALL = 0.6;  // s with neither frames nor the timer: the song waits instead of jumping ahead
const PUMP = 0.1e3; // ms between the timer's turns (for a hidden page)
const AHEAD = 0.3;  // s of sound scheduled ahead: more than the timer's turn
const LATE = 0.06;  // s: a note this late isn't sounded
const EARLY = 1;    // beats: a note of hers struck this early counts (not before)

export class Player {
  constructor({ onBeat, onNoteOn, onNoteOff, onEnd, onRound }) {
    Object.assign(this, { onBeat, onNoteOn, onNoteOff, onEnd, onRound });
    this.playing = false;
    this.sound = true;
    this.speed = 1;
    this.beat = 0;
    this.beatOn = false;        // the practice beat: a click on each beat, sound or no sound
    this.clickStops = new Map(); // click → stop it
    this.stops = new Map();     // note → stop its sound
    this.on = new Set();        // notes sounding (for the keys and cats)
    this.tick = this.tick.bind(this);
  }

  setSong(song) {
    this.pause();
    this.song = song;
    this.loop = null;
    this.clicks = beatsOf(song);
    this.setWait(this.waitFor);
    this.reset();
  }

  // A few measures again and again: `loop` { from, to }, in beats (null:
  // the whole song).  While there's one, playing is always inside it:
  // Play anywhere else starts it, and at its end it's from its start
  // again, in time, each round after a count-in (a measure, or two of
  // one-beat measures), for her hands to get back.  Paused, she can still
  // look anywhere in the song.
  setLoop(loop) {
    const was = this.playing;
    this.pause();
    this.loop = loop && { ...loop };
    this.clicks = beatsOf(this.song);
    if (loop) {
      const { from, to } = loop, pulse = pulseOf(this.song), bar = this.song.beatsPerBar;
      this.loop.lead = bar / pulse < 2 ? 2 * bar : bar;
      const lead = [];
      for (let t = from - pulse; t >= from - this.loop.lead - 1e-9; t -= pulse) lead.unshift({ t, accent: false });
      this.clicks = [...lead, ...this.clicks.filter(c => c.t >= from - 1e-6 && c.t < to - 1e-6)];
      if (this.beat < from || this.beat >= to - 1e-6) this.beat = from;
    }
    this.setWait(this.waitFor);
    this.hold();
    this.onBeat?.(this.beat);
    if (was) this.play();
  }
  // A note the loop plays (without one, every note).
  inLoop(n) { return !this.loop || (n.t >= this.loop.from - 1e-6 && n.t < this.loop.to - 1e-6); }
  // The first note at `beat` or after that's to play.
  firstNote(beat) {
    const i = this.song.notes.findIndex(n => n.t >= beat - 1e-6 && this.inLoop(n));
    return i < 0 ? this.song.notes.length : i;
  }
  // The beats counted in still to come (0: none): the song's own lead-in,
  // or the loop's.  Each just on its click.
  countIn() {
    if (!this.playing) return 0;
    if (!this.loop) return this.beat >= 0 ? 0 : 1 + this.clicks.filter(c => c.t < -1e-9 && c.t > this.beat + 1e-9).length;
    return Math.max(0, Math.ceil((this.loop.from - this.beat) / pulseOf(this.song) - 1e-9));
  }
  // Where the song is to be shown: counting a loop in, just before its start.
  shownAt(beat) { return this.loop && this.playing ? Math.max(beat, this.loop.from - 1e-3) : beat; }

  // Wait mode: `waitFor(note)` says which notes are hers; the song waits
  // at each (a chord: all its keys) till she has struck them, then plays
  // on at the tempo.  Null: no waiting.  Its gates: her notes by their
  // beat, each with the keys still needed.
  setWait(waitFor) {
    this.waitFor = waitFor;
    this.gates = [];
    if (waitFor && this.song) {
      for (const n of this.song.notes) {
        if (!waitFor(n) || !this.inLoop(n)) continue;
        const g = this.gates[this.gates.length - 1];
        if (g && Math.abs(g.t - n.t) < 1e-6) g.notes.push(n); else this.gates.push({ t: n.t, notes: [n] });
      }
    }
    this.regate(this.beat);
  }
  // From `beat` on, every gate waiting again.
  regate(beat) {
    for (const g of this.gates) g.need = new Set(g.notes.map(n => n.midi));
    this.gate = this.gates.findIndex(g => g.t >= beat - 1e-6);
    if (this.gate < 0) this.gate = this.gates.length;
  }
  // The beat the song waits at next (Infinity: none).
  get stop() { return this.gates?.[this.gate]?.t ?? Infinity; }
  // Waiting now: the keys she has still to strike (else null).
  pending() {
    const g = this.gates?.[this.gate];
    return this.playing && g && this.beat >= g.t - 1e-6 ? g.need : null;
  }
  // The notes the song waits for next, still to strike, once near
  // enough to count (else none).
  upcoming() {
    const g = this.gates?.[this.gate];
    return this.playing && g && this.beat >= g.t - EARLY ? g.notes.filter(n => g.need.has(n.midi)) : [];
  }
  // She struck a key: true if the song was waiting for it (or soon would
  // be).  Her last key of a gate lets the song go on, from now.  `any`:
  // one key of it is enough (heard, not tapped: a chord's every note is
  // more than a microphone can be sure of).
  strike(midi, any = false) {
    const g = this.gates?.[this.gate];
    if (!this.playing || !g || !g.need.has(midi) || this.beat < g.t - EARLY) return false;
    if (any) g.need.clear(); else g.need.delete(midi);
    if (!g.need.size) {
      const held = this.beat >= g.t - 1e-6;
      this.gate++;
      if (held && this.t0 !== undefined) { this.t0 = this.lastT = this.now(); this.b0 = this.beat = g.t; }
    }
    return true;
  }

  // The notes of the `n` gates after the one it waits at (a voice that
  // has gone on ahead: see leap).
  ahead(n = 2) {
    if (!this.playing) return [];
    return (this.gates || []).slice(this.gate + 1, this.gate + 1 + n).flatMap(g => g.notes);
  }
  // A note of one of those, heard: the song goes on from there, the
  // gates before it let go (the notes she went past).  True if it did.
  leap(midi, n = 2) {
    if (!this.playing || this.t0 === undefined) return false;
    for (let j = this.gate + 1; j <= this.gate + n && j < this.gates.length; j++) {
      const g = this.gates[j];
      if (!g.notes.some(x => x.midi === midi)) continue;
      for (let k = this.gate; k <= j; k++) this.gates[k].need.clear();
      this.gate = j + 1;
      this.stopSound();
      this.allOff();
      this.beat = g.t;
      this.anchor();
      this.scheduled = this.song.notes.findIndex(x => x.t >= g.t - 1e-6);
      if (this.scheduled < 0) this.scheduled = this.song.notes.length;
      this.clicked = this.firstClick(g.t - 1e-6);
      this.onBeat?.(g.t);
      return true;
    }
    return false;
  }

  get bpm() { return this.song.tempo * this.speed; }
  // The clock: the audio clock if it was running when the beat was last
  // anchored, else performance.now() (kept till the next anchor, so the
  // beat never jumps between the two).
  now() { return this.useAudio ? steady(audioContext(), this.frame) : performance.now() / 1000; }
  // An audio-clock time for a beat, whichever clock the beat runs on.
  audioTimeOf(beat) { return this.useAudio ? this.timeOf(beat) : audioContext().currentTime + this.timeOf(beat) - this.now(); }
  leadIn() { return this.song ? leadOf(this.song) : -LEAD_IN; }

  reset() {
    this.allOff();
    this.beat = this.leadIn();
    this.regate?.(this.beat);
    this.scheduled = 0;          // notes before this index are scheduled
    this.clicked = 0;            // clicks, the same
    this.onBeat?.(this.beat);
  }

  async play() {
    if (!this.song || this.playing) return;
    const ctx = unlock();
    this.playing = true;
    // Wait (a little) for the audio to start, to run on its clock.
    if (ctx && ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 400))]);
    if (!this.playing) return;
    if (this.loop) {
      const { from, to, lead } = this.loop;
      if (this.beat <= from + 1e-6 || this.beat >= to - 1e-6) { this.allOff(); this.beat = from - lead; this.regate(from); }
    } else if (this.beat >= this.song.length) this.reset();
    this.anchor();
    this.scheduled = this.firstNote(this.beat);
    this.clicked = this.firstClick(this.beat - 1e-6);
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.tick);
    // Frames stop while the page is hidden; a timer keeps the sound going
    // (a page playing sound keeps its timers running).  Not while frames
    // come: a turn between two would put the clock ahead of the next.
    clearInterval(this.pump);
    this.pump = setInterval(() => { if (this.playing && performance.now() - (this.framed ?? 0) > PUMP) this.advance(); }, PUMP);
  }

  pause() {
    if (!this.playing) return;
    if (this.t0 !== undefined) this.beat = Math.min(this.beatAt(this.now()), this.stop);
    // (Counting a loop in: at its start, its first notes lit.)
    if (this.loop) this.beat = Math.max(this.beat, this.loop.from);
    this.playing = false;
    this.t0 = undefined;
    cancelAnimationFrame(this.raf);
    clearInterval(this.pump);
    this.stopSound();
    this.hold();
  }

  // Paused (or moved to while paused): the notes at the beat stay lit,
  // keys, fingers and cats, to see how they're played; only their sound
  // stops.  (Between notes, nothing.)
  hold() {
    if (!this.song) return;
    const beat = this.beat, notes = this.song.notes, now = new Set();
    for (let i = this.firstNear(beat); i < notes.length && notes[i].t <= beat; i++) if (beat < notes[i].t + notes[i].dur) now.add(notes[i]);
    for (const n of this.on) if (!now.has(n)) { this.on.delete(n); this.onNoteOff?.(n); }
    for (const n of now) if (!this.on.has(n)) { this.on.add(n); this.onNoteOn?.(n); }
  }

  stopSound() {
    for (const stop of this.stops.values()) stop();
    this.stops.clear();
    for (const stop of this.clickStops.values()) stop();
    this.clickStops.clear();
    this.nextRound?.();
    this.nextRound = null;
  }
  firstClick(beat) {
    const i = this.clicks.findIndex(c => c.t > beat);
    return i < 0 ? this.clicks.length : i;
  }

  setBeat(on) {
    this.beatOn = on;
    if (this.playing) this.reschedule();
  }

  // From now, the beat moves at the tempo from where it is.
  anchor() {
    const ctx = audioContext();
    this.useAudio = !!ctx && ctx.state === 'running';
    this.t0 = this.lastT = this.now(); this.b0 = this.beat;
  }
  beatAt(t) { return this.b0 + (t - this.t0) * this.bpm / 60; }
  timeOf(beat) { return this.t0 + (beat - this.b0) * 60 / this.bpm; }

  setSpeed(speed) {
    if (this.playing && this.t0 !== undefined) { this.beat = Math.min(this.beatAt(this.now()), this.stop); this.speed = speed; this.anchor(); this.reschedule(); }
    else this.speed = speed;
  }

  setSound(on) {
    this.sound = on;
    if (this.playing) this.reschedule();
  }
  // What sounds has changed (soundFor): what's ahead scheduled again.
  resound() {
    if (this.playing) this.reschedule();
  }

  seek(beat) {
    const was = this.playing;
    this.pause();
    this.beat = beat;
    this.regate(beat);
    this.hold();
    this.onBeat?.(beat);
    if (was) this.play();
  }

  reschedule() {
    // Sounds scheduled at the old tempo: stopped, and scheduled again.
    for (const [n, stop] of this.stops) if (n.t > this.beat) { stop(); this.stops.delete(n); }
    // (At a note she's to play, what's there hasn't sounded yet: it's ahead too.)
    const stop = this.stop;
    this.scheduled = this.song.notes.findIndex(n => (n.t > this.beat || n.t >= stop) && this.inLoop(n));
    if (this.scheduled < 0) this.scheduled = this.song.notes.length;
    for (const [c, stop] of this.clickStops) if (c.t > this.beat) { stop(); this.clickStops.delete(c); }
    this.clicked = this.firstClick(Math.min(this.beat, stop - 1e-6));
    this.nextRound?.();
    this.nextRound = null;
  }

  // The loop's end: from its count-in again, with no beat lost.
  again() {
    const { from, to, lead } = this.loop;
    // (Its first click, already on its way: kept.)
    const click = this.nextRound;
    this.nextRound = null;
    this.allOff();
    const over = Math.min(this.beat - to, 0.5);
    this.beat = from - lead + over;
    this.t0 = this.lastT; this.b0 = this.beat;
    this.regate(from);
    this.scheduled = this.firstNote(from);
    this.clicked = click ? 1 : 0;
    if (click) this.clickStops.set(this.clicks[0], click);
    this.onRound?.(lead * 60 / this.bpm);   // (the seconds till it starts)
  }

  allOff() {
    this.stopSound();
    for (const n of this.on) this.onNoteOff?.(n);
    this.on.clear();
  }

  // The clock moves on, and the sound is scheduled ahead: from every frame
  // and from the timer (which runs on while the page is hidden). False at
  // the end of the song.
  advance() {
    const t = this.now();
    // Neither frames nor the timer for a while (the page was frozen, or a
    // silent song in a hidden page, whose timers the browser slows down):
    // carry on from where the song was, not from where the clock got to,
    // which would sound every note in between at once.
    if (t - this.lastT > STALL) { this.t0 = t; this.b0 = this.beat; }
    this.lastT = t;
    // (Waiting at a note of hers: the clock held there.  Nothing at or
    // after it is scheduled yet: the app's notes with hers sound when
    // she strikes it.)
    const stop = this.stop;
    let beat = this.beatAt(t);
    if (beat > stop) { beat = stop; this.t0 = t; this.b0 = stop; }
    this.beat = beat;
    const loop = this.loop;
    if (loop && beat >= loop.to - 1e-9) { this.again(); beat = this.beat; }
    const notes = this.song.notes;
    const ahead = Math.min(beat + AHEAD * this.bpm / 60, this.stop);
    // (The next round's first click falls just at this one's end: sent
    // ahead too, to be in time.)
    if (loop && this.beatOn && !this.nextRound && ahead >= loop.to && audioContext()) this.nextRound = playClick(this.audioTimeOf(loop.to), false, this.softClicks?.());
    while (this.scheduled < notes.length && notes[this.scheduled].t < ahead && (!loop || notes[this.scheduled].t < loop.to - 1e-6)) {
      const n = notes[this.scheduled++];
      // (A note already late is left out, never sounded all at once with others.)
      if ((this.soundFor ? this.soundFor(n) : this.sound) && audioContext() && this.audioTimeOf(n.t) > audioContext().currentTime - LATE) {
        const dur = n.dur * 60 / this.bpm * 0.96;
        this.stops.set(n, playNote(n.midi, this.audioTimeOf(n.t), dur));
      }
    }
    const clicks = this.clicks;
    while (this.clicked < clicks.length && clicks[this.clicked].t < ahead) {
      const c = clicks[this.clicked++];
      if (this.beatOn && audioContext() && this.audioTimeOf(c.t) > audioContext().currentTime - LATE) {
        this.clickStops.set(c, playClick(this.audioTimeOf(c.t), c.accent, this.softClicks?.()));
      }
    }
    for (const c of this.clickStops.keys()) if (beat > c.t + 0.5) this.clickStops.delete(c);
    for (const [n, stop] of this.stops) if (beat >= n.t + n.dur) this.stops.delete(n);
    if (!loop && beat >= this.song.length + 0.5) {
      this.playing = false;
      cancelAnimationFrame(this.raf);
      clearInterval(this.pump);
      this.allOff();
      this.beat = this.song.length;
      this.onBeat?.(this.beat);
      this.onEnd?.();
      return false;
    }
    return true;
  }

  // A frame: the clock, then the keys and cats and the views.
  tick(time) {
    this.frame = this.framed = time;
    const on = this.playing && this.advance();
    this.frame = undefined;
    if (!on) return;
    const beat = this.beat, notes = this.song.notes;
    for (const n of this.on) {
      if (beat >= n.t + n.dur || beat < n.t) { this.on.delete(n); this.onNoteOff?.(n); }
    }
    for (let i = this.firstNear(beat); i < notes.length && notes[i].t <= beat; i++) {
      const n = notes[i];
      if (beat < n.t + n.dur && !this.on.has(n) && this.inLoop(n)) { this.on.add(n); this.onNoteOn?.(n); }
    }
    this.onBeat?.(beat);
    this.raf = requestAnimationFrame(this.tick);
  }

  // The first note that might still sound at `beat` (notes are short: a
  // look back of 8 bars is plenty).
  firstNear(beat) {
    const notes = this.song.notes, from = beat - 8 * this.song.beatsPerBar;
    let lo = 0, hi = notes.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (notes[mid].t < from) lo = mid + 1; else hi = mid; }
    return lo;
  }
}

// The audio clock, evenly.  Its own time moves in steps (a block of sound
// at a time: 10 ms, more on a phone), so what follows it frame by frame
// would jerk along; so performance.now(), kept to it by a small correction
// each time.  Far from it (at the start, or the sound held up), it's the
// audio clock's own again; never backwards.  `frame`: the time of the frame
// being drawn (ms), if one is: even, though its work may start late.
let off = 0, last = 0, of = null;
export function steady(ctx, frame) {
  const p = performance.now() / 1000, t = ctx.currentTime, d = t - (p + off);
  if (ctx !== of) { of = ctx; last = 0; off = t - p; } else if (Math.abs(d) > 0.1) off = t - p; else off += d * 0.02;
  return last = Math.max(last, (frame === undefined ? p : Math.min(p, frame / 1000)) + off);
}

// The beat as it's felt, in quarter notes: in 6/8 and 12/8 a dotted
// quarter (3/8 has three beats, each an eighth).
const pulseOf = ({ time: [n, d] }) => d === 8 && n % 3 === 0 && n > 3 ? 1.5 : d === 2 ? 2 : 4 / d;

// What the count-in counts (a song's, not a loop's: that's a measure, in
// its beats), in quarter notes: the beat, or its parts if
// it's longer than a second (at the song's own tempo): a slow 6/8 is counted
// in eighths, or 3 2 1 would take over three seconds.
function countOf(song) {
  const pulse = pulseOf(song);
  return pulse * 60 / song.tempo <= 1 ? pulse : pulse === 1.5 ? 0.5 : pulse / 2;
}

// Where the count-in starts, in beats: LEAD_IN clicks before the first
// note, on the first of them.  (With a pickup, the last may be less than a
// whole beat before it: the first bar's beat is where the clicks go to.)
function leadOf(song) {
  const [n, d] = song.time, count = countOf(song), first = song.bars[0]?.len;
  let t = first < n * 4 / d - 1e-9 ? first : 0;
  while (t > -1e-9) t -= count;
  return t - (LEAD_IN - 1) * count;
}

// The practice beat's clicks, in beats (quarter notes): on each beat of
// each bar, the first louder; the beat as it's felt, a dotted quarter in
// 6/8 and 12/8, a half in 2/2.  A short first bar (a pickup) clicks
// as the end of a bar.  The count-in (LEAD_IN) clicks too, on each count.
export function beatsOf(song) {
  const [n, d] = song.time, full = n * 4 / d;
  const pulse = pulseOf(song);
  // Before the first whole bar: a pickup, back from it, and the count-in.
  const pickup = song.bars[0]?.len < full - 1e-9, from = pickup ? song.bars[0].len : 0;
  const clicks = [];
  for (let t = from - pulse; t > -1e-9; t -= pulse) clicks.unshift({ t, accent: false });
  for (let i = LEAD_IN - 1; i >= 0; i--) clicks.unshift({ t: leadOf(song) + i * countOf(song), accent: false });
  song.bars.forEach((bar, i) => {
    if (i === 0 && pickup) return;
    for (let k = 0; k * pulse < bar.len - 1e-9; k++) clicks.push({ t: bar.start + k * pulse, accent: k === 0 });
  });
  return clicks;
}
