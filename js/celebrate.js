// A song played to the end: a cheer, the five flowers bursting up from the
// keys and drifting down, and the five cats hopping.  Bigger the first time
// a song is played through.  Then the cats are to play with (catGame).
// (All of it the cats': with them off, app.js asks for none.)

import { flowerSvg, catSvg, catFor, meow } from './cats.js';
import { playNote, unlock, meowing, SHUT } from './sound.js';

const CHEERS = ['Bravo!', 'Wonderful!', 'Well played!', 'Beautiful!', 'Encore!', 'Hooray!'];
const rand = (a, b) => a + Math.random() * (b - a);

// Flowers up from the keys, then drifting down and away.
export function burst(layer, n, { most = 46, spread = 0.5, things = [] } = {}) {
  for (let i = 0; i < n; i++) {
    const f = document.createElement('span');
    f.className = 'bloom';
    // (On a feast day, its things among the flowers.)
    const thing = things.length && i % 3 === 2 ? things[(i / 3 | 0) % things.length] : flowerSvg(1 + (i % 5));
    f.innerHTML = `<svg viewBox="-13 -13 26 26">${thing}</svg>`;
    const size = rand(26, most);
    f.style.cssText = `left:${rand(4, 96)}%;width:${size}px;height:${size}px;`
      + `--dx:${rand(-12, 12)}vw;--h:${rand(30, 62)}vh;--r:${rand(-300, 300)}deg;`
      + `animation-delay:${rand(0, spread)}s;animation-duration:${rand(2.6, 3.6)}s`;
    f.addEventListener('animationend', () => f.remove());
    layer.append(f);
  }
}

// (`tune`: the song's, [{ midi, finger }], for the cats to play again.)
export function celebrate({ first = false, things = [], tune = [] } = {}) {
  over?.();
  const layer = document.createElement('div');
  layer.className = 'celebrate' + (first ? ' first' : '');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const word = document.createElement('div');
  word.className = 'cheer';
  word.textContent = CHEERS[Math.floor(Math.random() * CHEERS.length)];
  if (first) {
    const sub = document.createElement('small');
    sub.textContent = 'First time all the way through!';
    word.append(sub);
  }
  if (still) setTimeout(() => layer.remove(), first ? 5200 : 4200);
  else {
    burst(layer, first ? 64 : 34, { most: first ? 58 : 46, spread: first ? 0.9 : 0.5, things });
    catGame(layer, things, tune);
  }
  layer.append(word);
  document.body.append(layer);
  return layer;
}

// The five cats, in a row, hopping; then to play with.  Tapped, a cat
// leaps, rolls over, throws up its flowers and sounds a note.  One keeps
// bouncing, higher than the rest: the finger that plays the song's next
// note.  Tapped, it sounds that note, its flower is kept, in a bouquet over
// them, and the next one bounces: so she plays the tune again, with its
// fingers in order.  At ten flowers they all roll, and the bouquet starts
// again as the tune goes on.  No clock, and no wrong cats: another one
// sounds its finger's nearest note in the tune.  They stay while they're
// tapped, and go a little after (sooner after a miss), or at once with any button.
const NOTES = [60, 62, 64, 67, 69];   // C D E G A: for a finger the tune doesn't use
const FULL = 10, STAY = 6500, AFTER = 5000, MISSED = 2000;
let over = null;   // (ends the one on)
function catGame(layer, things, tune) {
  const row = document.createElement('div'), bouquet = document.createElement('div');
  row.className = 'cheer-cats';
  bouquet.className = 'bouquet';
  const cats = [1, 2, 3, 4, 5].map(k => {
    const c = document.createElement('span');
    c.dataset.finger = k;
    c.innerHTML = catSvg(catFor(k));
    c.style.animationDelay = `${0.12 * k}s`;
    row.append(c);
    return c;
  });
  layer.append(bouquet, row);

  let bounces = null, at = 0, kept = 0, leave, soon;
  const bounce = () => {
    const others = cats.filter(c => c !== bounces);
    const next = tune.length ? cats[tune[at % tune.length].finger - 1] : others[Math.floor(Math.random() * others.length)];
    if (next === bounces) return;
    bounces?.classList.remove('up');
    bounces = next;
    bounces.classList.add('up');
  };
  const noteOf = c => {
    const f = +c.dataset.finger, n = tune.length;
    for (let d = 0; d < n; d++) for (const i of [at + d, at - d]) { const t = tune[(i % n + n) % n]; if (t.finger === f) return t.midi; }
    return NOTES[f - 1];
  };
  const roll = (c, delay = 0, sounds = true) => {
    const turn = Math.random() < 0.5 ? -360 : 360, up = rand(1.1, 1.5) * 100;
    if (sounds) playNote(noteOf(c), delay, 0.6, 0.6);
    if (sounds && meowing()) meow(c, 0.6, SHUT);
    c.firstElementChild.animate([
      { transform: 'none', easing: 'ease-out' },
      { transform: 'translateY(6%) scale(1.12, .85)', offset: 0.12, easing: 'cubic-bezier(.2, .7, .4, 1)' },
      { transform: `translateY(-${up}%) rotate(${turn / 2}deg)`, offset: 0.5, easing: 'cubic-bezier(.6, 0, .8, .4)' },
      { transform: `translateY(0) rotate(${turn}deg)`, offset: 0.86, easing: 'ease-out' },
      { transform: `translateY(5%) rotate(${turn}deg) scale(1.1, .88)`, offset: 0.92 },
      { transform: `rotate(${turn}deg)` },
    ], { duration: 750, delay: delay * 1000 });
  };
  const keep = c => {
    const f = document.createElement('i');
    f.innerHTML = `<svg viewBox="-13 -13 26 26">${flowerSvg(+c.dataset.finger)}</svg>`;
    bouquet.append(f);
    at++;
    bounce();
    if (++kept < FULL) return;
    kept = 0;
    cats.forEach((o, i) => roll(o, 0.4 + 0.11 * i, false));
    burst(layer, 30, { things });
    bouquet.classList.add('full');
    const old = [...bouquet.children];
    setTimeout(() => { for (const o of old) o.remove(); bouquet.classList.remove('full'); }, 1100);
  };
  const end = () => {
    if (over !== end) return;
    over = null;
    clearTimeout(leave); clearTimeout(soon);
    document.removeEventListener('pointerdown', tap, true);
    removeEventListener('hashchange', end);
    layer.classList.add('bye');
    setTimeout(() => layer.remove(), 400);
  };
  const stay = ms => { clearTimeout(leave); leave = setTimeout(end, ms); };
  // The cat meant: the nearest one, for a tap about the row, or over it as
  // high as they leap (they move: it's easy to miss by a little).
  const meant = e => {
    const r = row.getBoundingClientRect(), near = 40;
    if (e.clientX < r.left - near || e.clientX > r.right + near || e.clientY > r.bottom + near || e.clientY < r.top - r.height * 1.3) return null;
    const off = c => { const b = c.getBoundingClientRect(); return Math.abs(e.clientX - b.left - b.width / 2); };
    return cats.reduce((a, c) => off(c) < off(a) ? c : a);
  };
  const tap = e => {
    if (e.target.closest?.('button, a, input')) { end(); return; }
    const c = meant(e);
    if (!c) { stay(MISSED); return; }
    e.preventDefault(); e.stopPropagation();
    unlock();
    layer.classList.add('played');   // (the cheer makes room for the bouquet)
    stay(AFTER);
    roll(c);
    petalsUp(row, c.offsetLeft + c.offsetWidth / 2, +c.dataset.finger);
    if (c === bounces) keep(c);
    else if (!bounces) { clearTimeout(soon); bounce(); }
  };
  over = end;
  document.addEventListener('pointerdown', tap, true);
  addEventListener('hashchange', end);
  soon = setTimeout(bounce, 1800);
  stay(STAY);
}

// A smaller one, on the way (in `host`, the view over the keys).
const petals = (el, n) => {
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    f.innerHTML = `<svg viewBox="-13 -13 26 26">${flowerSvg(1 + i % 5)}</svg>`;
    f.style.cssText = `--dx:${rand(-90, 90)}px;--h:${rand(50, 130)}px;--r:${rand(-200, 200)}deg;left:${(i + 0.5) / n * 100}%;animation-delay:${rand(0, 0.3)}s`;
    el.append(f);
  }
};
function small(host, cls, ms) {
  host.querySelector('.flair')?.remove();
  const el = document.createElement('div');
  el.className = `flair ${cls}`;
  el.style.setProperty('--ms', `${ms}ms`);
  host.append(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

// A round of a loop: a cat for each so far, the new one hopping; at five
// they all do, with flowers (then it's from one again).  Over by the time
// the next round starts (ms).
export function roundDone(host, rounds, ms) {
  const n = (rounds - 1) % 5 + 1, el = small(host, 'round-done', ms);
  for (let k = 1; k <= 5; k++) {
    const c = document.createElement('span');
    c.className = k > n ? 'to-come' : k === n || n === 5 ? 'new' : '';
    if (n === 5) c.style.animationDelay = `${0.08 * k}s`;
    c.innerHTML = catSvg(catFor(k));
    el.append(c);
  }
  if (n === 5) petals(el, 12);
}

// The smallest: a note of hers struck as the song waits for it: a few of
// its finger's flowers up from its key (`x`, across `host`), low and gone
// in half a second, to its two sides (the next note's over it).
export function petalsUp(host, x, finger) {
  // (Very fast, or many at once: not more and more of them.)
  if (!flowerSvg(finger) || host.querySelectorAll('.petals').length >= 8) return;
  const el = document.createElement('div');
  el.className = 'petals';
  el.style.left = `${x}px`;
  for (let i = 0; i < 4; i++) {
    const f = document.createElement('i');
    f.innerHTML = `<svg viewBox="-13 -13 26 26">${flowerSvg(finger)}</svg>`;
    f.style.cssText = `--dx:${[-46, -26, 26, 46][i] + rand(-5, 5)}px;--h:${rand(30, 40) + (i % 3 ? 20 : 0)}px;--r:${rand(-120, 120)}deg`;
    el.append(f);
  }
  host.append(el);
  setTimeout(() => el.remove(), 650);
}
