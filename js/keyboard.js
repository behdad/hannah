// The keyboard at the bottom of the player: which keys it shows, where each
// one sits (shared with the falling notes, which land on them), lighting
// keys in the hand's color with the finger number, and taps.

import { isBlack, whiteName } from './music.js';

const A0 = 21, C8 = 108;
const WHITE_MAX = 64; // px: wider white keys look like a toy

// The keys to show for a song: its notes and a white key more each side
// (as few as can be, so each is as wide as can be: she plays on them),
// then, both ways, more till white keys are at most WHITE_MAX wide.
export function keyRange([lo, hi], width) {
  let a = lo - 1, b = hi + 1;
  while (isBlack(a)) a--;
  while (isBlack(b)) b++;
  a = Math.max(A0, a); b = Math.min(C8, b);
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
  // (slides: false, no glissando: a finger keeps the key it struck.)
  constructor(el, { onPress, slides = true } = {}) {
    this.el = el;
    this.onPress = onPress;
    this.keys = {};
    this.lit = new Map(); // midi → count of notes holding it
    // Each finger (or the mouse) holds the key under it; sliding along
    // the keys lets that one go and plays the next (a glissando).
    const down = new Map();   // pointerId → the key it holds
    const keyAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('.key');
    const hold = (id, k) => {
      const was = down.get(id);
      if (was === k) return;
      if (was) { was.classList.remove('pressed'); this.onRelease?.(+was.dataset.midi); }
      if (k && el.contains(k)) {
        down.set(id, k);
        k.classList.add('pressed');
        this.onPress?.(+k.dataset.midi);
      } else down.delete(id);
    };
    el.addEventListener('pointerdown', e => {
      const k = e.target.closest('.key');
      if (!k) return;
      e.preventDefault();
      // (A touch would keep sending its moves to the first key.)
      if (e.target.hasPointerCapture?.(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
      hold(e.pointerId, k);
    });
    if (slides) window.addEventListener('pointermove', e => { if (down.has(e.pointerId)) hold(e.pointerId, keyAt(e)); });
    for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, e => hold(e.pointerId, null));
    // No menu (or a long press's text selection) on the keys: they're for playing.
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  // The names written on the white keys, in the note names chosen
  // (music.js whiteName): the Cs', or all, small or big (`written`).
  setLabels({ names, written = 'cs' }) {
    this.labels = names;
    this.written = written;
    this.nameKeys();
  }
  nameKeys() {
    for (const [m, d] of Object.entries(this.keys)) {
      const label = d.querySelector('.octave');
      if (!label) continue;
      const w = parseFloat(d.style.width), written = w < 20 ? 'cs' : this.written;   // (a long song's keys on a phone: no room)
      label.textContent = written !== 'cs' || m % 12 === 0 ? whiteName(+m, this.labels) : '';
      label.lang = this.labels === 'persian' ? 'fa' : '';
      // (Big: as big as the key has room for.  Then, on a key narrower than
      // it, any name's made smaller to fit: the next key would cut it off.)
      label.style.fontSize = written === 'big' ? `${Math.max(11, Math.min(28, w * .4))}px` : '';
      const wide = label.offsetWidth, room = w - 1;
      if (wide > room) label.style.fontSize = `${parseFloat(getComputedStyle(label).fontSize) * room / wide}px`;
    }
  }

  // (exact: just these keys, as the piano shows them; else a song's, keyRange.)
  build(range, { exact = false } = {}) {
    const width = this.el.clientWidth;
    this.geometry = layout(exact ? range : keyRange(range, width), width);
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
      if (!k.black) {
        const label = document.createElement('span');
        label.className = 'octave' + (m === 60 ? ' middle' : '');
        d.append(label);
      }
      // (Lit: the note's name higher on the key, its finger at the bottom.)
      const nm = document.createElement('span');
      nm.className = 'name';
      const f = document.createElement('span');
      f.className = 'finger';
      d.append(nm, f);
      this.el.append(d);
      this.keys[m] = d;
    }
    this.nameKeys();
    return this.geometry;
  }

  // Lit, in the hand's colour, with the note's name and its finger (either
  // may be '').
  light(midi, hand, { name = '', finger = '', faint = false } = {}) {
    const d = this.keys[midi];
    if (!d) return;
    // The same note again, right after (or while it still sounds): the
    // key would just stay lit, so it shows the new strike, briefly unlit.
    const again = this.lit.has(midi) || performance.now() - (d.offAt || -1e9) < 60;
    // (Faint only while all that hold it are; and hers, not the app's hand
    // on the same key, says whose it is.)
    const mine = this.lit.has(midi) && !d.classList.contains('faint') && faint;
    this.lit.set(midi, (this.lit.get(midi) || 0) + 1);
    if (mine) return;
    d.dataset.hand = hand;
    d.classList.toggle('faint', faint);
    if (again) { d.classList.remove('again'); void d.offsetWidth; d.classList.add('again'); }
    const nm = d.querySelector('.name');
    nm.textContent = name;
    nm.classList.toggle('long', name.length > 1);
    nm.lang = /[\u0600-\u06FF]/.test(name) ? 'fa' : '';
    d.querySelector('.finger').textContent = finger;
  }
  setFaint(midi, is) { if (this.lit.has(midi)) this.keys[midi]?.classList.toggle('faint', is); }
  unlight(midi) {
    const d = this.keys[midi];
    if (!d) return;
    const n = (this.lit.get(midi) || 1) - 1;
    if (n > 0) { this.lit.set(midi, n); return; }
    this.lit.delete(midi);
    d.offAt = performance.now();
    delete d.dataset.hand;
    d.classList.remove('faint');
    d.querySelector('.finger').textContent = '';
    d.querySelector('.name').textContent = '';
  }

  clear() {
    for (const m of [...this.lit.keys()]) { this.lit.set(m, 1); this.unlight(m); }
  }
}
