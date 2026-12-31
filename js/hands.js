// Two hands, seen from above as they rest on the keys (fingers away from
// her, the thumbs inward): as a note sounds, its finger lights up in its
// hand's colour, so "3" is a finger, not a number to count.  Resting, each
// fingertip has its number; playing, its cat's flower (cats.js), as its
// cat jumps on the key.  The finger that plays next is tinted, faintly, a
// moment ahead: time to have it ready.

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

// The next finger is shown this long ahead at most, in seconds, and only if
// there's at least this long since the hand's note before it: in a fast run
// it would only flicker.
const AHEAD = 2, READY = 0.33;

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
    // Each hand's strikes, in order: when, which fingers, how long since the one before.
    this.strikes = {};
    for (const h of ['left', 'right']) {
      const list = this.strikes[h] = [];
      for (const n of song.notes.filter(n => n.hand === h && !n.koron).sort((a, b) => a.t - b.t)) {
        const last = list[list.length - 1];
        if (last && n.t - last.t < 1e-6) last.fingers.push(n.finger);
        else list.push({ t: n.t, fingers: [n.finger], gap: last ? n.t - last.t : Infinity });
      }
    }
  }

  // The fingers next after this beat (before `end`, a loop's), tinted; with
  // no beat, none.
  next(beat, bpm, end = Infinity) {
    for (const h of ['left', 'right']) {
      const list = this.strikes?.[h] || [], sec = 60 / bpm;
      let lo = 0, hi = beat === null ? (lo = list.length) : list.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].t > beat + 1e-4) hi = mid; else lo = mid + 1; }
      const s = list[lo];
      const f = s && s.t < end - 1e-6 && s.gap * sec >= READY && (s.t - beat) * sec <= AHEAD ? s.fingers.join('') : '';
      if (this.el[h].dataset.next === f) continue;
      this.el[h].dataset.next = f;
      for (const d of this.el[h].querySelectorAll('.digit')) d.classList.toggle('next', f.includes(d.dataset.f));
    }
  }

  // (The app's hands, while the song waits for hers.)
  setFaint(which) { for (const h of ['left', 'right']) this.el[h].classList.toggle('faint', which.includes(h)); }
  on(n) {
    if (!n.finger) return;
    const k = n.hand + n.finger;
    this.count.set(k, (this.count.get(k) || 0) + 1);
    // (Lit at once, no hop: a finger can't be moved by the graphics chip,
    // being part of the hand's drawing, so a hop had the hand, its
    // sticker's edge and all, drawn again every frame, a note after
    // another, which on a slow tablet held the falling notes back.
    // Struck again, it stays lit: its key flashes, its cat jumps again.)
    this.digit(n).classList.add('on');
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
