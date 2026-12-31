// Cat Burglar: a puzzle.  The cats have locked a tune in a safe: the first
// five notes of one of the app's songs (its right hand's highest, the
// rhythm aside).  She tries the lock by playing five notes, each turning a
// dial.  A right one clicks into place, green; a wrong one's arrow says the
// right one is higher or lower; blue, it's the right note in another
// octave.  Six tries.  The first note is given, and after three tries she
// may hear the tune, once.  Nobody loses: after the sixth the safe opens
// anyway, and it's told which song it was.
//
// One tune a day is the same for everyone (chosen by the date); after it,
// as many more as she likes.
//
// It all goes by step(seconds), so a test can play it on a clock of its own.

import { catSvg, catFor, MOUTH } from './cats.js';
import { isBlack } from './music.js';

export const LENGTH = 5, TRIES = 6, HINT_AFTER = 3;
// The keys shown, the same all through a tune: twelve white keys, C4 to
// G5, or F4 to C6 for a higher tune.  (Few enough that six tries do, with
// the arrows; and the treble staff's, all of them, with a ledger line or two.)
const WINDOWS = [[60, 79], [65, 84]];
const SHORTEST = 0.28, LONGEST = 0.9, LAST = 0.8;   // s: a note's time, played back
const AFTER = 0.7;   // s, after the last note played back: what it means

const MORE = ['Now four more…', 'Three more…', 'Two more…', 'One more!'];   // (said as a try goes)
// A note's look by its length in beats (quarter notes): its head, its
// flags, dotted or not (sheet.js's, for the five in the safe).
const SHAPES = {
  6: ['\ue0a2', 0, 1], 4: ['\ue0a2', 0, 0], 3: ['\ue0a3', 0, 1], 2: ['\ue0a3', 0, 0],
  1.5: ['\ue0a4', 0, 1], 1: ['\ue0a4', 0, 0], 0.75: ['\ue0a4', 1, 1], 0.5: ['\ue0a4', 1, 0],
  0.375: ['\ue0a4', 2, 1], 0.25: ['\ue0a4', 2, 0], 0.1875: ['\ue0a4', 3, 1], 0.125: ['\ue0a4', 3, 0],
};
// Flags (SMuFL's), up and down, and where the stem meets each, in spaces.
const FLAG = { 1: { up: ['\ue240', -0.04], down: ['\ue241', 0.132] }, 2: { up: ['\ue242', -0.088], down: ['\ue243', 0.128] }, 3: { up: ['\ue244', 0.376], down: ['\ue245', -0.448] } };
const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

// A cat dressed for a caper: a red cape behind it, tied at the neck in a
// bow (that's what says the bits of red by its paws are a cape), and a mask over its eyes
// (cats.js's cat, 100 by 110).
const CAPE = '<svg class="cb-cape" viewBox="0 0 100 110"><path d="M32 60Q50 56 68 60L88 106Q50 112 12 106Z" fill="#b3202e"/><path d="M32 60Q50 56 68 60L72 66Q50 62 28 66Z" fill="#7c1520"/></svg>';
const BOW = '<svg class="cb-bow" viewBox="0 0 100 110"><g fill="#c22434" stroke="#6b0f1a" stroke-width="2" stroke-linejoin="round"><path d="M30 65Q50 74 70 65L69 71Q50 80 31 71Z"/><path d="M50 74L41 69.5Q39 75 41 80ZM50 74L59 69.5Q61 75 59 80Z"/><circle cx="50" cy="74.4" r="2.4"/></g></svg>';
const MASK = '<svg class="cb-mask" viewBox="0 0 100 110"><path fill-rule="evenodd" fill="#17121a" d="M23 41Q24 32 37 33Q45 34 50 38Q55 34 63 33Q76 32 77 41Q77 50 65 51Q56 52 50 46Q44 52 35 51Q23 50 23 41ZM33 42a6 6 0 1 0 12 0a6 6 0 1 0-12 0ZM55 42a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z"/><path d="M76 40Q85 37 90 43M76 43Q84 46 87 53" fill="none" stroke="#17121a" stroke-width="3" stroke-linecap="round"/></svg>';
export const caper = cat => CAPE + catSvg(cat) + BOW + MASK;

// The safe's handle, of steel.  Lit from the top left, and the light stays
// there as it turns: only its spokes do (.cb-spokes, app.css).
const SPOKES = 'd="M0-13V13M-11.26-6.5 11.26 6.5M-11.26 6.5 11.26-6.5"';
const WHEEL = `<svg class="cb-wheel" viewBox="-21 -21 42 42"><defs><linearGradient id="cb-rim" gradientUnits="userSpaceOnUse" x1="-10" y1="-13" x2="10" y2="13"><stop stop-color="#f6f9fb"/><stop offset=".45" stop-color="#b3bdc7"/><stop offset="1" stop-color="#65717d"/></linearGradient>`
  + `<radialGradient id="cb-hub" cx=".36" cy=".3" r=".75"><stop stop-color="#fbfdfe"/><stop offset=".5" stop-color="#a9b4bf"/><stop offset="1" stop-color="#55616d"/></radialGradient></defs>`
  + `<circle cx=".6" cy="1.6" r="15" stroke="#000" stroke-opacity=".28" stroke-width="4.4"/><circle r="15" fill="#000" fill-opacity=".14"/>`
  + `<g class="cb-spokes"><path ${SPOKES} stroke="#39424c" stroke-width="3.4"/><path ${SPOKES} stroke="#9aa5b0" stroke-width="2.4"/><path ${SPOKES} stroke="#dfe5ea" stroke-width=".8"/></g>`
  + `<circle r="15" stroke="#39424c" stroke-width="4.2"/><circle r="15" stroke="url(#cb-rim)" stroke-width="3.2"/><path d="M-14.1-5.1A15 15 0 0 1 5.1-14.1" stroke="#fff" stroke-opacity=".75" stroke-width=".8"/>`
  + `<circle r="4.6" fill="url(#cb-hub)" stroke="#39424c" stroke-width=".7"/><circle r="1.5" fill="#6b7782" stroke="#39424c" stroke-width=".5"/></svg>`;

// The door's other side, seen as it stands open: its bolts, at the edge
// away from the hinges, and the rods the handle draws them by.
const RODS = [22, 50, 78], rod = y => `M4 ${y}H${y === 50 ? 40 : 47}${y === 50 ? '' : `V${y < 50 ? 41 : 59}`}`;
const BACK = `<div class="cb-back"><svg viewBox="0 0 90 100" preserveAspectRatio="none"><defs><linearGradient id="cb-plate" x2="1"><stop stop-color="#2c343d"/><stop offset=".6" stop-color="#47525e"/><stop offset="1" stop-color="#6d6353"/></linearGradient>`
  + `<linearGradient id="cb-bolt" x2="0" y2="1"><stop stop-color="#e3e9ee"/><stop offset=".5" stop-color="#9ba6b1"/><stop offset="1" stop-color="#57636f"/></linearGradient></defs>`
  + RODS.map(y => `<rect x="-3.5" y="${y - 3.6}" width="14" height="7.2" rx="1.6" fill="url(#cb-bolt)" stroke="#20272e"/>`).join('')
  + `<rect width="90" height="100" rx="4.5" fill="url(#cb-plate)"/><rect x="6" y="7" width="78" height="86" rx="3.5" fill="#000" fill-opacity=".2" stroke="#fff" stroke-opacity=".12"/>`
  + `<g fill="none" stroke-linejoin="round"><path d="${RODS.map(rod).join('')}" stroke="#1d242b" stroke-width="5.4"/><path d="${RODS.map(rod).join('')}" stroke="#94a0ab" stroke-width="3.6"/><path d="${RODS.map(rod).join('')}" stroke="#dbe2e8" stroke-width=".9"/></g>`
  + RODS.map(y => `<rect x="10" y="${y - 5}" width="7" height="10" rx="1.4" fill="#5c6874" stroke="#1d242b"/>`).join('')
  + `<circle cx="47" cy="50" r="11.5" fill="#56626e" stroke="#1d242b" stroke-width="1.2"/><circle cx="47" cy="50" r="7.6" fill="url(#cb-bolt)" stroke="#1d242b"/><circle cx="47" cy="50" r="2.4" fill="#3a444e"/></svg></div>`;

// A city at night, its towers black against the sky, a window lit here and
// there; drawn once, the same every time (600 by 200).
export const SKYLINE = (() => {
  let seed = 7, x = -4, towers = '', lit = '';
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  while (x < 604) {
    const w = 18 + Math.floor(r() * 30), h = 50 + Math.floor(r() * 140), top = 200 - h;
    towers += `M${x} 200V${top}H${x + w}V200Z`;
    if (r() < 0.25) towers += `M${x + w / 2 - 2} ${top}V${top - 14 - r() * 16}H${x + w / 2 + 2}V${top}Z`;
    else if (r() < 0.3) towers += `M${x + 3} ${top}V${top - 10}H${x + w - 3}V${top}Z`;
    for (let y = top + 8; y < 192; y += 9) for (let wx = x + 4; wx < x + w - 5; wx += 7) if (r() < 0.09) lit += `M${wx} ${y}h3v4h-3Z`;
    x += w + Math.floor(r() * 3);
  }
  return `<svg class="cb-city" viewBox="0 0 600 200" preserveAspectRatio="xMidYMax slice"><path d="${towers}" fill="#07080f"/><path d="${lit}" fill="#ffd77a"/></svg>`;
})();
// The window on the wall: the sky, the moon, a searchlight sweeping it, the city.
export const NIGHT = `<i class="cb-moon"></i><i class="cb-beam"></i>${SKYLINE}`;

// A song's opening, as a lock: { song, notes: [{ midi, pitch, at, for }],
// keys, black }; or null if it doesn't suit (too few notes, or too few
// different ones, or out of the keys).
export function heist(song) {
  const tops = new Map();
  for (const n of song.notes) if (n.hand === 'right' && !(tops.get(n.t)?.midi > n.midi)) tops.set(n.t, n);
  const all = [...tops.values()].sort((a, b) => a.t - b.t), some = all.slice(0, LENGTH);
  if (some.length < LENGTH || some.some(n => n.koron)) return null;   // (a koron has no key)
  const midis = some.map(n => n.midi);
  if (new Set(midis).size < 3) return null;
  const keys = WINDOWS.find(([a, b]) => Math.min(...midis) >= a && Math.max(...midis) <= b);
  if (!keys) return null;
  const beat = 60 / song.tempo;
  let at = 0;
  const notes = some.map((n, i) => {
    const gap = all[i + 1] ? (all[i + 1].t - n.t) * beat : LAST;
    const note = { midi: n.midi, pitch: n.pitch, beats: n.dur, at, for: i < LENGTH - 1 ? clamp(SHORTEST, gap, LONGEST) : LAST };
    at += note.for;
    return note;
  });
  return { song, notes, keys, black: midis.some(isBlack) };
}
// All of them; of two songs that start alike, the first.
export function heists(songs) {
  const seen = new Set();
  return songs.map(heist).filter(h => {
    const key = h && h.notes.map(n => n.midi).join();
    if (!h || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// The day, where she is: '2026-12-25'.
export const dayOf = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// The day's tune: of those on the white keys, by the date, in an order
// shuffled once (the same for everyone), so none comes again till all have.
export function daily(all, day = dayOf()) {
  const pool = all.filter(t => !t.black).sort((a, b) => (a.song.id < b.song.id ? -1 : 1));
  if (!pool.length) return null;
  const [y, m, d] = day.split('-').map(Number), n = Math.round(Date.UTC(y, m - 1, d) / 864e5);
  let seed = 0x5eed;
  const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const order = pool.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return pool[order[((n % pool.length) + pool.length) % pool.length]];
}
// Another, to practise: not one of those just played, nor the day's.
export function another(all, { black = false, recent = [], not = null } = {}, random = Math.random) {
  const pool = all.filter(t => (black || !t.black) && t !== not), fresh = pool.filter(t => !recent.includes(t.song.id));
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(random() * from.length)];
}

// A try, note by note: 'right', or which way the right one is, and whether
// it's the same note in another octave: { up, octave }.
export const judge = (guess, notes) => guess.map((m, i) => {
  const a = notes[i].midi;
  return m === a ? 'right' : { up: a > m, octave: (a - m) % 12 === 0 };
});
// What the tries so far leave for a note of the tune: is this key still
// possible there?
export function could(rows, i, midi, black = true) {
  if (!black && isBlack(midi)) return false;
  for (const { notes, marks } of rows) {
    const g = notes[i], k = marks[i];
    if (k === 'right') return midi === g;
    if (k.up ? midi <= g : midi >= g) return false;
    if (k.octave ? (midi - g) % 12 !== 0 : (midi - g) % 12 === 0) return false;
  }
  return true;
}

// `scene`: over the keys, where it's drawn; sing(midi, seconds): a note
// sounded; name(midi, pitch): its name, on a dial; light(midi, how): a
// key's help for the next note ('found': lit, it's the one; a judgement,
// { up, octave }: its arrow; null: none); rule(midis): the keys no longer possible for any note not found;
// onChange: any change of state.
export class Burglar {
  constructor({ scene, sing, name, light, rule, onChange }) {
    Object.assign(this, { scene, sound: sing, name, light, rule, onChange, state: 'ready', paused: false, manual: false, telling: [] });
    this.idle();
  }

  // The safe, shut, and an empty notepad: before a tune.
  idle(keys = WINDOWS[0]) {
    this.stop();
    this.tune = null;
    this.draw(keys);
  }

  // `rows`: tries made already (the day's, come back to); `heard`: the
  // tune heard already; `black`: may it have black keys?
  start(tune, { rows = [], heard = false } = {}) {
    this.stop();
    this.tune = tune;
    this.rows = [];
    this.now = [];
    this.heard = heard;
    this.result = null;
    this.draw(tune.keys);
    for (const notes of rows) this.add(notes, false);
    const won = this.rows.at(-1)?.marks.every(k => k === 'right');
    if (won || this.rows.length >= TRIES) { this.end(won, false); return; }
    this.to('guess', this.first());
    this.ready();
  }

  // Put away: silent, nothing left moving.
  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.quiet();
    this.state = 'ready';
    this.paused = false;
    this.cue();
  }

  // Paused, silent; and on: a try being judged from where it was, the tune
  // she was hearing from its start.
  pause(on = !this.paused) {
    if (this.state === 'ready' || this.state === 'open' || on === this.paused) return;
    this.paused = on;
    if (on) { this.hush?.(); this.hush = null; }
    else if (this.state === 'hear') { this.at = 0; this.time = -0.2; }
    if (!on && this.state !== 'guess') this.run();
    this.onChange?.();
  }

  to(state, say) {
    this.state = state;
    this.time = 0;
    this.scene.dataset.state = state;
    if (say !== undefined) this.scene.querySelector('.cb-say b').textContent = say;
    this.scene.querySelector('.cb-hear').hidden = !(state === 'guess' && !this.heard && this.rows.length >= HINT_AFTER);
    this.scene.querySelector('.cb-undo').hidden = !(state === 'guess' && this.now.length);
    this.cue();
    this.onChange?.();
  }

  // A key struck: the next note of this try.
  strike(midi) {
    if (this.state !== 'guess' || this.paused) return;
    const i = this.now.length;
    this.now.push(midi);
    this.dial(i, midi);
    this.perform(i);
    this.drawRow(this.rows.length, this.now);
    if (this.now.length === LENGTH) this.check();
    else this.to('guess', MORE[i]);
  }
  // The last note of this try, taken back.
  undo() {
    if (this.state !== 'guess' || this.paused || !this.now.length) return;
    const i = this.now.length - 1;
    this.now.pop();
    this.dial(i, null);
    this.drawRow(this.rows.length, this.now);
    this.to('guess', i ? MORE[i - 1] : this.first());
  }

  // Five notes: played back in the tune's rhythm, each dial turning to say.
  check() {
    this.at = 0;
    this.trying = { notes: this.now, marks: judge(this.now, this.tune.notes) };
    this.to('check', 'Click, click…');
    this.time = -0.35;
    this.run();
  }
  // The tune itself, once, after three tries.
  hear() {
    if (this.state !== 'guess' || this.paused || this.heard || this.rows.length < HINT_AFTER) return;
    this.heard = true;
    this.at = 0;
    this.to('hear', 'Listen…');
    this.time = -0.2;
    this.run();
    this.onChange?.();
  }
  run() {
    let was = performance.now();
    const frame = now => {
      if (this.paused || this.state !== 'check' && this.state !== 'hear') { this.raf = 0; return; }
      this.raf = requestAnimationFrame(frame);
      if (!this.manual) this.step(Math.min(0.05, (now - was) / 1000));
      was = now;
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(frame);
  }

  step(s) {
    if (this.paused || this.state !== 'check' && this.state !== 'hear') return;
    this.time += s;
    const { notes } = this.tune;
    while (this.at < LENGTH && this.time >= notes[this.at].at) {
      const i = this.at++, n = notes[i];
      this.perform(i);
      if (this.state === 'hear') { this.hush = this.sound(n.midi, n.for); continue; }
      this.hush = this.sound(this.trying.notes[i], n.for);
      this.mark(i, this.trying.marks[i]);
    }
    const last = notes[LENGTH - 1];
    if (this.at < LENGTH || this.time < last.at + last.for + (this.state === 'hear' ? 0.2 : AFTER)) return;
    if (this.state === 'hear') { this.to('guess', 'Now you!'); return; }
    this.add(this.trying.notes, true);
    this.trying = null;
    const won = this.rows.at(-1).marks.every(k => k === 'right');
    if (won || this.rows.length >= TRIES) this.end(won, true);
    else { this.to('guess', this.after()); this.ready(); }
  }

  // A try, judged, kept: on the notepad, and its dials as it left them.
  add(notes, shown) {
    const marks = judge(notes, this.tune.notes);
    this.rows.push({ notes, marks });
    this.drawRow(this.rows.length - 1, notes, marks);
    if (!shown) marks.forEach((k, i) => this.mark(i, k, notes[i], true));
    this.now = [];
  }
  // Said as a try starts.
  first() { return this.rows.length ? this.after() : 'Start on the lit key: the first note.'; }
  // What the last try says, in a few words.
  after() {
    const { marks } = this.rows.at(-1), right = marks.filter(k => k === 'right').length;
    const octave = marks.some(k => k.octave), left = TRIES - this.rows.length;
    const said = right === LENGTH - 1 ? 'So close! One to go.' : right > 1 ? `${right} right! Follow the arrows.` : 'Follow the arrows: higher, or lower.';
    return octave ? `${said} Blue: right note, other octave.` : left === 1 ? `${said} Last try!` : said;
  }
  // A new try: the keys no longer possible, dimmed.
  ready() {
    const { notes, keys, black } = this.tune;
    const open = notes.map((_, i) => i).filter(i => !this.rows.some(r => r.marks[i] === 'right'));
    const out = [];
    for (let m = keys[0]; m <= keys[1]; m++) if (!open.some(i => could(this.rows, i, m, black))) out.push(m);
    this.rule(out);
    this.drawRow(this.rows.length, []);
    for (let i = 0; i < LENGTH; i++) this.dial(i, undefined);
  }

  // The help for the note to play next, on the keys: its key lit if it's
  // found (the first is given); else, of the keys tried for it, the
  // highest that was too low and the lowest that was too high, with their
  // arrows (blue: the right note, in another octave): it's between them.
  cue() {
    for (const [m] of this.cued || []) this.light(m, null);
    this.cued = [];
    const i = this.now?.length;
    if (this.state !== 'guess' || !this.tune || i >= LENGTH) return;
    const found = this.found(i);
    if (found !== undefined) this.cued.push([found, 'found']);
    else {
      let up, down;
      for (const { notes, marks } of this.rows) {
        const m = notes[i], k = marks[i];
        if (k.up && !(up?.[0] >= m)) up = [m, k];
        if (!k.up && !(down?.[0] <= m)) down = [m, k];
      }
      this.cued.push(...[up, down].filter(Boolean));
    }
    for (const [m, how] of this.cued) this.light(m, how);
  }
  // A note of the tune, if found: the first's given.
  found(i) {
    return this.rows?.find(r => r.marks[i] === 'right')?.notes[i] ?? (i === 0 ? this.tune?.notes[0].midi : undefined);
  }

  end(won, shown) {
    this.rule([]);
    this.result = { song: this.tune.song, tries: this.rows.length, won };
    this.tune.notes.forEach((n, i) => this.mark(i, 'right', n.midi, true));
    // In the safe: the tune, on a staff.
    const inside = this.scene.querySelector('.cb-inside');
    inside.innerHTML = this.staff(this.tune.notes.map(n => n.midi), () => 'n', null, this.tune.notes.map(n => n.beats)) + '<button type="button" class="cb-again" title="Hear the tune again">♪ Again</button>';
    this.to('open', won ? 'Click! You cracked it!' : 'Here’s the tune!');
    if (shown) this.tell(800);   // (as the door opens; not when come back to)
  }
  // The safe's tune, after so long (ms): each note glowing as it sounds, its
  // cat singing.  Again, as often as she likes, from its start (♪ Again).
  tell(after = 0) {
    if (this.state !== 'open') return;
    this.quiet();
    this.scene.toggleAttribute('data-again', !after);
    const { notes } = this.tune, heads = this.scene.querySelectorAll('.cb-inside .n');
    const at = (ms, what) => this.telling.push(setTimeout(what, after + ms));
    notes.forEach((n, i) => at(n.at * 1000, () => {
      this.hush = this.sound(n.midi, n.for);
      this.perform(i);
      heads.forEach((h, j) => h.classList.toggle('on', j === i));
    }));
    const last = notes[LENGTH - 1];
    at((last.at + last.for) * 1000 + 300, () => heads[LENGTH - 1].classList.remove('on'));
  }
  // What's sounding, and still to come of the tune told: no more.
  quiet() {
    for (const t of this.telling) clearTimeout(t);
    this.telling = [];
    this.hush?.();
    this.hush = null;
    for (const h of this.scene.querySelectorAll('.cb-inside .n.on')) h.classList.remove('on');
  }

  // ---- Drawing ----
  draw(keys) {
    this.keys = keys;
    const cats = [1, 2, 3, 4, 5].map(k => `<span data-cat="${k}">${caper(catFor(k))}${MOUTH}</span>`).join('');
    const dials = Array.from({ length: LENGTH }, () => '<span class="cb-dial"><b class="cb-win">?</b><i class="cb-knob"></i></span>').join('');
    this.scene.innerHTML = `<div class="cb-window">${NIGHT}</div><div class="cb-safe"><div class="cb-lamp"></div><div class="cb-cats">${cats}</div><div class="cb-box"><div class="cb-inside"></div>`
      + `<div class="cb-door"><div class="cb-dials">${dials}</div>${WHEEL}${BACK}</div></div></div>`
      + `<div class="cb-side"><div class="cb-say"><b></b><button type="button" class="cb-hear" hidden title="Hear the tune, once">♪ Hear it</button><button type="button" class="cb-undo" hidden title="Take back the last note">⌫ Undo</button></div>`
      + `<div class="cb-pad">${Array.from({ length: TRIES }, () => '<div class="cb-row"></div>').join('')}</div></div>`;
    this.scene.dataset.state = 'ready';
    for (let i = 0; i < TRIES; i++) this.drawRow(i, []);
    this.fit();
  }

  // The notepad's tries as big as the room lets them be: in one column,
  // two or three, whichever gives the biggest.
  fit() {
    for (const win of this.scene.querySelectorAll('.cb-win')) this.fitName(win);
    const side = this.scene.querySelector('.cb-side'), pad = this.scene.querySelector('.cb-pad'), svg = pad?.querySelector('svg');
    if (!side || !svg || !side.clientWidth) return;
    const box = svg.viewBox.baseVal, aspect = box.width / box.height, edge = 2 * 10 + 12;   // (its padding, and the gaps)
    const W = this.scene.clientWidth * 0.92 - this.scene.querySelector('.cb-safe').offsetWidth - 70 - edge, H = side.clientHeight - this.scene.querySelector('.cb-say').offsetHeight - edge - 10;
    let best = { h: 0 };
    for (let cols = 1; cols <= 3; cols++) {
      const rows = Math.ceil(TRIES / cols), h = Math.min((H - 4 * (rows - 1)) / rows, (W - 12 * (cols - 1)) / cols / aspect);
      if (h > best.h * 1.04) best = { h, cols };
    }
    const h = Math.max(20, Math.floor(Math.min(best.h, this.scene.clientHeight * 0.2)));   // (not so big it hides the room)
    pad.style.gridTemplateColumns = `repeat(${best.cols}, ${Math.floor(h * aspect)}px)`;
    pad.style.gridAutoRows = `${h}px`;
  }

  // A dial: the note played into it; with none, at rest: its note if
  // found (the first, given), else what the last try said of it.
  dial(i, midi) {
    const d = this.scene.querySelectorAll('.cb-dial')[i];
    if (!d) return;
    if (midi !== undefined && midi !== null) { this.show(d, midi, 'now'); return; }
    const found = this.found(i);
    if (found !== undefined) this.show(d, found, 'right');
    else this.show(d, null, this.rows?.at(-1)?.marks[i] || null);
  }
  // The result on a dial.
  mark(i, k, midi = this.trying?.notes[i], still = false) {
    const d = this.scene.querySelectorAll('.cb-dial')[i];
    this.show(d, midi, k);
    if (k === 'right' && !still) {
      const cat = this.scene.querySelector(`.cb-cats [data-cat="${i + 1}"]`);
      cat.classList.remove('got'); void cat.offsetWidth; cat.classList.add('got');
    }
    d.classList.remove('turns'); void d.offsetWidth; d.classList.add('turns');
  }
  // The cat over a dial leaps and sings: its note's sounded.
  perform(i) {
    const cat = this.scene.querySelector(`.cb-cats [data-cat="${i + 1}"]`);
    cat.classList.remove('sings', 'got');
    void cat.offsetWidth;   // (again, though it's just sung)
    cat.classList.add('sings');
  }
  // A name too wide for its window (Sol♯), smaller: the dials are all one size.
  fitName(win) {
    win.style.fontSize = '';
    const text = document.createRange();
    text.selectNodeContents(win);
    const wide = text.getBoundingClientRect().width / win.getBoundingClientRect().width;   // (of its window's, however that's turned)
    if (wide > 0.84) win.style.fontSize = `${(parseFloat(getComputedStyle(win).fontSize) * 0.84 / wide).toFixed(1)}px`;
  }
  show(d, midi, k) {
    const win = d.querySelector('.cb-win');
    d.className = 'cb-dial' + (k === 'right' ? ' right' : k === 'now' ? ' now' : k?.octave ? ' octave' : k ? ' off' : '');
    if (midi !== null && midi !== undefined) d.querySelector('.cb-knob').style.transform = `rotate(${(midi - 72) * 15}deg)`;
    win.lang = '';
    if (k === 'right' || k === 'now') {
      const name = this.name(midi, this.spell(midi));
      win.textContent = name;
      win.lang = /[؀-ۿ]/.test(name) ? 'fa' : '';
    } else win.textContent = k ? (k.up ? '↑' : '↓') : '?';
    this.fitName(win);
    if (win.lang && document.fonts.status === 'loading') document.fonts.ready.then(() => this.fitName(win));
  }

  // How a note is written: as in the tune, if it's one of its own; else a
  // white key plain, a black one sharp (flat, in a tune with flats).
  spell(midi) {
    const own = this.tune?.notes.find(n => n.midi === midi);
    if (own) return own.pitch;
    const flats = this.tune?.notes.some(n => n.pitch.alter < 0);
    const pc = ((midi % 12) + 12) % 12, octave = Math.floor(midi / 12) - 1, b = [1, 3, 6, 8, 10].indexOf(pc);
    const [step, alter] = b < 0 ? ['C D EF G A B'[pc], 0] : flats ? ['DEGAB'[b], -1] : ['CDFGA'[b], 1];
    const index = 'CDEFGAB'.indexOf(step);
    return { step, alter, octave, midi, diatonic: octave * 7 + index };
  }

  // A try on the notepad: its notes on a treble staff, each coloured as
  // judged, its arrow under it.
  drawRow(r, notes, marks) {
    const row = this.scene.querySelectorAll('.cb-row')[r];
    if (!row) return;
    row.className = 'cb-row' + (marks ? ' done' : notes.length || (this.state !== 'ready' && r === this.rows?.length) ? ' now' : '');
    row.innerHTML = this.staff(notes, i => !marks ? 'now' : marks[i] === 'right' ? 'right' : marks[i].octave ? 'octave' : 'off', marks);
  }
  // Notes on a treble staff with room for the tune's keys (an svg): each
  // a <g> of the class kind(i), with its arrow under it if judged wrong;
  // given their lengths (`beats`), as written: stems, flags, dots.
  staff(notes, kind, marks, beats) {
    const S = 10, [lo, hi] = this.keys, dOf = m => this.spell(m).diatonic;
    const top = Math.max(dOf(hi), 38) + 1.5, bottom = Math.min(dOf(lo), 30) - 1.5;
    const step = beats ? 38 : 31;   // (room for flags, and a sharp after one)
    const y = d => (top - d) * S / 2, H = y(bottom) + 2.4 * S, W = 34 + LENGTH * step + 4;
    let out = '';
    for (let d = 30; d <= 38; d += 2) out += `<path class="line" d="M2 ${y(d)}H${W - 2}"/>`;
    out += `<text class="clef" x="5" y="${y(32)}"></text>`;
    notes.forEach((m, i) => {
      const p = this.spell(m), x = 40 + i * step, at = y(p.diatonic), k = marks?.[i];
      let g = '';
      for (let d = 28; d >= p.diatonic; d -= 2) g += `<path class="line" d="M${x - 4} ${y(d)}H${x + 15.8}"/>`;
      for (let d = 40; d <= p.diatonic; d += 2) g += `<path class="line" d="M${x - 4} ${y(d)}H${x + 15.8}"/>`;
      if (p.alter) g += `<text x="${x - 2.5 - (p.alter > 0 ? 9.96 : 9.04)}" y="${at}">${p.alter > 0 ? '' : ''}</text>`;
      const [head, flags, dot] = beats && SHAPES[beats[i]] || ['\ue0a4', 0, 0];
      g += `<text x="${x}" y="${at}">${head}</text>`;
      if (beats && head !== '\ue0a2') {
        const up = p.diatonic < 34, sx = up ? x + 11.8 - 0.6 : x + 0.6, end = up ? at - 35 - Math.max(0, flags - 1) * 5 : at + 35 + Math.max(0, flags - 1) * 5;
        const [flag, anchor] = flags ? FLAG[flags][up ? 'up' : 'down'] : [null, 0];
        g += `<path class="stem" d="M${sx} ${at + (up ? -1.68 : 1.68)}V${end - anchor * S}"/>`;
        if (flag) g += `<text x="${sx - 0.6}" y="${end}">${flag}</text>`;
      }
      if (beats && dot) g += `<circle class="dot" cx="${x + (head === '\ue0a2' ? 16.88 : 11.8) + 5.5}" cy="${at - (p.diatonic % 2 ? 0 : 5)}" r="2"/>`;
      if (k && k !== 'right') {
        const ax = x + 5.9, ay = y(bottom) + 1.2 * S;
        g += k.up ? `<path class="arrow" d="M${ax} ${ay + 7}V${ay - 7}M${ax - 5} ${ay - 2}L${ax} ${ay - 7}L${ax + 5} ${ay - 2}"/>` : `<path class="arrow" d="M${ax} ${ay - 7}V${ay + 7}M${ax - 5} ${ay + 2}L${ax} ${ay + 7}L${ax + 5} ${ay + 2}"/>`;
      }
      out += `<g class="${kind(i)}">${g}</g>`;
    });
    return `<svg viewBox="0 0 ${W} ${H.toFixed(1)}">${out}</svg>`;
  }

}
