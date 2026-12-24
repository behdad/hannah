// Headless Chrome, muted, driven over the DevTools protocol (no npm
// packages): for the playtest and the screenshots.  Serves the app itself.
//
//   const b = await open({ width, height });  await b.go('#/');  await b.js('…');
//   await b.shot('file.png');  b.close();
//
// CHROME=/path/to/chrome to use another browser.

import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, extname, normalize } from 'node:path';
import { throwaway, using, tidy } from './throwaway.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const CHROME = process.env.CHROME || '/usr/bin/google-chrome';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function open({ width = 1180, height = 820, scale = 2, flags = [] } = {}) {
  const server = createServer(async (req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
    if (path.endsWith('/')) path += 'index.html';
    try {
      const body = await readFile(join(ROOT, path));
      res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;

  // (Port 0: Chrome picks a free one and writes it in its profile, so
  // several can run at once.)
  const profile = throwaway('hannah-');
  using(profile, spawn(CHROME, ['--headless=new', '--mute-audio', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, '--no-first-run', '--autoplay-policy=no-user-gesture-required', ...flags, 'about:blank'], { stdio: 'ignore', detached: true, env: { ...process.env, TMPDIR: profile } }));
  let targets;
  for (let i = 0; i < 100 && !targets; i++) {
    try {
      const port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0];
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    } catch { await sleep(100); }
  }
  if (!targets) { tidy(profile); server.close(); throw new Error(`no Chrome at ${CHROME}`); }
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let seq = 0;
  const pending = {}, errors = [];
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id && pending[d.id]) { pending[d.id](d); delete pending[d.id]; return; }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error: ' + d.params.args.map(a => a.value ?? a.description).join(' '));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.text} ${d.params.entry.url || ''}`);
  };
  const send = (method, params = {}) => new Promise(r => { const id = ++seq; pending[id] = r; ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true });

  const b = {
    base, errors, send,
    async js(expr) {
      const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
      return r.result?.result?.value;
    },
    async go(hash = '') {
      await send('Page.navigate', { url: base + hash });
      for (let i = 0; i < 300; i++) {
        await sleep(100);
        if (await b.js(`return document.readyState === 'complete' && !!window.__hannah && document.fonts.status === 'loaded';`).catch(() => false)) return;
      }
      throw new Error('the page never loaded');
    },
    async shot(file) {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      await writeFile(file, Buffer.from(r.result.data, 'base64'));
    },
    close() { try { ws.close(); } catch {} tidy(profile); server.close(); },
  };
  return b;
}
