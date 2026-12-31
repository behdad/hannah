// The sheet music: the song on a grand staff (right hand on the treble
// staff, left hand on the bass), as SVG, with finger numbers (or the
// notes' names, as Settings says), the notes
// lighting up in their hand's color as they sound, and a line that
// follows the beat.  Clefs, note heads, flags, rests, accidentals and
// the time signature are glyphs from Bravura; stems, beams and ledger
// lines are drawn, as engravers' programs draw them.

import { labelFor } from './music.js';
import { chordName } from './chords.js';

const NS = 'http://www.w3.org/2000/svg';
const S = 10;                  // one staff space, px (the SVG is scaled to fit)
const TREBLE_BOTTOM = 30;      // E4, as a diatonic number (see music.js)
const BASS_BOTTOM = 18;        // G2
const ABOVE = 6 * S;           // room above the treble staff
const GAP = 8 * S;             // between the staves
const BELOW = 6 * S;           // room below the bass staff
const WORDS = 2.6 * S;         // more between the staves, for the words
const LYRIC_Y = 3.5 * S;       // the words' baseline, under the treble staff (lower in a song that goes low: render)
const MARGIN = 1.5 * S;
const LINE_GAP = 2.5 * S;      // between one line of music and the next

// The music's glyphs are Bravura's, the SMuFL reference font (subset as
// "Hannah Music": fonts/), placed as SMuFL has it: four staff spaces to
// the em (so 40px, S being 10), and each glyph's origin where it
// belongs: a clef's on its line (the G clef's on G, the F clef's on F);
// a note head's and an accidental's at its left edge, on the note's line
// or space; a rest's on the middle line (a whole rest's: the line it
// hangs from); a flag's at the end of its stem.  Widths and anchors, in
// spaces, are from the font's metadata (Bravura.json).
const G = {
  gClef: '\uE050', fClef: '\uE062',
  sharp: '\uE262', flat: '\uE260', natural: '\uE261', koron: '\uE460',
  whole: '\uE0A2', half: '\uE0A3', quarter: '\uE0A4',
  restWhole: '\uE4E3', restHalf: '\uE4E4', rest4: '\uE4E5', rest8: '\uE4E6', rest16: '\uE4E7', rest32: '\uE4E8',
};
const WIDTH = {
  [G.gClef]: 2.684, [G.fClef]: 2.736, [G.sharp]: 0.996, [G.flat]: 0.904, [G.natural]: 0.672, [G.koron]: 1.208,
  [G.whole]: 1.688, [G.half]: 1.18, [G.quarter]: 1.18,
  [G.restWhole]: 1.128, [G.restHalf]: 1.128, [G.rest4]: 1.08, [G.rest8]: 0.988, [G.rest16]: 1.28, [G.rest32]: 1.452,
};
// Flags, by how many: up and down, and where the stem meets each (its
// anchor: so far above the flag's origin, in spaces).
const FLAG = {
  1: { up: ['\uE240', -0.04], down: ['\uE241', 0.132] },
  2: { up: ['\uE242', -0.088], down: ['\uE243', 0.128] },
  3: { up: ['\uE244', 0.376], down: ['\uE245', -0.448] },
};
const STEM_W = 0.12 * S;          // Bravura's stem thickness
const STEM_AT = 0.168 * S;        // a stem meets its head this far from the head's middle
const BEAM_STEP = 0.75 * S;       // from one beam to the next (0.5 thick, 0.25 apart)
// The time signature: digits made for it (U+E080…), each two spaces
// tall, centred on its baseline: the top number on the second line from
// the top, the bottom on the fourth.
const timeDigits = n => [...String(n)].map(d => String.fromCodePoint(0xE080 + +d)).join('');

// Sharps and flats of the key signature, in order, as diatonic places on
// the treble staff (the bass staff: two octaves, 14 places, lower).
const SHARP_PLACES = [38, 35, 39, 36, 33, 37, 34];   // F5 C5 G5 D5 A4 E5 B4
const FLAT_PLACES = [34, 37, 33, 36, 32, 35, 31];    // B4 E5 A4 D5 G4 C5 F4
const SHARP_ORDER = 'FCGDAEB', FLAT_ORDER = 'BEADGCF';
const KEY_STEP = 1.15 * S;     // from one sharp or flat of the key to the next
const CLEF_W = 4.3 * S;       // the clef's room, to the first sharp or flat's middle (a clef is 2.7 S wide)

const SHAPES = {
  6: ['whole', 1], 4: ['whole', 0], 3: ['half', 1], 2: ['half', 0],
  1.5: ['quarter', 1], 1: ['quarter', 0], 0.75: ['eighth', 1], 0.5: ['eighth', 0],
  0.375: ['16th', 1], 0.25: ['16th', 0], 0.1875: ['32nd', 1], 0.125: ['32nd', 0],
};
// How many flags or beams each short note has.
const FLAGS = { eighth: 1, '16th': 2, '32nd': 3 };
export const drawable = dur => dur in SHAPES;

const el = (name, attrs = {}, parent) => {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.append(e);
  return e;
};

// Where the line is at `beat`: at each note just as it's played, and its
// speed changing smoothly in between, as the notes aren't evenly spaced
// (at one speed from note to note, it would lurch at each).  A cubic
// through the anchors, never going back (Fritsch and Carlson's slopes).
function along(a, beat) {
  if (beat <= a[0].t) return a[0].x;
  const n = a.length - 1;
  if (beat >= a[n].t) return a[n].x;
  const j = a.findIndex((p, i) => beat < a[i + 1].t);
  const h = i => a[i + 1].t - a[i].t, v = i => (a[i + 1].x - a[i].x) / h(i);
  // The speed at note i: a mean of those on its two sides.
  const slope = i => {
    if (i === 0) return v(0);
    if (i === n) return v(n - 1);
    const p = v(i - 1), q = v(i), w = 2 * h(i) + h(i - 1), u = h(i) + 2 * h(i - 1);
    return p <= 0 || q <= 0 ? 0 : (w + u) / (w / p + u / q);
  };
  const d = h(j), s = (beat - a[j].t) / d, r = 1 - s;
  return a[j].x * (1 + 2 * s) * r * r + a[j + 1].x * (3 - 2 * s) * s * s + d * s * r * (slope(j) * r - slope(j + 1) * s);
}

export class Sheet {
  constructor(container) {
    this.container = container;
    this.heads = new Map();   // note id → its head (and stem/flag group)
    this.systems = [];
    this.watchLoop();
  }

  // The words under the notes (a song that has them), or not.
  setLyrics(on) {
    if (on === this.lyrics) return;
    this.lyrics = on;
    if (this.song && this.container.offsetParent) this.render();
  }

  // The chords' names above the music, in a naming (music.js NAMINGS), or
  // not (null).
  setChords(naming) {
    if (naming === this.chords) return;
    this.chords = naming;
    if (this.song && this.container.offsetParent) this.render();
  }

  setSong(song) {
    if (song !== this.song) this.drag = null;
    this.song = song;
    this.render();
  }

  // What's written by the notes: 'fingers' or a way of naming them (music.js).
  // { fingers, names }, or null for just the notes.
  setLabels(labels) {
    if (JSON.stringify(labels) === JSON.stringify(this.labels)) return;
    this.labels = labels;
    if (this.song && this.container.offsetParent) this.render();
  }

  render() {
    const song = this.song;
    if (!song) return;
    this.container.textContent = '';
    this.heads.clear();
    // Not wider than this: a line of music across a wide screen is hard to follow.
    const width = Math.max(320, Math.min(1200, this.container.clientWidth));
    const keyCount = Math.abs(song.key);
    const header = first => CLEF_W + keyCount * KEY_STEP + (first ? 3 * S : 0) + S;
    const keyAlter = {};
    for (let i = 0; i < keyCount; i++) keyAlter[(song.key > 0 ? SHARP_ORDER : FLAT_ORDER)[i]] = Math.sign(song.key);
    // With words, the staves part for them, and a note is at least as wide
    // as its syllable.
    this.words = this.lyrics !== false && song.bars.some(b => b.right.some(it => it.lyric));
    // They're clear of the lowest note, too: a head is half a space, and a
    // letter with its mark (Č, ý) about a space and a half.  The same all
    // through the song, and the staves part by as much more.
    const lowest = Math.min(...song.bars.flatMap(b => b.right.flatMap(it => it.pitches.map(p => p.diatonic))));
    this.lyricY = Math.max(LYRIC_Y, (TREBLE_BOTTOM - lowest) * S / 2 + 2.1 * S);
    this.gap = GAP + (this.words ? WORDS + this.lyricY - LYRIC_Y : 0);
    this.system = ABOVE + 4 * S + this.gap + 4 * S + BELOW;
    const fa = /[\u0600-\u06FF]/;
    const wordW = it => it?.lyric && this.words ? it.lyric.text.length * (fa.test(it.lyric.text) ? 0.62 : 0.72) * S + 1.1 * S : 0;

    // How wide each bar wants to be: a step for each onset, longer for
    // longer notes, more where there's an accidental.
    const bars = song.bars.map(bar => {
      // (Room for a sharp, flat or natural where one is drawn: where the
      // note differs from the key, or from what's in force in the bar.)
      const onsets = new Map();
      for (const h of ['right', 'left']) {
        const inForce = new Map();
        for (const it of bar[h]) {
          const o = onsets.get(it.t) || { t: it.t, acc: false };
          for (const p of it.pitches) {
            const k = `${p.step}${p.octave}`;
            const was = inForce.has(k) ? inForce.get(k) : (keyAlter[p.step] || 0);
            if (was !== p.alter) { o.acc = true; inForce.set(k, p.alter); }
          }
          onsets.set(it.t, o);
        }
      }
      const list = [...onsets.values()].sort((a, b) => a.t - b.t);
      list.forEach((o, i) => {
        const next = i + 1 < list.length ? list[i + 1].t : bar.start + bar.len;
        o.w = S * (1.6 + 2.4 * Math.sqrt(next - o.t)) + (o.acc ? 1.6 * S : 0);
        o.w = Math.max(o.w, wordW(bar.right.find(it => it.t === o.t)));
      });
      // (From the bar line to the first note's centre: 1.3 spaces clear to
      // its head, or about that to its accidental, which has its own room;
      // or room for its word, half of it sticking out left of the note.)
      const word = list.length ? wordW(bar.right.find(it => it.t === list[0].t)) / 2 + 0.2 * S : 0;
      const lead = Math.max((list[0]?.acc ? 1.5 : 1.9) * S, word);
      const notes = 0.3 * S + list.reduce((a, o) => a + o.w, 0);
      // (`least`: how narrow it may get, a little under what it wants,
      // rather than lose a bar from every line.)
      // (Some of the room after the last note, for its length, goes before
      // the first, so the bar looks balanced; its word keeps its half.)
      const last = list.at(-1), lastWord = last ? wordW(bar.right.find(it => it.t === last.t)) / 2 : 0;
      const shift = last ? Math.max(0, Math.min(0.2 * last.w, S, last.w - (last.acc ? 1.6 * S : 0) - lastWord - 0.2 * S)) : 0;
      const start = Math.max((list[0]?.acc ? 1.5 : 1.9) * S + shift, word);
      return { bar, onsets: list, lead: start, w: notes + lead, least: notes + Math.max(1.2 * S, word) };
    });

    // Every bar the same width, all through the song (so the line that
    // follows the song moves at a steady speed, as the falling notes do):
    // as many to a line as the busiest bar allows, the lines flush to the
    // width; a short last line keeps the same bars.  Each line leaves the
    // first line's room for the clef, key and time, so all line up.
    // A pickup isn't a bar of its own: it's short, at the start of the
    // first line (its width for its beats, or what its notes need), and
    // that line's bars give it the room.
    const head = header(true);
    const room = width - 2 * MARGIN - head;
    const pick = bars.length > 1 && bars[0].bar.len < song.beatsPerBar - 1e-6 ? bars[0] : null;
    this.pickup = !!pick;
    const full = pick ? bars.slice(1) : bars;
    const widest = Math.max(...full.map(b => b.least));
    const perLine = Math.max(1, Math.floor(room / widest));
    const barW = Math.min(room / perLine, room);
    const pickW = pick ? Math.min(barW / 2, Math.max(pick.w, barW * pick.bar.len / song.beatsPerBar)) : 0;
    const systems = [];
    for (let i = 0; i < full.length; i += perLine) {
      const sb = full.slice(i, i + perLine);
      const first = i === 0 && pick;
      // (A bar too busy even alone on a line keeps its own width, shrunk.)
      const each = first ? Math.min(barW, (room - pickW) / sb.length) : barW;
      for (const b of sb) b.scale = each / b.w;
      if (first) pick.scale = pickW / pick.w;
      systems.push({ bars: first ? [pick, ...sb] : sb, header: head, used: head + (first ? pickW : 0) + sb.length * each });
    }

    const svg = el('svg', { width, height: systems.length * this.system, viewBox: `0 0 ${width} ${systems.length * this.system}`, class: 'score' });
    this.svg = svg;
    this.systems = systems.map((sys, i) => this.drawSystem(svg, sys, i, width));
    // The line following the beat, over the music on a layer of its own: in
    // it, the music around it would be painted again at every frame.
    const box = document.createElement('div');
    box.className = 'score-box';
    box.style.width = `${width}px`;
    this.cursor = document.createElement('div');
    this.cursor.className = 'cursor';
    this.cursor.style.height = `${10 * S + this.gap}px`;
    box.append(svg, this.cursor);
    // The loop: its band behind the music, its handles over it.
    this.band = el('g', { class: 'loop-band' });
    svg.prepend(this.band);
    this.grips = el('g', { class: 'loop-grips' }, svg);
    for (const end of ['a', 'b']) {
      const h = el('g', { class: 'loop-handle', 'data-end': end }, this.grips);
      el('rect', { class: 'hit', x: -22, width: 44 }, h);
      el('line', { x1: 0, x2: 0 }, h);
      el('circle', { r: 8 }, h);
    }
    const off = el('g', { class: 'loop-off' }, this.grips);
    el('title', {}, off).textContent = 'Stop looping';
    el('circle', { class: 'hit', r: 20 }, off);
    el('circle', { r: 10 }, off);
    el('path', { d: 'M-3.5-3.5l7 7M3.5-3.5l-7 7' }, off);
    this.container.append(this.heading(song, width), box);
    this.current = -1;
    this.stack();
  }

  // Its heading, as on printed music: the title (an Iranian song's
  // Persian title and meaning under it), the tempo on the left (tapped:
  // the song's own, onTempo), the composer on the right.
  heading(song, width) {
    const h = document.createElement('header');
    h.className = 'score-head';
    h.style.maxWidth = `${width}px`;
    h.style.padding = `0 ${MARGIN}px`;
    const add = (tag, cls, text, parent = h) => {
      const e = document.createElement(tag);
      e.className = cls;
      if (text !== undefined) e.textContent = text;
      parent.append(e);
      return e;
    };
    add('h2', 'score-title', song.title);
    if (song.titleFa) Object.assign(add('div', 'score-fa', song.titleFa), { lang: 'fa', dir: 'rtl' });
    if (song.meaning) add('div', 'score-meaning', `“${song.meaning}”`);
    const row = add('div', 'score-row');
    // The song's own tempo, as printed, whatever it's played at (the bar says that).
    const tempo = add('button', 'score-tempo', undefined, row);
    tempo.type = 'button';
    tempo.title = 'The song’s own tempo (tap: play at it)';
    tempo.innerHTML = '<span class="q">\u2669</span> = ' + song.tempo;
    tempo.addEventListener('click', () => this.onTempo?.());
    add('div', 'score-by', song.composer || '', row);
    return h;
  }

  // The lines, stacked by what each really holds (labels above and below,
  // notes far off the staff, words), each clear of the next by LINE_GAP.
  stack() {
    let bottom = 0;
    for (const sys of this.systems) {
      let box = sys.g.getBBox();
      if (!box.height) return;   // (not laid out: hidden)
      // The chords, each just above what's under it (the notes, their
      // fingers, the staff), so near the staff it belongs to (once: a
      // second stack() keeps them).
      if (sys.chords?.length && !sys.chordsDrawn) {
        const below = [...sys.g.querySelectorAll('text, line, path, circle, rect')].map(e => {
          const b = e.getBBox();
          // (A text's box is its line's: its ink, a fifth in from the top.)
          return { x0: b.x, x1: b.x + b.width, top: e.tagName === 'text' ? b.y + b.height * 0.2 : b.y };
        });
        for (const c of sys.chords) {
          const t = this.text(sys.g, c.name, c.x, 0, this.chords === 'persian' ? 'chord fa' : 'chord');
          const w = t.getBBox(), x0 = w.x - 0.3 * S, x1 = w.x + w.width + 0.3 * S;
          const top = Math.min(sys.trebleTop, ...below.filter(b => b.x1 > x0 && b.x0 < x1).map(b => b.top));
          t.setAttribute('y', top - 0.8 * S);
        }
        sys.chordsDrawn = true;
        box = sys.g.getBBox();
      }
      const dy = (bottom ? bottom + LINE_GAP : S) - box.y;
      sys.g.setAttribute('transform', `translate(0 ${dy})`);
      sys.top = box.y + dy;   // (its real top: where scrolling brings it)
      sys.trebleTop += dy;
      bottom = sys.bottom = box.y + dy + box.height;
    }
    const h = bottom + 2 * S;
    this.svg.setAttribute('height', h);
    this.svg.setAttribute('viewBox', `0 0 ${this.svg.getAttribute('width')} ${h}`);
    this.drawLoop();
  }

  // The measures looped, first to last ({ a, b }, their indices), or null.
  setLoop(loop) {
    this.loop = loop;
    this.drawLoop();
  }
  // A faint band behind them, a piece on each line, round only where the
  // loop starts and ends; a handle at each end, and an × to stop.
  drawLoop() {
    if (!this.band) return;
    const loop = this.drag?.loop || this.loop;
    this.band.textContent = '';
    this.grips.style.display = loop ? '' : 'none';
    if (!loop) return;
    // From where to where: a line of music, and a place across it.
    const place = (bar, x) => { const i = this.systems.findIndex(s => s.spans.some(q => q.index === bar)); return { i, x: this.systems[i].spans.find(q => q.index === bar)[x] }; };
    const before = (p, q) => p.i < q.i || (p.i === q.i && p.x < q.x);
    let from = place(loop.a, 'x0'), to = place(loop.b, 'x1');
    // (An end being dragged: with the finger.)
    if (this.drag?.at) {
      const { at, still } = this.drag;
      from = place(still, 'x0'); to = place(still, 'x1');
      if (before(at, from)) from = at; else if (before(to, at)) to = at;
    }
    for (let i = from.i; i <= to.i; i++) {
      const sys = this.systems[i], starts = i === from.i, ends = i === to.i;
      const x0 = starts ? from.x : sys.spans[0].x0, x1 = ends ? to.x : sys.spans.at(-1).x1;
      const y0 = sys.trebleTop - 1.5 * S, y1 = sys.trebleTop + 4 * S + this.gap + 5.5 * S;
      const round = Math.min(8, (x1 - x0) / 2), l = starts ? round : 0, r = ends ? round : 0;
      el('path', { d: `M${x0 + l} ${y0}H${x1 - r}q${r} 0 ${r} ${r}V${y1 - r}q0 ${r} ${-r} ${r}H${x0 + l}q${-l} 0 ${-l} ${-l}V${y0 + l}q0 ${-l} ${l} ${-l}z` }, this.band);
      const grip = (end, x) => {
        const h = this.grips.querySelector(`[data-end=${end}]`), [hit, line, dot] = h.children;
        h.setAttribute('transform', `translate(${x} ${y0})`);
        hit.setAttribute('height', y1 - y0 + 16);
        line.setAttribute('y2', y1 - y0);
        dot.setAttribute('cy', y1 - y0);
      };
      if (starts) grip('a', x0);
      if (ends) { grip('b', x1); this.grips.querySelector('.loop-off').setAttribute('transform', `translate(${x1} ${y0})`); }
    }
  }

  // Choosing them: a drag along the music (down too, once along, to take
  // in more lines; straight up or down scrolls, as ever: touch-action), or
  // a drag of a handle.  onLoop({ a, b }) when it's let go, onLoop(null)
  // at the ×.
  watchLoop() {
    const c = this.container;
    let from = null;   // where the finger came down, till it's a drag
    let moved = false; // (a drag's end isn't a tap)
    const take = e => { moved = true; try { c.setPointerCapture(e.pointerId); } catch {} };
    c.addEventListener('pointerdown', e => {
      if (this.drag || !e.isPrimary || e.button) return;
      moved = false;
      from = null;
      if (!e.target.closest('.score') || e.target.closest('.loop-off')) return;
      const end = e.target.closest('.loop-handle')?.dataset.end;
      if (end && this.loop) {
        // (Held a little off its line, it isn't moved by that.)
        const own = end === 'a' ? this.loop.a : this.loop.b;
        const span = this.systems.flatMap(s => s.spans).find(s => s.index === own);
        const off = (end === 'a' ? span.x0 : span.x1) - this.lineAt(e.clientX, e.clientY).x;
        this.drag = { id: e.pointerId, still: end === 'a' ? this.loop.b : this.loop.a, off, loop: this.loop };
        take(e);
      } else from = { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    c.addEventListener('pointermove', e => {
      if (from?.id === e.pointerId) {
        const dx = Math.abs(e.clientX - from.x), dy = Math.abs(e.clientY - from.y);
        if (dx < 12 || dx < dy) return;
        this.drag = { id: e.pointerId, still: this.barAt(from.x, from.y), loop: null };
        from = null;
        take(e);
      }
      if (this.drag?.id !== e.pointerId) return;
      const { still, off } = this.drag;
      if (off === undefined) {
        // Drawn along the music: every measure the finger's been in, whole.
        const at = this.barAt(e.clientX, e.clientY);
        this.drag.loop = { a: Math.min(still, at), b: Math.max(still, at) };
      } else {
        // A handle: it goes with the finger, and, let go, to the bar line
        // nearest: a measure is taken in, or let go, at its middle.
        const { x, sys } = this.lineAt(e.clientX, e.clientY), { edge } = this.drag.at = this.placeAt(sys, x + off);
        this.drag.loop = edge > still ? { a: still, b: edge - 1 } : { a: edge, b: still };
      }
      this.drawLoop();
    });
    const done = e => {
      if (from?.id === e.pointerId) from = null;
      if (this.drag?.id !== e.pointerId) return;
      const { loop } = this.drag;
      this.drag = null;
      if (e.type === 'pointerup' && loop) this.onLoop?.(loop);
      this.drawLoop();
    };
    c.addEventListener('pointerup', done);
    c.addEventListener('pointercancel', done);
    // (Before app.js's own: a tap goes there in the song.)
    c.addEventListener('click', e => {
      if (e.target.closest('.loop-off')) this.onLoop?.(null);
      else if (!moved) return;
      moved = false;
      e.stopImmediatePropagation();
    });
  }

  drawSystem(svg, sys, index, width) {
    const song = this.song;
    const top = index * this.system;
    const trebleTop = top + ABOVE, bassTop = trebleTop + 4 * S + this.gap;
    this.marks = [];   // the words' places on this line, for the hyphens
    const g = el('g', {}, svg);
    const x0 = MARGIN, x1 = MARGIN + sys.used;

    // Staff lines, the brace-less grand-staff line on the left, clefs, key, time.
    for (const st of [trebleTop, bassTop]) {
      for (let i = 0; i < 5; i++) el('line', { x1: x0, x2: x1, y1: st + i * S, y2: st + i * S, class: 'staff' }, g);
    }
    el('line', { x1: x0, x2: x0, y1: trebleTop, y2: bassTop + 4 * S, class: 'bar' }, g);
    this.glyph(g, G.gClef, x0 + 0.6 * S, trebleTop + 3 * S, 'clef');   // on the G line
    this.glyph(g, G.fClef, x0 + 0.6 * S, bassTop + S, 'clef');         // on the F line
    let x = x0 + CLEF_W;
    const places = song.key > 0 ? SHARP_PLACES : FLAT_PLACES;
    for (let i = 0; i < Math.abs(song.key); i++) {
      for (const [st, shift] of [[trebleTop, 0], [bassTop, 14]]) {
        const bottom = st + 4 * S, base = st === trebleTop ? TREBLE_BOTTOM : BASS_BOTTOM;
        const d = places[i] - shift;
        this.accidental(g, song.key > 0 ? G.sharp : G.flat, x, bottom - (d - base) * S / 2);
      }
      x += KEY_STEP;
    }
    if (index === 0) {
      for (const st of [trebleTop, bassTop]) {
        this.text(g, timeDigits(song.time[0]), x + 1.2 * S, st + S, 'timesig');
        this.text(g, timeDigits(song.time[1]), x + 1.2 * S, st + 3 * S, 'timesig');
      }
    }

    // The bars.
    const spans = [];   // where each is, across
    const anchors = [];
    let bx = x0 + sys.header;
    for (const { bar, onsets, w, scale, lead } of sys.bars) {
      const xs = new Map();
      let ox = bx + lead * scale;
      for (const o of onsets) {
        xs.set(o.t, ox + (o.acc ? 1.6 * S : 0));
        anchors.push({ t: o.t, x: ox + (o.acc ? 1.6 * S : 0) });
        ox += o.w * scale;
      }
      const bw = w * scale;
      for (const [hand, st, base] of [['right', trebleTop, TREBLE_BOTTOM], ['left', bassTop, BASS_BOTTOM]]) {
        this.drawHand(g, bar, bar[hand], hand, { top: st, bottom: st + 4 * S, base, xs, barX: bx, barW: bw });
      }
      spans.push({ index: bar.index, x0: bx, x1: bx + bw });
      bx += bw;
      const last = bar.index === song.bars.length - 1;
      el('line', { x1: bx, x2: bx, y1: trebleTop, y2: bassTop + 4 * S, class: last ? 'bar end' : 'bar' }, g);
      // The line's first bar number (counting from the first full bar, as
      // printed music does: a pickup is bar 0, and isn't numbered).
      const number = bar.index + (this.pickup ? 0 : 1);
      if (sys.bars[0].bar === bar && number > 0) this.text(g, number, x0, trebleTop - 1.6 * S, 'barnum');
    }
    // A hyphen between the syllables of a word, halfway.
    this.marks.forEach((m, i) => {
      const next = this.marks[i + 1];
      if (m.more && next) this.text(g, '-', (m.x + next.x) / 2, trebleTop + 4 * S + this.lyricY, 'lyric hyphen');
    });
    const end = sys.bars[sys.bars.length - 1].bar;
    // The chords, as they change, above everything on the line (as a lead
    // sheet prints them), each at its first note.
    // (Placed once the line is laid out, by stack(): above what it holds.)
    const chords = [];
    if (this.chords && song.chords?.length) {
      for (const c of song.chords) {
        if (c.none || c.t < sys.bars[0].bar.start - 1e-6 || c.t >= end.start + end.len - 1e-6) continue;
        const at = anchors.filter(a => a.t >= c.t - 1e-6).reduce((m, a) => (!m || a.t < m.t ? a : m), null);
        if (at) chords.push({ name: chordName(c, this.chords), x: at.x - 0.4 * S });
      }
    }
    anchors.push({ t: end.start + end.len, x: bx - 0.5 * S });
    return { g, top, trebleTop, spans, anchors, chords, start: sys.bars[0].bar.start, end: end.start + end.len };
  }

  drawHand(g, bar, items, hand, staff) {
    if (!items.length) return;
    const y = d => staff.bottom - (d - staff.base) * S / 2;
    const middle = staff.base + 4;            // the middle line
    // Accidentals in force in this bar: from the key signature, then as
    // the bar goes.
    const keyAlter = {};
    const order = this.song.key > 0 ? SHARP_ORDER : FLAT_ORDER;
    for (let i = 0; i < Math.abs(this.song.key); i++) keyAlter[order[i]] = Math.sign(this.song.key);
    const inForce = new Map();
    const alterOf = p => inForce.has(`${p.step}${p.octave}`) ? inForce.get(`${p.step}${p.octave}`) : (keyAlter[p.step] || 0);

    // Beams: runs of eighths and shorter within one beat.
    const unit = this.song.time[1] === 8 && this.song.time[0] % 3 === 0 ? 1.5 : 1;
    const groups = [];
    let run = [];
    const flush = () => { if (run.length) groups.push(run); run = []; };
    for (const it of items) {
      const short = !it.rest && it.dur < 1;
      const beatOf = Math.floor((it.t - bar.start) / unit + 1e-6);
      if (short && run.length && beatOf === run.beat) run.push(it);
      else { flush(); if (short) { run = [it]; run.beat = beatOf; } }
      if (!short) flush();
    }
    flush();
    const beamed = new Map();
    for (const grp of groups) if (grp.length > 1) for (const it of grp) beamed.set(it, grp);

    // Stem direction: away from the farthest note; one for a whole beam.
    // (Even, on the middle line or as far both ways: down, as engravers
    // have it; but up over words right under the staff.)
    const dirOf = list => {
      let hi = -Infinity, lo = Infinity;
      for (const it of list) for (const p of it.pitches) { hi = Math.max(hi, p.diatonic - middle); lo = Math.min(lo, p.diatonic - middle); }
      return hi + lo > 0 ? 'down' : hi + lo < 0 ? 'up' : hand === 'right' && this.words ? 'up' : 'down';
    };
    const stems = new Map();
    const labelled = [];

    for (const it of items) {
      const x = staff.xs.get(it.t);
      const [shape, dots] = SHAPES[it.dur] || ['quarter', 0];
      if (it.rest) { this.drawRest(g, it, x, staff, bar); continue; }
      const grp = beamed.get(it);
      const dir = grp ? (grp.dir ||= dirOf(grp)) : dirOf([it]);
      const ng = el('g', { class: `note ${hand}` }, g);
      const ps = [...it.pitches].sort((a, b) => a.diatonic - b.diatonic);
      const headCh = shape === 'whole' ? G.whole : shape === 'half' ? G.half : G.quarter;
      const hw = WIDTH[headCh] * S / 2;   // half the head's width

      // Heads.  A second in a chord: one of the two on the other side of
      // the stem (going up the chord with the stem up, the upper; down it
      // with the stem down, the lower), unless the note before it moved.
      const shift = 2 * hw - STEM_W;
      const offs = new Map();
      {
        const order = dir === 'up' ? ps : [...ps].reverse();
        let prev = null;
        for (const p of order) {
          const off = prev && Math.abs(p.diatonic - prev.d) === 1 && !prev.off ? (dir === 'up' ? shift : -shift) : 0;
          offs.set(p, off);
          prev = { d: p.diatonic, off };
        }
      }
      const leftmost = x - hw + Math.min(0, ...offs.values()), rightmost = x + hw + Math.max(0, ...offs.values());
      // Accidentals, left of the leftmost head: from the top down, each in
      // the first column clear of those already there.
      const cols = [];
      for (const p of [...ps].reverse()) {
        if (alterOf(p) === p.alter) continue;
        const glyph = p.koron ? G.koron : p.alter > 0 ? G.sharp : p.alter < 0 ? G.flat : G.natural;
        let c = 0;
        while (cols[c]?.some(d => d - p.diatonic < 6)) c++;
        (cols[c] ||= []).push(p.diatonic);
        this.accidental(ng, glyph, leftmost - 0.25 * S - c * 1.2 * S - WIDTH[glyph] * S / 2, y(p.diatonic));   // a quarter space from the heads
        inForce.set(`${p.step}${p.octave}`, p.alter);
      }
      for (const p of ps) {
        const hy = y(p.diatonic), off = offs.get(p);
        const head = this.glyph(ng, headCh, x + off - hw, hy, 'head');
        this.heads.set(p, { head, group: ng });
        // Ledger lines, as wide as the heads.
        for (let d = staff.base - 2; d >= p.diatonic; d -= 2) el('line', { x1: leftmost - 0.4 * S, x2: rightmost + 0.4 * S, y1: y(d), y2: y(d), class: 'ledger' }, ng);
        for (let d = staff.base + 10; d <= p.diatonic; d += 2) el('line', { x1: leftmost - 0.4 * S, x2: rightmost + 0.4 * S, y1: y(d), y2: y(d), class: 'ledger' }, ng);
        // Dots, in a space, past the heads.
        for (let i = 0; i < dots; i++) {
          const dy = p.diatonic % 2 === TREBLE_BOTTOM % 2 ? -S / 2 : 0;  // on a line: up into the space
          el('circle', { cx: rightmost + 0.55 * S + i * 0.6 * S, cy: hy + dy, r: 0.2 * S, class: 'dot' }, ng);
        }
      }

      // (Its fingers or names: once the stems and beams are drawn, below.)
      labelled.push({ it, ng, x, ps, grp });

      // The word sung on it, under the treble staff (lit with the note).
      if (hand === 'right' && it.lyric && this.words) {
        const w = this.text(ng, it.lyric.shown || it.lyric.text, x, staff.bottom + this.lyricY, 'lyric');
        if (/[\u0600-\u06FF]/.test(it.lyric.text)) { w.classList.add('fa'); w.setAttribute('direction', 'rtl'); }
        this.marks.push({ x, more: it.lyric.more });
      }

      if (shape === 'whole') continue;
      const sx = dir === 'up' ? x + hw - STEM_W / 2 : x - hw + STEM_W / 2;   // flush with the head's side
      const near = y(dir === 'up' ? ps[0].diatonic : ps[ps.length - 1].diatonic);
      const far = y(dir === 'up' ? ps[ps.length - 1].diatonic : ps[0].diatonic);
      const len = 3.5 * S + (grp ? 0 : Math.max(0, (FLAGS[shape] || 0) - 1) * 0.5 * S);   // more for more flags
      stems.set(it, { x: sx, near, far, end: dir === 'up' ? far - len : far + len, dir, group: ng });
      if (!grp) {
        const s = stems.get(it);
        if (FLAGS[shape]) this.flag(ng, s, FLAGS[shape]);
        else this.stem(ng, s, s.end);
        s.tip = s.end;
      }
    }

    // Beams: a straight beam, its slope limited, every stem long enough.
    for (const grp of groups) {
      if (grp.length < 2) continue;
      const ss = grp.map(it => stems.get(it));
      const up = ss[0].dir === 'up';
      const xA = ss[0].x, xB = ss[ss.length - 1].x;
      let slope = (ss[ss.length - 1].end - ss[0].end) / Math.max(1, xB - xA);
      slope = Math.max(-0.12, Math.min(0.12, slope));
      let shift = 0;
      for (const s of ss) {
        const at = ss[0].end + slope * (s.x - xA);
        const need = up ? s.far - 2.8 * S : s.far + 2.8 * S;
        shift = up ? Math.min(shift, need - at) : Math.max(shift, need - at);
      }
      const yAt = xx => ss[0].end + shift + slope * (xx - xA);
      ss.forEach((s, i) => {
        this.stem(s.group, s, yAt(s.x));
        // (Where its beams end: past the stem by any second or third beam.)
        const more = grp[i].dur <= 0.1875 ? 2 : grp[i].dur <= 0.375 ? 1 : 0;
        s.tip = yAt(s.x) + (up ? -1 : 1) * (more * BEAM_STEP + 0.5 * S);
      });
      const bg = ss[ss.length - 1].group;
      const th = 0.5 * S, dy = up ? 0 : -th;
      const beam = (xa, xb, level) => {
        const o = (up ? 1 : -1) * level * BEAM_STEP;
        el('path', { d: `M${xa} ${yAt(xa) + o + dy} L${xb} ${yAt(xb) + o + dy} L${xb} ${yAt(xb) + o + dy + th} L${xa} ${yAt(xa) + o + dy + th} Z`, class: 'beam' }, bg);
      };
      beam(xA, xB, 0);
      // Second beams for sixteenths, third for thirty-seconds: joined where
      // the neighbour has one too, else a stub toward the neighbour.
      for (const [level, most] of [[1, 0.375], [2, 0.1875]]) {
        grp.forEach((it, i) => {
          if (it.dur > most) return;
          const nx = grp[i + 1], pv = grp[i - 1];
          if (nx && nx.dur <= most) beam(ss[i].x, ss[i + 1].x, level);
          else if (!(pv && pv.dur <= most)) {
            const toward = nx ? 1 : -1;
            beam(Math.min(ss[i].x, ss[i].x + toward * S), Math.max(ss[i].x, ss[i].x + toward * S), level);
          }
        });
      }
    }
    this.drawLabels(labelled, hand, staff, stems, y);
  }

  // Fingers (or the notes' names, as Settings says): over the right hand's
  // notes, under the left's, clear of the heads, the stems and the beams,
  // a beamed group's on one line; a chord's stacked, names spaced wider
  // than finger numbers.
  drawLabels(labelled, hand, staff, stems, y) {
    const { fingers, names } = this.labels || {};
    const named = names && names !== 'none';
    if (!fingers && !named) return;
    const fstep = 1.1 * S, nstep = 1.5 * S;
    const up = hand === 'right';
    const edge = ({ it, ps }) => {
      const s = stems.get(it);
      if (up) return Math.min(staff.top - 1.6 * S, y(ps[ps.length - 1].diatonic) - 1.6 * S, s && s.dir === 'up' ? s.tip - 1.2 * S : Infinity);
      return Math.max(staff.bottom + 2.4 * S, y(ps[0].diatonic) + 2.2 * S, s && s.dir === 'down' ? s.tip + 1.6 * S : -Infinity);
    };
    const line = new Map();
    for (const l of labelled) {
      const key = l.grp || l;
      const e = edge(l);
      line.set(key, line.has(key) ? (up ? Math.min(line.get(key), e) : Math.max(line.get(key), e)) : e);
    }
    // The fingers next to the notes, the names beyond them (a chord's
    // stacked, its top note's at the top).
    for (const l of labelled) {
      const base = line.get(l.grp || l);
      const n = l.ps.length, dir = up ? -1 : 1;
      const order = up ? [...l.ps].reverse() : l.ps;   // nearest the staff first
      let at = base;
      if (fingers) {
        order.forEach((p, i) => {
          const k = up ? i : n - 1 - i;
          if (p.finger) this.text(l.ng, String(p.finger), l.x, base + dir * k * fstep, 'finger');
        });
        at = base + dir * (n * fstep + 0.2 * S);
      }
      if (named) {
        order.forEach((p, i) => {
          const k = up ? i : n - 1 - i;
          this.text(l.ng, labelFor({ pitch: p }, names), l.x, at + dir * k * nstep, names === 'persian' ? 'finger name fa' : 'finger name');
        });
      }
    }
  }

  // A stem, from where it meets the head to its end.
  stem(g, s, end) {
    el('line', { x1: s.x, x2: s.x, y1: s.near + (s.dir === 'up' ? -STEM_AT : STEM_AT), y2: end, class: 'stem' }, g);
  }

  // A flag at the stem's end, the stem reaching into it to its anchor.
  flag(g, s, count) {
    const [ch, anchor] = FLAG[count][s.dir];
    this.stem(g, s, s.end - anchor * S);
    this.glyph(g, ch, s.x - STEM_W / 2, s.end, 'flag');
  }

  drawRest(g, it, x, staff, bar) {
    const mid = staff.top + 2 * S;
    const rest = (ch, cx, y) => this.glyph(g, ch, cx - WIDTH[ch] * S / 2, y, 'rest');
    const dot = (cx, ch) => el('circle', { cx: cx + WIDTH[ch] * S / 2 + 0.45 * S, cy: mid - 0.5 * S, r: 0.2 * S, class: 'dot' }, g);
    if (it.dur === bar.len && it.dur >= 2) {          // a whole bar's rest: centred, hanging from the 4th line
      rest(G.restWhole, staff.barX + staff.barW / 2, staff.top + S);
      return;
    }
    if (it.dur === 4) { rest(G.restWhole, x, staff.top + S); return; }
    const ch = it.dur >= 2 ? G.restHalf : it.dur >= 1 ? G.rest4 : it.dur >= 0.5 ? G.rest8 : it.dur >= 0.25 ? G.rest16 : G.rest32;
    rest(ch, x, mid);
    if ([3, 1.5, 0.75, 0.375].includes(it.dur)) dot(x, ch);
  }

  // A sharp, flat or natural, centred on x, on the line or space at y.
  accidental(g, ch, x, y) {
    return this.glyph(g, ch, x - WIDTH[ch] * S / 2, y, 'acc');
  }

  glyph(g, ch, x, y, cls) {
    const t = el('text', { x, y, class: `glyph ${cls}` }, g);
    t.textContent = ch;
    return t;
  }

  text(g, s, x, y, cls) {
    const t = el('text', { x, y, class: cls }, g);
    t.textContent = s;
    return t;
  }

  // A point on the screen, in the music, and the line it's on (or
  // nearest); null off the music.
  lineAt(clientX, clientY) {
    const m = this.svg && this.systems.length && this.svg.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    const sys = this.systems.reduce((best, s) => {
      const d = p.y < s.top ? s.top - p.y : p.y > s.bottom ? p.y - s.bottom : 0;
      return !best || d < best.d ? { s, d } : best;
    }, null).s;
    return { x: p.x, sys };
  }
  // The measure there (its index).
  barAt(clientX, clientY) {
    const { x, sys } = this.lineAt(clientX, clientY);
    return (sys.spans.find(s => x < s.x1) || sys.spans.at(-1)).index;
  }
  // A place across a line of music, kept on it, and the bar line nearest
  // (the index of the measure after it).
  placeAt(sys, x) {
    const next = sys.spans.find(s => x < (s.x0 + s.x1) / 2);
    return {
      i: this.systems.indexOf(sys), x: Math.max(sys.spans[0].x0, Math.min(sys.spans.at(-1).x1, x)),
      edge: next ? next.index : sys.spans.at(-1).index + 1,
    };
  }
  // The beat tapped at (a point on the screen): the note (or rest) nearest
  // it across, on the line it's on (or nearest); null off the music.
  beatAt(clientX, clientY) {
    const p = this.lineAt(clientX, clientY);
    if (!p) return null;
    const { sys } = p;
    // (Not the line's end: that's the next line's start.)
    const notes = sys.anchors.slice(0, -1);
    return notes.reduce((a, b) => Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a).t;
  }

  // The song is at `beat`: light what sounds, gray what's done, move the
  // line.  (Counting in: nothing lit yet.)
  update(beat, counting = false) {
    if (!this.song) return;
    for (const n of this.song.notes) {
      const h = this.heads.get(n.pitch);
      if (!h) continue;
      const state = beat >= n.t + n.dur ? 'done' : beat >= n.t && !counting ? 'on' : '';
      if (h.state !== state) {
        h.state = state;
        h.group.classList.toggle('on', state === 'on');
      }
    }
    // (Counting a loop in, the line's at its very start, not at the end of
    // the measure before.)
    if (counting) beat += 2e-3;
    const i = this.systems.findIndex(s => beat < s.end);
    const sys = this.systems[i < 0 ? this.systems.length - 1 : i];
    if (!sys) return;
    this.cursor.style.transform = `translate(${(along(sys.anchors, beat) - 1).toFixed(2)}px, ${sys.trebleTop - S}px)`;
    if (i !== this.current && !this.drag) {
      this.current = i;
      // The box that scrolls: the one around the music (which is centred
      // in it), not the music's own.
      const c = this.container.parentElement;
      // Keep the line being played at the top, the next one in view below.
      const svgTop = this.svg.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop;
      // (The first line: from the top, its heading in view.)
      const target = i <= 0 ? 0 : Math.max(0, Math.min(c.scrollHeight - c.clientHeight, svgTop + sys.top - 8));
      if (Math.abs(c.scrollTop - target) > 2) c.scrollTo({ top: target, behavior: beat > 0 ? 'smooth' : 'instant' });
    }
  }
}
