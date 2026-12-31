// The songs are well formed: every note parses, every bar adds up to the
// time signature (the pickup to `pickup`; a last bar may complete it),
// both hands have the same bars, fingers are 1–5 (and different within a
// chord; a koron's 0), notes fit the hands' ranges, durations are ones the sheet music
// can draw, and every song names a source and says how it was
// transcribed.  Also: only known fields; an Iranian song has its Persian
// title and its meaning; words fit the notes; the songs are in songs.js's
// order (scripts/add-songs.mjs puts them in it).  How to add a song: SONGS.md.

import { SONGS } from '../js/songs.js';
import { prepare, parseHand, parseLyrics } from '../js/music.js';
import { drawable } from '../js/sheet.js';
import { badFields, order } from '../scripts/add-songs.mjs';

let fails = 0;
const fail = (song, msg) => { fails++; console.error(`✗ ${song.id}: ${msg}`); };
const ids = new Set();

for (const song of SONGS) {
  if (ids.has(song.id)) fail(song, 'id used twice');
  ids.add(song.id);
  for (const k of ['id', 'title', 'composer', 'origin', 'level', 'tempo', 'time', 'right', 'transcription']) {
    if (song[k] === undefined || song[k] === '') fail(song, `no ${k}`);
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(song.added || '')) fail(song, `added "${song.added}": the day it was added, as 2026-12-20`);
  if (!['children', 'folk', 'classical', 'holiday', 'rag'].includes(song.style)) fail(song, `style "${song.style}"`);
  if (!['western', 'iranian', 'czech', 'german'].includes(song.origin)) fail(song, `origin "${song.origin}"`);
  for (const m of badFields(song)) fail(song, m);
  if (!(song.level >= 1 && song.level <= 5)) fail(song, `level ${song.level}`);
  if (!(song.tempo > 0)) fail(song, `tempo ${song.tempo}: quarter notes a minute`);
  if (!(Array.isArray(song.time) && song.time.length === 2 && song.time[0] > 0 && [2, 4, 8].includes(song.time[1]))) fail(song, `time ${JSON.stringify(song.time)}: as [3, 4]`);
  if (!Number.isInteger(song.key) || Math.abs(song.key) > 7) fail(song, `key ${song.key}`);
  if (!song.sources?.length || song.sources.some(s => !s.name || !/^https:\/\//.test(s.url || ''))) fail(song, 'every song names its source(s), with an https link');
  // An Iranian song's Persian title, as a second line: Persian letters
  // only.  (The title itself is in English letters, with its meaning.)
  if (song.titleFa && (song.origin !== 'iranian' || !/^[\u0600-\u06FF\u200C ]+$/.test(song.titleFa))) fail(song, `titleFa "${song.titleFa}": an Iranian song's title in Persian letters only`);
  if (/[\u0600-\u06FF]/.test(song.title + (song.meaning || '') + song.composer)) fail(song, 'title, meaning and composer are in English letters (a Persian title goes in titleFa)');
  if (song.origin === 'iranian' && !song.titleFa) fail(song, 'an Iranian song has its Persian title (titleFa), as its sources write it');
  if (song.origin === 'iranian' && !song.meaning) fail(song, "an Iranian song has its title's meaning in English (meaning)");
  if (song.lyricsSource && song.lyrics === undefined) fail(song, 'lyricsSource without lyrics');

  // The words: as many bars as the notes, a token for each right-hand note.
  if (song.lyrics !== undefined) {
    const words = parseLyrics(song.lyrics);
    let right;
    try { right = parseHand(song.right, 'right'); } catch { right = []; }
    if (words.length !== right.length) fail(song, `lyrics: ${words.length} bars, the right hand ${right.length}`);
    words.forEach((w, i) => {
      const n = (right[i] || []).filter(it => it.pitches.length).length;
      if (w.length !== n) fail(song, `lyrics, bar ${i + 1}: ${w.length} words or syllables for ${n} notes (${w.join(' ')}); node scripts/show-song.mjs ${song.id} shows which goes where`);
    });
    const persian = /[\u0600-\u06FF]/.test(song.lyrics);
    if (persian && song.origin !== 'iranian') fail(song, 'lyrics in Persian letters are for Iranian songs');
    if (song.origin === 'iranian' && !persian) fail(song, "an Iranian song's lyrics are in Persian letters");
    if (!song.lyricsSource) fail(song, 'lyrics name their source (lyricsSource: where the words, and their fit to the notes, came from)');
  }

  let hands;
  try {
    hands = { right: parseHand(song.right, 'right'), left: song.left ? parseHand(song.left, 'left') : null };
    prepare(song);
  } catch (e) { fail(song, e.message); continue; }

  const full = song.time[0] * 4 / song.time[1], pickup = song.pickup || 0;
  if (pickup < 0 || pickup >= full) fail(song, `pickup ${pickup}: the beats before the first full bar, less than a bar`);
  for (const [hand, bars] of Object.entries(hands)) {
    if (!bars) continue;
    if (hands.left && bars.length !== hands.right.length) fail(song, `${hand} hand: ${bars.length} bars, the other ${hands.right.length}`);
    bars.forEach((items, i) => {
      const sum = items.reduce((a, it) => a + it.dur, 0);
      const last = i === bars.length - 1;
      const want = i === 0 && pickup ? pickup : full;
      const ok = Math.abs(sum - want) < 1e-9 || (last && pickup && Math.abs(sum - (full - pickup)) < 1e-9);
      if (!ok) fail(song, `${hand} hand, bar ${i + 1}: ${sum} beats, not ${want}`);
      for (const it of items) {
        if (!drawable(it.dur) && !(it.rest && Math.abs(it.dur - sum) < 1e-9)) fail(song, `${hand} hand, bar ${i + 1}: a ${it.dur}-beat note the sheet music can't draw`);
        const fingers = it.pitches.map(p => p.finger);
        // (A koron, which only the app plays: alone, in an Iranian song, and with no finger.)
        if (it.pitches.some(p => p.koron)) {
          if (it.pitches.length > 1 || fingers[0] !== 0 || song.origin !== 'iranian') fail(song, `${hand} hand, bar ${i + 1}: a koron is a note alone, its finger 0, in an Iranian song`);
          continue;
        }
        if (fingers.some(f => !(f >= 1 && f <= 5))) fail(song, `${hand} hand, bar ${i + 1}: finger not 1–5`);
        if (new Set(fingers).size !== fingers.length) fail(song, `${hand} hand, bar ${i + 1}: one finger on two keys`);
        for (const p of it.pitches) {
          const [lo, hi] = hand === 'right' ? [53, 96] : [28, 67]; // F3–C7, E1–G4
          if (p.midi < lo || p.midi > hi) fail(song, `${hand} hand, bar ${i + 1}: ${p.name} out of the hand's range`);
        }
      }
    });
  }
}
// In songs.js's order: by level, Iranian before Western, by title.
const sorted = [...SONGS].sort(order);
const misplaced = SONGS.findIndex((s, i) => s !== sorted[i]);
if (misplaced >= 0) fail(SONGS[misplaced], `out of order in songs.js (by level, then Iranian before Western, then title): node scripts/add-songs.mjs puts the songs in order`);
// A Persian word split over notes keeps its letters joined: a joiner on
// each side of each split, both on a syllable in the middle (تَ‍ ‍وَل‍ ‍لُد).
{
  const song = SONGS.find(s => s.id === 'tavalodet-mobarak');
  const shown = prepare(song).bars.flatMap(b => b.right).filter(it => it.lyric).slice(0, 3).map(it => it.lyric.shown);
  if (shown.join(' ') !== 'تَ\u200D \u200Dوَل\u200D \u200Dلُد') fail(song, `a split word's joiners: ${JSON.stringify(shown)}`);
}
if (fails) { console.error(`${fails} problem(s)`); process.exit(1); }
console.log(`✓ songs ok (${SONGS.length})`);
