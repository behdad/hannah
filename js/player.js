// Playing a song: the clock (in beats, at the chosen tempo), the sound when
// the app plays, and telling the views where the song is.  The clock runs
// on the audio clock when there is one, so the sound and the pictures
// agree; else on performance.now().

import { unlock, audioContext, playNote } from './sound.js';

const LEAD_IN = 3; // beats before the first note, counted down 3 2 1 (app.js)
const STALL = 0.3;  // s without a frame: the song waits instead of jumping ahead
const LATE = 0.06;  // s: a note this late isn't sounded

export class Player {
  constructor({ onBeat, onNoteOn, onNoteOff, onEnd }) {
    Object.assign(this, { onBeat, onNoteOn, onNoteOff, onEnd });
    this.playing = false;
    this.sound = true;
    this.speed = 1;
    this.beat = 0;
    this.stops = new Map();     // note → stop its sound
    this.on = new Set();        // notes sounding (for the keys and cats)
    this.tick = this.tick.bind(this);
  }

  setSong(song) {
    this.pause();
    this.song = song;
    this.reset();
  }

  get bpm() { return this.song.tempo * this.speed; }
  // The clock: the audio clock if it was running when the beat was last
  // anchored, else performance.now() (kept till the next anchor, so the
  // beat never jumps between the two).
  now() { return this.useAudio ? audioContext().currentTime : performance.now() / 1000; }
  // An audio-clock time for a beat, whichever clock the beat runs on.
  audioTimeOf(beat) { return this.useAudio ? this.timeOf(beat) : audioContext().currentTime + this.timeOf(beat) - this.now(); }
  leadIn() { return -LEAD_IN; }

  reset() {
    this.allOff();
    this.beat = this.leadIn();
    this.scheduled = 0;          // notes before this index are scheduled
    this.onBeat?.(this.beat);
  }

  async play() {
    if (!this.song || this.playing) return;
    const ctx = unlock();
    this.playing = true;
    // Wait (a little) for the audio to start, to run on its clock.
    if (ctx && ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 400))]);
    if (!this.playing) return;
    if (this.beat >= this.song.length) this.reset();
    this.anchor();
    this.scheduled = this.song.notes.findIndex(n => n.t >= this.beat);
    if (this.scheduled < 0) this.scheduled = this.song.notes.length;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.tick);
  }

  pause() {
    if (!this.playing) return;
    if (this.t0 !== undefined) this.beat = this.beatAt(this.now());
    this.playing = false;
    this.t0 = undefined;
    cancelAnimationFrame(this.raf);
    this.allOff();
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
    if (this.playing && this.t0 !== undefined) { this.beat = this.beatAt(this.now()); this.speed = speed; this.anchor(); this.reschedule(); }
    else this.speed = speed;
  }

  setSound(on) {
    this.sound = on;
    if (this.playing) this.reschedule();
  }

  seek(beat) {
    const was = this.playing;
    this.pause();
    this.allOff();
    this.beat = beat;
    this.onBeat?.(beat);
    if (was) this.play();
  }

  reschedule() {
    // Sounds scheduled at the old tempo: stopped, and scheduled again.
    for (const [n, stop] of this.stops) if (n.t > this.beat) { stop(); this.stops.delete(n); }
    this.scheduled = this.song.notes.findIndex(n => n.t > this.beat);
    if (this.scheduled < 0) this.scheduled = this.song.notes.length;
  }

  allOff() {
    for (const stop of this.stops.values()) stop();
    this.stops.clear();
    for (const n of this.on) this.onNoteOff?.(n);
    this.on.clear();
  }

  tick() {
    if (!this.playing) return;
    let t = this.now();
    // No frames for a while (the window was hidden or covered, and the
    // browser stopped drawing): carry on from where the song was, not from
    // where the clock got to, which would sound every note in between at
    // once.
    if (t - this.lastT > STALL) { this.t0 = t; this.b0 = this.beat; }
    this.lastT = t;
    const beat = this.beat = this.beatAt(t);
    const notes = this.song.notes;

    // Sound: scheduled a little ahead on the audio clock, so it's on time
    // even when a frame is late.
    const ahead = beat + 0.25 * this.bpm / 60;
    while (this.scheduled < notes.length && notes[this.scheduled].t < ahead) {
      const n = notes[this.scheduled++];
      // (A note already late is left out, never sounded all at once with others.)
      if (this.sound && audioContext() && this.audioTimeOf(n.t) > audioContext().currentTime - LATE) {
        const dur = n.dur * 60 / this.bpm * 0.96;
        this.stops.set(n, playNote(n.midi, this.audioTimeOf(n.t), dur));
      }
    }

    // Keys and cats: what sounds now.
    for (const n of this.on) {
      if (beat >= n.t + n.dur || beat < n.t) { this.on.delete(n); this.onNoteOff?.(n); this.stops.delete(n); }
    }
    for (let i = this.firstNear(beat); i < notes.length && notes[i].t <= beat; i++) {
      const n = notes[i];
      if (beat < n.t + n.dur && !this.on.has(n)) { this.on.add(n); this.onNoteOn?.(n); }
    }

    this.onBeat?.(beat);
    if (beat >= this.song.length + 0.5) {
      this.playing = false;
      this.allOff();
      this.beat = this.song.length;
      this.onEnd?.();
      return;
    }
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
