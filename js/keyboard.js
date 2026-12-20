// The keyboard at the bottom of the player: which keys it shows, where each
// one sits (shared with the falling notes, which land on them), lighting
// keys in the hand's color with the finger number, and taps.

import { isBlack } from './music.js';

const A0 = 21, C8 = 108;
const WHITE_MAX = 64; // px: wider white keys look like a toy

// The keys to show for a song: its notes, widened to whole octaves (C to B)
// and then, both ways, till white keys are at most WHITE_MAX wide.
export function keyRange([lo, hi], width) {
  let a = lo - ((lo % 12) + 12) % 12;          // down to a C
  let b = hi + (11 - ((hi % 12) + 12) % 12);   // up to a B
  const whites = (x, y) => { let n = 0; for (let m = x; m <= y; m++) if (!isBlack(m)) n++; return n; };
  const want = Math.ceil(width / WHITE_MAX);
  let down = true;
  while (whites(a, b) < want && (a > A0 || b < C8)) {
    if ((down && a > A0) || b >= C8) a = Math.max(A0, a - 1); else b = Math.min(C8, b + 1);
    down = !down;
  }
  while (isBlack(a)) a--;
  while (isBlack(b)) b++;
  return [a, b];
}

// Where each key sits: { midi: { x, w, black } } in px, for a width.
export function layout([a, b], width) {
  const whites = [];
  for (let m = a; m <= b; m++) if (!isBlack(m)) whites.push(m);
  const ww = width / whites.length, bw = ww * 0.6;
  const keys = {};
  whites.forEach((m, i) => { keys[m] = { x: i * ww, w: ww, black: false }; });
  // Black keys sit over the gap, nudged as on a real piano (C♯ and D♯ apart,
  // F♯ G♯ A♯ spread), so the groups of 2 and 3 read at a glance.
  const NUDGE = { 1: -0.12, 3: 0.12, 6: -0.15, 8: 0, 10: 0.15 };
  for (let m = a; m <= b; m++) {
    if (!isBlack(m)) continue;
    const left = keys[m - 1];
    keys[m] = { x: left.x + ww - bw / 2 + NUDGE[m % 12] * bw, w: bw, black: true };
  }
  return { keys, whiteWidth: ww, range: [a, b] };
}

export class Keyboard {
  constructor(el, { onPress } = {}) {
    this.el = el;
    this.onPress = onPress;
    this.keys = {};
    this.lit = new Map(); // midi → count of notes holding it
    el.addEventListener('pointerdown', e => {
      const k = e.target.closest('.key');
      if (!k) return;
      e.preventDefault();
      const midi = +k.dataset.midi;
      k.classList.add('pressed');
      const up = () => { k.classList.remove('pressed'); this.onRelease?.(midi); };
      k.addEventListener('pointerup', up, { once: true });
      k.addEventListener('pointerleave', up, { once: true });
      this.onPress?.(midi);
    });
  }

  build(range) {
    const width = this.el.clientWidth;
    this.geometry = layout(keyRange(range, width), width);
    const { keys } = this.geometry;
    this.el.textContent = '';
    this.keys = {};
    this.lit.clear();
    const order = Object.keys(keys).map(Number).sort((x, y) => keys[x].black - keys[y].black || x - y);
    for (const m of order) {
      const k = keys[m], d = document.createElement('div');
      d.className = 'key ' + (k.black ? 'black' : 'white');
      d.dataset.midi = m;
      d.style.left = `${k.x}px`;
      d.style.width = `${k.w}px`;
      if (m % 12 === 0) {
        const label = document.createElement('span');
        label.className = 'octave';
        label.textContent = `C${m / 12 - 1}`;
        d.append(label);
      }
      const f = document.createElement('span');
      f.className = 'finger';
      d.append(f);
      this.el.append(d);
      this.keys[m] = d;
    }
    return this.geometry;
  }

  light(midi, hand, label) {
    const d = this.keys[midi];
    if (!d) return;
    this.lit.set(midi, (this.lit.get(midi) || 0) + 1);
    d.dataset.hand = hand;
    const f = d.querySelector('.finger');
    f.textContent = label || '';
    f.classList.toggle('long', (label || '').length > 1);
  }

  unlight(midi) {
    const d = this.keys[midi];
    if (!d) return;
    const n = (this.lit.get(midi) || 1) - 1;
    if (n > 0) { this.lit.set(midi, n); return; }
    this.lit.delete(midi);
    delete d.dataset.hand;
    d.querySelector('.finger').textContent = '';
  }

  clear() {
    for (const m of [...this.lit.keys()]) { this.lit.set(m, 1); this.unlight(m); }
  }
}
