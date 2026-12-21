// The sheet music: the song on a grand staff (right hand on the treble
// staff, left hand on the bass), as SVG, with finger numbers (or the
// notes' names, as Settings says), the notes
// lighting up in their hand's color as they sound, and a line that
// follows the beat.  Clefs, rests and accidentals are glyphs from the
// Noto Music font; note heads, stems, beams and flags are drawn.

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
const LYRIC_Y = 3.5 * S;       // the words' baseline, under the treble staff
const MARGIN = 1.5 * S;
const LINE_GAP = 3.5 * S;      // between one line of music and the next

// Noto Music draws its glyphs for a staff whose bottom line is on the
// baseline and whose spaces are 244 units (of 1000): at this size a space
// is S.  A clef sits on the baseline at the bottom line; an accidental's
// middle (the flat's: its bowl) is this far above its baseline, in units.
const MUSIC_PX = S * 1000 / 244;
const UNIT = MUSIC_PX / 1000;   // one of Noto Music's units, in px
// (Its staff's bottom line is 12 units above the baseline; its F clef's
// dots straddle 644.5, not its F line, 744: so the bass clef goes up by
// the difference, the dots even about the F line, as engraved.)
const CLEF_BASE = 12 * UNIT, BASS_CLEF_UP = (744 - 644.5) * UNIT;
// The time signature: Bravura's digits (SMuFL U+E080…, as the font
// "Hannah Time Signatures", fonts/), each two spaces tall, centred on the
// baseline: the top number on the second line from the top, the bottom
// on the fourth.
const timeDigits = n => [...String(n)].map(d => String.fromCodePoint(0xE080 + +d)).join('');
const ACC_PX = MUSIC_PX * 0.9;   // its accidentals a little smaller: a sharp 2.8 spaces tall, as engravers have it
const ACC_MIDDLE = { '\u266F': 134, '\u266D': 117, '\u266E': 134 };

const GLYPH = {
  treble: '\u{1D11E}', bass: '\u{1D122}',
  sharp: '\u266F', flat: '\u266D', natural: '\u266E',
  rest1: '\u{1D13D}', rest05: '\u{1D13E}', rest025: '\u{1D13F}', rest0125: '\u{1D140}',
};

// Sharps and flats of the key signature, in order, as diatonic places on
// the treble staff (the bass staff: two octaves, 14 places, lower).
const SHARP_PLACES = [38, 35, 39, 36, 33, 37, 34];   // F5 C5 G5 D5 A4 E5 B4
const FLAT_PLACES = [34, 37, 33, 36, 32, 35, 31];    // B4 E5 A4 D5 G4 C5 F4
const SHARP_ORDER = 'FCGDAEB', FLAT_ORDER = 'BEADGCF';
const KEY_STEP = 1.15 * S;     // from one sharp or flat of the key to the next
const CLEF_W = 4.3 * S;       // the clef's room, to the first sharp or flat's middle (the bass clef is 3.5 S wide)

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

export class Sheet {
  constructor(container) {
    this.container = container;
    this.heads = new Map();   // note id → its head (and stem/flag group)
    this.systems = [];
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
    this.gap = GAP + (this.words ? WORDS : 0);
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
      // (Room after the bar line for the first note's word, half of it
      // sticking out left of the note.)
      const lead = Math.max(1.2 * S, list.length ? wordW(bar.right.find(it => it.t === list[0].t)) / 2 + 0.2 * S : 0);
      return { bar, onsets: list, lead, w: 0.3 * S + lead + list.reduce((a, o) => a + o.w, 0) };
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
    const widest = Math.max(...full.map(b => b.w));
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
    this.cursor = el('rect', { class: 'cursor', width: 2, height: 4 * S + this.gap + 4 * S + 2 * S, rx: 1 }, svg);
    this.container.append(svg);
    this.current = -1;
    this.stack();
  }

  // The lines, stacked by what each really holds (labels above and below,
  // notes far off the staff, words), each clear of the next by LINE_GAP.
  stack() {
    let bottom = 0;
    for (const sys of this.systems) {
      let box = sys.g.getBBox();
      if (!box.height) return;   // (not laid out: hidden)
      // The chords, above all the line holds (once: a second stack() keeps them).
      if (sys.chords?.length && !sys.chordsDrawn) {
        const y = Math.min(box.y, sys.trebleTop - 2 * S) - 0.8 * S;
        for (const c of sys.chords) this.text(sys.g, c.name, c.x, y, this.chords === 'persian' ? 'chord fa' : 'chord');
        sys.chordsDrawn = true;
        box = sys.g.getBBox();
      }
      const dy = (bottom ? bottom + LINE_GAP : S) - box.y;
      sys.g.setAttribute('transform', `translate(0 ${dy})`);
      sys.top = box.y + dy;   // (its real top: where scrolling brings it)
      sys.trebleTop += dy;
      bottom = box.y + dy + box.height;
    }
    const h = bottom + 2 * S;
    this.svg.setAttribute('height', h);
    this.svg.setAttribute('viewBox', `0 0 ${this.svg.getAttribute('width')} ${h}`);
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
    this.glyph(g, GLYPH.treble, x0 + 0.5 * S, trebleTop + 4 * S + CLEF_BASE, 'clef');
    this.glyph(g, GLYPH.bass, x0 + 0.5 * S, bassTop + 4 * S + CLEF_BASE - BASS_CLEF_UP, 'clef');
    let x = x0 + CLEF_W;
    const places = song.key > 0 ? SHARP_PLACES : FLAT_PLACES;
    for (let i = 0; i < Math.abs(song.key); i++) {
      for (const [st, shift] of [[trebleTop, 0], [bassTop, 14]]) {
        const bottom = st + 4 * S, base = st === trebleTop ? TREBLE_BOTTOM : BASS_BOTTOM;
        const d = places[i] - shift;
        this.accidental(g, song.key > 0 ? GLYPH.sharp : GLYPH.flat, x, bottom - (d - base) * S / 2);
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
      if (m.more && next) this.text(g, '-', (m.x + next.x) / 2, trebleTop + 4 * S + LYRIC_Y, 'lyric hyphen');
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
    return { g, top, trebleTop, anchors, chords, start: sys.bars[0].bar.start, end: end.start + end.len };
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
    const dirOf = list => {
      let far = 0;
      for (const it of list) for (const p of it.pitches) if (Math.abs(p.diatonic - middle) > Math.abs(far)) far = p.diatonic - middle;
      return far > 0 ? 'down' : 'up';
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
      const hw = shape === 'whole' ? 0.8 * S : 0.62 * S;  // half the head's width

      // Heads (a second in a chord goes to the other side of the stem).
      let prev = null;
      for (const p of ps) {
        const hy = y(p.diatonic);
        const off = prev !== null && p.diatonic - prev.d === 1 && !prev.off ? (dir === 'up' ? 2 * hw : -2 * hw) : 0;
        prev = { d: p.diatonic, off };
        const head = this.head(ng, x + off, hy, shape);
        this.heads.set(p, { head, group: ng });
        // Ledger lines.
        for (let d = staff.base - 2; d >= p.diatonic; d -= 2) el('line', { x1: x - hw - 0.4 * S, x2: x + hw + 0.4 * S, y1: y(d), y2: y(d), class: 'ledger' }, ng);
        for (let d = staff.base + 10; d <= p.diatonic; d += 2) el('line', { x1: x - hw - 0.4 * S, x2: x + hw + 0.4 * S, y1: y(d), y2: y(d), class: 'ledger' }, ng);
        // Accidental: where it differs from what's in force.
        const key = `${p.step}${p.octave}`;
        if (alterOf(p) !== p.alter) {
          const glyph = p.alter > 0 ? GLYPH.sharp : p.alter < 0 ? GLYPH.flat : GLYPH.natural;
          this.accidental(ng, glyph, x - hw - 0.95 * S, hy);
          inForce.set(key, p.alter);
        }
        // Dots, in a space.
        for (let i = 0; i < dots; i++) {
          const dy = p.diatonic % 2 === TREBLE_BOTTOM % 2 ? -S / 2 : 0;  // on a line: up into the space
          el('circle', { cx: x + hw + 0.55 * S + i * 0.6 * S, cy: hy + dy, r: 0.17 * S, class: 'dot' }, ng);
        }
      }

      // (Its fingers or names: once the stems and beams are drawn, below.)
      labelled.push({ it, ng, x, ps, grp });

      // The word sung on it, under the treble staff (lit with the note).
      if (hand === 'right' && it.lyric && this.words) {
        const w = this.text(ng, it.lyric.shown || it.lyric.text, x, staff.bottom + LYRIC_Y, 'lyric');
        if (/[\u0600-\u06FF]/.test(it.lyric.text)) { w.classList.add('fa'); w.setAttribute('direction', 'rtl'); }
        this.marks.push({ x, more: it.lyric.more });
      }

      if (shape === 'whole') continue;
      const sx = dir === 'up' ? x + hw - 0.6 : x - hw + 0.6;
      const near = y(dir === 'up' ? ps[0].diatonic : ps[ps.length - 1].diatonic);
      const far = y(dir === 'up' ? ps[ps.length - 1].diatonic : ps[0].diatonic);
      const len = 3.4 * S;
      stems.set(it, { x: sx, near, far, end: dir === 'up' ? far - len : far + len, dir, group: ng });
      if (!grp) {
        const s = stems.get(it);
        this.stem(ng, s, s.end);
        if (FLAGS[shape]) this.flag(ng, s, FLAGS[shape]);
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
        s.tip = yAt(s.x) + (up ? -1 : 1) * (more * 0.8 * S + 0.5 * S);
      });
      const bg = ss[ss.length - 1].group;
      const th = 0.5 * S, dy = up ? 0 : -th;
      const beam = (xa, xb, level) => {
        const o = (up ? 1 : -1) * level * 0.8 * S;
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
          this.text(l.ng, labelFor({ pitch: p }, names), l.x, at + dir * k * nstep, 'finger name');
        });
      }
    }
  }

  // A note head: one shape, its hole cut out (even-odd), so the staff
  // line it sits on shows through a half or whole note.  The half note's
  // hole is long and thin, steeper than the head, as engravers draw it
  // (LilyPond's Emmentaler): thick at the top left and bottom right.
  head(g, x, y, shape) {
    const oval = (rx, ry, deg) => {
      const a = deg * Math.PI / 180, dx = rx * S * Math.cos(a), dy = rx * S * Math.sin(a);
      const arc = `A${rx * S} ${ry * S} ${deg} 0 1`;
      return `M${x + dx} ${y + dy}${arc} ${x - dx} ${y - dy}${arc} ${x + dx} ${y + dy}Z`;
    };
    const d = shape === 'whole' ? oval(0.8, 0.5, 0) + oval(0.42, 0.32, 40)
      : shape === 'half' ? oval(0.64, 0.44, -22) + oval(0.5, 0.17, -35)
      : oval(0.64, 0.44, -22);
    return el('path', { d, 'fill-rule': 'evenodd', class: 'head' }, g);
  }

  stem(g, s, end) {
    el('line', { x1: s.x, x2: s.x, y1: s.near, y2: end, class: 'stem' }, g);
  }

  flag(g, s, count) {
    for (let i = 0; i < count; i++) {
      const up = s.dir === 'up', y0 = s.end + (up ? 1 : -1) * i * 0.8 * S, k = up ? 1 : -1;
      el('path', {
        d: `M${s.x} ${y0} C${s.x + 0.3 * S} ${y0 + k * 1.2 * S} ${s.x + 1.6 * S} ${y0 + k * 1.6 * S} ${s.x + 1.1 * S} ${y0 + k * 3.2 * S}`
          + ` C${s.x + 1.3 * S} ${y0 + k * 2 * S} ${s.x + 0.6 * S} ${y0 + k * 1.6 * S} ${s.x} ${y0 + k * 1.3 * S} Z`,
        class: 'flag',
      }, g);
    }
  }

  drawRest(g, it, x, staff, bar) {
    const mid = staff.top + 2 * S;
    if (it.dur === bar.len && it.dur >= 2) {          // a whole bar's rest: centred, hanging from the 4th line
      const cx = staff.barX + staff.barW / 2;
      el('rect', { x: cx - 0.6 * S, y: staff.top + S, width: 1.2 * S, height: 0.5 * S, class: 'rest' }, g);
      return;
    }
    if (it.dur === 2 || it.dur === 3) {
      el('rect', { x: x - 0.6 * S, y: mid - 0.5 * S, width: 1.2 * S, height: 0.5 * S, class: 'rest' }, g);
      if (it.dur === 3) el('circle', { cx: x + S, cy: mid - 0.75 * S, r: 0.17 * S, class: 'dot' }, g);
      return;
    }
    if (it.dur === 4) {
      el('rect', { x: x - 0.6 * S, y: staff.top + S, width: 1.2 * S, height: 0.5 * S, class: 'rest' }, g);
      return;
    }
    const glyph = it.dur >= 1 ? GLYPH.rest1 : it.dur >= 0.5 ? GLYPH.rest05 : it.dur >= 0.25 ? GLYPH.rest025 : GLYPH.rest0125;
    this.glyph(g, glyph, x - 0.5 * S, mid, 'restglyph');
    if (it.dur === 1.5 || it.dur === 0.75) el('circle', { cx: x + 0.9 * S, cy: mid - 0.5 * S, r: 0.17 * S, class: 'dot' }, g);
  }

  // A sharp, flat or natural, its middle on the line or space at y.
  accidental(g, ch, x, y) {
    return this.glyph(g, ch, x, y + ACC_MIDDLE[ch] * ACC_PX / 1000, 'acc');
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

  // The song is at `beat`: light what sounds, gray what's done, move the line.
  update(beat) {
    if (!this.song) return;
    for (const n of this.song.notes) {
      const h = this.heads.get(n.pitch);
      if (!h) continue;
      const state = beat >= n.t + n.dur ? 'done' : beat >= n.t ? 'on' : '';
      if (h.state !== state) {
        h.state = state;
        h.group.classList.toggle('on', state === 'on');
      }
    }
    const i = this.systems.findIndex(s => beat < s.end);
    const sys = this.systems[i < 0 ? this.systems.length - 1 : i];
    if (!sys) return;
    const a = sys.anchors;
    let x = a[0].x;
    if (beat >= a[0].t) {
      for (let j = 0; j + 1 < a.length; j++) {
        if (beat >= a[j].t && beat <= a[j + 1].t) { x = a[j].x + (a[j + 1].x - a[j].x) * (beat - a[j].t) / ((a[j + 1].t - a[j].t) || 1); break; }
        x = a[j + 1].x;
      }
    }
    this.cursor.setAttribute('x', x - 1);
    this.cursor.setAttribute('y', sys.trebleTop - S);
    if (i !== this.current) {
      this.current = i;
      // The box that scrolls: the one around the music (which is centred
      // in it), not the music's own.
      const c = this.container.parentElement;
      // Keep the line being played at the top, the next one in view below.
      const svgTop = this.svg.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop;
      const target = Math.max(0, Math.min(c.scrollHeight - c.clientHeight, svgTop + sys.top - 8));
      if (Math.abs(c.scrollTop - target) > 2) c.scrollTo({ top: target, behavior: beat > 0 ? 'smooth' : 'instant' });
    }
  }
}
