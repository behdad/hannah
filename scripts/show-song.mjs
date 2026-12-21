// Shows a song bar by bar, to fit its words and to read it over: each
// right-hand note as PITCH:FINGER=word (the syllable sung on it; a rest
// as r), then the left hand as written.  Says where a bar has more or
// fewer words than notes, which npm test also fails on, with less to go
// on.  First, its level and its difficulty() (which orders the songs
// within a level) beside the range of the others at that level.  (The
// words' syntax: SONGS.md, and parseLyrics in js/music.js.)
//
//   node scripts/show-song.mjs ID [ID …]             songs in js/songs.js
//   node scripts/show-song.mjs batch.json [ID …]     with a batch's songs or words put in first,
//                                                    as scripts/add-songs.mjs would
// A batch and no ID: checks the words of every song the batch has,
// showing only the bars that don't fit.  Exits 1 if any don't.

import { SONGS } from '../js/songs.js';
import { parseHand, parseLyrics, difficulty } from '../js/music.js';
import { merge, readBatches } from './add-songs.mjs';

const args = process.argv.slice(2);
const files = args.filter(a => a.endsWith('.json')), ids = args.filter(a => !a.endsWith('.json'));
if (!args.length) { console.error('usage: node scripts/show-song.mjs [batch.json …] [ID …]'); process.exit(2); }
const batches = readBatches(files);
const { songs, problems } = merge(SONGS, batches);
if (problems.length) { console.error(problems.map(p => '✗ ' + p).join('\n')); process.exit(1); }
const inBatch = batches.flatMap(([, b]) => Array.isArray(b) ? b.map(s => s.id) : Object.keys(b));
const shown = ids.length ? ids : [...new Set(inBatch)];

let misfits = 0;
for (const id of shown) {
  const song = songs.find(s => s.id === id);
  if (!song) { console.error(`✗ no song "${id}"`); misfits++; continue; }
  const right = parseHand(song.right, 'right');
  const left = song.left ? song.left.split('|').map(b => b.trim()) : [];
  const words = song.lyrics ? parseLyrics(song.lyrics) : null;
  console.log(`${song.id}: ${song.title}, ${song.time.join('/')}, key ${song.key}, pickup ${song.pickup || 0}${words ? '' : ' (no words)'}`);
  try {
    const others = songs.filter(s => s.level === song.level && s.id !== song.id).map(s => difficulty(s));
    console.log(`  level ${song.level}, difficulty ${difficulty(song).toFixed(2)} (the other level ${song.level} songs: ${Math.min(...others).toFixed(2)} to ${Math.max(...others).toFixed(2)})`);
  } catch (e) { console.log(`  ✗ ${e.message}`); misfits++; }
  if (words && words.length !== right.length) { misfits++; console.log(`  ✗ ${words.length} bars of words, ${right.length} of notes`); }
  right.forEach((bar, i) => {
    const w = words?.[i] || [];
    const notes = bar.filter(it => it.pitches.length).length;
    const bad = words && w.length !== notes;
    if (bad) misfits++;
    if (!ids.length && !bad) return;
    let j = 0;
    const cells = bar.map(it => {
      if (!it.pitches.length) return 'r';
      const note = it.pitches.map(p => `${p.name}:${p.finger}`).join('+');
      return words ? `${note}=${w[j++] ?? '?'}` : note;
    });
    if (words) while (j < w.length) cells.push(`(extra) ${w[j++]}`);
    console.log(`${String(i + 1).padStart(4)}${bad ? ' ✗' : '  '} ${cells.join('  ')}${bad ? `   (${w.length} words, ${notes} notes)` : ''}`);
    if (ids.length && left[i]) console.log(`        left: ${left[i]}`);
  });
}
if (!ids.length) console.log(misfits ? `${misfits} problem(s) with the words` : `✓ the words fit (${shown.length} song${shown.length === 1 ? "" : "s"})`);
process.exit(misfits ? 1 : 0);
