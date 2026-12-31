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

import { catSide, catFor, STEPS, PUSH, STRETCH, LAND, POSES, HEADS } from './cats.js';

export const BEAT = 60 / 80;
// Lengths are in quarter notes: a bar's, and a beat's as it's felt (group).
// How far a bar's counted: 6/8 in eighths, though felt in two, a dotted
// quarter each.  (What clicks: the beats; and faintly the eighths between,
// 1 & 2 & 3 &, if there are notes to fall on them: else they'd have her
// jump twice as fast.)  And how fast, in
// beats a minute: to start with, and at the least and the most.
const FOUR = { time: [4, 4], bar: 4, counts: 4, group: 1, tempo: 80, slowest: 48, fastest: 132 };
const THREE = { ...FOUR, time: [3, 4], bar: 3, counts: 3 };
const SIX = { time: [6, 8], bar: 3, counts: 6, group: 1.5, tempo: 48, slowest: 40, fastest: 80 };
const WALKS = 5;               // in a round: each of the cats' turn
const GOOD = 0.13;             // seconds off, and still on the beat
const NEAR = 0.3;              // and still that note's jump, early or late (less between quick ones)
const TOGETHER = 0.06;         // two keys so close are one jump
const AHEAD = 0.35;            // how far ahead the sounds are set
const LAG = [-0.05, 0.25];     // a screen's or a speaker's delay, at most
const TOLD = 0.17;              // and how long after it's struck a real piano's note is known to be one (listen.js)
const PER_SECOND = 0.325;      // how much of the stage goes by,
const WIDE = 1180;             // px: of one no wider than this (a tablet's): wider, more is seen, no faster (the fog too: app.css)
const CAT_AT = 0.2;            // where on it the cat is (on a wider one, on a tablet's in its middle: as near the notes)

// What to walk is chosen: { time, notes, rests }: which of these times; how
// many of its notes, each choice adding to the one before; and rests or not.
// Notes are quarters and halves (q, h), eighths (e), a dotted quarter and a
// dotted half (d, D); rests a quarter's (r) and, in 6/8, an eighth's (x).
// A bar is made of `pieces`, each at one of the places (in quarters) it may
// start at, anywhere on a beat if none's said.  `has`: what's new, one of
// them in every rhythm.  `next`: what's said of it, come to.
export const TIMES = [
  { meter: FOUR, next: '', rests: [['r']], notes: [
    { icon: 'q h', has: 'h', pieces: [['q'], ['h', 0, 2]], title: 'Quarter and half notes' },
    { icon: 'e e', has: 'e', pieces: [['e e']], title: 'Eighth notes too', next: 'Next, eighth notes: two jumps in a beat!' },
    { icon: 'd e', has: 'dD', pieces: [['d e', 0, 2], ['D', 0]], title: 'Dotted notes too', next: 'Next, dotted notes: the dot makes it half as long again.' }] },
  { meter: THREE, next: 'Next, 3/4: a waltz! Count to three.', rests: [['r']], notes: [
    { icon: 'q h', has: 'hD', pieces: [['q'], ['h'], ['D']], title: 'Quarter and half notes' },
    { icon: 'e e', has: 'e', pieces: [['e e']], title: 'Eighth notes too', next: 'Next, eighth notes: two jumps in a beat!' },
    { icon: 'd e', has: 'd', pieces: [['d e', 0]], title: 'Dotted notes too', next: 'Next, dotted notes: the dot makes it half as long again.' }] },
  { meter: SIX, next: 'Next, 6/8: a beat of three. Count to six!', rests: [['r e'], ['x e e'], ['e e x', 1.5]], notes: [
    { icon: 'e e e', has: 'e', pieces: [['d'], ['e e e'], ['D']], title: 'Eighth and dotted notes' },
    { icon: 'q e', has: 'q', pieces: [['q e'], ['e q', 1.5]], title: 'Quarter notes too', next: 'Next, quarter notes in 6/8: long, short, long, short!' }] },
];
const RESTS_NEXT = 'Next, rests: when the pterodactyl flies over, stay down!';
export const timeOf = choice => TIMES[choice.time];
const LENGTH = { q: 1, h: 2, r: 1, e: 0.5, d: 1.5, D: 3, x: 0.5 };
const isRest = kind => kind === 'r' || kind === 'x';

const count = (rhythm, kinds) => [...rhythm].filter(k => kinds.includes(k)).length;
// Every bar there is for a choice.
function barsOf({ time, notes, rests }) {
  const { meter, notes: all, rests: silent } = TIMES[time], bars = [];
  const pieces = [...all.slice(0, notes + 1).flatMap(n => n.pieces), ...rests ? silent : []];
  const long = piece => parse(piece).reduce((a, it) => a + it.beats, 0);
  const add = (bar, at) => {
    if (at === meter.bar) { bars.push(bar.join(' ')); return; }
    for (const [piece, ...places] of pieces) if ((!places.length || places.includes(at)) && at + long(piece) <= meter.bar) add([...bar, piece], at + long(piece));
  };
  add([], 0);
  // (Not too many notes to read, nor two rests in a row.)
  return bars.filter(bar => count(bar, 'qhedD') <= 6 && count(bar, 'e') <= (meter === SIX ? 6 : 4) && !bar.includes('r r'));
}
const fits = ({ time, notes, rests }, rhythm) => count(rhythm, TIMES[time].notes[notes].has) > 0 && (!rests || count(rhythm, 'rx') > 0);
const made = new Map();   // (all of a choice's rhythms, once made)
// So many rhythms for a round, two bars each, no two the same, each with
// what's new in it, and a rest if there are to be.
export function rhythms(choice, many = WALKS, not = '') {
  const key = [choice.time, choice.notes, +choice.rests].join();
  if (!made.has(key)) {
    const bars = barsOf(choice);
    made.set(key, bars.flatMap(a => bars.filter(b => b !== a).map(b => `${a} | ${b}`)).filter(x => fits(choice, x) && count(x, 'qhedD') >= 3 && count(x, 'rx') <= 3 && !x.includes('r | r')));
  }
  const all = made.get(key).filter(x => x !== not), some = [];
  while (some.length < many) some.push(...all.splice(Math.floor(Math.random() * all.length), 1));
  // (The one with the fewest notes first.)
  return some.sort((a, b) => count(a, 'qhedD') - count(b, 'qhedD'));
}
// What's in one: [{ kind, at, beats, rest }], at in beats.
export function parse(rhythm) {
  let at = 0;
  return rhythm.split(/[ |]+/).map(kind => {
    const it = { kind, at, beats: LENGTH[kind], rest: isRest(kind) };
    at += it.beats;
    return it;
  });
}

// A song's rhythm for a choice: the first two bars of its tune, early on,
// of only what's chosen, what's new in it too: { song, rhythm,
// tune }, or null.  The tune: from there, two bars more, to hear which song
// it is: [{ midi, at, for }], in seconds, at the song's own tempo.
export function fromSong(song, choice) {
  const { meter, notes, rests } = timeOf(choice), knows = [...notes.slice(0, choice.notes + 1).flatMap(n => n.pieces), ...choice.rests ? rests : []].join(' ');
  if (song.time.join() !== meter.time.join()) return null;
  const kinds = bar => {
    let at = 0;
    const out = bar.right.map(it => {
      const k = Object.keys(LENGTH).find(x => LENGTH[x] === it.dur && isRest(x) === it.rest), was = at;
      at += it.dur;
      // (Off the beat, only eighths: the rest is harder than any choice.)
      return k && knows.includes(k) && (k === 'e' || meter === SIX || was % 1 === 0) ? k : null;
    });
    return at === meter.bar && !out.includes(null) ? out.join(' ') : null;
  };
  for (let i = 0; i < Math.min(16, song.bars.length - 1); i++) {
    const a = kinds(song.bars[i]), b = a && kinds(song.bars[i + 1]), rhythm = `${a} | ${b}`;
    if (!b || !fits(choice, rhythm) || count(rhythm, 'qhedD') < 4) continue;
    const from = song.bars[i].start, to = from + 4 * meter.bar, beat = 60 / song.tempo;
    const tune = song.notes.filter(n => n.hand === 'right' && n.t >= from - 1e-6 && n.t < to - 1e-6).map(n => ({ midi: n.heard, at: (n.t - from) * beat, for: n.dur * beat }));
    return { song, rhythm, tune };
  }
  return null;
}

// Written out, on one line, as SVG: only how long, no notes to name.  Each
// note a <g data-n>, each rest a <g data-r>, to colour.  `counts`: how it's counted, under it.
const S = 10, LINE = 41, STEM = 1.2;   // a staff's space; the line; and as in sheet.js
export function drawRhythm(rhythm, { bare = false, counts = false, meter = FOUR } = {}) {
  const text = (ch, x, y) => `<text x="${x}" y="${y}">${ch}</text>`, digit = n => String.fromCodePoint(0xE080 + n);
  let x = bare ? 2 : 42, out = '', n = 0, rests = 0;
  if (!bare) out += text(digit(meter.time[0]), 12, LINE - S) + text(digit(meter.time[1]), 12, LINE + S);
  const items = parse(rhythm), WIDE = bare ? { q: 23, h: 23, r: 20, e: 21, d: 30 } : { q: 46, h: 66, r: 46, e: 35, d: 56, D: 86, x: 35 };
  const beatOf = it => Math.floor(it.at / meter.group + 1e-6), short = it => it?.kind === 'e';
  items.forEach((it, i) => {
    if (i && it.at % meter.bar === 0) { out += `<path class="barline" d="M${x - 8} ${LINE - 20}v40"/>`; x += 12; }
    const { kind } = it, right = x + 11.8 - STEM / 2;
    if (it.rest) out += `<g data-r="${rests++}">${text(kind === 'x' ? '\uE4E6' : '\uE4E5', x, bare ? 27 : LINE)}</g>`;
    else {
      // (Eighths of one beat are beamed; one alone has its flag.)
      const joins = o => short(it) && short(o) && beatOf(o) === beatOf(it);
      out += `<g data-n="${n++}">${text('hD'.includes(kind) ? '\uE0A3' : '\uE0A4', x, LINE)}<path class="stem" d="M${right} ${LINE - 1.7}V6"/>`
        + ('dD'.includes(kind) ? `<circle class="dot" cx="${x + 17.5}" cy="${LINE - 5}" r="2.1"/>` : '')
        + (joins(items[i + 1]) ? `<path class="beam" d="M${right - STEM / 2} 6h${WIDE.e + STEM}v5h-${WIDE.e + STEM}z"/>` : short(it) && !joins(items[i - 1]) ? text('\uE240', right - STEM / 2, 6) : '') + '</g>';
    }
    if (counts) {
      const c = it.at % meter.bar / (meter.bar / meter.counts);
      out += `<text class="count" x="${x + 6}" y="${LINE + 33}">${c % 1 ? '&amp;' : c + 1}</text>`;
    }
    x += WIDE[kind];
  });
  const width = bare ? x - 9 : x + 4, height = bare ? 50 : LINE + (counts ? 39 : 24);
  const line = bare ? '' : `<path class="line" d="M33 ${LINE}H${x - 4}"/><path class="barline" d="M${x - 4} ${LINE - 20}v40"/>`;
  return `<svg class="rhythm" viewBox="0 0 ${width} ${height}" style="--w:${width}">${line}${out}</svg>`;
}

// Drawn small, for a button: notes; and the note a tempo counts.
export const icon = kinds => drawRhythm(kinds, { bare: true });
export const beatIcon = meter => icon(meter === SIX ? 'd' : 'q');

const POT = '<svg viewBox="0 0 40 46"><path d="M20 20Q11 17 9 8Q18 9 20 20Q22 6 31 5Q31 15 20 20" fill="#256a33" stroke="#e2f3bf" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 24H33L29.5 45H10.5Z" fill="#c96f45"/><rect x="4.5" y="18.5" width="31" height="8" rx="2" fill="#dd8558"/></svg>';
// What flies over on a rest, as high as a jump: a pterodactyl, its beak first.
// Each wing a drawing of its own, over and under the body's, so that it
// flaps as a whole (a transform the graphics chip does): flapping inside
// one drawing had the page painted again every frame.
const INKED = 'stroke="#4d3b8c" stroke-width="2" stroke-linejoin="round"';
const FLYER = '<i class="fly">'
  + `<svg class="wing far" viewBox="0 0 110 70"><path d="M52 36Q62 12 88 4Q82 16 84 24Q74 24 70 38Z" fill="#6f5bb0" ${INKED}/></svg>`
  + `<svg viewBox="0 0 110 70"><g fill="#8a74c9" ${INKED}><path d="M34 36Q52 28 74 36L98 42L76 45Q54 52 36 44Z"/><path d="M40 35Q34 24 24 25L2 35L25 37Q30 44 40 44Z"/><path d="M27 25Q38 14 52 15Q44 21 38 30Z" fill="#e58a5a"/></g><circle cx="26" cy="30" r="2.6" fill="#fff"/><circle cx="25.5" cy="30" r="1.4" fill="#2b2b2b"/></svg>`
  + `<svg class="wing" viewBox="0 0 110 70"><path d="M46 40Q50 12 76 0Q72 14 77 22Q68 24 68 41Z" fill="#a08be0" ${INKED}/></svg>`
  + '</i>';
const RISE = 0.12;   // seconds, at most, from the wall to a jump's top
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

// `sky`: what it's drawn in; now(frame): the clock (at a frame's start, its time); click(at, how strong: 2 a bar's
// first, 1 a beat, 0 between), sound(at,
// seconds): set a click, a note, for that time, and give what stops it;
// lag: how late her taps come, kept (keepLag); earLag: the same of her own
// piano, heard (hears: the microphone's open); onChange: any change of state.
export class Catwalk {
  constructor({ sky, now, click, sound, onChange, lag = 0, keepLag = () => {}, earLag = 0.05, keepEarLag = () => {} }) {
    Object.assign(this, { sky, clock: now, click, sound, onChange, lag: clamp(LAG[0], +lag || 0, LAG[1]), keepLag, earLag: clamp(LAG[0], +earLag || 0, LAG[1]), keepEarLag, hears: false, state: 'ready', held: false, paused: false, manual: false, total: WALKS, done: [] });
  }
  get on() { return this.state !== 'ready' && this.state !== 'over'; }

  // Before a round, behind its card: the wall, and the first cat on it.
  scene() {
    this.sky.dataset.state = 'ready';
    this.sky.innerHTML = `<div class="cw-wall"></div><div class="cw-cat">${catSide(catFor(1))}</div>`;
  }

  // `song`: the last rhythm's (fromSong), told after.
  start(choice, fog, some = null, song = null, tempo = timeOf(choice).meter.tempo) {
    this.stop();
    this.meter = timeOf(choice).meter;
    this.tick = this.meter === SIX || choice.notes > 0 ? 0.5 : 1;   // (quarters from click to click)
    this.setTempo(tempo);
    some ||= song ? [...rhythms(choice, WALKS - 1, song.rhythm), song.rhythm] : rhythms(choice);
    Object.assign(this, { choice: { ...choice }, fog, song, rhythms: some, done: [], early: 0, late: 0, offs: [], earOffs: [], result: null });
    this.sky.innerHTML = '<div class="cw-wall"></div><div class="cw-pots"></div><div class="cw-flyers"></div><div class="cw-cat"></div><div class="cw-fog"></div><div class="cw-top"><div class="cw-paper"></div><b class="cw-say"></b></div><b class="cw-count"></b>';
    for (const k of ['wall', 'pots', 'flyers', 'cat', 'fog', 'paper', 'say', 'count']) this[k + 'El'] = this.sky.querySelector(`.cw-${k}`);
    this.measure();
    this.go(0);
  }
  // Beats a minute; and so a quarter's seconds.  (From a rhythm's start only.)
  setTempo(tempo) { this.meter = { ...this.meter, quarter: 60 / tempo / this.meter.group }; }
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
    this.air = this.hop = this.most = 0.5;
    this.up = this.dips = 0;
    this.read(0.5);
    let ready = false;
    const id = this.run = {};
    const frame = at => {
      if (this.run !== id) return;
      requestAnimationFrame(frame);
      if (this.manual) return;
      // (The clock's own start: once it runs.  As at the frame's start, not
      // whenever this runs in it, which on a slow tablet varies: things
      // would move by uneven steps.)
      const now = this.clock(at);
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
    this.catSize = this.catEl.offsetWidth;   // (not in draw(): it would lay the page out every frame)
  }

  get bar() { return this.meter.bar * this.meter.quarter; }   // seconds
  bars(seconds) { return Math.ceil(seconds / this.bar - 1e-6); }
  // What's going on, from when, for so many bars.
  to(state, at, bars, say = '') {
    this.state = state;
    this.at = at;
    this.end = at + bars * this.bar;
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
    this.notes = items.filter(it => !it.rest).map(it => ({ t: at + it.at * this.meter.quarter, beats: it.beats, hit: null, waits: items[items.indexOf(it) - 1]?.rest ? items[items.indexOf(it) - 1].beats * this.meter.quarter : 0 }));
    this.notes.forEach((n, i) => {
      // (So early, and so late: up to halfway to the next.)
      const near = o => o ? Math.min(NEAR, 0.49 * Math.abs(o.t - n.t)) : NEAR;
      // (After a rest, only into the rest's second half.)
      n.before = n.waits ? Math.min(NEAR, n.waits / 2) : near(this.notes[i - 1]);
      n.after = near(this.notes[i + 1]);
    });
    this.potsEl.innerHTML = this.notes.map(() => `<span style="width:${this.potWidth}px">${POT}</span>`).join('');
    // (Over the cat in the middle of a jump it would make on the rest.)
    this.rests = items.filter(it => it.rest);
    this.flyersEl.innerHTML = this.rests.map(it => `<span${it.kind === 'x' ? ' class="small"' : ''}>${FLYER}</span>`).join('');
    for (const g of this.paperEl.querySelectorAll('[data-n], [data-r]')) g.removeAttribute('class');
  }
  read(at) {
    const again = this.again, bars = this.bars(again ? 3 : 6), last = this.song && this.i === WALKS - 1;
    if (!again) {
      this.paperEl.innerHTML = drawRhythm(this.rhythms[this.i], { counts: !this.fog, meter: this.meter });
      this.catEl.innerHTML = catSide(catFor(this.i % 5 + 1));
      this.posesEl = this.catEl.querySelector('.poses svg');
      this.headEl = this.catEl.querySelector('.head');
      this.pose = null;
    }
    this.to('read', at, bars, again ? 'Now you!' : last ? 'This one’s from a song…' : this.fog ? 'Fog! Read the notes…' : 'Read the rhythm…');
    this.walkAt(this.end);
  }

  // (A test's clock.)
  step(s) { this.time += s; this.advance(); }

  advance() {
    if (!this.on || this.paused) return;
    // The beat, set a little ahead.
    while (this.beatAt(this.beat) < this.time + AHEAD) {
      const at = this.beatAt(this.beat);
      if (at > this.time - 0.05) this.stops.push(this.click(at, this.beat * this.tick % this.meter.bar === 0 ? 2 : this.beat * this.tick % this.meter.group === 0 ? 1 : 0));
      this.beat++;
    }
    if (this.stops.length > 60) this.stops.splice(0, 30);
    if (this.state === 'show') for (const n of this.notes) {
      if (!n.set && n.t < this.time + AHEAD) { n.set = true; this.stops.push(this.sound(n.t, n.beats * this.meter.quarter * 0.9)); }
      if (n.hit === null && this.time >= n.t) { n.hit = 0; this.jump(n.t, n); this.mark(n, 'on'); }
    }
    if (this.state === 'walk' || this.state === 'read') this.passed();
    // (A rest kept, by its middle, is coloured as a note jumped.)
    if (this.state === 'walk' || this.state === 'show') this.rests.forEach((it, i) => {
      if (it.kept === undefined && this.time - (this.state === 'walk' ? this.wait : 0) >= this.walkFrom + (it.at + it.beats / 2) * this.meter.quarter) { it.kept = true; this.markRest(i, 'on'); }
    });
    // (Hers judged when the last tap could have come.)
    while (this.on && this.time >= this.end + (this.state === 'walk' ? Math.max(0, this.wait) : 0)) this.next();
    if (this.on) this.draw();
  }
  beatAt(i) { return 0.5 + i * this.tick * this.meter.quarter; }

  // How long after its time a jump may still be told of.
  get wait() { return Math.max(this.lag, this.hears ? this.earLag + TOLD : -1); }

  // The notes gone by with no jump.
  passed(all = false) {
    for (const n of this.notes) if (n.hit === null && (all || this.time - this.wait > n.t + n.after)) {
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
        this.to('cheer', at, this.bars(2.5), right ? near ? 'You did it!' : 'Purrfect!' : 'Good try! On we go…');
        this.catEl.classList.toggle('joy', right);
      } else this.to('cheer', at, this.bars(2.5), 'Nearly! Watch how it goes…');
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
    this.result = { song: this.song, good, right: this.done.filter(d => d.right).length, early: this.early, late: this.late, up: good >= WALKS - 1 };
    this.run = null;
    this.hush();
    this.state = 'over';
    this.sky.dataset.state = 'over';
    this.sayEl.textContent = this.countEl.textContent = '';
    this.onChange?.();
  }

  // A tap, or a key struck, now: the note it's nearest, if it's near one.
  // `ago`: struck on her own piano, heard, so many seconds since.
  strike(ago = null) {
    if (!this.on || this.paused) return;
    if (!this.manual) { const now = this.clock(); if (now !== null && this.from !== undefined) this.time = Math.max(this.time, now - this.from); }
    const at = this.time - (ago ?? 0), t = at - (ago === null ? this.lag : this.earLag), together = Math.abs(at - this.struckAt) < TOGETHER;
    if (together) return;
    this.struckAt = at;
    if (this.state === 'show') return;   // (the cat's own turn)
    const n = this.state !== 'cheer' && this.notes.find(o => t >= o.t - o.before && t <= o.t + o.after);
    this.jump(this.time, n && n.hit === null ? n : null);
    if (this.state === 'cheer') return;
    if (n && n.hit === null) {
      const off = t - n.t;
      n.hit = off;
      (ago === null ? this.offs : this.earOffs).push(at - n.t);
      if (Math.abs(off) <= GOOD) { this.mark(n, 'on'); return; }
      this.faults.near++;
      this[off < 0 ? 'early' : 'late']++;
      this.mark(n, 'near');
      this.tell(off < 0 ? 'Early!' : 'Late!');
    } else if (t > this.walkFrom && t < this.walkFrom + 2 * this.bar) {
      this.faults.extra++;
      const at = (t - this.walkFrom) / this.meter.quarter, it = this.items.findLast(o => o.at <= at);
      if (it.rest) {
        const i = this.rests.indexOf(it);
        it.kept = false;
        this.markRest(i, 'missed');
        this.flyersEl.children[i].classList.add('bumped');
        this.trip();
      }
      this.tell(it.rest ? 'Stay down! A rest' : it.kind === 'h' ? 'Hold it: 2 beats' : 'dD'.includes(it.kind) ? 'Hold it!' : 'One jump a note');
    }
  }
  // Late by the same each time, it's the tablet or its speaker, not her:
  // allowed for from the next rhythm on.
  learnLag() {
    this.offs = this.offs.slice(-12);
    this.earOffs = this.earOffs.slice(-12);
    if (this.offs.length >= 4) this.keepLag(this.lag = clamp(LAG[0], median(this.offs), LAG[1]));
    if (this.earOffs.length >= 4) this.keepEarLag(this.earLag = clamp(LAG[0], median(this.earOffs), LAG[1]));
  }

  jump(at, note) {
    this.jumped = at;
    this.dips = this.up;
    // (Down again by what's next, a note or a rest, however long it's held.)
    this.most = note ? Math.max(0.15, note.t + note.beats * this.meter.quarter * 0.92 - Math.max(at, note.t)) : 0.5;
    this.air = this.hop = Math.min(0.5, this.most);
  }
  mark(n, how) { this.paperEl.querySelector(`[data-n="${this.notes.indexOf(n)}"]`)?.setAttribute('class', how); }
  markRest(i, how) { this.paperEl.querySelector(`[data-r="${i}"]`)?.setAttribute('class', how); }
  tip(n) {
    const pot = this.potsEl.children[this.notes.indexOf(n)];
    if (!pot || pot.classList.contains('tipped')) return;
    pot.classList.add('tipped');
    this.trip();
  }
  trip() {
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
    const { time, width } = this, go = Math.min(width, WIDE), speed = go * PER_SECOND, cat = (width - go) / 2 + go * CAT_AT;
    this.wallEl.style.transform = `translateX(${-((time * speed) % 96)}px)`;
    this.notes.forEach((n, i) => {
      const x = cat + (n.t + 0.2 - time) * speed, pot = this.potsEl.children[i], seen = x > -80 && x < width + 80;
      pot.style.display = seen ? '' : 'none';
      if (!seen) return;
      pot.style.transform = `translateX(${(x - this.potWidth / 2).toFixed(1)}px)`;
      // (Run into: nothing jumped it, by the time it's there.)
      if (n.hit === null && time - Math.max(0, this.wait) > n.t + 0.2) this.tip(n);
    });
    this.rests.forEach((it, i) => {
      const x = cat + (this.walkFrom + it.at * this.meter.quarter + Math.min(0.2, it.beats * this.meter.quarter / 2) - time) * speed, el = this.flyersEl.children[i], seen = x > -160 && x < width + 160;
      el.style.display = seen ? '' : 'none';
      if (seen) el.style.transform = `translateX(${x.toFixed(1)}px)`;
    });
    // Up fast, most of the way in the first frames (at the top in an eighth
    // of a second, or half a hop if that's less): a slow tablet shows a
    // frame some 70 ms after it's drawn, and an easy start looked late.
    // Down in half a hop; between, it glides, for as long as the key's held
    // (or, shown, as the note lasts): so a long note is a long jump, its
    // sound mostly gone by then.
    const holds = this.state === 'show' ? this.notes.some(n => time >= n.t && time < n.t + n.beats * this.meter.quarter * 0.9) : this.held;
    const age = time - this.jumped, half = this.hop / 2;
    if (holds && age >= half && age < this.air) this.air = Math.min(this.most, Math.max(this.air, age + half));
    const up = age >= 0 && age < this.air, rising = age < half, k = clamp(0, Math.min(age, this.air - age) / half, 1);
    // (Jumping again before it's down, it only dips.  Walking, it's its hips that go up and down: cats.js.)
    this.up = up ? Math.max(rising ? 1 - (1 - Math.min(1, age / Math.min(half, RISE))) ** 3 : 1 - (1 - k) ** 2, rising ? this.dips * (1 - 2 * k) : 0) : 0;
    this.catEl.style.transform = `translateY(${(-this.up * 1.05 * this.catSize).toFixed(1)}px)`;
    const tilt = this.catEl.firstElementChild;
    if (tilt) tilt.style.transform = `rotate(${(up ? (rising ? -14 : 14) * (1 - k) : 0).toFixed(1)}deg)`;
    // It walks on the beat, as on a catwalk: a stride (each paw's step) in a
    // quarter, or in a half or a fourth of one, whichever's nearest 0.4 s.
    // (The wall goes faster than a cat walks: its strides are as long and as
    // quick as still look like a walk.)  Jumping, it pushes off, stretches
    // out, and reaches for the wall.
    const { quarter } = this.meter, steps = (time - 0.5) / (quarter / (quarter > 1.13 ? 4 : quarter > 0.565 ? 2 : 1)), step = Math.floor((steps - Math.floor(steps)) * STEPS);
    const pose = !up ? 1 + step : rising && k < 0.45 ? PUSH : rising || k > 0.6 ? STRETCH : LAND;
    if (pose !== this.pose) {
      this.pose = pose;
      this.posesEl.style.transform = `translateX(${-100 * pose / POSES}%)`;
      this.headEl.style.transform = `translate(${HEADS[pose][0]}%, ${(HEADS[pose][1] / 1.1).toFixed(2)}%)`;
    }
    const { counts } = this.meter, left = Math.ceil((this.end - time) / (this.bar / counts) - 1e-6), count = this.state === 'read' && left <= counts && time >= this.at ? String(counts + 1 - left) : '';
    if (this.countEl.textContent !== count) this.countEl.textContent = count;
  }
}

// After a round: what's next, and what's said of it.  Seen, then in the fog;
// then something new: rests; then more notes; then the next time.
export function after(choice, fog, up) {
  const { time, notes, rests } = choice, to = (more, say) => ({ choice: { ...choice, ...more }, fog: false, say });
  if (!up) return { choice, fog, say: '' };
  if (!fog) return { choice, fog: true, say: 'Next, fog hides the pots: the notes tell you when to jump.' };
  if (!rests) return to({ rests: true }, RESTS_NEXT);
  if (TIMES[time].notes[notes + 1]) return to({ notes: notes + 1, rests: false }, TIMES[time].notes[notes + 1].next);
  if (TIMES[time + 1]) return to({ time: time + 1, notes: 0, rests: false }, TIMES[time + 1].next);
  return { choice, fog, say: '' };
}
