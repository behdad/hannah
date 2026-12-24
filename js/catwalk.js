// Catwalk: a game of rhythm.  A cat runs along a garden wall, and flowerpots
// come at it, one for each note of a rhythm written above: a key struck, any
// key, and it jumps.  Which note is Space Cats' and Copycat's; this is when.
// The beat never stops, whatever is missed.
//
// Seen coming, the pots can be jumped by eye; so once that goes well there's
// fog, they come out of it too late for that, and it's the notes that say.
//
// Time is in seconds, as heard: now() is the round's clock, the clicks'
// own (app.js), or a test's, moved by step(seconds).

import { catSvg, catFor } from './cats.js';

export const BEAT = 60 / 80;
const BAR = 4;                 // beats
const WALKS = 5;               // in a round: each of the cats' turn
const GOOD = 0.13;             // seconds off, and still on the beat
const NEAR = 0.3;              // and still that note's jump, early or late (less between quick ones)
const TOGETHER = 0.06;         // two keys so close are one jump
const AHEAD = 0.35;            // how far ahead the sounds are set
const LAG = [-0.05, 0.25];     // a screen's or a speaker's delay, at most
const PER_SECOND = 0.325;      // how much of the stage goes by
const CAT_AT = 0.2;            // where on it the cat is

// The stages, each with something new: its bars, of quarters and halves (q,
// h), a quarter's rest (r) and eighths (e).
export const STAGES = [
  { bars: ['q q q q', 'q q h', 'h q q', 'h h'], has: 'h', icon: 'q h' },
  { bars: ['q q q r', 'q r q r', 'q r q q', 'h q r', 'q q r q', 'h r q', 'q r h', 'q q h'], has: 'r', icon: 'q r' },
  { bars: ['e e q q q', 'q q e e q', 'q e e h', 'e e e e h', 'q e e q r', 'e e q e e q', 'h e e q', 'e e q r q', 'q r e e q', 'q q h'], has: 'e', icon: 'e e' },
];
const LENGTH = { q: 1, h: 2, r: 1, e: 0.5 };

// So many rhythms for a round, two bars each, no two the same, each with
// what's new in it.
export function rhythms(stage, count = WALKS, random = Math.random) {
  const { bars, has } = STAGES[stage], all = [];
  for (const a of bars) for (const b of bars) if (a !== b && `${a}${b}`.includes(has)) all.push(`${a} | ${b}`);
  const some = [];
  while (some.length < count) some.push(...all.splice(Math.floor(random() * all.length), 1));
  // (The one with the fewest notes first.)
  const notes = r => r.replace(/[^qhe]/g, '').length;
  return some.sort((a, b) => notes(a) - notes(b));
}
// What's in one: [{ kind, at, beats, rest }], at in beats.
export function parse(rhythm) {
  let at = 0;
  return rhythm.split(/[ |]+/).map(kind => {
    const it = { kind, at, beats: LENGTH[kind], rest: kind === 'r' };
    at += it.beats;
    return it;
  });
}

// Written out, on one line, as SVG: only how long, no notes to name.  Each
// note a <g data-n>, to colour.  `counts`: how it's counted, under it.
const S = 10, LINE = 41, STEM = 1.2;   // a staff's space; the line; and as in sheet.js
export function drawRhythm(rhythm, { bare = false, counts = false } = {}) {
  const text = (ch, x, y) => `<text x="${x}" y="${y}">${ch}</text>`;
  let x = bare ? 2 : 42, out = '', n = 0;
  if (!bare) out += text('\uE084', 12, LINE - S) + text('\uE084', 12, LINE + S);
  const items = parse(rhythm), WIDE = bare ? { q: 24, h: 24, r: 24, e: 24 } : { q: 46, h: 66, r: 46, e: 35 };
  items.forEach((it, i) => {
    if (i && it.at % BAR === 0) { out += `<path class="barline" d="M${x - 8} ${LINE - 20}v40"/>`; x += 12; }
    const { kind } = it, right = x + 11.8 - STEM / 2;
    if (it.rest) out += `<g class="rest">${text('\uE4E5', x, LINE)}</g>`;
    else {
      const first = kind === 'e' && it.at % 1 === 0;
      out += `<g data-n="${n++}">${text(kind === 'h' ? '\uE0A3' : '\uE0A4', x, LINE)}<path class="stem" d="M${right} ${LINE - 1.7}V6"/>`
        + (first ? `<path class="beam" d="M${right - STEM / 2} 6h${WIDE.e + STEM}v5h-${WIDE.e + STEM}z"/>` : '') + '</g>';
    }
    if (counts) out += `<text class="count" x="${x + 6}" y="${LINE + 33}">${it.at % 1 ? '&amp;' : it.at % BAR + 1}</text>`;
    x += WIDE[kind];
  });
  const width = bare ? x - 9 : x + 4, height = bare ? 50 : LINE + (counts ? 39 : 24);
  const line = bare ? '' : `<path class="line" d="M33 ${LINE}H${x - 4}"/><path class="barline" d="M${x - 4} ${LINE - 20}v40"/>`;
  return `<svg class="rhythm" viewBox="0 0 ${width} ${height}" style="--w:${width}">${line}${out}</svg>`;
}

const POT = '<svg viewBox="0 0 40 46"><path d="M20 20Q11 17 9 8Q18 9 20 20Q22 6 31 5Q31 15 20 20" fill="#256a33" stroke="#e2f3bf" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 24H33L29.5 45H10.5Z" fill="#c96f45"/><rect x="4.5" y="18.5" width="31" height="8" rx="2" fill="#dd8558"/></svg>';
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

// `sky`: what it's drawn in; now(): the clock; click(at, first), sound(at,
// seconds): set a click, a note, for that time, and give what stops it;
// lag: how late her taps come, kept (keepLag); onChange: any change of state.
export class Catwalk {
  constructor({ sky, now, click, sound, onChange, lag = 0, keepLag = () => {} }) {
    Object.assign(this, { sky, clock: now, click, sound, onChange, lag: clamp(LAG[0], +lag || 0, LAG[1]), keepLag, state: 'ready', paused: false, manual: false, total: WALKS, done: [] });
  }
  get on() { return this.state !== 'ready' && this.state !== 'over'; }

  start(stage, fog, some = rhythms(stage)) {
    this.stop();
    Object.assign(this, { stage, fog, rhythms: some, done: [], early: 0, late: 0, offs: [], result: null });
    this.sky.innerHTML = '<div class="cw-wall"></div><div class="cw-pots"></div><div class="cw-cat"></div><div class="cw-fog"></div><div class="cw-top"><div class="cw-paper"></div><b class="cw-say"></b></div><b class="cw-count"></b>';
    for (const k of ['wall', 'pots', 'cat', 'fog', 'paper', 'say', 'count']) this[k + 'El'] = this.sky.querySelector(`.cw-${k}`);
    this.measure();
    this.go(0);
  }
  // From a rhythm's start, read and counted in: the first, or, after a
  // pause, the one she was at.
  go(i) {
    if (this.done.length > i) i++;   // (paused as it was cheered: the next)
    if (i === WALKS) { this.paused = false; this.finish(); return; }
    this.i = i;
    this.from = undefined;
    this.again = false;
    this.paused = false;
    this.time = 0;
    this.beat = 0;                // the next to click
    this.stops = [];
    this.jumped = this.struckAt = -9;
    this.read(0.5);
    let ready = false;
    const id = this.run = {};
    const frame = () => {
      if (this.run !== id) return;
      requestAnimationFrame(frame);
      if (this.manual) return;
      // (The clock's own start: once it runs.)
      const now = this.clock();
      if (now === null) return;
      if (!ready) { ready = true; this.from = now; }
      this.time = Math.max(this.time, now - this.from);
      this.advance();
    };
    requestAnimationFrame(frame);
    this.onChange?.();
  }
  pause() {
    if (!this.on || this.paused) return;
    this.paused = true;
    this.run = null;
    this.hush();
    this.onChange?.();
  }
  stop() {
    this.run = null;
    this.hush();
    this.sky.replaceChildren();
    this.state = 'ready';
    this.paused = false;
  }
  hush() { for (const s of this.stops || []) s?.(); this.stops = []; }
  measure() {
    this.width = this.sky.clientWidth;
    this.potWidth = clamp(24, this.width * 0.045, 50);
  }

  // What's going on, from when, for so many bars.
  to(state, at, bars, say = '') {
    this.state = state;
    this.at = at;
    this.end = at + bars * BAR * BEAT;
    this.sky.dataset.state = state;
    this.sayEl.textContent = say;
    this.sky.classList.toggle('foggy', this.fog && state !== 'show');
  }
  // The rhythm's times, to jump at from `at` on.
  walkAt(at) {
    this.walkFrom = at;
    this.faults = { missed: 0, extra: 0, near: 0 };
    const items = parse(this.rhythms[this.i]);
    this.items = items;
    this.notes = items.filter(it => !it.rest).map(it => ({ t: at + it.at * BEAT, beats: it.beats, hit: null }));
    this.notes.forEach((n, i) => {
      // (So early, and so late: up to halfway to the next.)
      const near = o => o ? Math.min(NEAR, 0.49 * Math.abs(o.t - n.t)) : NEAR;
      n.before = near(this.notes[i - 1]);
      n.after = near(this.notes[i + 1]);
    });
    this.potsEl.innerHTML = this.notes.map(() => `<span style="width:${this.potWidth}px">${POT}</span>`).join('');
    for (const g of this.paperEl.querySelectorAll('[data-n]')) g.removeAttribute('class');
  }
  read(at) {
    const again = this.again, bars = again ? 1 : 2;
    if (!again) {
      this.paperEl.innerHTML = drawRhythm(this.rhythms[this.i], { counts: !this.fog });
      this.catEl.innerHTML = catSvg(catFor(this.i % 5 + 1));
    }
    this.to('read', at, bars, again ? 'Now you!' : this.fog ? 'Fog! Read the notes…' : 'Read the rhythm…');
    this.walkAt(this.end);
  }

  // (A test's clock.)
  step(s) { this.time += s; this.advance(); }

  advance() {
    if (!this.on || this.paused) return;
    // The beat, set a little ahead.
    while (this.beatAt(this.beat) < this.time + AHEAD) {
      const at = this.beatAt(this.beat);
      if (at > this.time - 0.05) this.stops.push(this.click(at, this.beat % BAR === 0));
      this.beat++;
    }
    if (this.stops.length > 60) this.stops.splice(0, 30);
    if (this.state === 'show') for (const n of this.notes) {
      if (!n.set && n.t < this.time + AHEAD) { n.set = true; this.stops.push(this.sound(n.t, n.beats * BEAT * 0.9)); }
      if (n.hit === null && this.time >= n.t) { n.hit = 0; this.jump(n.t, n); this.mark(n, 'on'); }
    }
    if (this.state === 'walk' || this.state === 'read') this.passed();
    // (Hers judged when the last tap could have come.)
    while (this.on && this.time >= this.end + (this.state === 'walk' ? Math.max(0, this.lag) : 0)) this.next();
    if (this.on) this.draw();
  }
  beatAt(i) { return 0.5 + i * BEAT; }

  // The notes gone by with no jump.
  passed(all = false) {
    for (const n of this.notes) if (n.hit === null && (all || this.time - this.lag > n.t + n.after)) {
      n.hit = NaN;
      this.faults.missed++;
      this.mark(n, 'missed');
      this.tip(n);
    }
  }
  next() {
    const at = this.end;
    if (this.state === 'read') this.to('walk', at, 2);
    else if (this.state === 'walk') {
      this.passed(true);
      const { missed, extra, near } = this.faults, right = !missed && !extra && near * 4 <= this.notes.length;
      this.learnLag();
      if (right || this.again) {
        this.done.push({ cat: this.i % 5 + 1, right, first: right && !this.again });
        this.to('cheer', at, 1, right ? near ? 'You did it!' : 'Purrfect!' : 'Good try! On we go…');
        this.catEl.classList.toggle('joy', right);
      } else this.to('cheer', at, 1, 'Nearly! Watch how it goes…');
      this.onChange?.();
    } else if (this.state === 'cheer') {
      this.catEl.classList.remove('joy');
      if (this.done.length <= this.i) { this.to('show', at, 2, 'Listen…'); this.walkAt(at); return; }
      if (this.done.length === WALKS) { this.finish(); return; }
      this.i++;
      this.again = false;
      this.read(at);
    } else if (this.state === 'show') { this.again = true; this.read(at); }
  }
  finish() {
    const good = this.done.filter(d => d.first).length;
    this.result = { good, right: this.done.filter(d => d.right).length, early: this.early, late: this.late, up: good >= WALKS - 1 };
    this.run = null;
    this.hush();
    this.state = 'over';
    this.sky.dataset.state = 'over';
    this.sayEl.textContent = this.countEl.textContent = '';
    this.onChange?.();
  }

  // A tap, or a key struck, now: the note it's nearest, if it's near one.
  strike() {
    if (!this.on || this.paused) return;
    if (!this.manual) { const now = this.clock(); if (now !== null && this.from !== undefined) this.time = Math.max(this.time, now - this.from); }
    const t = this.time - this.lag, together = this.time - this.struckAt < TOGETHER;
    if (together) return;
    this.struckAt = this.time;
    if (this.state === 'show') return;   // (the cat's own turn)
    const n = this.state !== 'cheer' && this.notes.find(o => t >= o.t - o.before && t <= o.t + o.after);
    this.jump(this.time, n && n.hit === null ? n : null);
    if (this.state === 'cheer') return;
    if (n && n.hit === null) {
      const off = t - n.t;
      n.hit = off;
      this.offs.push(this.time - n.t);
      if (Math.abs(off) <= GOOD) { this.mark(n, 'on'); return; }
      this.faults.near++;
      this[off < 0 ? 'early' : 'late']++;
      this.mark(n, 'near');
      this.tell(off < 0 ? 'Early!' : 'Late!');
    } else if (t > this.walkFrom && t < this.walkFrom + 2 * BAR * BEAT) {
      this.faults.extra++;
      const at = (t - this.walkFrom) / BEAT, it = this.items.findLast(o => o.at <= at);
      this.tell(it.rest ? 'Shh! A rest' : it.kind === 'h' ? 'Hold it: 2 beats' : 'One jump a note');
    }
  }
  // Late by the same each time, it's the tablet or its speaker, not her:
  // allowed for from the next rhythm on.
  learnLag() {
    this.offs = this.offs.slice(-12);
    if (this.offs.length < 4) return;
    this.lag = clamp(LAG[0], median(this.offs), LAG[1]);
    this.keepLag(this.lag);
  }

  jump(at, note) {
    const next = note && this.notes[this.notes.indexOf(note) + 1];
    this.jumped = at;
    this.air = next ? Math.min(0.5, (next.t - note.t) * 0.92) : 0.5;
  }
  mark(n, how) { this.paperEl.querySelector(`[data-n="${this.notes.indexOf(n)}"]`)?.setAttribute('class', how); }
  tip(n) {
    const pot = this.potsEl.children[this.notes.indexOf(n)];
    if (!pot || pot.classList.contains('tipped')) return;
    pot.classList.add('tipped');
    this.catEl.classList.remove('trips');
    void this.catEl.offsetWidth;
    this.catEl.classList.add('trips');
  }
  // (Under what's going on, by the notes, where she's looking.)
  tell(text) {
    this.sky.querySelector('.nearly')?.remove();
    const b = document.createElement('div');
    b.className = 'nearly';
    b.textContent = text;
    b.addEventListener('animationend', () => b.remove());
    this.sky.querySelector('.cw-top').append(b);
  }

  // Where it all is, now.  A pot is under the cat in the middle of a jump
  // made on its note.
  draw() {
    const { time, width } = this, speed = width * PER_SECOND, cat = width * CAT_AT;
    this.wallEl.style.transform = `translateX(${-((time * speed) % 96)}px)`;
    this.notes.forEach((n, i) => {
      const x = cat + (n.t + 0.2 - time) * speed, pot = this.potsEl.children[i], seen = x > -80 && x < width + 80;
      pot.style.display = seen ? '' : 'none';
      if (!seen) return;
      pot.style.transform = `translateX(${(x - this.potWidth / 2).toFixed(1)}px)`;
      // (Run into: nothing jumped it, by the time it's there.)
      if (n.hit === null && time - Math.max(0, this.lag) > n.t + 0.2) this.tip(n);
    });
    const u = (time - this.jumped) / this.air, up = u >= 0 && u < 1;
    const run = Math.abs(Math.sin(Math.PI * (time - 0.5) / (BEAT / 2)));   // (little hops, two a beat)
    this.catEl.style.setProperty('--up', (up ? 4 * u * (1 - u) : run * 0.05).toFixed(3));
    this.catEl.style.setProperty('--tilt', `${(up ? 14 * (2 * u - 1) : 3 * Math.sin(Math.PI * (time - 0.5) / (BEAT / 2))).toFixed(1)}deg`);
    const left = Math.ceil((this.end - time) / BEAT - 1e-6), count = this.state === 'read' && left <= BAR && time >= this.at ? String(BAR + 1 - left) : '';
    if (this.countEl.textContent !== count) this.countEl.textContent = count;
  }
}

// After a round: what's next.  Seen, then in the fog; then the next stage.
export function after(stage, fog, up) {
  if (!up) return { stage, fog };
  if (!fog) return { stage, fog: true };
  return stage < STAGES.length - 1 ? { stage: stage + 1, fog: false } : { stage, fog };
}
