// Adds songs to js/songs.js from a batch file, or changes songs already
// there, and writes the file back in its order: by level, then Iranian
// before Western, then by title; each song's fields in the order of FIELDS.
// (How to add a song: SONGS.md.)
//
//   node scripts/add-songs.mjs batch.json [more.json …]
//   node scripts/add-songs.mjs                  (no batch: just puts the file in order)
//   node scripts/add-songs.mjs --songs DIR/js/songs.js batch.json   (into another copy, to try it)
//
// A batch is JSON, one of:
//   - a list of songs, each as in songs.js:  [{ "id": "…", "title": "…", … }, …]
//   - fields for songs already there, by id: { "<id>": { "lyrics": "…", "lyricsSource": "…" }, … }
// A song already there (the same id) keeps whatever the batch doesn't
// give: its `added` day (so it doesn't move in "Newest"), its words, its
// Persian title.  A new song gets `added` today, unless it says, and
// `left` "", `key` 0, `pickup` 0 if it has none.  A field that isn't one
// of FIELDS stops it, with nothing written.  Then: npm test, and
// git diff js/songs.js to see what changed.

import { readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

// A song's fields, in the order they're written.
export const FIELDS = ['id', 'title', 'titleFa', 'meaning', 'composer', 'origin', 'style', 'level', 'added',
  'tempo', 'time', 'key', 'pickup', 'right', 'left', 'sources', 'transcription', 'lyrics', 'lyricsSource'];

// Why a field isn't one (the names a helper tends to use).
const MISNAMED = {
  notes: '"notes" is what prepare() makes from the hands: a note on the source goes in "transcription"',
  titleLatin: 'the transliterated title is "title"',
  difficulty: 'the difficulty is worked out by difficulty() in music.js; "level" is the one given',
};
export function badFields(song) {
  return Object.keys(song).filter(k => !FIELDS.includes(k)).map(k => MISNAMED[k] || `"${k}" isn't a song's field (${FIELDS.join(', ')})`);
}

// The day, here (not UTC), as 2026-12-20.
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// A song's fields in FIELDS's order (any others after: npm test says so).
const inOrder = s => ({ ...Object.fromEntries(FIELDS.filter(k => s[k] !== undefined).map(k => [k, s[k]])), ...s });

// The songs with the batches' in them: { songs, added, changed, problems }.
export function merge(songs, batches) {
  const byId = new Map(songs.map(s => [s.id, s]));
  const added = [], changed = [], problems = [];
  const put = (id, fields, where) => {
    const bad = badFields(fields);
    if (bad.length) { problems.push(...bad.map(m => `${where}: ${m}`)); return; }
    const old = byId.get(id);
    if (old) {
      const diff = Object.keys(fields).filter(k => JSON.stringify(fields[k]) !== JSON.stringify(old[k]));
      if (diff.length) changed.push(`${id} (${diff.join(', ')})`);
      byId.set(id, inOrder({ ...old, ...fields }));
    } else {
      added.push(id);
      byId.set(id, inOrder({ left: '', key: 0, pickup: 0, added: today(), ...fields }));
    }
  };
  for (const [file, batch] of batches) {
    if (Array.isArray(batch)) {
      batch.forEach((s, i) => s?.id ? put(s.id, s, `${file}, ${s.id}`) : problems.push(`${file}: song ${i + 1} has no id`));
    } else if (batch && typeof batch === 'object') {
      for (const [id, fields] of Object.entries(batch)) {
        if (!byId.has(id)) { problems.push(`${file}: no song "${id}" in songs.js (a new song goes in a list, with all its fields)`); continue; }
        put(id, fields, `${file}, ${id}`);
      }
    } else problems.push(`${file}: neither a list of songs nor songs' fields by id`);
  }
  return { songs: [...byId.values()].map(inOrder).sort(order), added, changed, problems };
}

// The order of songs.js: level, origin ("iranian" before "western"), title.
export const order = (a, b) => a.level - b.level
  || (a.origin < b.origin ? -1 : a.origin > b.origin ? 1 : 0)
  || a.title.localeCompare(b.title);

// songs.js's text, with its head comment kept.
export function write(text, songs) {
  const q = v => JSON.stringify(v);
  const body = songs.map(s => {
    const lines = Object.entries(s).map(([k, v]) => {
      if (k === 'sources') return `    sources: [\n${v.map(x => `      { ${Object.entries(x).map(([a, b]) => `${a}: ${q(b)}`).join(', ')} },`).join('\n')}\n    ],`;
      if (k === 'time') return `    time: [${v.join(', ')}],`;
      return `    ${k}: ${q(v)},`;
    });
    return `  {\n${lines.join('\n')}\n  },`;
  }).join('\n');
  const head = text.split('export const SONGS = [')[0];
  return `${head}export const SONGS = [\n${body}\n];\n`;
}

// The batches named on the command line: [[file, parsed JSON], …].
export function readBatches(files) {
  return files.map(f => {
    try { return [f, JSON.parse(readFileSync(f, 'utf8'))]; } catch (e) { console.error(`${f}: ${e.message}`); process.exit(1); }
  });
}

const main = process.argv[1] && realpathSync(resolve(process.argv[1])) === realpathSync(fileURLToPath(import.meta.url));
if (main) {
  const args = process.argv.slice(2);
  let path = fileURLToPath(new URL('../js/songs.js', import.meta.url));
  const at = args.indexOf('--songs');
  if (at >= 0) { path = resolve(args[at + 1]); args.splice(at, 2); }
  const { SONGS } = await import(pathToFileURL(path).href);
  const { songs, added, changed, problems } = merge(SONGS, readBatches(args));
  if (problems.length) {
    console.error(problems.map(p => '✗ ' + p).join('\n') + '\nNothing written.');
    process.exit(1);
  }
  const before = readFileSync(path, 'utf8'), after = write(before, songs);
  if (after !== before) writeFileSync(path, after);
  if (added.length) console.log(`added: ${added.join(', ')}`);
  if (changed.length) console.log(`changed: ${changed.join('; ')}`);
  console.log(after === before ? `${path}: unchanged (${songs.length} songs)` : `${path}: written (${songs.length} songs). Now: npm test`);
}
