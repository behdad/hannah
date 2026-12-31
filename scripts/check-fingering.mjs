// Checks the songs' fingering, hand by hand, the way a piano teacher reads
// it: what a child's hand (Hannah's, 10) can't do, or what a teacher
// wouldn't write.  1 is the thumb, 5 the little finger, in both hands; a
// left hand is a right hand mirrored, so the rules speak of going "out"
// (toward the little finger: up in the right hand, down in the left) and
// "in" (toward the thumb).
//
// From one note to the next, when there's no time to move the hand (no
// rest between, and the first note shorter than LONG_BEATS beats and
// LONG_SECONDS seconds), the second note must be in reach of the first:
//   - two different notes don't take the same finger;
//   - the fingers go out as the notes go out (a higher finger for a
//     higher note in the right hand), but for the two ways a hand travels
//     in a run: the thumb passing under 2, 3 or 4 going out, and 2, 3 or 4
//     crossing over the thumb going in, by up to a fourth (CROSSINGS);
//   - two fingers reach so far and no further (IN_TURN, in semitones, for
//     a child's hand): past `max` is an error, past `ok` a warning;
//   - fingers three or four apart on notes a step apart: a warning
//     (cramped).
// Leaps are exempt, where the tune jumps and the hand with it: an octave
// or more, or more than a fifth past the end of the hand (beyond the
// little finger going out, or beyond what the thumb or a finger crossing
// it reaches going in).  So is a move after a rest or a long note: that's
// a position change, as at a phrase's start.  A move with a little time but not much
// (the first note at least SOME_SECONDS long) is a warning, not an error:
// playable, detached.
// Between a chord and a note, the note is compared with the chord's
// nearest note, by the same rules but only ever as a warning (a chord is
// played detached, the hand can lift), and not at all if the note and the
// chord's far end are more than an octave apart (a bass and its chord:
// the hand jumps).  From one chord to the next nothing is checked: a chord is a
// block, the hand lifts and sets down again.
// In a chord: no finger twice, the fingers in order with the pitches
// (lower notes, lower fingers in the right hand; mirrored in the left),
// and no two further apart than TOGETHER allows.
// The thumb on a black key, beside a white key played by another finger in
// a quick passage, is a warning: the hand has to reach in for it.
// Fingers are 1 to 5.
//
//   node scripts/check-fingering.mjs                     every song
//   node scripts/check-fingering.mjs ID [ID …]           some songs
//   node scripts/check-fingering.mjs --songs PATH …      another copy of songs.js
//   node scripts/check-fingering.mjs --errors …          errors only, no warnings
// One line for each problem, ✗ for an error, ! for a warning: the song,
// the hand, the bar (as show-song.mjs counts them: a pickup is bar 1) and
// the beat in it, the notes as PITCH(FINGER), and what's wrong.  Exits 1
// if there's an error.  To see the bar: node scripts/show-song.mjs ID.

import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseHand, isBlack } from '../js/music.js';

// How far two fingers reach, in semitones, for a 10-year-old's hand:
// past `ok` is a stretch (a warning), past `max` too far (an error).
// Together, in a chord, an octave between 1 and 5 is the limit.  In turn,
// one note after the other, the hand opens and turns on the way, so
// further: a broken chord's 5-2 can span an octave (Für Elise's left hand).
export const TOGETHER = {
  '1-2': { ok: 7, max: 9 }, '1-3': { ok: 9, max: 10 }, '1-4': { ok: 10, max: 11 }, '1-5': { ok: 12, max: 12 },
  '2-3': { ok: 4, max: 5 }, '2-4': { ok: 5, max: 7 }, '2-5': { ok: 9, max: 10 },
  '3-4': { ok: 3, max: 4 }, '3-5': { ok: 5, max: 7 },
  '4-5': { ok: 3, max: 4 },
};
export const IN_TURN = {
  '1-2': { ok: 9, max: 10 }, '1-3': { ok: 10, max: 12 }, '1-4': { ok: 11, max: 12 }, '1-5': { ok: 12, max: 12 },
  '2-3': { ok: 5, max: 7 }, '2-4': { ok: 7, max: 9 }, '2-5': { ok: 12, max: 12 },
  '3-4': { ok: 4, max: 5 }, '3-5': { ok: 7, max: 9 },
  '4-5': { ok: 4, max: 5 },
};
// The ways the hand travels without lifting: from finger `from` to `to`,
// going out (the thumb under) or in (a finger over the thumb), by up to
// `max` semitones.
export const CROSSINGS = [
  { from: 2, to: 1, out: true, max: 4 }, { from: 3, to: 1, out: true, max: 5 }, { from: 4, to: 1, out: true, max: 5 },
  { from: 1, to: 2, out: false, max: 4 }, { from: 1, to: 3, out: false, max: 5 }, { from: 1, to: 4, out: false, max: 5 },
];
export const LONG_BEATS = 2, LONG_SECONDS = 0.9;   // time to move the hand anywhere
export const SOME_SECONDS = 0.4;                   // time to move it, detached: a warning
export const QUICK_SECONDS = 0.4;                  // a quick passage, for the thumb on a black key
export const LEAP = 12;                            // this far (an octave) or more, the hand jumps

const INTERVALS = ['unison', 'minor second', 'second', 'minor third', 'third', 'fourth', 'tritone', 'fifth',
  'minor sixth', 'sixth', 'minor seventh', 'seventh', 'octave'];
const interval = n => INTERVALS[n] || `${n} semitones`;
const pair = (table, a, b) => table[`${Math.min(a, b)}-${Math.max(a, b)}`];
const show = p => `${p.name}(${p.finger})`;
const shows = ps => ps.map(show).join('+');

// A hand's notes and chords, in order: { bar, beat, dur, pitches, rested },
// each pitch with `x`, its pitch measured outward (toward the little
// finger), and `rested` when a rest comes before it.
function events(text, hand) {
  const out = [];
  let rested = true;
  parseHand(text, hand).forEach((bar, i) => {
    let beat = 0;
    for (const it of bar) {
      if (it.rest || it.pitches[0].koron) rested = true;   // (a koron is the app's: the hand's free)
      else {
        const pitches = it.pitches.map(p => ({ ...p, x: hand === 'right' ? p.midi : -p.midi }));
        out.push({ bar: i + 1, beat: beat + 1, dur: it.dur, pitches, rested });
        rested = false;
      }
      beat += it.dur;
    }
  });
  return out;
}

// Whether finger `to` can play a note `d` semitones outward (inward if
// negative) from the one finger `from` plays, without moving the hand.
function reaches(from, to, d) {
  if (from === to) return false;
  if (Math.sign(d) === Math.sign(to - from)) return Math.abs(d) <= pair(IN_TURN, from, to).max;
  return CROSSINGS.some(c => c.from === from && c.to === to && c.out === d > 0 && Math.abs(d) <= c.max);
}

// What's wrong in going from note p to note q with no time to move the
// hand, or null.  `hand` names the directions.
function step(p, q, hand) {
  const d = q.x - p.x, span = Math.abs(d), df = q.finger - p.finger;
  if (d === 0 || span >= LEAP) return null;
  // Further than a fifth past the end of the hand, where no finger reaches
  // from where it is: the tune leaps, and the hand with it.
  if (span > 7 && ![1, 2, 3, 4, 5].some(f => reaches(p.finger, f, d))) return null;
  const out = hand === 'right' ? 'up' : 'down', inward = hand === 'right' ? 'down' : 'up';
  if (df === 0) return { bad: true, text: `finger ${p.finger} on two different notes` };
  if (Math.sign(d) !== Math.sign(df)) {
    if (CROSSINGS.some(c => c.from === p.finger && c.to === q.finger && c.out === d > 0 && span <= c.max)) return null;
    const text = d > 0
      ? (q.finger === 1 ? `the thumb passing under ${p.finger} by a ${interval(span)}: too far`
        : `${q.finger} after ${p.finger} going ${out}: the fingers cross (only the thumb passes under)`)
      : (p.finger === 1 ? `${q.finger} over the thumb by a ${interval(span)}: too far`
        : `${q.finger} after ${p.finger} going ${inward}: the fingers cross (only a finger crosses over the thumb)`);
    return { bad: true, text };
  }
  const r = pair(IN_TURN, p.finger, q.finger);
  if (span > r.max) return { bad: true, text: `${p.finger} to ${q.finger} can't reach a ${interval(span)}` };
  if (span > r.ok) return { bad: false, text: `a stretch, a ${interval(span)} from ${p.finger} to ${q.finger}` };
  if (Math.abs(df) >= 3 && span <= Math.abs(df) - 2) return { bad: false, text: `${p.finger} and ${q.finger} cramped on a ${interval(span)}` };
  return null;
}

// The problems with one hand of a song: [{ level: 'error' | 'warning', bar, beat, text }].
export function checkHand(song, hand) {
  if (!song[hand]) return [];
  const secs = beats => beats * 60 / song.tempo;
  const problems = [];
  const say = (level, e, text) => problems.push({ level, bar: e.bar, beat: e.beat, text });
  const evs = events(song[hand], hand);

  evs.forEach((e, i) => {
    const fingers = e.pitches.map(p => p.finger);
    if (fingers.some(f => !Number.isInteger(f) || f < 1 || f > 5)) { say('error', e, `${shows(e.pitches)}: fingers are 1 to 5`); return; }
    if (e.pitches.length > 1) {
      const sorted = [...e.pitches].sort((a, b) => a.x - b.x);
      if (new Set(fingers).size !== fingers.length) say('error', e, `chord ${shows(e.pitches)}: a finger twice`);
      else if (sorted.some((p, j) => j && p.finger < sorted[j - 1].finger)) {
        say('error', e, `chord ${shows(e.pitches)}: fingers out of order (${hand === 'right' ? 'lower notes take lower fingers' : 'in the left hand, lower notes take higher fingers'})`);
      } else {
        const [lo, hi] = [sorted[0], sorted[sorted.length - 1]];
        const worst = sorted.flatMap((p, a) => sorted.slice(a + 1).map(q => ({ p, q, span: q.x - p.x, r: pair(TOGETHER, p.finger, q.finger) })))
          .sort((u, v) => (v.span - v.r.max) - (u.span - u.r.max))[0];
        if (worst.span > worst.r.max) say('error', e, `chord ${shows(e.pitches)}: ${worst.p.finger} and ${worst.q.finger} can't reach a ${interval(worst.span)}`);
        else if (hi.x - lo.x > pair(TOGETHER, lo.finger, hi.finger).ok) say('warning', e, `chord ${shows(e.pitches)}: a stretch, a ${interval(hi.x - lo.x)} between ${lo.finger} and ${hi.finger}`);
      }
    }

    // The thumb on a black key, beside a white key that another finger
    // plays quickly before or after it.
    const [p] = e.pitches;
    if (e.pitches.length === 1 && p.finger === 1 && isBlack(p.midi)) {
      const before = i > 0 && !e.rested ? evs[i - 1] : null, after = evs[i + 1]?.rested === false ? evs[i + 1] : null;
      const white = n => n && n.pitches.length === 1 && !isBlack(n.pitches[0].midi) && n.pitches[0].finger > 1;
      if ((white(before) && secs(before.dur) < QUICK_SECONDS) || (white(after) && secs(e.dur) < QUICK_SECONDS)) {
        say('warning', e, `thumb on a black key, ${show(p)}, in a quick passage`);
      }
    }

    // From the note before.
    const a = evs[i - 1];
    if (!a || e.rested) return;
    const time = secs(a.dur);
    if (a.dur >= LONG_BEATS || time >= LONG_SECONDS) return;
    if (a.pitches.length > 1 && e.pitches.length > 1) return;
    // A chord's nearest note to the single note.
    const near = (chord, n) => chord.reduce((b, c) => Math.abs(c.x - n.x) < Math.abs(b.x - n.x) ? c : b);
    const [one, chord] = e.pitches.length > 1 ? [p0(a), e.pitches] : [p0(e), a.pitches];
    if (Math.max(...chord.map(c => Math.abs(c.x - one.x))) > LEAP) return;   // the hand jumps
    const [from, to] = e.pitches.length > 1 ? [one, near(chord, one)] : [near(chord, one), one];
    const found = step(from, to, hand);
    if (!found) return;
    const where = `${shows(a.pitches)} → ${shows(e.pitches)}`;
    if (found.bad && (time >= SOME_SECONDS || a.pitches.length > 1 || e.pitches.length > 1)) say('warning', e, `${where}: ${found.text}, with little time to move the hand`);
    else say(found.bad ? 'error' : 'warning', e, `${where}: ${found.text}`);
  });
  return problems;
}
const p0 = e => e.pitches[0];

const main = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (main) {
  const args = process.argv.slice(2);
  let path = fileURLToPath(new URL('../js/songs.js', import.meta.url));
  const at = args.indexOf('--songs');
  if (at >= 0) { path = resolve(args[at + 1]); args.splice(at, 2); }
  const errorsOnly = args.includes('--errors');
  const ids = args.filter(a => !a.startsWith('--'));
  const { SONGS } = await import(pathToFileURL(path).href);
  for (const id of ids) if (!SONGS.some(s => s.id === id)) { console.error(`✗ no song "${id}"`); process.exit(2); }
  let errors = 0, warnings = 0;
  const bad = new Set();
  for (const song of SONGS.filter(s => !ids.length || ids.includes(s.id))) {
    for (const hand of ['right', 'left']) {
      let found;
      try { found = checkHand(song, hand); } catch (e) { found = [{ level: 'error', bar: 0, beat: 0, text: e.message }]; }
      for (const f of found) {
        if (f.level === 'error') { errors++; bad.add(song.id); } else warnings++;
        if (errorsOnly && f.level !== 'error') continue;
        console.log(`${f.level === 'error' ? '✗' : '!'} ${song.id}, ${hand} hand, bar ${f.bar} beat ${+f.beat.toFixed(3)}: ${f.text}`);
      }
    }
  }
  console.log(errors || warnings
    ? `${errors} error(s)${errors ? ` in ${bad.size} song(s)` : ''}, ${warnings} warning(s)`
    : '✓ fingering ok');
  process.exit(errors ? 1 : 0);
}
