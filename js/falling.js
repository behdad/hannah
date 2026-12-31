// The play-along view: notes fall toward the keys and land on them as
// they're due, one color per hand, the finger number on each.  A canvas,
// redrawn every frame from the song and the current beat.

import { labelFor } from './music.js';

const SECONDS_SHOWN = 3.2; // how far ahead the view reaches, at any tempo
const FONT = '"PT Sans", Vazirmatn, "Hannah Music", sans-serif';   // (the last: a koron after a note's name)

export class Falling {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
  }

  // What's written on the notes: 'fingers' or a way of naming them (music.js).
  setLabels(labels) { this.labels = labels; }

  setSong(song, geometry) {
    this.song = song;
    this.geometry = geometry;
    if (song.notes.some(n => n.koron)) document.fonts.load('14px "Hannah Music"', '\u{1D1EA}');   // (a canvas doesn't wait for it)
    this.resize();
  }

  resize() {
    const c = this.canvas, dpr = window.devicePixelRatio || 1;
    const { width, height } = c.getBoundingClientRect();
    this.w = width; this.h = height;
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const css = getComputedStyle(c), v = n => css.getPropertyValue(n).trim();
    this.color = { right: v('--right'), left: v('--left') };
    this.dark = { right: v('--right-dark'), left: v('--left-dark') };
    this.ink = v('--ink');
    this.line = `rgb(${v('--line-rgb')} / `;
  }

  // beat: where the song is; bpm: the tempo it's played at; loop: the
  // measures played again and again ({ from, to }, in beats), if any: the
  // notes around them faint, as they're not played.
  draw(beat, bpm, loop) {
    const { g, w, h, song, geometry, color, dark, ink } = this;
    if (!song || !w) return;
    const ppb = h / (SECONDS_SHOWN * bpm / 60); // px per beat
    const y = t => h - (t - beat) * ppb;        // the beat t, on screen

    g.clearRect(0, 0, w, h);

    // A faint line up from each C and F, so a note's place is easy to follow
    // down to its key.
    const { keys } = geometry;
    g.fillStyle = this.line + '.05)';
    for (const m in keys) {
      if (m % 12 === 0 || m % 12 === 5) g.fillRect(Math.round(keys[m].x), 0, 1, h);
    }

    // Bar lines, numbered.
    g.font = '600 11px "PT Sans", sans-serif';
    g.textBaseline = 'bottom';
    for (const bar of song.bars) {
      const yy = y(bar.start);
      if (yy < -2 || yy > h + 2) continue;
      g.fillStyle = this.line + '.12)';
      g.fillRect(0, Math.round(yy), w, 1);
      g.fillStyle = this.line + '.35)';
      g.fillText(String(bar.index + 1), 4, yy - 2);
    }

    // The notes.
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const n of song.notes) {
      const top = y(n.t + n.dur), bottom = y(n.t);
      if (bottom < 0) break;            // (sorted by start: the rest are higher still)
      if (top > h) continue;
      const k = keys[n.midi];
      if (!k) continue;
      const pad = k.black ? 1 : Math.max(2, k.w * 0.1);
      let x = k.x + pad, ww = k.w - 2 * pad;
      // A koron is between two keys, and so is its place: halfway from its
      // letter's key to the black one below it.
      const flat = n.koron && keys[n.midi - 1];
      if (flat) { ww = flat.w - 2; x = (k.x + k.w / 2 + flat.x + flat.w / 2) / 2 - ww / 2; }
      const hh = Math.max(4, bottom - top - 2);
      const out = loop && (n.t < loop.from - 1e-6 || n.t >= loop.to - 1e-6);
      const sounding = !out && beat >= n.t && beat < n.t + n.dur;
      g.fillStyle = k.black ? dark[n.hand] : color[n.hand];
      const pale = this.faint?.includes(n.hand);   // (the app's, while the song waits for hers)
      g.globalAlpha = out ? 0.15 : pale ? (beat >= n.t + n.dur ? 0.12 : 0.3) : beat >= n.t + n.dur ? 0.35 : 1;
      if (sounding && !pale) { g.shadowColor = color[n.hand]; g.shadowBlur = 14; }
      const shown = g.globalAlpha;
      if (n.koron) {
        // Only its outline: no key to press, the app plays it.
        roundRect(g, x + 1.25, top + 2.25, ww - 2.5, Math.max(1, hh - 2.5), Math.min(5, ww / 3));
        g.globalAlpha = shown * 0.12;
        g.fill();
        g.globalAlpha = shown;
        g.strokeStyle = color[n.hand];
        g.lineWidth = 2.5;
        g.stroke();
      } else {
        roundRect(g, x, top + 1, ww, hh, Math.min(6, ww / 3));
        g.fill();
      }
      g.shadowBlur = 0;
      // Its finger at the bottom, its name above (where the note's long
      // enough for both; else the finger, or the name alone).
      const { fingers, names } = this.labels || {};
      const finger = fingers ? labelFor(n, 'fingers') : '';
      const name = names && names !== 'none' ? labelFor(n, names) : '';
      g.fillStyle = n.koron ? dark[n.hand] : '#fff';
      const fit = (label, max) => {
        // As big as fits the note's width (a name is longer than a finger).
        let size = Math.round(Math.min(max, ww * 0.6));
        g.font = `700 ${size}px ${FONT}`;
        const tw = g.measureText(label).width;
        if (tw > ww - 4) { size = Math.max(8, Math.floor(size * (ww - 4) / tw)); g.font = `700 ${size}px ${FONT}`; }
        return size;
      };
      let ly = bottom - Math.min(11, hh / 2);
      if (finger && hh > 16) {
        const size = fit(finger, 16);
        g.fillText(finger, x + ww / 2, ly);
        ly -= size + 5;
      }
      if (name && (finger ? hh > 40 : hh > 16)) {
        fit(name, 14);
        // (A Persian name reads right to left: its flat on the left, ♭ر.)
        g.direction = names === 'persian' ? 'rtl' : 'ltr';
        g.fillText(name, x + ww / 2, ly);
        g.direction = 'ltr';
      }
      g.globalAlpha = 1;
    }

    // Where they land: the top edge of the keys.
    g.fillStyle = ink;
    g.globalAlpha = 0.15;
    g.fillRect(0, h - 2, w, 2);
    g.globalAlpha = 1;
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
