// The songs are well formed: every note parses, every bar adds up to the
// time signature (the pickup to `pickup`; a last bar may complete it),
// both hands have the same bars, fingers are 1–5 (and different within a
// chord), notes fit the hands' ranges, durations are ones the sheet music
// can draw, and every song names a source.

import { SONGS } from '../js/songs.js';
import { prepare, parseHand, parseLyrics } from '../js/music.js';
import { drawable } from '../js/sheet.js';

let fails = 0;
const fail = (song, msg) => { fails++; console.error(`✗ ${song.id}: ${msg}`); };
const ids = new Set();

for (const song of SONGS) {
  if (ids.has(song.id)) fail(song, 'id used twice');
  ids.add(song.id);
  for (const k of ['id', 'title', 'composer', 'origin', 'level', 'tempo', 'time', 'right']) {
    if (song[k] === undefined || song[k] === '') fail(song, `no ${k}`);
  }
  if (!/^\d{4}-\d\d-\d\d$/.test(song.added || '')) fail(song, `added "${song.added}": the day it was added, as 2026-12-20`);
  if (!['children', 'folk', 'classical', 'holiday', 'rag', 'romani'].includes(song.style)) fail(song, `style "${song.style}"`);
  if (!['western', 'iranian'].includes(song.origin)) fail(song, `origin "${song.origin}"`);
  if (!(song.level >= 1 && song.level <= 5)) fail(song, `level ${song.level}`);
  if (!Number.isInteger(song.key) || Math.abs(song.key) > 7) fail(song, `key ${song.key}`);
  if (!song.sources?.length || song.sources.some(s => !s.name || !/^https:\/\//.test(s.url || ''))) fail(song, 'every song names its source(s), with an https link');
  // An Iranian song's Persian title, as a second line: Persian letters
  // only.  (The title itself is in English letters, with its meaning.)
  if (song.titleFa && (song.origin !== 'iranian' || !/^[\u0600-\u06FF\u200C ]+$/.test(song.titleFa))) fail(song, `titleFa "${song.titleFa}": an Iranian song's title in Persian letters only`);
  if (/[\u0600-\u06FF]/.test(song.title + (song.meaning || '') + song.composer)) fail(song, 'title, meaning and composer are in English letters (a Persian title goes in titleFa)');

  // The words: as many bars as the notes, a token for each right-hand note.
  if (song.lyrics !== undefined) {
    const words = parseLyrics(song.lyrics);
    let right;
    try { right = parseHand(song.right, 'right'); } catch { right = []; }
    if (words.length !== right.length) fail(song, `lyrics: ${words.length} bars, the right hand ${right.length}`);
    words.forEach((w, i) => {
      const n = (right[i] || []).filter(it => it.pitches.length).length;
      if (w.length !== n) fail(song, `lyrics, bar ${i + 1}: ${w.length} words or syllables for ${n} notes (${w.join(' ')})`);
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
if (fails) { console.error(`${fails} problem(s)`); process.exit(1); }
console.log(`✓ songs ok (${SONGS.length})`);
