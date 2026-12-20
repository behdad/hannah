// Every script parses (node --check): a slip in a module would otherwise
// only show as a blank page.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const files = [];
const walk = dir => {
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.m?js$/.test(e.name)) files.push(p);
  }
};
['js', 'scripts', 'test'].forEach(walk);
files.push('sw.js');
let fails = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, ['--check', join(ROOT, f)], { encoding: 'utf8' });
  if (r.status !== 0) { fails++; console.error(`✗ ${f}\n${r.stderr.trim()}`); }
}
if (fails) process.exit(1);
console.log(`✓ syntax ok (${files.length} files)`);
