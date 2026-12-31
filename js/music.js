// Songs as written in songs.js, made into what the views need: bars of
// items (for the sheet music) and a flat, time-ordered list of notes (for
// the keys, the falling notes and the sound).  No DOM here: the tests
// import it in Node.
//
// A hand is a string of tokens: `|` between bars, `PITCH:BEATS:FINGER` for
// a note (C4 is middle C), `A3+C4:1:5+3` for a chord, `r:BEATS` for a
// rest.  Beats are quarter notes.  Ak5 is A koron, a quarter-tone below A: no
// key plays it, so it's always the app's, and its finger is 0.

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const STEP_INDEX = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const ALTERS = { '': 0, '#': 1, '##': 2, b: -1, bb: -2, k: -0.5 };

export function parsePitch(s) {
  const m = /^([A-G])(##|#|bb|b|k)?(-?\d)$/.exec(s);
  if (!m) throw new Error(`bad pitch "${s}"`);
  const alter = ALTERS[m[2] || ''], octave = +m[3], heard = 12 * (octave + 1) + STEPS[m[1]] + alter;
  return {
    step: m[1], alter, octave,
    // Its key, and what it sounds: the same, but for a koron, which has no
    // key (its letter's, above it) and sounds half a semitone lower.
    midi: Math.ceil(heard), heard, koron: alter === -0.5,
    // Lines and spaces up from C0: where it sits on a staff.
    diatonic: octave * 7 + STEP_INDEX[m[1]],
  };
}

export function parseHand(text, hand) {
  const bars = [[]];
  for (const tok of text.trim().split(/\s+/).filter(Boolean)) {
    if (tok === '|') { bars.push([]); continue; }
    const parts = tok.split(':');
    if (parts[0] === 'r') {
      if (parts.length !== 2) throw new Error(`bad rest "${tok}"`);
      bars[bars.length - 1].push({ rest: true, dur: +parts[1], hand, pitches: [] });
      continue;
    }
    if (parts.length !== 3) throw new Error(`bad note "${tok}"`);
    const names = parts[0].split('+'), fingers = parts[2].split('+').map(Number);
    if (names.length !== fingers.length) throw new Error(`"${tok}": as many fingers as notes`);
    const pitches = names.map((n, i) => ({ ...parsePitch(n), name: n, finger: fingers[i] }));
    bars[bars.length - 1].push({ rest: false, dur: +parts[1], hand, pitches });
  }
  if (!bars[bars.length - 1].length) bars.pop(); // a trailing |
  return bars;
}

const barLength = song => song.time[0] * 4 / song.time[1];

// The song, ready to play and draw: { ...song, bars, notes, length, range }.
// A song's words (`lyrics`), as sung: one token for each right-hand note
// (a chord is one note; rests have none), bars split by "|" as in the
// notes.  A token is a word or a syllable; a syllable that ends with "-"
// goes on in the next one (twin- kle); "_" is a note with no new word
// (a held syllable, or a note between lines).  An Iranian song's words
// are in Persian, in the order they're sung.
//   lyrics: "Twin- kle twin- kle lit- tle star | how I won- der what you are"
export function parseLyrics(text) {
  return text.split('|').map(bar => bar.trim().split(/\s+/).filter(Boolean));
}

// Persian letters that join to the next one (all but ا آ د ذ ر ز ژ و ء ة).
const JOINING = /[\u0626\u0628\u062A-\u062C\u062D-\u062E\u0633-\u063A\u0641-\u0647\u064A\u067E\u0686\u06A9\u06AF\u06CC\u0640]$/;
const joinsOn = text => JOINING.test(text.replace(/[\u064B-\u065F\u0670]+$/, ''));

export function prepare(song) {
  const right = parseHand(song.right, 'right');
  const left = song.left ? parseHand(song.left, 'left') : [];
  const full = barLength(song);
  const count = Math.max(right.length, left.length);
  const bars = [], notes = [];
  let t = 0;
  for (let i = 0; i < count; i++) {
    const hands = { right: right[i] || [], left: left[i] || [] };
    const sum = items => items.reduce((a, it) => a + it.dur, 0);
    const len = Math.max(sum(hands.right), sum(hands.left)) || full;
    const bar = { index: i, start: t, len, right: [], left: [] };
    for (const h of ['right', 'left']) {
      let u = t;
      for (const it of hands[h]) {
        const item = { ...it, t: u };
        bar[h].push(item);
        for (const p of item.pitches) {
          notes.push({ t: u, dur: it.dur, midi: p.midi, heard: p.heard, koron: p.koron, finger: p.finger, hand: h, name: p.name, item, pitch: p });
        }
        u += it.dur;
      }
    }
    bars.push(bar);
    t += len;
  }
  // The words, on their notes: item.lyric = { text, more } (more: the word
  // goes on in the next syllable).
  if (song.lyrics) {
    const words = parseLyrics(song.lyrics);
    let last = null;
    bars.forEach((bar, i) => {
      const notes = bar.right.filter(it => it.pitches.length);
      notes.forEach((it, j) => {
        const w = words[i]?.[j];
        if (!w || w === '_') return;
        it.lyric = { text: w.replace(/-$/, ''), more: w.endsWith('-') };
        // Persian: a word split over notes keeps its letters joined across
        // the split (عـ ـرو), as songbooks write it: a joiner after a
        // syllable whose last letter joins on, and before the next (both,
        // on a syllable in the middle of a word: وَ‍ـلـ‍ـلُد).
        if (last?.more && joinsOn(last.text)) { last.shown = (last.shown || last.text) + '\u200D'; it.lyric.shown = '\u200D' + it.lyric.text; }
        last = it.lyric;
      });
    });
  }
  notes.sort((a, b) => a.t - b.t || a.midi - b.midi);
  notes.forEach((n, i) => { n.id = i; });
  const midis = notes.map(n => n.midi);
  return {
    ...song, bars, notes, length: t, beatsPerBar: full,
    range: [Math.min(...midis), Math.max(...midis)],
  };
}

// What's written on a key or a falling note: its finger, or its name, in
// letters (C D E), in solfège (Do Ré Mi, as in French) or in Persian
// (دو ر می), with the song's own sharp or flat.
const NAMES_IN = {
  letters: { C: 'C', D: 'D', E: 'E', F: 'F', G: 'G', A: 'A', B: 'B' },
  solfege: { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' },
  persian: { C: 'دو', D: 'ر', E: 'می', F: 'فا', G: 'سل', A: 'لا', B: 'سی' },
};
// The name written on each C of the keyboard, to find your place: C4 in
// letters (or with fingers), with its octave as letter names number them,
// and دو۴ in Persian, the same; just Do in solfège, whose own numbers are
// one less in France (middle C, marked by colour in all, is do3 there).
export function cName(midi, labels) {
  const octave = Math.floor(midi / 12) - 1;
  if (labels === 'solfege') return NAMES_IN.solfege.C;
  if (labels === 'persian') return NAMES_IN.persian.C + '۰۱۲۳۴۵۶۷۸۹'[octave];
  return `C${octave}`;
}
// Any white key's (with all the names written: Settings), a C's as above.
export const whiteName = (midi, labels) => midi % 12 === 0 ? cName(midi, labels) : (NAMES_IN[labels] || NAMES_IN.letters)['C D EF G A B'[midi % 12]];
const ALTER_SIGN = { '-2': '♭♭', '-1': '♭', '-0.5': '\u{1D1EA}', 0: '', 1: '♯', 2: '♯♯' };   // (the koron: in Hannah Music)
export const LABELS = ['fingers', 'letters', 'solfege', 'persian'];
// The ways of naming the notes (or 'none'), shown with the fingers or alone.
export const NAMINGS = ['letters', 'solfege', 'persian'];
export function labelFor(note, labels) {
  if (labels === 'none') return '';
  if (labels === 'fingers' || !NAMES_IN[labels]) return note.finger ? String(note.finger) : '';
  return NAMES_IN[labels][note.pitch.step] + ALTER_SIGN[note.pitch.alter];
}

export const isBlack = midi => [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteName = midi => NAMES[((midi % 12) + 12) % 12];
export const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

// How hard a song is to play, as a number, to order the songs within a
// level (the level is the coarse, hand-given rating): how many notes come
// a second in each hand (the left counting more: two hands at once is the
// big step), how far the hand jumps from note to note, how many black
// keys, chords, and, a little, how long it is.  (A koron is the app's to
// play: not counted.)
export function difficulty(song) {
  const s = song.notes ? song : prepare(song);
  const seconds = s.length * 60 / s.tempo;
  const played = s.notes.filter(n => !n.koron);
  const onsets = h => new Set(played.filter(n => n.hand === h).map(n => n.t)).size;
  const right = played.filter(n => n.hand === 'right');
  let leap = 0;
  for (let i = 1; i < right.length; i++) leap += Math.min(12, Math.abs(right[i].midi - right[i - 1].midi));
  const black = played.filter(n => [1, 3, 6, 8, 10].includes(n.midi % 12)).length / played.length;
  const items = s.bars.flatMap(b => [...b.right, ...b.left]).filter(it => it.pitches.length);
  const chords = items.filter(it => it.pitches.length > 1).length / items.length;
  return onsets('right') / seconds + 1.5 * onsets('left') / seconds
    + 0.25 * leap / Math.max(1, right.length - 1)
    + 2 * black + 1.5 * chords + 0.01 * s.bars.length;
}
