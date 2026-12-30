// Space Cats: a game of reading notes.  A cat floats down, hung from a
// note on a staff; its key played, the cat bursts into its flower.  Come
// down before that, the dogs running about below chase it off, and its key
// lights up; the note's back soon.  Ten cats to a round.  Nobody loses:
// each cat caught, the next comes a little faster, and one landed,
// slower; and another note for the next round, when she knows these.
//
// Where a cat comes down says nothing of its key (never over it), nor do
// the dogs, who follow the cat.
//
// It all goes by step(seconds), so a test can play it on a clock of its own.

import { parsePitch } from './music.js';
import { catSvg, catFor, flowerSvg } from './cats.js';

// The notes for each hand, in the order they join: from middle C up for
// the right, on the treble staff, and down for the left, on the bass; for
// both, out from middle C, one side and the other.
const notes = (names, hand) => names.split(' ').map(n => ({ ...parsePitch(n), hand, id: n }));
const right = notes('C4 D4 E4 F4 G4 A4 B4 C5 D5 E5 F5 G5', 'right');
const left = notes('C4 B3 A3 G3 F3 E3 D3 C3 B2 A2 G2 F2', 'left');
export const NOTES = { left, right, both: right.flatMap((n, i) => i ? [left[i], n] : [n]) };
export const FEWEST = 2;
// The black key between two of them, both ways it's written: the lower's
// sharp and the upper's flat (none between B and C, or E and F).
const blacks = new Map();
function between(a, b) {
  if (b.midi - a.midi !== 2) return [];
  if (!blacks.has(a)) blacks.set(a, [notes(a.id.replace(/\d/, '#$&'), a.hand)[0], notes(b.id.replace(/\d/, 'b$&'), b.hand)[0]]);
  return blacks.get(a);
}
const FIRST = 5, ROUND = 10;   // (a round: each finger's flower twice)
const KNOWN = 0.9;   // so much of a round found at once: another note in the next
const PRACTISE = 0.6;   // so much of a round of practice, the notes to practise
const SLOW = 11, FAST = 4;          // seconds to come down
const QUICKER = 0.1, EASIER = 0.15;   // of the way from slow to fast: each cat caught, and each landed
const CAUGHT = 1.3, LANDED = 2.6;   // seconds, till the next cat
const EAR = 72;   // the microphone's corner, its width
const FLOWERING = 700;              // ms

// A note on its hand's staff, 13 by 10 staff spaces (10 units each; the
// glyphs as in sheet.js: Bravura's, 40 to the em, a head's origin at its left).
export function noteSvg({ diatonic, hand, alter }) {
  const S = 10, bottom = 7 * S, x = 8 * S, w = 1.18 * S;
  const low = hand === 'left' ? 18 : 30;   // the bottom line: G2, or E4
  const y = d => bottom - (d - low) * S / 2;
  const line = (x1, x2, at) => `<path d="M${x1} ${at}H${x2}"/>`;
  let lines = '';
  for (let i = 0; i < 5; i++) lines += line(8, 122, bottom - i * S);
  for (let d = low - 2; d >= diatonic; d -= 2) lines += line(x - 5, x + w + 5, y(d));
  for (let d = low + 10; d <= diatonic; d += 2) lines += line(x - 5, x + w + 5, y(d));
  const up = diatonic < low + 4, at = y(diatonic), sx = up ? x + w - 0.6 : x + 0.6;
  // (The G clef on the G line, the F clef on the F line.)
  const clef = hand === 'left' ? `<text x="12" y="${bottom - 3 * S}">\uE062</text>` : `<text x="12" y="${bottom - S}">\uE050</text>`;
  return `<svg class="staff" viewBox="0 0 130 100"><g class="lines">${lines}</g>`
    + `<path class="stem" d="M${sx} ${at + (up ? -1.7 : 1.7)}V${at + (up ? -35 : 35)}"/>`
    + (alter ? `<text class="acc" x="${x - 2.5 - (alter > 0 ? 9.96 : 9.04)}" y="${at}">${alter > 0 ? '\uE262' : '\uE260'}</text>` : '')
    + `${clef}<text x="${x}" y="${at}">\uE0A4</text></svg>`;
}

// The dogs, running to the right, dressed for space: a glass helmet, and
// a collar with a star.  One with a floppy ear and a white chest, one
// with spots, an ear up and a patch on its eye.  PLACEHOLDERS, as the
// cats' coats are.
export const DOGS = [
  { coat: '#c98d55', dark: '#8f5c30', collar: '#4aa8b5', marks: '<path d="M52 53Q70 53 72 40Q62 38 52 53Z" fill="#f4e6d4"/>',
    ear: 'M68 10Q56 14 60 32Q68 34 72 16Z' },
  { coat: '#efe4d6', dark: '#a98b6b', collar: '#c84e4e', marks: '<g fill="#a98b6b"><ellipse cx="29" cy="34" rx="7" ry="5"/><ellipse cx="47" cy="44" rx="5.5" ry="4"/><ellipse cx="80" cy="19" rx="6.5" ry="7"/></g>',
    ear: 'M62 17Q60 2 65-3Q73 2 75 11Z' },
];
// (In pieces: the tail and each leg a drawing of its own, over one box,
// so that each swings as a whole, a transform the graphics chip does;
// swung inside one drawing, the dogs were drawn again every frame.)
const PIECE = (cls, at, body) => `<svg class="${cls}" viewBox="0 0 100 70" style="transform-origin:${at}">${body}</svg>`;
export const dogSvg = ({ coat, dark, collar, marks, ear }) => `<i class="pup">
  ${PIECE('tail', '18% 48.6%', `<path d="M18 34 Q4 26 7 12" fill="none" stroke="${coat}" stroke-width="7" stroke-linecap="round"/>`)}
  ${PIECE('leg a', '26% 65.7%', `<path d="M26 46V64" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>`)}
  ${PIECE('leg b', '35% 65.7%', `<path d="M35 46V64" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>`)}
  ${PIECE('leg b', '57% 65.7%', `<path d="M57 46V64" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>`)}
  ${PIECE('leg a', '66% 65.7%', `<path d="M66 46V64" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>`)}
  <svg viewBox="0 0 100 70">
  <rect x="14" y="27" width="58" height="26" rx="13" fill="${coat}"/>
  <circle cx="74" cy="24" r="16" fill="${coat}"/><rect x="76" y="23" width="21" height="13" rx="6.5" fill="${coat}"/>
  ${marks}
  <circle cx="95" cy="26" r="3.6" fill="#2b2b2b"/><circle cx="80" cy="19" r="2.6" fill="#2b2b2b"/><circle cx="80.8" cy="18.2" r=".9" fill="#fff"/>
  <path d="M85 35 Q87 44 91 35Z" fill="#e8798c"/>
  <path d="${ear}" fill="${dark}"/>
  <circle cx="80" cy="20" r="26" fill="#ffd6e2" fill-opacity=".14" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/>
  <path d="M63 9Q68 1 77-1" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>
  <path d="M60 37Q67 47 81 46" fill="none" stroke="${collar}" stroke-width="5" stroke-linecap="round"/>
  <path d="M71 45l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6Z" fill="#ffd45e"/>
  </svg></i>`;

// A shooting star, its tail a piece of the circle it falls along (a
// big one, its middle 720 straight below), thinner to its end.
const SHOOTING = (() => {
  const at = (deg, r) => `${(r * Math.sin(deg * Math.PI / 180)).toFixed(1)} ${(720 - r * Math.cos(deg * Math.PI / 180)).toFixed(1)}`;
  const side = way => Array.from({ length: 13 }, (_, i) => at(-10 + 10 * i / 12, 720 + way * 1.9 * i / 12));
  return `<svg width="1" height="1"><linearGradient id="tail"><stop stop-color="#ffd9a0" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>`
    + `<path d="M${[...side(1), ...side(-1).reverse()].join('L')}Z" fill="url(#tail)"/><circle r="5" fill="#ffe9b8" opacity=".35"/><circle r="2.4" fill="#fff"/></svg>`;
})();

const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

// `sky`: where they come down; `kb`: the keys under it.  onChange: a cat
// caught or landed, or a round's start or end; show(note, on): its key
// lit, or not; name(note): { text, lang }, as the notes are named.
export class SpaceCats {
  constructor({ sky, kb, onChange, show, name, random = Math.random }) {
    Object.assign(this, { sky, kb, onChange, show, name, random, state: 'ready', manual: false });
    this.whites = true;   // (one of the two, at least)
    this.blacks = false;
    this.weights = new Map();   // note → how often it comes, 1 if not here
    this.choose(NOTES.right);
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  // The notes there are, and those to play with, a range of them: the
  // first so many, or from one to another (ids).
  choose(notes, some = FIRST) {
    this.notes = [...notes].sort((a, b) => a.midi - b.midi);
    const of = Array.isArray(some) ? notes.filter(n => some.includes(n.id)) : [];
    const at = (of.length ? of : notes.slice(0, Array.isArray(some) ? FIRST : some)).map(n => this.notes.indexOf(n));
    this.range(Math.min(...at), Math.max(...at));
  }
  range(from, to) {
    this.from = clamp(0, from, this.notes.length - FEWEST);
    this.to = clamp(this.from + FEWEST - 1, to, this.notes.length - 1);
    this.chosen = this.notes.slice(this.from, this.to + 1);
  }
  // What may come: those, and with the black keys, the ones among them.
  // (Only the black ones, and none among them, as from E to F: the white.)
  get pool() {
    if (!this.blacks) return this.chosen;
    const all = this.chosen.flatMap((n, i, all) => i ? [...between(all[i - 1], n), n] : [n]), some = this.whites ? all : all.filter(n => n.alter);
    return some.length ? some : all;
  }
  // One more, on the side with more notes left (of only black ones, as far
  // as the next of them); returns what's new.
  grow() {
    const was = this.pool;
    for (let i = 0; i < 3 && this.pool.length <= was.length; i++) {
      const below = this.from, above = this.notes.length - 1 - this.to;
      if (below > above) this.range(this.from - 1, this.to); else this.range(this.from, this.to + 1);
    }
    return this.pool.filter(n => !was.includes(n) && (this.blacks && !this.whites || !n.alter));
  }

  // Its clock.  (None while paused: it may be left so a while.)
  run() {
    let was = performance.now();
    const frame = now => {
      if (this.paused || this.state === 'ready' || this.state === 'over') return;
      this.raf = requestAnimationFrame(frame);
      // (The page hidden a while: on from where it was.)
      if (!this.manual) this.step(Math.min(0.05, (now - was) / 1000));
      was = now;
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(frame);
  }

  // Paused, or on with it.
  pause(on = !this.paused) {
    if (this.state === 'ready' || this.state === 'over' || on === this.paused) return;
    this.paused = on;
    if (!on) this.run();
    this.sky.classList.toggle('paused', on);
    this.onChange?.();
  }

  // these: notes to practise, the ones not found at once last round: they
  // come more than half the time, among the rest, to be read still.
  start({ these } = {}) {
    this.stop();
    this.these = these?.filter(n => this.pool.includes(n));
    if (!this.these?.length) this.these = null;
    this.pace = (this.pace || 0) * 0.4;   // 0 slow … 1 fast (another round: not from the very slowest)
    this.atOnce = 0;          // how many found at the first key struck
    this.done = [];           // the cats so far: { note, finger, caught, first (at the first key) }
    this.found = new Set();   // the notes whose key she found at once
    this.back = [];           // the ones missed: { note, wait }
    this.last = null;
    this.dogs = DOGS.map((dog, i) => {
      const el = document.createElement('div');
      el.className = 'dog';
      el.innerHTML = dogSvg(dog);
      this.sky.append(el);
      return { el, x: this.sky.clientWidth * (i ? 0.85 : 0.1), to: 1 };
    });
    this.wish = 6;   // seconds till a shooting star
    this.next();
    this.tell();
    this.run();
    this.onChange?.();
  }

  // How to play, in the first round only: beside the first cat, where
  // there's more room, or under it on a narrow screen.
  tell() {
    if (this.told) return;
    this.told = true;
    const how = document.createElement('div'), W = this.sky.clientWidth, { x, el } = this.cat, half = el.offsetWidth / 2 + 20;
    how.className = 'how';
    how.textContent = 'Read the note and play it to save the cat! Tap the sky to hear it.';
    if (W >= 700) {
      how.classList.add('beside');
      how.style[x < W / 2 ? 'left' : 'right'] = `${x < W / 2 ? x + half : W - x + half}px`;
    }
    how.addEventListener('animationend', () => how.remove());
    this.sky.append(how);
  }

  // Put away: nothing left moving, or on the page.
  stop() {
    cancelAnimationFrame(this.raf);
    if (this.lit) this.show?.(this.lit, false);
    this.lit = this.cat = null;
    this.dogs = [];
    this.sky.replaceChildren();
    this.sky.classList.remove('paused');
    this.paused = false;
    this.state = 'ready';
  }

  // (A black key's two are as often as one white key's note.)
  weight(n) { return (this.weights.get(n) ?? 1) * (n.alter ? 0.5 : 1); }
  pick() {
    // (The notes changed, in a pause: one missed that's no longer among them doesn't come back.)
    this.back = this.back.filter(b => this.pool.includes(b.note));
    for (const b of this.back) b.wait--;
    const due = this.back.findIndex(b => b.wait <= 0 && b.note !== this.last);
    if (due >= 0) return this.back.splice(due, 1)[0].note;
    // (Not the same one twice running, but with so few that she'd know the next.)
    const pool = this.pool, all = pool.filter(n => n.midi !== this.last?.midi || pool.length < 4);
    const some = all.filter(n => !this.back.some(b => b.note === n)), from = some.length ? some : all;
    // (One she knows less often; one to practise, more than half the time.)
    const sum = (ns, w = n => this.weight(n)) => ns.reduce((sum, n) => sum + w(n), 0), focus = from.filter(n => this.these?.includes(n));
    const rest = sum(from.filter(n => !focus.includes(n))), more = focus.length && rest ? PRACTISE / (1 - PRACTISE) * rest / sum(focus) : 1;
    const weight = n => this.weight(n) * (focus.includes(n) ? more : 1);
    let r = this.random() * sum(from, weight);
    return from.find(n => (r -= weight(n)) < 0) || from.at(-1);
  }

  next() {
    this.sky.querySelector('.its-name')?.remove();
    if (this.done.length >= ROUND) { this.end(); return; }
    const note = this.last = this.pick(), n = this.done.length, finger = n < 5 ? n + 1 : ROUND - n;   // (1 to 5, and back: a palindrome, as Hannah is)
    const el = document.createElement('div');
    el.className = 'faller';
    el.innerHTML = `<div class="chute">${noteSvg(note)}</div>`
      + '<svg class="ropes" viewBox="0 0 130 24" preserveAspectRatio="none"><path d="M6 0 58 24M44 0 63 24M86 0 67 24M124 0 72 24"/></svg>'
      + `<div class="flyer">${catSvg(catFor(finger))}<i class="helmet"></i></div>`;
    this.sky.append(el);
    this.cat = { el, note, finger, tried: false, at: 0 };
    this.place();
    this.state = 'falling';
    this.time = 0;
    this.draw();
  }

  // Somewhere across the sky, but not over its key, or near it, nor under
  // the microphone, top right.
  place() {
    const { el, note } = this.cat, W = this.sky.clientWidth, w = el.offsetWidth;
    const k = this.kb.geometry.keys[note.midi], key = k.x + k.w / 2, off = Math.max(w * 0.35, this.kb.geometry.whiteWidth * 2.5);
    const free = [[w / 2 + 6, Math.min(key - off, W - w / 2 - EAR)], [key + off, W - w / 2 - EAR]].filter(([a, b]) => b > a);
    let r = this.random() * free.reduce((sum, [a, b]) => sum + b - a, 0);
    this.cat.x = W / 2;
    for (const [a, b] of free) { if (r <= b - a) { this.cat.x = a + r; break; } r -= b - a; }
  }

  // The screen turned, or made another size.
  moved() { if (this.state === 'falling') { this.place(); this.draw(); } }

  draw() {
    const c = this.cat, room = Math.max(0, this.sky.clientHeight - c.el.offsetHeight - 4);
    const sway = this.still ? 0 : Math.sin(this.time * 1.7);
    c.y = room * c.at;
    c.el.style.transform = `translate(${c.x - c.el.offsetWidth / 2 + sway * 5}px, ${c.y}px) rotate(${sway * 2}deg)`;
  }

  step(s) {
    if (this.paused) return;
    this.time += s;
    if ((this.wish -= s) <= 0) this.shoot();
    if (this.state === 'falling') {
      this.cat.at += s / (SLOW + (FAST - SLOW) * this.pace);
      if (this.cat.at >= 1) { this.cat.at = 1; this.draw(); this.land(); } else this.draw();
    } else if (this.state === 'caught') {
      if (this.time >= CAUGHT) this.next();
    } else if (this.state === 'landed') {
      const c = this.cat;
      c.run += s * this.sky.clientWidth * 0.75 * c.way;
      c.flyer.style.transform = `translate(${c.run}px, ${this.still ? 0 : -Math.abs(Math.sin(this.time * 11)) * 16}px)`;
      if (this.time >= LANDED) {
        this.show?.(this.lit, false);
        this.lit = null;
        c.el.remove();
        this.next();
      }
    }
    if (this.state !== 'over') this.chase(s);
  }

  // The dogs: under the cat, one a little behind the other; after it, off
  // the screen; and, the cat gone in flowers, where they were.
  chase(s) {
    const W = this.sky.clientWidth, c = this.cat, landed = this.state === 'landed';
    this.dogs.forEach((d, i) => {
      const w = d.el.offsetWidth, goal = landed ? c.x + c.run - c.way * w * (1.1 + i) : clamp(w / 2, c.x + (i ? 1 : -1) * w * 0.8, W - w / 2);
      const far = this.state === 'caught' ? 0 : goal - d.x, speed = W * (landed ? 0.8 : 0.3 - 0.07 * i) * s;
      d.x += clamp(-speed, far, speed);
      const runs = Math.abs(far) > 3;
      if (runs) d.to = Math.sign(far);
      d.el.classList.toggle('runs', runs);
      d.el.classList.toggle('joy', this.state === 'caught');   // (the cat's safe: they jump for it)
      d.el.style.transform = `translateX(${d.x - w / 2}px) scaleX(${d.to})`;
    });
  }

  // The note it waits for.
  get due() { return this.state === 'falling' && !this.paused ? this.cat.note : null; }

  // The cat's note, sounded, if she asks: only heard, no key lit.
  hear() { if (this.due) this.sound?.(this.due.midi); }

  // A key struck: its cat's?  Only the first key for each cat says she
  // knows it (a hand slid along all of them finds any).
  strike(midi) {
    if (this.state !== 'falling' || this.paused) return false;
    const c = this.cat, right = midi === c.note.midi, first = !c.tried;
    c.tried = true;
    c.el.querySelector('.nearly')?.remove();
    if (!right) {
      this.nearly(c, (c.note.midi - midi) / 12);
      return false;
    }
    if (first) {
      c.first = true;
      this.atOnce++;
      this.found.add(c.note);
      this.weights.set(c.note, Math.max(0.25, (this.weights.get(c.note) ?? 1) / 2));
    }
    this.pace = Math.min(1, this.pace + QUICKER);
    this.sky.querySelector('.how')?.remove();
    this.flower(c);
    this.shoot();
    this.say(c);
    this.finish(true, 'caught');
    return true;
  }

  // Its note, but in another octave: the cat says which way to go, the
  // arrow along the keys, as long as it's octaves away.  Any other key: not
  // that one, no more (nor which way: that's to be read).
  nearly({ el, x }, octaves) {
    const b = document.createElement('div');
    b.className = 'nearly' + (x < this.sky.clientWidth / 2 ? '' : ' left');
    const long = 5 + 15 * Math.min(3, Math.abs(octaves)), arrow = `<svg viewBox="0 0 ${long} 12" style="width:${long / 16}em"><path d="${octaves > 0 ? `M1.5 6H${long - 1.5}M${long - 6} 1.5 ${long - 1.5} 6l-4.5 4.5` : `M${long - 1.5} 6H1.5M6 1.5 1.5 6 6 10.5`}"/></svg>`;
    if (octaves % 1) b.textContent = 'Not that one!';
    else b.innerHTML = octaves > 0 ? `Higher${arrow}` : `${arrow}Lower`;
    // (How to play, in the sky by the first cat, makes way for it.)
    const how = this.sky.querySelector('.how');
    if (how) how.style.visibility = 'hidden';
    b.addEventListener('animationend', () => { b.remove(); if (how) how.style.visibility = ''; });
    el.append(b);
    if (!this.still) el.querySelector('.flyer').animate([{ transform: 'none' }, { transform: 'translateY(-.9em) rotate(5deg)' }, { transform: 'none' }], { duration: 260, iterations: 2, easing: 'ease-in-out' });
  }

  land() {
    const c = this.cat;
    c.el.querySelector('.nearly')?.remove();
    this.pace = Math.max(0, this.pace - EASIER);
    this.weights.set(c.note, 2);
    this.back.push({ note: c.note, wait: 3 });   // (after two others)
    c.flyer = c.el.querySelector('.flyer');
    c.el.classList.add('landed');
    c.run = 0;
    c.way = c.x < this.sky.clientWidth / 2 ? 1 : -1;   // (the long way, to be seen)
    this.lit = c.note;
    this.show?.(c.note, true);
    this.say(c, true);
    this.finish(false, 'landed');
  }

  finish(caught, state) {
    this.done.push({ note: this.cat.note, finger: this.cat.finger, caught, first: !!this.cat.first });
    this.state = state;
    this.time = 0;
    this.onChange?.();
  }

  // A shooting star, behind all the rest: one for each cat caught, and one
  // now and then.
  shoot() {
    this.wish = 9 + Math.random() * 9;
    if (this.still) return;
    const el = document.createElement('i'), way = Math.random() < 0.5 ? 1 : -1;
    el.className = 'shooting';
    el.style.cssText = `left:${(way > 0 ? 5 : 55) + Math.random() * 40}%;top:${4 + Math.random() * 30}%;--way:${way}`;
    el.innerHTML = SHOOTING;
    el.addEventListener('animationend', () => el.remove());
    this.sky.prepend(el);
  }

  // The cat's own flower opens where it was, and others fly out from it.
  flower({ el, finger }) {
    const flyer = el.querySelector('.flyer'), svg = `<svg viewBox="-13 -13 26 26">${flowerSvg(finger)}</svg>`;
    flyer.insertAdjacentHTML('beforeend', `<b>${svg}</b>` + (this.still ? '' : Array.from({ length: 9 }, (_, i) => {
      const a = (i + Math.random() * 0.6) / 9 * 2 * Math.PI, far = 6 + Math.random() * 4;
      return `<i class="petal" style="--dx:${(Math.cos(a) * far).toFixed(1)}em;--dy:${(Math.sin(a) * far * 0.8).toFixed(1)}em;--r:${Math.round(Math.random() * 400 - 200)}deg">${svg}</i>`;
    }).join('')));
    el.classList.add('flowers');
    setTimeout(() => el.remove(), FLOWERING);
  }

  // Its name, big, to remember it by, in the staff's place, where she's
  // looking: gone before the next cat comes, not to be taken for its.
  // (Landed: the staff's still there, and the name beside it, where
  // there's more room.)
  say({ note, el: from, x, y }, beside = false) {
    const el = document.createElement('div'), { text, lang } = this.name(note);
    el.className = 'its-name' + (beside ? ' beside' : '');
    el.lang = lang;
    el.textContent = text;
    this.sky.append(el);
    const chute = from.querySelector('.chute').offsetHeight, W = this.sky.clientWidth, half = from.offsetWidth / 2 + 16;
    const room = Math.max(x, W - x) - half - 8;
    if (beside && el.offsetWidth > room) el.style.fontSize = `${parseFloat(getComputedStyle(el).fontSize) * room / el.offsetWidth}px`;
    const w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = `${clamp(4, !beside ? x - w / 2 : x < W / 2 ? x + half : x - half - w, W - w - 4)}px`;
    el.style.top = `${clamp(0, y + chute / 2 - h / 2, this.sky.clientHeight - h)}px`;
  }

  end() {
    const { done, found } = this;
    this.stop();
    this.state = 'over';
    const missed = [...new Set(done.filter(d => !d.first).map(d => d.note))].sort((a, b) => a.midi - b.midi);
    // (A round of practice is no round of all the notes: it moves her on to none.)
    this.result = { cats: done.length, caught: done.filter(d => d.caught).length, perfect: this.atOnce === ROUND, found: [...found].sort((a, b) => a.midi - b.midi), missed, fresh: !this.these && this.atOnce >= ROUND * KNOWN ? this.grow() : [] };
    this.onChange?.();
  }

  get total() { return ROUND; }
}
