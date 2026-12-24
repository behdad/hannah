// A throwaway folder for a headless browser's profile (some 40 MB each),
// gone when the script is: finished, failed, timed out or stopped.
//
//   const dir = throwaway('hannah-');
//   const chrome = using(dir, spawn(CHROME, [`--user-data-dir=${dir}`, …], { detached: true, env: { ...process.env, TMPDIR: dir } }));
//   tidy(dir);   // sooner than at the end: the browser killed, the folder gone
//
// (detached: a process group of its own, so its helpers are killed with
// it, and none writes to the folder while it's being deleted.  TMPDIR: Chrome's
// other temporary files go there too, not beside it.)

import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const open = new Map();   // folder → the browser in it, if any

export function throwaway(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  open.set(dir, null);
  return dir;
}
export function using(dir, browser) { open.set(dir, browser); return browser; }
export function tidy(dir) {
  if (!open.has(dir)) return;
  const browser = open.get(dir);
  open.delete(dir);
  if (browser?.pid) { try { process.kill(-browser.pid, 'SIGKILL'); } catch { browser.kill('SIGKILL'); } }
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }); }
  catch (e) { console.error(`(left behind: ${dir}: ${e.message})`); }
}
process.on('exit', () => { for (const dir of [...open.keys()]) tidy(dir); });
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(signal, () => process.exit(code));
