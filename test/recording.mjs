// A recording written into a link and read back is the same (its name,
// Persian too; its notes to the hundredth of a second), squeezed or not;
// a link cut short or made up opens as nothing.

import { encodeTake, decodeTake } from '../js/recording.js';

let bad = 0;
const check = (ok, what) => { if (!ok) { bad++; console.log('✗ ' + what); } };
const same = (a, b) => a.name === b.name && a.notes.length === b.notes.length
  && a.notes.every((n, i) => n.m === b.notes[i].m && Math.abs(n.t - b.notes[i].t) < 0.006 && Math.abs(n.d - b.notes[i].d) < 0.006);

const notes = [];
for (let k = 0, t = 0; k < 600; k++) { notes.push({ m: 48 + (k * 7) % 30, t: +t.toFixed(3), d: 0.05 + (k % 9) * 0.11 }); t += 0.04 + (k % 5) * 0.13; }
for (const name of ['My song 1', 'آهنگ من', 'Twinkle — for Grandma']) {
  const take = { name, notes };
  const link = await encodeTake(take);
  check(/^[ab][\w-]+$/.test(link), `${name}: a link's characters`);
  check(same(take, await decodeTake(link)), `${name}: read back the same`);
  const CS = globalThis.CompressionStream;
  globalThis.CompressionStream = undefined;
  const plain = await encodeTake(take);
  globalThis.CompressionStream = CS;
  check(plain[0] === 'a' && same(take, await decodeTake(plain)), `${name}: unsqueezed, the same`);
  check(link.length < plain.length, `${name}: squeezed is shorter (${link.length} < ${plain.length})`);
}
const link = await encodeTake({ name: 'x', notes });
check(await decodeTake(link.slice(0, 40)) === null, 'cut short: nothing');
check(await decodeTake('zzz') === null && await decodeTake('') === null && await decodeTake('a!!') === null, 'made up: nothing');
const one = await encodeTake({ name: 'One', notes: [{ m: 60, t: 0, d: 0.5 }] });
console.log(bad ? `recording: ${bad} bad` : `recording: all good (600 notes in ${link.length} characters; one in ${one.length})`);
if (bad) process.exit(1);
