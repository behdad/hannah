// Two hands, seen from above as they rest on the keys (fingers away from
// her, the thumbs inward): as a note sounds, its finger lights up in its
// hand's colour, so "3" is a finger, not a number to count.  Resting, each
// fingertip has its number; playing, its cat's flower (cats.js), as its
// cat jumps on the key.

import { flowerSvg } from './cats.js';

// The right hand; the left is its mirror.  Each finger: its centre across,
// its top, length, width, and a tilt about its base (the thumb's).
const FINGERS = [
  { f: 1, x: 29, top: 58, h: 42, w: 18, tilt: -40 },
  { f: 2, x: 34, top: 16, h: 60, w: 16 },
  { f: 3, x: 51, top: 7, h: 68, w: 16 },
  { f: 4, x: 68, top: 14, h: 62, w: 16 },
  { f: 5, x: 84, top: 31, h: 46, w: 15 },
];

function handSvg(hand) {
  const m = hand === 'left' ? x => 100 - x : x => x;
  const s = hand === 'left' ? -1 : 1;
  const fingers = FINGERS.map(({ f, x, top, h, w, tilt = 0 }) => {
    const cx = m(x), base = top + h;
    return `<g class="digit" data-f="${f}" transform="rotate(${s * tilt} ${cx} ${base})">`
      + `<rect x="${cx - w / 2}" y="${top}" width="${w}" height="${h}" rx="${w / 2}"/>`
      + `<text x="${cx}" y="${top + w / 2 + 1}">${f}</text>`
      + `<g class="flower" transform="translate(${cx} ${top + w / 2 + 1}) scale(.5)"><circle class="disc" r="13"/>${flowerSvg(f)}</g></g>`;
  }).join('');
  const palm = `<rect class="palm" x="${Math.min(m(25), m(92))}" y="60" width="67" height="48" rx="16"/>`;
  // (The shading: light from above, the fingertips and palm rounder
  // toward their edges; its colours are in the CSS.)
  const shade = `<defs><linearGradient id="shade-${hand}" x1="0" y1="0" x2="0" y2="1">`
    + '<stop class="lit" offset="0"/><stop class="mid" offset=".55"/><stop class="dim" offset="1"/></linearGradient>'
    + `<radialGradient id="palm-${hand}" cx=".5" cy=".3" r=".75"><stop class="lit" offset="0"/><stop class="mid" offset=".6"/><stop class="dim" offset="1"/></radialGradient></defs>`;
  return `<svg viewBox="0 0 100 112">${shade}${fingers}${palm}</svg>`;
}

export class Hands {
  constructor(left, right) {
    this.el = { left, right };
    for (const h of ['left', 'right']) {
      this.el[h].innerHTML = handSvg(h);
      this.el[h].dataset.hand = h;
    }
    this.count = new Map();   // "right3" → notes sounding with it
  }

  // Only the hands the song plays.
  setSong(song) {
    this.clear();
    for (const h of ['left', 'right']) this.el[h].classList.toggle('unused', !song.notes.some(n => n.hand === h));
  }

  on(n) {
    if (!n.finger) return;
    const k = n.hand + n.finger;
    this.count.set(k, (this.count.get(k) || 0) + 1);
    const d = this.digit(n);
    // (Struck again: a little hop, to show it.)
    d.classList.remove('on'); void d.getBoundingClientRect(); d.classList.add('on');
  }

  off(n) {
    if (!n.finger) return;
    const k = n.hand + n.finger;
    const c = (this.count.get(k) || 1) - 1;
    if (c > 0) { this.count.set(k, c); return; }
    this.count.delete(k);
    this.digit(n).classList.remove('on');
  }

  clear() {
    this.count.clear();
    for (const d of document.querySelectorAll('.hand .digit.on')) d.classList.remove('on');
  }

  digit(n) { return this.el[n.hand].querySelector(`.digit[data-f="${n.finger}"]`); }
}
