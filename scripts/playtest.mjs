// Plays the app in headless Chrome (muted), at a tablet's size in
// landscape: the song list, then every song through to the end in both
// views (fast, through the page's own player), with the cats on.  Fails on
// any page error, a song that doesn't draw or doesn't finish, keys or cats
// that don't show, and sheet music missing notes.  Prints "All good" last
// when everything passed (scripts/ship.sh looks for it).
//
//   npm run playtest        (CHROME=/path/to/chrome to use another browser)

import { open, sleep } from './cdp.mjs';
import { SONGS } from '../js/songs.js';

const failures = [];
const fail = msg => { failures.push(msg); console.log('  ✗ ' + msg); };
const ok = msg => console.log('  ✓ ' + msg);

const b = await open({ width: 1180, height: 820 });
const checkErrors = where => { while (b.errors.length) fail(`${where}: ${b.errors.shift()}`); };
setTimeout(() => { fail('timed out'); b.close(); process.exit(1); }, 300000).unref();

try {
  await b.go('#/');
  const cards = await b.js(`return document.querySelectorAll('#songs .song').length;`);
  cards === SONGS.length ? ok(`the song list shows all ${cards} songs`) : fail(`the song list shows ${cards} of ${SONGS.length} songs`);
  checkErrors('song list');

  for (const s of SONGS) {
    await b.js(`location.hash = '#/play/${s.id}'; return true;`);
    let ready = false;
    for (let i = 0; i < 30 && !ready; i++) { await sleep(100); ready = await b.js(`return window.__hannah.song?.id === '${s.id}';`); }
    if (!ready) { fail(`${s.id}: didn't open`); continue; }

    for (const view of ['falling', 'sheet']) {
      const r = await b.js(`
        const h = window.__hannah;
        document.querySelector('[data-view=${view}]').click();
        if (!h.settings.cats) document.querySelector('#cats').click();
        document.querySelector('[data-mode=me]').click();   // silent: the playtest makes no sound anyway
        h.player.seek(h.player.leadIn());
        const keys = document.querySelectorAll('#keyboard .key').length;
        const heads = h.sheet.heads.size;
        // Fast, but slow enough that every note is seen sounding.
        h.player.setSpeed(${Math.max(2, s.tempo / 40)});
        await h.player.play();
        let maxLit = 0, maxCats = 0, maxFalling = 0, counts = new Set();
        const t0 = performance.now();
        while (h.player.playing && performance.now() - t0 < 60000) {
          await new Promise(r => requestAnimationFrame(r));
          maxLit = Math.max(maxLit, document.querySelectorAll('#keyboard .key[data-hand]').length);
          maxCats = Math.max(maxCats, document.querySelectorAll('#catlayer .cat').length);
          const cd = document.querySelector('#countdown');
          if (!cd.hidden) counts.add(cd.textContent);
        }
        const finished = !h.player.playing && h.player.beat >= h.song.length;
        const litAfter = document.querySelectorAll('#keyboard .key[data-hand]').length;
        h.player.setSpeed(h.settings.speed);
        return { keys, heads, notes: h.song.notes.length, maxLit, maxCats, finished, litAfter, counts: [...counts].join(' '), countAfter: !document.querySelector('#countdown').hidden, beats: h.song.beatsPerBar };
      `);
      const where = `${s.id} (${view === 'sheet' ? 'sheet music' : 'play along'})`;
      if (!r.finished) fail(`${where}: didn't play to the end`);
      else if (!r.maxLit || !r.maxCats) fail(`${where}: no keys lit (${r.maxLit}) or no cats (${r.maxCats}) while playing`);
      else if (r.litAfter) fail(`${where}: ${r.litAfter} keys still lit at the end`);
      else if (r.counts !== '3 2 1' || r.countAfter) fail(`${where}: the count-in showed "${r.counts}"${r.countAfter ? ', and stayed' : ''}`);
      else if (view === 'sheet' && r.heads !== r.notes) fail(`${where}: the sheet music shows ${r.heads} of ${r.notes} notes`);
      else ok(`${where}: counted in ${r.counts}, played to the end, ${r.keys} keys, up to ${r.maxLit} lit and ${r.maxCats} cats${view === 'sheet' ? `, all ${r.heads} notes on the staff` : ''}`);
      checkErrors(where);
    }
  }

  // No frames for a second (a hidden window): the song carries on from
  // where it was, not a second further on.
  const stall = await b.js(`
    const p = window.__hannah.player;
    p.seek(2); await p.play();
    await new Promise(r => setTimeout(r, 300));
    cancelAnimationFrame(p.raf);                       // as a hidden window: no frames
    const before = p.beat;
    await new Promise(r => setTimeout(r, 1200));
    p.tick();
    const after = p.beat;
    p.pause();
    return { before, after };`);
  stall.after - stall.before < 0.2 ? ok(`after a second with no frames the song carries on where it was (beat ${stall.before.toFixed(2)} → ${stall.after.toFixed(2)})`)
    : fail(`after a second with no frames the song jumped from beat ${stall.before.toFixed(2)} to ${stall.after.toFixed(2)}`);
  checkErrors('no frames');

  // Space plays and pauses, even with a button focused (without pressing it).
  const space = await b.js(`
    const p = window.__hannah.player, cats = document.querySelector('#cats');
    p.seek(p.leadIn());
    cats.focus();
    const before = cats.classList.contains('on');
    const key = type => document.activeElement.dispatchEvent(new KeyboardEvent(type, { key: ' ', bubbles: true, cancelable: true }));
    key('keydown'); key('keyup');
    await new Promise(r => setTimeout(r, 500));
    const playing = p.playing;
    key('keydown'); key('keyup');
    await new Promise(r => setTimeout(r, 100));
    return { playing, paused: !p.playing, catsSame: cats.classList.contains('on') === before };`);
  space.playing && space.paused && space.catsSame ? ok('space plays and pauses, even with a button focused')
    : fail(`space: ${JSON.stringify(space)}`);
  checkErrors('space');

  // Tapping a key: it plays, and its cat jumps on.
  const tap = await b.js(`
    const k = document.querySelector('#keyboard .key.white:nth-child(3)');
    k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await new Promise(r => setTimeout(r, 100));
    const cats = document.querySelectorAll('#catlayer .cat').length;
    k.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
    return cats;`);
  tap ? ok('tapping a key brings its cat') : fail('tapping a key: no cat');
  checkErrors('tapping a key');

  await b.js(`document.querySelector('#back').click(); return true;`);
  await sleep(200);
  (await b.js(`return !document.querySelector('#home').hidden;`)) ? ok('back to the songs') : fail('the back button');
  checkErrors('back');
} catch (e) {
  fail(`the playtest itself: ${e.message}`);
} finally {
  b.close();
}
if (failures.length) { console.log(`${failures.length} problem(s)`); process.exit(1); }
console.log('All good');
process.exit(0);
