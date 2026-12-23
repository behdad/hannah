// A song played to the end: a cheer, the five flowers bursting up from the
// keys and drifting down, and the five cats hopping.  Bigger the first time
// a song is played through.  Nothing is scored or counted: it's a party.

import { flowerSvg, catSvg, catFor } from './cats.js';

const CHEERS = ['Bravo!', 'Wonderful!', 'Well played!', 'Beautiful!', 'Encore!', 'Hooray!'];
const rand = (a, b) => a + Math.random() * (b - a);

export function celebrate({ first = false, cats = true, things = [] } = {}) {
  document.querySelector('.celebrate')?.remove();
  const layer = document.createElement('div');
  layer.className = 'celebrate' + (first ? ' first' : '');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!still) {
    // The flowers: up from the keys, then drifting down and away.
    for (let i = 0, n = first ? 64 : 34; i < n; i++) {
      const f = document.createElement('span');
      f.className = 'bloom';
      // (On a feast day, its things among the flowers.)
      const thing = things.length && i % 3 === 2 ? things[(i / 3 | 0) % things.length] : flowerSvg(1 + (i % 5));
      f.innerHTML = `<svg viewBox="-13 -13 26 26">${thing}</svg>`;
      const size = rand(26, first ? 58 : 46);
      f.style.cssText = `left:${rand(4, 96)}%;width:${size}px;height:${size}px;`
        + `--dx:${rand(-12, 12)}vw;--h:${rand(30, 62)}vh;--r:${rand(-300, 300)}deg;`
        + `animation-delay:${rand(0, first ? 0.9 : 0.5)}s;animation-duration:${rand(2.6, 3.6)}s`;
      layer.append(f);
    }
    // The five cats, in a row, hopping.
    if (cats) {
      const row = document.createElement('div');
      row.className = 'cheer-cats';
      for (let k = 1; k <= 5; k++) {
        const c = document.createElement('span');
        c.innerHTML = catSvg(catFor(k));
        c.style.animationDelay = `${0.12 * k}s`;
        row.append(c);
      }
      layer.append(row);
    }
  }
  const word = document.createElement('div');
  word.className = 'cheer';
  word.textContent = CHEERS[Math.floor(Math.random() * CHEERS.length)];
  if (first) {
    const sub = document.createElement('small');
    sub.textContent = 'First time all the way through!';
    word.append(sub);
  }
  layer.append(word);
  document.body.append(layer);
  setTimeout(() => layer.remove(), first ? 5200 : 4200);
  return layer;
}

// Smaller ones, on the way (in `host`, the view over the keys; with the
// cats off, their flowers alone).
const sprite = (k, cats) => cats ? catSvg(catFor(k)) : `<svg viewBox="-14 -14 28 28">${flowerSvg(k)}</svg>`;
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
export function roundDone(host, cats, rounds, ms) {
  const n = (rounds - 1) % 5 + 1, el = small(host, 'round-done', ms);
  for (let k = 1; k <= 5; k++) {
    const c = document.createElement('span');
    c.className = k > n ? 'to-come' : k === n || n === 5 ? 'new' : '';
    if (n === 5) c.style.animationDelay = `${0.08 * k}s`;
    c.innerHTML = sprite(k, cats);
    el.append(c);
  }
  if (n === 5) petals(el, 12);
}
