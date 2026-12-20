// Screenshots, at a tablet's size in landscape (an iPad Air: 1180×820),
// for showing a change before it ships.
//
//   node scripts/shot.mjs OUTDIR [song-id]   (WIDTH=… HEIGHT=… for another size)

import { open, sleep } from './cdp.mjs';

const out = process.argv[2] || '.';
const id = process.argv[3] || 'ode-to-joy';
const b = await open({ width: +(process.env.WIDTH || 1180), height: +(process.env.HEIGHT || 820) });
try {
  await b.go('#/');
  await b.shot(`${out}/home.png`);

  await b.go(`#/play/${id}`);
  for (let i = 0; i < 50 && !(await b.js('return !!window.__hannah.song;')); i++) await sleep(100);
  // Into the song a little way, paused, with the cats on.
  const at = async (view, beat) => {
    await b.js(`const h = window.__hannah; h.settings.view = '${view}'; document.querySelector('[data-view=${view}]').click();
      h.settings.cats = true; h.player.seek(${beat}); return true;`);
    // Light what sounds at that beat, as playing would.
    await b.js(`const h = window.__hannah, p = h.player; p.playing = true; p.useAudio = false; p.t0 = performance.now() / 1000; p.b0 = ${beat}; p.speed = 0.0001; p.tick(); p.playing = false; cancelAnimationFrame(p.raf); p.speed = h.settings.speed; p.onBeat(p.beat); return true;`);
    await sleep(600);
  };
  await at('falling', 4.2);
  await b.shot(`${out}/falling.png`);
  await at('sheet', 4.2);
  await b.shot(`${out}/sheet.png`);
  if (b.errors.length) console.log('page errors:\n' + b.errors.join('\n'));
  console.log(`screenshots in ${out}`);
} finally { b.close(); }
