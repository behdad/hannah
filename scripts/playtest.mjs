// Plays the app in headless Chrome (muted), at a tablet's size in
// landscape: the song list, then songs through to the end in both views
// (every song with ALL_SONGS=1, as scripts/ship.sh asks when what's
// shipped changes how songs are read, played or drawn; else a few that
// cover the hard cases), with the cats on: the first for real (fast), in
// the play-along view, the rest on a made-up clock, checking the lit keys
// at every eighth of a beat.  Fails on
// any page error, a song that doesn't draw or doesn't finish, keys or cats
// that don't show, and sheet music missing notes.  Prints "All good" last
// when everything passed (scripts/ship.sh looks for it).
//
//   npm run playtest        (CHROME=/path/to/chrome to use another browser)
//   ALL_SONGS=1 npm run playtest

import { open, sleep } from './cdp.mjs';
import { SONGS } from '../js/songs.js';

const failures = [];

// The checks, in parts, each on its own: from a fresh page with nothing
// stored, it opens what it needs.  Run in a few browsers at once (WORKERS,
// 8), each taking the next part as it's free; the results printed in
// order.
const PARTS = [];

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  await b.go('#/');
  const cards = await b.js(`return document.querySelectorAll('#songs .song').length;`);
  cards === SONGS.length ? ok(`the song list shows all ${cards} songs`) : fail(`the song list shows ${cards} of ${SONGS.length} songs`);
  checkErrors('song list');
});

// (The few: a pickup, 6/8, chords in both hands, a song's words in
// Persian, the longest ones, ties and triplets, a fast one, korons.)
const FEW = ['happy-farmer', 'row-row-row-your-boat', 'satie-gymnopedie-1', 'jan-e-maryam', 'fur-elise', 'the-entertainer', 'arusak-e-ghashang-e-man', 'hall-of-the-mountain-king', 'chopin-prelude-in-a', 'morgh-e-sahar'];
const played = process.env.ALL_SONGS ? SONGS : SONGS.filter((s, i) => i === 0 || FEW.includes(s.id));
if (!process.env.ALL_SONGS && played.length !== FEW.length + 1) PARTS.push(async ({ fail }) => fail(`the few songs played through: ${played.length} found of ${FEW.length + 1}`));
// Each song a part of its own (they're shared among the browsers).
for (const s of played) PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  await b.js(`location.hash = '#/play/${s.id}'; return true;`);
  let ready = false;
  for (let i = 0; i < 30 && !ready; i++) { await sleep(100); ready = await b.js(`return window.__hannah.song?.id === '${s.id}';`); }
  if (!ready) { fail(`${s.id}: didn't open`); return; }

  // The first song played for real (fast); every song stepped through on
  // a made-up clock, an eighth of a beat at a time, checking that exactly
  // the keys that should sound are lit, at every step.
  for (const view of ['falling', 'sheet']) {
    const real = s === SONGS[0] && view === 'falling' && !process.env.SIM;   // (SIM=1: all on the made-up clock)
    const r = await b.js(`
      const h = window.__hannah, p = h.player;
      document.querySelector('[data-view=${view}]').click();
      if (!h.settings.cats) document.querySelector('#cats').click();
      for (const m of document.querySelectorAll('[data-plays].on')) m.click();   // silent: the playtest makes no sound anyway
      p.seek(p.leadIn());
      const keys = document.querySelectorAll('#keyboard .key').length;
      const heads = h.sheet.heads.size;
      let maxLit = 0, maxCats = 0, counts = new Set(), wrong = '';
      const look = () => {
        maxLit = Math.max(maxLit, document.querySelectorAll('#keyboard .key[data-hand]').length);
        maxCats = Math.max(maxCats, document.querySelectorAll('#catlayer .cat').length);
        const cd = document.querySelector('#countdown');
        if (!cd.hidden) counts.add(cd.textContent);
      };
      if (${real}) {
        p.setSpeed(Math.max(4, p.song.tempo / 20));       // fast, but every note seen
        await p.play();
        const t0 = performance.now();
        while (p.playing && performance.now() - t0 < 60000) { await new Promise(r => requestAnimationFrame(r)); look(); }
      } else {
        await p.play();
        cancelAnimationFrame(p.raf);
        let fake = 0;
        p.now = () => fake; p.useAudio = false; p.t0 = p.lastT = 0; p.b0 = p.beat;
        const step = 60 / p.bpm / 8;
        while (p.playing) {
          fake += step;
          p.tick();
          cancelAnimationFrame(p.raf);
          look();
          if (!p.playing || wrong) break;
          const want = new Set(p.song.notes.filter(n => !n.koron && p.beat >= n.t && p.beat < n.t + n.dur).map(n => n.midi));   // (a koron has no key)
          const lit = new Set([...document.querySelectorAll('#keyboard .key[data-hand]')].map(k => +k.dataset.midi));
          if (want.size !== lit.size || [...want].some(m => !lit.has(m))) wrong = 'at beat ' + p.beat.toFixed(2) + ': lit ' + [...lit] + ', should be ' + [...want];
        }
        delete p.now;
      }
      const finished = !p.playing && p.beat >= h.song.length;
      const litAfter = document.querySelectorAll('#keyboard .key[data-hand]').length;
      p.setSpeed(h.settings.speed);
      return { keys, heads, notes: h.song.notes.length, maxLit, maxCats, finished, litAfter, wrong, counts: [...counts].join(' '), countAfter: !document.querySelector('#countdown').hidden };
    `);
    const where = `${s.id} (${view === 'sheet' ? 'sheet music' : 'play along'}${real ? ', for real' : ''})`;
    if (r.wrong) fail(`${where}: the wrong keys lit ${r.wrong}`);
    else if (!r.finished) fail(`${where}: didn't play to the end`);
    else if (!r.maxLit || !r.maxCats) fail(`${where}: no keys lit (${r.maxLit}) or no cats (${r.maxCats}) while playing`);
    else if (r.litAfter) fail(`${where}: ${r.litAfter} keys still lit at the end`);
    else if (r.counts !== '3 2 1' || r.countAfter) fail(`${where}: the count-in showed "${r.counts}"${r.countAfter ? ', and stayed' : ''}`);
    else if (view === 'sheet' && r.heads !== r.notes) fail(`${where}: the sheet music shows ${r.heads} of ${r.notes} notes`);
    else ok(`${where}: counted in ${r.counts}, played to the end${real ? '' : ', the right keys lit throughout'}, ${r.keys} keys, up to ${r.maxLit} lit and ${r.maxCats} cats${view === 'sheet' ? `, all ${r.heads} notes on the staff` : ''}`);
    checkErrors(where);
  }
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  await b.js(`location.hash = '#/play/hot-cross-buns'; await new Promise(r => setTimeout(r, 600)); return 1;`);
  // A hidden page: no frames, but the timer goes on, and so does the
  // song.  A frozen page (no frames, no timer): the song waits where it
  // was rather than jumping ahead.
  const hidden = await b.js(`
    const p = window.__hannah.player;
    p.seek(2); await p.play();
    await new Promise(r => setTimeout(r, 300));
    cancelAnimationFrame(p.raf);                       // hidden: no frames
    const a = p.beat;
    await new Promise(r => setTimeout(r, 1000));
    const b = p.beat;
    clearInterval(p.pump);                             // frozen: no timer either
    await new Promise(r => setTimeout(r, 1200));
    p.tick();
    const c = p.beat;
    p.pause();
    return { a, b, c, expected: p.bpm / 60 };`);
  const moved = hidden.b - hidden.a;
  moved > hidden.expected * 0.7 ? ok(`a hidden page plays on (${moved.toFixed(2)} beats in a second)`)
    : fail(`a hidden page: the song moved ${moved.toFixed(2)} beats in a second, not ${hidden.expected.toFixed(2)}`);
  hidden.c - hidden.b < 0.3 ? ok(`a frozen page: the song waits where it was (beat ${hidden.b.toFixed(2)} → ${hidden.c.toFixed(2)})`)
    : fail(`a frozen page: the song jumped from beat ${hidden.b.toFixed(2)} to ${hidden.c.toFixed(2)}`);
  checkErrors('a hidden page');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The sheet music follows the song: the line being played stays in view,
  // to the end of the longest song.
  const longest = [...SONGS].sort((x, y) => y.right.length - x.right.length)[0];
  const follow = await b.js(`
    location.hash = '#/play/${longest.id}';
    await new Promise(r => setTimeout(r, 400));
    document.querySelector('[data-view=sheet]').click();
    const p = window.__hannah.player, v = document.querySelector('.sheet-view');
    const out = [];
    for (let beat = 0; beat < p.song.length; beat += p.song.beatsPerBar * 8) {
      p.seek(beat); await new Promise(r => setTimeout(r, 600));
      const c = document.querySelector('.score-box .cursor').getBoundingClientRect(), r = v.getBoundingClientRect();
      if (c.top < r.top || c.bottom > r.bottom) out.push(beat);
    }
    return { out, scrolled: v.scrollTop };`);
  follow.out.length ? fail(`${longest.id}: the sheet music didn't follow the song, out of view at beats ${follow.out.join(', ')}`)
    : ok(`${longest.id}: the sheet music follows the song to the end (scrolled ${Math.round(follow.scrolled)}px)`);
  checkErrors('the sheet music following');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // Sliding along the keys plays each in turn: down on C4, over to E4
  // (C4 let go, E4 held), up (nothing held); and no menu on the keys.
  const slide = await b.js(`
    location.hash = '#/play/ode-to-joy'; await new Promise(r => setTimeout(r, 600));
    const key = m => document.querySelector('#keyboard .key[data-midi="' + m + '"]');
    const at = m => { const r = key(m).getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.bottom - 10 }; };
    const ev = (type, m, target = window) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, ...at(m) }));
    ev('pointerdown', 60, key(60));
    const first = key(60).classList.contains('pressed');
    ev('pointermove', 64);
    const moved = !key(60).classList.contains('pressed') && key(64).classList.contains('pressed');
    ev('pointerup', 64);
    const up = !document.querySelector('#keyboard .key.pressed');
    const menu = !key(62).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    return { first, moved, up, menu };`);
  slide.first && slide.moved && slide.up && slide.menu ? ok('sliding along the keys plays each in turn, and lets go; no menu on the keys') : fail(`sliding on the keys: ${JSON.stringify(slide)}`);
  checkErrors('sliding on the keys');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Words: a song's words under its notes on the sheet, and as a line in
  // the play-along view, its syllable lit as it's sung; Settings turns them
  // off.  (Placeholder words, made here: a token for each note.)
  const words = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const { SONGS } = await import('./js/songs.js');
    const { parseHand } = await import('./js/music.js');
    const s = SONGS.find(x => x.id === 'twinkle-twinkle');
    const had = [s.lyrics, s.lyricsSource];
    s.lyrics = parseHand(s.right, 'right').map(bar => bar.filter(it => it.pitches.length).map((_, j) => j % 2 ? 'la' : 'lo-').join(' ')).join(' | ');
    location.hash = '#/play/twinkle-twinkle?view=sheet&sound=off&cats=off&labels=fingers'; await wait(900);
    const r = { sheet: document.querySelectorAll('#sheet .lyric:not(.hyphen)').length, notes: s.lyrics.split(/\\s+/).filter(w => w !== '|').length };
    location.hash = '#/play/twinkle-twinkle?view=falling&sound=off&cats=off&labels=fingers'; await wait(700);
    document.querySelector('#playpause').click(); await wait(200);
    window.__hannah.player.seek(2); await wait(400);   // (past the count-in)
    r.line = !document.querySelector('#lyric-line').hidden && !!document.querySelector('#lyric-line .now, #lyric-line .sung');
    document.querySelector('#playpause').click();
    // It glides: always on, never by a jump, the line itself still and the
    // syllable sung in sight.
    const line = document.querySelector('#lyric-line'), strip = line.querySelector('.strip');
    const p = window.__hannah.player, xs = [], places = new Set();
    r.sight = true;
    for (let t = 0; t <= 24; t += 0.1) {
      p.onBeat(t);
      xs.push(strip.getBoundingClientRect().left);
      const l = line.getBoundingClientRect(), now = line.querySelector('.now')?.getBoundingClientRect();
      places.add(l.left + ' ' + l.width);
      if (now && (now.left < l.left + 40 || now.right > l.right - 40)) r.sight = false;
    }
    const steps = xs.slice(1).map((x, i) => xs[i] - x);
    r.glides = xs[0] - xs.at(-1) > 200 && Math.min(...steps) > -0.1 && Math.max(...steps) < 12;
    r.still = places.size === 1;
    window.__hannah.player.seek(window.__hannah.player.leadIn());
    location.hash = '#/settings'; await wait(300);
    document.querySelector('[data-lyrics=false]').click();
    location.hash = '#/play/twinkle-twinkle?view=sheet&sound=on&cats=on&labels=fingers'; await wait(900);
    r.off = document.querySelectorAll('#sheet .lyric').length;
    location.hash = '#/settings'; await wait(300);
    document.querySelector('[data-lyrics=true]').click();
    [s.lyrics, s.lyricsSource] = had;
    location.hash = '#/play/twinkle-twinkle?view=falling&sound=on&cats=on&labels=fingers'; await wait(700);
    return r;`);
  words.sheet === words.notes && words.line && words.glides && words.still && words.sight && words.off === 0
    ? ok(`words: all ${words.sheet} under their notes, the line in the play-along view lit as sung and gliding past, none when turned off`)
    : fail(`words went wrong: ${JSON.stringify(words)}`);
  checkErrors('words');

  // A low note doesn't cover the marks of the word under it (Čížečku's A3
  // hid the háček of žeč), in any song with words that goes below middle C.
  const low = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const { SONGS } = await import('./js/songs.js');
    const out = [];
    for (const s of SONGS.filter(s => s.lyrics && /[A-G][#b]*3:|[A-G][#b]*3[+]/.test(s.right))) {
      location.hash = '#/play/' + s.id + '?view=sheet&sound=off&cats=off&labels=fingers';
      for (let i = 0; i < 40 && window.__hannah.song?.id !== s.id; i++) await wait(50);
      await wait(250);
      let least = 99;
      for (const g of document.querySelectorAll('#sheet .note.right')) {
        const w = g.querySelector('.lyric');
        if (w) for (const h of g.querySelectorAll('.head')) least = Math.min(least, w.getAttribute('y') - h.getAttribute('y'));
      }
      out.push([s.id, least]);
    }
    return out;`);
  const covered = low.filter(([, gap]) => gap < 20);   // half a head and a letter with its mark
  low.length > 3 && !covered.length ? ok(`words: clear of the notes above them in the ${low.length} songs that go low`)
    : fail(`words under a low note, covered by it: ${JSON.stringify(covered.length ? covered : low)}`);
  checkErrors('words under low notes');
});

// A koron (Morgh-e Sahar has the only ones) is between two keys: it sounds a
// quarter-tone low, whoever's hand it's in, and the song never waits for it.
PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms)), r = {}, h = window.__hannah, p = h.player;
    location.hash = '#/play/morgh-e-sahar?view=sheet&cats=off&fingers=on&names=letters';
    for (let i = 0; i < 40 && h.song?.id !== 'morgh-e-sahar'; i++) await wait(50);
    await wait(300);
    const korons = h.song.notes.filter(n => n.koron), bar = 3;
    r.signs = [...document.querySelectorAll('#sheet .acc')].filter(t => t.textContent === '\uE460').length === new Set(korons.map(n => Math.floor(n.t / bar))).size && korons.length > 10;
    const names = [...document.querySelectorAll('#sheet .finger')].map(t => t.textContent);
    r.names = names.filter(t => t === 'A\u{1D1EA}' || t === 'E\u{1D1EA}').length === korons.length && !names.some(t => /undefined|NaN|^0$/.test(t));
    // Its pitch: bar 68, two A korons and a G, over C and G.
    const made = [], C = AudioContext.prototype, was = C.createOscillator;
    C.createOscillator = function () { const o = was.call(this); made.push(o); return o; };
    const heard = async ms => { made.length = 0; p.seek(67 * bar - 0.1); await p.play(); await wait(ms); p.pause(); return midi => made.some(o => Math.abs(1200 * Math.log2(o.frequency.value / (440 * 2 ** ((midi - 69) / 12)))) < 1); };
    const on = (which, is) => { const x = document.querySelector(which); if (x.classList.contains('on') !== is) x.click(); };
    on('[data-plays=left]', true); on('[data-plays=right]', true);
    let is = await heard(1300);
    r.low = is(80.5) && !is(80) && !is(81) && is(79) && is(48);
    on('[data-plays=right]', false);               // (the right hand hers: her G silent, the korons not)
    is = await heard(1300);
    r.hers = is(80.5) && !is(79) && is(48);
    document.querySelector('#sound').click();        // (the app silent: they are too)
    is = await heard(500); r.silent = !made.length;
    document.querySelector('#sound').click();
    C.createOscillator = was;
    // Waiting for both her hands, bars 67 to 82, on a made-up clock: she
    // strikes what it asks for, and never a koron.
    on('[data-plays=left]', false); if (!h.settings.wait) document.querySelector('#wait').click();
    p.seek(66 * bar); await p.play(); cancelAnimationFrame(p.raf);
    let fake = 0, struck = 0; r.asked = [];
    p.now = () => fake; p.useAudio = false; p.t0 = p.lastT = 0; p.b0 = p.beat;
    for (let i = 0; i < 4000 && p.playing && p.beat < 82 * bar; i++) {
      fake += 0.05; p.tick(); cancelAnimationFrame(p.raf);
      if (p.beat >= 82 * bar - 1e-6) break;             // (bar 83: an A that's hers)
      for (const m of [...p.pending() || []]) { if ([80, 81].includes(m)) r.asked.push(p.beat); p.strike(m); struck++; }
    }
    r.went = p.beat >= 82 * bar - 1; r.struck = struck === h.song.notes.filter(n => !n.koron && n.t >= 66 * bar && n.t < 82 * bar).length;
    r.at = p.beat; delete p.now; p.pause();
    document.querySelector('#wait').click();
    return r;`);
  r.signs && r.names ? ok('korons: each with its sign, before the note and after its name') : fail(`korons on the staff: ${JSON.stringify(r)}`);
  r.low && r.hers && r.silent ? ok("korons: a quarter-tone low, the app's in her hand too, silent as the app is") : fail(`the sound of a koron: ${JSON.stringify(r)}`);
  r.went && r.struck && !r.asked.length ? ok('korons: waiting for her, the song passes them') : fail(`waiting at the korons: ${JSON.stringify(r)}`);
  checkErrors('korons');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The menu takes the kind's tint when not every song; the name brings every song back.
  const reset = await b.js(`
    location.hash = '#/'; await new Promise(r => setTimeout(r, 300));
    const st = document.querySelector('#style'); st.value = 'classical'; st.dispatchEvent(new Event('change'));
    const s = document.querySelector('#search'); s.value = 'bach'; s.dispatchEvent(new Event('input'));
    // (Tinted as the chosen kind's cards are.)
    const probe = document.body.appendChild(document.createElement('i')); probe.className = 'cat-classical'; probe.style.background = 'var(--cat-bg)';
    const colour = getComputedStyle(probe).backgroundColor; probe.remove();
    const red = document.querySelector('.style').classList.contains('chosen') && /^rgb\\(/.test(colour) && getComputedStyle(st).backgroundColor === colour;
    const few = document.querySelectorAll('#songs .song').length;
    document.querySelector('h1 .name').click();
    return { red, few, all: document.querySelectorAll('#songs .song').length, style: st.value, q: s.value, plain: !document.querySelector('.style').classList.contains('chosen'), hash: location.hash };`);
  reset.red && reset.all > reset.few && reset.style === 'all' && reset.q === '' && reset.plain && reset.hash === '#/'
    ? ok(`a style chosen, the menu is in its colour; the name brings all ${reset.all} songs back, menu and search cleared`)
    : fail(`the name's reset went wrong: ${JSON.stringify(reset)}`);
  checkErrors("the name's reset");
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The same note twice in a row shows the second strike (Twinkle's first
  // two Cs): the key flashes unlit again.
  const again = await b.js(`
    location.hash = '#/play/twinkle-twinkle?view=falling&sound=off&cats=off&labels=fingers'; await new Promise(r => setTimeout(r, 700));
    const k = document.querySelector('#keyboard .key[data-midi="60"]');
    let seen = false;
    const mo = new MutationObserver(() => { if (k.classList.contains('again')) seen = true; });
    mo.observe(k, { attributes: true, attributeFilter: ['class'] });
    window.__hannah.player.setSpeed(3);
    document.querySelector('#playpause').click();
    await new Promise(r => setTimeout(r, 2200));
    document.querySelector('#playpause').click(); window.__hannah.player.seek(window.__hannah.player.leadIn());
    window.__hannah.player.setSpeed(window.__hannah.settings.speed);
    mo.disconnect();
    return seen;`);
  again ? ok('the same note twice: the key shows the second strike') : fail("the same note twice: the key just stayed lit");
  checkErrors('the same note twice');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // A computer's keyboard plays the piano: D is E4, held while down.
  const typed = await b.js(`
    location.hash = '#/play/ode-to-joy'; await new Promise(r => setTimeout(r, 600));
    const k = () => document.querySelector('#keyboard .key[data-midi="64"]').classList.contains('pressed');
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd', bubbles: true }));
    const down = k();
    document.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd', bubbles: true }));
    return { down, up: !k() };`);
  typed.down && typed.up ? ok("the computer's keyboard plays: D holds E4 down, and lets it go") : fail(`computer keyboard: ${JSON.stringify(typed)}`);
  checkErrors("the computer's keyboard");
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The hands: while it plays, the fingers lit are the sounding notes'
  // (both hands, in Für Elise); no hands with the fingers off.
  const handsSeen = await b.js(`
    location.hash = '#/play/fur-elise?view=falling&sound=off&cats=off&fingers=on'; await new Promise(r => setTimeout(r, 500));
    const p = window.__hannah.player;
    p.seek(0); await p.play();
    const seen = new Set(); let wrong = '';
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 150));
      const want = new Set([...p.on].filter(n => n.finger).map(n => n.hand + n.finger));
      const lit = new Set([...document.querySelectorAll('.hand .digit.on')].map(d => d.closest('.hand').dataset.hand + d.dataset.f));
      if ([...want].sort().join() !== [...lit].sort().join()) wrong ||= 'sounding ' + [...want] + ', lit ' + [...lit];
      for (const x of lit) seen.add(x);
    }
    p.pause();
    // (Paused: the fingers of the notes sounding then stay lit.)
    const after = document.querySelectorAll('.hand .digit.on').length - new Set([...p.on].map(n => n.hand + n.finger)).size;
    // (Each in its corner, the middle left to the notes.)
    const l = document.querySelector('#hand-left').getBoundingClientRect(), r = document.querySelector('#hand-right').getBoundingClientRect();
    // (The chord by the left hand.)
    const chord = document.querySelector("#chord-line").getBoundingClientRect(), by = !chord.width || (chord.left >= l.right - 2 && chord.left < l.right + 20);
    const shown = by && l.width > 0 && l.left < 20 && r.right > innerWidth - 20 && getComputedStyle(document.querySelector('.overhead')).maxWidth === '1160px';
    // The next finger, tinted ahead: at each strike the one after it, but not in a fast run, nor past a loop's end.
    const next = () => [...document.querySelectorAll('.hand[data-hand=right] .digit.next')].map(d => d.dataset.f).join('');
    location.hash = '#/play/hot-cross-buns?view=falling&fingers=on&wait=off&tempo=60'; await new Promise(r => setTimeout(r, 400));
    const tune = p.song.notes.filter(n => n.hand === 'right'), slow = tune.slice(0, -1).map((n, i) => (p.onBeat(n.t), next() === String(tune[i + 1].finger)));
    const sp = p.speed; p.speed = 4; const fast = tune.slice(0, -1).map((n, i) => (p.onBeat(n.t), !next() === ((tune[i + 1].t - n.t) * 60 / p.bpm < 0.33))); p.speed = sp;
    p.loop = { from: 0, to: tune[2].t }; p.onBeat(tune[1].t); const past = next(); p.loop = null;
    const hints = slow.every(Boolean) && fast.every(Boolean) && !past;
    location.hash = '#/play/fur-elise?view=falling&sound=off&cats=off&fingers=off'; await new Promise(r => setTimeout(r, 300));
    const hidden = getComputedStyle(document.querySelector('#hands')).display === 'none';
    location.hash = '#/play/fur-elise?view=falling&sound=off&cats=off&fingers=on'; await new Promise(r => setTimeout(r, 300));
    return { seen: [...seen].sort(), wrong, after, shown, hidden, hints };`);
  !handsSeen.wrong && handsSeen.seen.some(x => x.startsWith('left')) && handsSeen.seen.some(x => x.startsWith('right')) && !handsSeen.after && handsSeen.shown && handsSeen.hidden && handsSeen.hints
    ? ok(`the hands light the fingers playing (${handsSeen.seen.join(' ')}), the same ones held once paused; the next one's tinted ahead, not in a fast run; they go with the fingers turned off`)
    : fail(`the hands: ${JSON.stringify(handsSeen)}`);
  checkErrors('the hands');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Loop: a finger along the sheet music chooses measures (up or down, it
  // scrolls; a tap goes there); round and round, only their notes, each
  // round counted in; its handles, here and on the song's line; the ×.
  await b.js(`location.hash = '#/play/jingle-bells?view=sheet&sound=off&cats=off&beat=off&chords=on'; await new Promise(r => setTimeout(r, 900));`);
  const touch = (type, x, y) => b.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x0, y0, x1, y1) => {
    await touch('touchStart', x0, y0);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await sleep(20); }
    await touch('touchEnd');
    await sleep(150);
  };
  const at = bar => b.js(`const s = window.__hannah.sheet, m = s.svg.getScreenCTM(), y = s.systems.find(l => l.spans.some(p => p.index === ${bar})), p = y.spans.find(p => p.index === ${bar});
    return { x: m.e + (p.x0 + p.x1) / 2, y: m.f + y.trebleTop + 20, x0: m.e + p.x0, x1: m.e + p.x1 };`);
  const range = () => b.js(`const l = window.__hannah.sheet.loop, p = window.__hannah.player.loop; return l && p ? [l.a, l.b, p.from, p.to].join() : 'none';`);
  const seen = {};
  const m1 = await at(1), m2 = await at(2);
  await drag(m1.x, m1.y, m1.x + 4, m1.y - 150);
  seen.scroll = await range();
  await b.js(`document.querySelector('.sheet-view').scrollTo(0, 0); await new Promise(r => setTimeout(r, 100));`);
  await drag(m1.x, m1.y, m2.x0 + 6, m2.y);
  seen.chosen = await range();
  // Two rounds, on a made-up clock.
  Object.assign(seen, await b.js(`
    const p = window.__hannah.player, heard = [], counts = new Set(); let rounds = 0, lit = false;
    const on = p.onNoteOn; p.onNoteOn = n => { heard.push(n.t); on(n); };
    await p.play(); cancelAnimationFrame(p.raf); clearInterval(p.pump);
    let fake = 0; const now = p.now;
    p.now = () => fake; p.useAudio = false; p.t0 = p.lastT = 0; p.b0 = p.beat;
    let was = p.beat;
    for (let i = 0; i < 24 * 8 - 1; i++) {
      fake += 60 / p.bpm / 8; p.tick(); cancelAnimationFrame(p.raf);
      if (p.beat < was) rounds++;
      was = p.beat;
      const cd = document.querySelector('#countdown');
      if (!cd.hidden) { counts.add(cd.textContent); if (document.querySelector('#keyboard .key[data-hand]')) lit = true; }
    }
    p.pause(); p.onNoteOn = on; delete p.now;
    const inside = p.song.notes.filter(n => n.t >= 4 && n.t < 12).length;
    return { rounds, lit, heard: heard.length, inside, out: heard.some(t => t < 4 || t >= 12), counts: [...counts].join('') };`));
  // Its end, by the handle, one measure further back.
  const h = await b.js(`const r = document.querySelector('.loop-handle[data-end=b] line').getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2 };`);
  // (Not at once in the next one, only from its middle; taken a little off
  // its line, it stays.)
  const m3 = await at(3), some = (m3.x1 - m3.x0) * .4;
  await drag(h.x + 9, h.y, h.x + 11, h.y); seen.held = await range();
  await drag(h.x, h.y, h.x + some, h.y); seen.before = await range();
  await drag(h.x, h.y, h.x - some, h.y); seen.within = await range();
  await drag(h.x, h.y, h.x + some * 1.5, h.y); seen.past = await range();
  // (Held, its handle's with the finger, wherever that is.)
  const line = () => b.js(`return document.querySelector('.loop-handle[data-end=b] line').getBoundingClientRect().left;`);
  const from3 = await line();
  await touch('touchStart', from3 + 5, h.y); await touch('touchMove', from3 - 20, h.y); await touch('touchMove', from3 - 32, h.y); await sleep(50);
  seen.follows = Math.round(await line() - from3); await touch('touchEnd'); await sleep(100);
  seen.settles = Math.round(await line() - from3) + ' ' + await range();
  const h3 = await b.js(`const r = document.querySelector('.loop-handle[data-end=b] line').getBoundingClientRect(); return { x: r.left, y: r.top + r.height / 2 };`);
  await drag(h3.x, h3.y, m1.x, h3.y);
  seen.handle = await range();
  // On the song's line.
  const g = await b.js(`document.querySelector('[data-view=falling]').click(); await new Promise(r => setTimeout(r, 200));
    const r = document.querySelector('#seek-loop .grip[data-end=b]').getBoundingClientRect(), w = document.querySelector('#seek').clientWidth - 16;
    return { x: r.left + 8, y: r.top + 12, bar: w / window.__hannah.song.bars.length };`);
  await drag(g.x, g.y, g.x + g.bar * 2, g.y);
  seen.line = await range();
  seen.off = await b.js(`document.querySelector('[data-view=sheet]').click(); await new Promise(r => setTimeout(r, 200));
    document.querySelector('.loop-off').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return [!!window.__hannah.player.loop, document.querySelector('#loop').classList.contains('on')].join();`);
  seen.button = await b.js(`window.__hannah.player.seek(0); document.querySelector('#loop').click(); return document.querySelector('#seek-loop').hidden;`) || await range();
  await b.js(`document.querySelector('#loop').click();`);
  const want = { scroll: 'none', chosen: '1,2,4,12', rounds: 1, lit: false, out: false, counts: '4321', held: '1,2,4,12', before: '1,2,4,12', within: '1,2,4,12', past: '1,3,4,16', follows: -37, settles: '0 1,3,4,16', handle: '1,1,4,8', line: '1,3,4,16', off: 'false,false', button: '0,1,0,8' };
  // Small cheers: a cat for a round (one of five); none when the app plays.
  const cheer = await b.js(`
    const h = window.__hannah, p = h.player, n = s => document.querySelectorAll(s).length, sum = {};
    for (const plays of ['none', 'both']) {
      location.hash = '#/play/jingle-bells?view=falling&sound=off&cats=on&beat=off&wait=off&plays=' + plays; await new Promise(r => setTimeout(r, 700));
      document.querySelector('.flair')?.remove();
      p.seek(0); document.querySelector('#loop').click(); p.onRound(2);
      sum['round-' + plays] = n('.round-done span:not(.to-come)') + ' of ' + n('.round-done span');
      if (plays === 'none') { for (let i = 0; i < 4; i++) p.onRound(2); sum.five = n('.round-done .new') + ' ' + (n('.round-done i') > 0); }
      document.querySelector('#loop').click(); document.querySelector('.flair')?.remove();
    }
    return sum;`);
  JSON.stringify(cheer) === JSON.stringify({ 'round-none': '1 of 5', five: '5 true', 'round-both': '0 of 0' })
    ? ok('small cheers: a cat for each round of a loop, all five with flowers')
    : fail(`small cheers: ${JSON.stringify(cheer)}`);
  const wrong = Object.keys(want).filter(k => seen[k] !== want[k]);
  !wrong.length && seen.heard === 2 * seen.inside
    ? ok(`loop: chosen by a finger, two rounds of its ${seen.inside} notes, counted in, changed by its handles, off`)
    : fail(`loop: ${wrong.join(' ')} wrong: ${JSON.stringify(seen)}`);
  checkErrors('loop');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Chords: named above the sheet music and beside the words (Jingle
  // Bells: C, then F in bar 5), in the notes' naming; none when turned off.
  const chordsSeen = await b.js(`
    location.hash = '#/play/jingle-bells?view=sheet&sound=off&cats=off&names=none&chords=on'; await new Promise(r => setTimeout(r, 900));
    const sheet = [...document.querySelectorAll('.score .chord')].map(t => t.textContent);
    location.hash = '#/play/jingle-bells?view=falling&sound=off&cats=off&names=solfege&chords=on'; await new Promise(r => setTimeout(r, 500));
    const p = window.__hannah.player;
    p.seek(16.5); window.__hannah.player.onBeat(16.5);
    const line = document.querySelector('#chord-line b')?.textContent;
    const shown = !document.querySelector('#chord-line').hidden;
    location.hash = '#/play/jingle-bells?view=sheet&sound=off&cats=off&names=none&chords=off'; await new Promise(r => setTimeout(r, 900));
    const off = document.querySelectorAll('.score .chord').length;
    location.hash = '#/play/jingle-bells?view=falling&sound=off&cats=off&names=none&chords=on'; await new Promise(r => setTimeout(r, 300));
    // (Persian names are long: never over the words, which stay where they are.)
    let clear = true;
    for (const id of ['jingle-bells', 'arusak-e-ghashang-e-man']) {
      location.hash = '#/play/' + id + '?view=falling&names=persian&chords=on&fingers=on'; await new Promise(r => setTimeout(r, 500));
      const edge = document.querySelector('#lyric-line').getBoundingClientRect().left;
      for (const c of window.__hannah.song.chords) { p.onBeat(c.t); if (document.querySelector('#chord-line').getBoundingClientRect().right > edge || document.querySelector('#lyric-line').getBoundingClientRect().left !== edge) clear = false; }
    }
    location.hash = '#/play/jingle-bells?view=falling&names=none'; await new Promise(r => setTimeout(r, 300));
    return { sheet, line, shown, off, clear };`);
  chordsSeen.sheet.slice(0, 2).join() === 'C,F' && chordsSeen.line === 'Fa' && chordsSeen.shown && !chordsSeen.off && chordsSeen.clear
    ? ok(`chords: on the sheet music ${chordsSeen.sheet.join(' ')}; beside the words, in solfège, ${chordsSeen.line}; none when turned off`)
    : fail(`chords: ${JSON.stringify(chordsSeen)}`);
  checkErrors('chords');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Hannah's cats: each finger's with its flower (1 sunflower … 5 tulip),
  // a key tapped by hand the next one's turn; tapped just before the song's
  // note, its finger's once the note's there.
  const catsSeen = await b.js(`
    const FLOWER = { 1: 'sunflower', 2: 'lily', 3: 'rose', 4: 'hyacinth', 5: 'tulip' };
    location.hash = '#/play/twinkle-twinkle?view=falling&sound=off&cats=on'; await new Promise(r => setTimeout(r, 500));
    const h = window.__hannah, p = h.player;
    p.seek(0); await p.play();
    let wrong = '', seen = new Set();
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 150));
      const want = new Set([...p.on].map(n => FLOWER[n.finger]));
      for (const c of document.querySelectorAll('#catlayer .cat:not(.leaving)')) {
        seen.add(c.dataset.flower);
        if (!want.has(c.dataset.flower)) wrong ||= c.dataset.flower + ' while ' + [...want];
      }
    }
    p.pause();
    p.seek(p.leadIn());   // (paused mid-song its notes stay lit, cats and all: back to the start, none)
    await new Promise(r => setTimeout(r, 500));
    const press = midi => document.querySelector('#keyboard .key[data-midi="' + midi + '"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 7 }));
    const letGo = () => window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
    const sitting = () => [...document.querySelectorAll('#catlayer .cat:not(.leaving)')];
    const tapped = [];
    for (let i = 0; i < 6; i++) { press(64); tapped.push(sitting().map(c => c.dataset.flower).join('+')); letGo(); }
    // Each of a few notes struck early, by hand, then the song's own.
    const early = [];
    for (const n of h.song.notes.filter(n => n.hand === 'right').slice(0, 5)) {
      press(n.midi);
      const [cat] = sitting();
      p.onNoteOn(n);
      early.push(sitting().length === 1 && sitting()[0] === cat && cat.dataset.flower === FLOWER[n.finger]);
      p.onNoteOff(n); letGo();
    }
    return { seen: [...seen], wrong, tapped, early, left: sitting().length };`);
  const turns = catsSeen.tapped.every((f, i, all) => /^(sunflower|lily|rose|hyacinth|tulip)$/.test(f) && f !== all[i - 1]);
  !catsSeen.wrong && catsSeen.seen.length >= 2 && turns && catsSeen.early.length === 5 && catsSeen.early.every(Boolean) && !catsSeen.left
    ? ok(`Hannah's cats: each with its finger's flower (${catsSeen.seen.join(', ')}); a tapped key's take turns (${catsSeen.tapped.join(', ')}), and one tapped early turns into its finger's`)
    : fail(`cats: ${JSON.stringify(catsSeen)}`);
  checkErrors('cats');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Away from a song playing: it plays on, with a bar at the bottom; space
  // pauses and plays it (not in the search box); its title goes back to it,
  // where it is.  Left paused, there's no bar.
  const away = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const p = window.__hannah.player;
    location.hash = '#/play/twinkle-twinkle?view=falling&sound=off&cats=on'; await wait(500);
    p.seek(0); await p.play(); await wait(300);
    // (The page folds down into the bar, and opens from it.)
    const turned = () => new Promise(r => addEventListener('hashchange', () => r(document.querySelector('#play').getAnimations().some(a => a.effect.getKeyframes().some(k => /round (?!0px|8px)/.test(k.clipPath || '')))), { once: true }));
    let folds = turned(); location.hash = '#/'; folds = await folds; await wait(600);
    const settled = !document.querySelector('.screen.leaving');
    const bar = !document.querySelector('#now-playing').hidden, title = document.querySelector('#np-title').textContent;
    const b1 = p.beat; await wait(400); const on = p.playing && p.beat > b1;
    const space = (type, target = document.body) => target.dispatchEvent(new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
    space('keydown'); space('keyup'); await wait(100);
    const paused = !p.playing;
    const s = document.querySelector('#search'); s.focus(); space('keydown', s); space('keyup', s); s.blur();
    const stillPaused = !p.playing;
    space('keydown'); space('keyup'); await wait(300);
    const again = p.playing;
    const at = p.beat;
    const opening = turned(); document.querySelector('#np-title').click(); const opens = await opening; await wait(600);
    const back = !document.querySelector('#play').hidden && p.playing && p.beat >= at && document.querySelector('#now-playing').hidden;
    p.pause(); location.hash = '#/'; await wait(300);
    const none = document.querySelector('#now-playing').hidden && !p.playing;
    return { bar, title, on, paused, stillPaused, again, back, none, folds, settled, opens };`);
  Object.entries(away).every(([k, v]) => k === 'title' ? v === 'Twinkle, Twinkle, Little Star' : v)
    ? ok('away from a song playing, it plays on: its page folds into the bar at the bottom, and opens from it; space pauses and plays (not in the search box), its title goes back to it where it is; left paused, no bar')
    : fail(`playing on, away: ${JSON.stringify(away)}`);
  checkErrors('playing on, away');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Paused: the notes at that moment stay lit (keys, fingers, cats), to
  // see how they're played; moved to while paused, the notes there.
  const held = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/play/ode-to-joy?view=falling&sound=off&cats=on&fingers=on'; await wait(500);
    const p = window.__hannah.player;
    p.seek(4.5); await p.play(); await wait(300); p.pause(); await wait(100);
    const got = { on: p.on.size, fingers: document.querySelectorAll('.hand .digit.on').length, cats: document.querySelectorAll('#catlayer .cat:not(.leaving)').length };   // (not a cat still leaving from the note before)
    p.seek(8.2); await wait(100);
    got.moved = [...p.on].every(n => n.t <= 8.2 && 8.2 < n.t + n.dur) && p.on.size > 0;
    p.seek(p.leadIn()); await wait(100);
    p.seek(4.5); await wait(50);
    const d = document.querySelector('.hand .digit.on'), r = d.getBoundingClientRect();
    got.tappable = !!document.elementFromPoint(r.left + r.width / 2, r.top + 8)?.closest('.digit.on');
    // The lit note's key played, or its finger tapped: the cat on it jumps, and stays.
    await wait(400);
    const midi = [...p.on][0].midi, cat = document.querySelector('#catlayer .cat:not(.leaving)');
    const jumps = () => cat.getAnimations().some(a => a.animationName === 'cat-again' && a.playState === 'running');
    const still = !jumps(), at = (el, type) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7 }));
    const strike = async el => { at(el, 'pointerdown'); const j = jumps(); await wait(60); at(el, 'pointerup'); await wait(500); return j && !jumps(); };
    const key = document.querySelector('#keyboard .key[data-midi="' + midi + '"]');
    got.jumps = [still, await strike(key), await strike(key), await strike(d), cat.isConnected && document.querySelectorAll('#catlayer .cat').length === got.cats].join(' ');
    p.seek(p.leadIn()); await wait(100);
    got.start = p.on.size;
    return got;`);
  held.on > 0 && held.fingers === held.on && held.cats === held.on && held.moved && held.tappable && held.jumps === 'true true true true true' && held.start === 0
    ? ok(`paused: ${held.on} notes stay lit, their fingers and cats too, a lit finger tappable; its key played or its finger tapped, the cat on it jumps; moved to while paused, the notes there`)
    : fail(`paused: ${JSON.stringify(held)}`);
  checkErrors('paused');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // A song played to the end: the party (flowers, the cats, a cheer),
  // bigger the first time.
  const party = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    localStorage.removeItem('hannah.finished');
    location.hash = '#/play/hot-cross-buns?view=falling&sound=off&cats=on'; await wait(500);
    const p = window.__hannah.player;
    p.seek(p.song.length - 0.2); await p.play(); await wait(900);
    const c = document.querySelector('.celebrate');
    const got = { cheer: c?.querySelector('.cheer')?.firstChild?.textContent, first: c?.classList.contains('first'), blooms: c?.querySelectorAll('.bloom').length, cats: c?.querySelectorAll('.cheer-cats span').length };
    // (Its cats, played with: the one bouncing is the tune's next finger; tapped, its flower's kept; another one's only fun.)
    const cats = [...c.querySelectorAll('.cheer-cats span')], up = () => c.querySelector('.cheer-cats .up')?.dataset.finger, kept = () => c.querySelectorAll('.bouquet:not(.full) i').length;
    const press = (el, dx = 0, dy = 0) => { const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2 + dx, clientY: r.top + r.height / 2 + dy })); };
    await wait(1300);
    const tune = p.song.notes.map(n => String(n.finger)), order = [];
    press(cats.find(x => x.dataset.finger !== up())); const other = kept();
    for (let i = 0; i < 9; i++) { order.push(up()); press(c.querySelector('.cheer-cats .up')); }
    const nine = kept(); order.push(up()); press(c.querySelector('.cheer-cats .up')); const full = !!c.querySelector('.bouquet.full');
    await wait(1300); order.push(up());
    got.game = other === 0 && nine === 9 && full && kept() === 0 && order.join() === tune.slice(0, 11).join();
    // (A little off is the cat's; far off, they stay two seconds; a button, gone at once.)
    const was = kept();
    const lean = c.querySelector('.cheer-cats .up').getBoundingClientRect(); document.querySelector('#play .stage').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: lean.left + lean.width / 2 + 8, clientY: lean.top - 12 })); const close = kept() === was + 1;
    press(document.querySelector('#play .stage'), 0, -9999); await wait(1200); const stays = !!document.querySelector('.celebrate:not(.bye)'); await wait(1400); const left = !document.querySelector('.celebrate');
    p.seek(p.song.length - 0.2); await p.play(); await wait(900); press(document.querySelector('#loop')); await wait(500);
    got.gone = close && stays && left && !document.querySelector('.celebrate');
    p.seek(p.song.length - 0.2); await p.play(); await wait(900);
    got.again = !document.querySelector('.celebrate')?.classList.contains('first');
    document.querySelector('.celebrate')?.remove();
    got.check = document.querySelector('#songs a[href="#/play/hot-cross-buns"]')?.classList.contains('played');
    // The cats off: no party, no row for a loop's round, no flowers on
    // the hands (their numbers instead).
    document.querySelector('#cats').click();
    p.seek(p.song.length - 0.2); await p.play(); await wait(900);
    p.seek(0); document.querySelector('#loop').click(); p.onRound(2);
    const shown = s => [...document.querySelectorAll(s)].filter(e => getComputedStyle(e).display !== 'none').length;
    got.plain = [shown('.celebrate, .flair'), shown('.hand .digit.on .flower'), shown('.hand .digit.on text') > 0].join();
    document.querySelector('#loop').click(); document.querySelector('#cats').click();
    localStorage.removeItem('hannah.finished');
    return got;`);
  party.game && party.gone && party.cheer && party.first && party.blooms > 20 && party.cats === 5 && party.again && party.check && party.plain === '0,0,true'
    ? ok(`played to the end: its cats play the tune again, tapped, ten flowers to a bouquet; "${party.cheer}", ${party.blooms} flowers, the five cats; the first time bigger, not the second; its check on the list; with the cats off, none of it`)
    : fail(`the party: ${JSON.stringify(party)}`);
  checkErrors('the party');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The title's keys play, light up, and stay here; the card's open the piano.
  const titleKey = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/'; await wait(200);
    const k = document.querySelector('.mirror-keys [data-midi="62"]');
    const s = document.querySelector('#search'); s.value = 'bach'; s.dispatchEvent(new Event('input'));
    k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1 }));
    const on = () => [...document.querySelectorAll('.mirror-keys .on')].map(k => k.dataset.midi).sort().join();
    let lit = on() === '62';
    k.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
    k.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(500);
    // (The others with their mirror's: C and E, B flat and F sharp.)
    for (const [m, both] of [[60, '60,64'], [66, '58,66']]) {
      const k = document.querySelector('.mirror-keys [data-midi="' + m + '"]');
      k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerId: 1 }));
      lit = lit && on() === both;
      k.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
      await wait(200);
    }
    const kept = s.value === 'bach';
    document.querySelector('h1 .name').click(); await wait(100);
    const home = location.hash === '#/' && document.querySelector('#piano').hidden && s.value === '';
    location.hash = '#/'; await wait(300);
    const c = document.querySelector('.piano-link [data-midi="62"]');
    c.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    const quiet = !document.querySelector('.piano-link .on');
    await wait(500);
    const piano2 = location.hash === '#/piano' && !document.querySelector('#piano').hidden;
    location.hash = '#/'; await wait(300);
    return lit && kept && home && quiet && piano2;`);
  titleKey ? ok("the title's keys only play, each with its mirror's, the search kept, and its name brings every song back; the piano card's, tapped, open the piano silently") : fail("the title's keys didn't light up with their mirrors, or did more than play, or the name didn't bring every song back, or the card's didn't open the piano, or not silently");
  // The card's keys grow into the piano's, and back: they start in its place, and all's put away after.
  const grew = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const go = h => new Promise(r => { addEventListener('hashchange', r, { once: true }); location.hash = h; });
    const keys = document.querySelector('#piano .piano-keys');
    const left = el => el.getBoundingClientRect().left;
    location.hash = '#/'; await wait(600);
    const small = left(document.querySelector('.piano-link svg'));
    await go('#/piano');
    const start = Math.abs(left(keys) - small) < 40 && document.querySelector('#home').classList.contains('leaving');
    await wait(700);
    const full = left(keys) === 0 && !document.querySelector('.leaving');
    await go('#/');
    const back = document.querySelector('#piano').classList.contains('leaving');
    await go('#/piano'); await go('#/'); await wait(700);   // (and there and back at once)
    return { start, full, back, done: !document.querySelector('.leaving') && document.querySelector('#piano').hidden && !document.querySelector('#home').hidden };`);
  Object.values(grew).every(Boolean) ? ok("the card's keys grow into the piano's, and back") : fail("the card's keys growing went wrong: " + JSON.stringify(grew));

  // A song's card opens into its page, and back: starting in the card's place, its name over the card's.
  const opens = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const go = h => new Promise(r => { addEventListener('hashchange', r, { once: true }); location.hash = h; });
    const at = el => { const r = el.getBoundingClientRect(); return [r.left, r.top]; };
    const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 60;
    location.hash = '#/'; await wait(600); document.querySelector('#home').scrollTop = 0;
    const card = [...document.querySelectorAll('#home .song[href^="#/play/"]')].find(c => c.getBoundingClientRect().left >= 0);
    const name = at(card.querySelector('.t')), play = document.querySelector('#play'), title = document.querySelector('#song-title');
    await go(card.getAttribute('href'));
    const start = near(at(title), name) && getComputedStyle(play).clipPath !== 'none';
    await wait(700);
    const full = getComputedStyle(play).clipPath === 'none' && !near(at(title), name) && !document.querySelector('.leaving');
    await go('#/');
    const back = play.classList.contains('leaving');
    await wait(700);
    // (Chosen from its level, back into its level, not Keep playing; the lowest one in sight, pushed down by that, where it was on the screen.)
    localStorage.removeItem('hannah.recent'); await go('#/settings'); await go('#/'); await wait(100);
    document.querySelector('#home').scrollTop = 240; await wait(100);   // (a feast's card may have them all below)
    const low = [...document.querySelectorAll('#home [data-row]:not([data-row=recent]) .song')].filter(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right < innerWidth && r.bottom < innerHeight; }).at(-1);
    const href = low.getAttribute('href'), row = low.closest('[data-row]').dataset.row;
    const top = low.getBoundingClientRect().top;
    low.click(); await wait(900); await go('#/');
    for (const a of document.getAnimations()) if (a.effect.target === play || a.effect.target === title) a.currentTime = 415;
    const again = document.querySelector('[data-row="' + row + '"] .song[href="' + href + '"]');
    const same = near(at(title), at(again.querySelector('.t'))) && Math.abs(again.getBoundingClientRect().top - top) < 2 && !!document.querySelector('[data-row=recent] .song');
    await wait(700);
    return { start, full, back, same, done: !document.querySelector('.leaving') && play.hidden };`);
  Object.values(opens).every(Boolean) ? ok("a song's card opens into its page, and back") : fail("a song's card opening went wrong: " + JSON.stringify(opens));

  // Esc: back to the songs, from a song (its About closed first), the piano (the songbook first) and Settings.
  const esc = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const press = async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(150); };
    const on = id => !document.querySelector(id).hidden;
    const r = {};
    location.hash = '#/play/' + document.querySelector('.song').href.split('/play/')[1]; await wait(500);
    document.querySelector('#song-about').click();
    r.about = on('#song-info'); await press(); r.closed = !on('#song-info') && on('#play');
    await press(); r.song = on('#home');
    location.hash = '#/piano'; await wait(600);
    document.querySelector('#book').hidden || document.querySelector('#take-book').click();
    await press(); r.piano = on('#home');
    location.hash = '#/settings'; await wait(200); await press(); r.settings = on('#home');
    await press(); r.stays = on('#home');
    await wait(600);
    return r;`);
  Object.values(esc).every(Boolean) ? ok('Esc closes what is open, then goes back to the songs') : fail('Esc went wrong: ' + JSON.stringify(esc));

  // Slid along, the card's keys play and the piano stays shut: with a finger, and a mouse.
  const ends = await b.js(`location.hash = '#/'; await new Promise(r => setTimeout(r, 300));
    document.querySelector('#home').scrollTop = 0;
    window.__lit = new Set();
    new MutationObserver(l => { for (const m of l) if (m.target.classList.contains('on')) window.__lit.add(m.target.dataset.midi); })
      .observe(document.querySelector('.piano-link svg'), { subtree: true, attributes: true, attributeFilter: ['class'] });
    return [48, 53].map(m => { const r = document.querySelector('.piano-link [data-midi="' + m + '"]').getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 12]; });`);
  const slid = [];
  // (The cat, wherever it sits, runs after them and stays on the last key.)
  const rests = [];
  for (const finger of [true, false]) {
    await b.js(`const sw = document.querySelector('#cats'), cat = document.querySelector('.card-cat');
      for (let i = 0; i < 2000 && !(window.__hannah.settings.cats && +cat.firstElementChild.getAttribute('x') !== 55); i++) sw.click();
      await new Promise(r => setTimeout(r, 700));`);
    const at = i => ({ x: ends[0][0] + (ends[1][0] - ends[0][0]) * i / 12, y: ends[0][1] });
    const send = (step, i) => finger
      ? b.send('Input.dispatchTouchEvent', { type: ['touchStart', 'touchMove', 'touchEnd'][step], touchPoints: step === 2 ? [] : [at(i)] })
      : b.send('Input.dispatchMouseEvent', { type: ['mousePressed', 'mouseMoved', 'mouseReleased'][step], ...at(i), button: 'left', buttons: step === 2 ? 0 : 1, clickCount: 1 });
    await b.js('window.__lit.clear();');
    await send(0, 0);
    for (let i = 1; i <= 12; i++) await send(1, i);
    await send(2, 12);
    rests.push(await b.js(`const c = document.querySelector('.card-cat'); await new Promise(r => setTimeout(r, 450)); return c.firstElementChild.getAttribute('x') + ' ' + getComputedStyle(c).transform;`));
    slid.push(await b.js(`await new Promise(r => setTimeout(r, 500)); return [...window.__lit].join() + ' ' + (document.querySelector('#piano').hidden && location.hash === '#/' ? 'shut' : 'open');`));
  }
  slid.every(x => x === '48,50,52,53 shut') && rests.every(x => x === '55 none') ? ok("slid along, the piano card's keys play and the piano stays shut; the cat runs after them, and stays on the last") : fail(`the card's keys slid along went wrong: ${JSON.stringify({ slid, rests })}`);
  // The cats' switch, seen: the Piano card's cat jumps off, and another on.
  const cardCat = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const sw = document.querySelector('#cats'), cat = document.querySelector('.card-cat');
    const there = () => getComputedStyle(cat).display !== 'none', moving = () => getComputedStyle(cat).animationName;
    if (!window.__hannah.settings.cats) { sw.click(); await wait(700); }
    const r = { on: there(), still: moving() }, was = cat.innerHTML, at = cat.firstElementChild.getAttribute('x');
    sw.click(); r.leaves = moving(); await wait(700); r.off = !there();
    sw.click(); r.comes = moving(); await wait(700); r.back = there() && moving() === 'none'; r.another = cat.innerHTML !== was; r.moved = cat.firstElementChild.getAttribute('x') !== at;
    return r;`);
  cardCat.on && cardCat.still === 'none' && cardCat.leaves === 'cat-off' && cardCat.off && cardCat.comes === 'cat-jump' && cardCat.back && cardCat.another && cardCat.moved
    ? ok("the cats' switch: the Piano card's cat jumps off, and the next one on, on another key")
    : fail(`the Piano card's cat went wrong: ${JSON.stringify(cardCat)}`);
  checkErrors("the title's keys");
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // A song's composer: their other songs (a search, in every style); "/" to the search.
  const composer = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    // (An Iranian song's Persian title under its own; no other's, and the bar no taller.)
    const fa = document.querySelector('#song-fa'), tall = () => document.querySelector('#play .bar').offsetHeight;
    location.hash = '#/play/arusak-e-ghashang-e-man'; await wait(400);
    const persian = fa.offsetHeight > 0 && fa.textContent === 'عروسک قشنگ من', high = tall();
    location.hash = '#/play/happy-farmer'; await wait(400);
    const bar = persian && fa.offsetHeight === 0 && tall() === high;
    const info = document.querySelector('#song-info'), shut = info.hidden;
    document.querySelector('#song-about').click();
    const about = shut && !info.hidden && info.innerText;
    document.querySelector('#play .stage').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    const away = info.hidden;
    document.querySelector('#song-about').click();
    document.querySelector('#song-sub a.composer').click(); await wait(400);
    const n = document.querySelectorAll('#songs .song').length, q = document.querySelector('#search').value;
    document.querySelector('#search').value = ''; document.querySelector('#search').dispatchEvent(new Event('input'));
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true }));
    const focused = document.activeElement === document.querySelector('#search');
    document.activeElement.blur();
    return { n, q, focused, about, away, bar };`);
  composer.bar && composer.q === 'Robert Schumann' && composer.n === 5 && composer.focused && /Robert Schumann/.test(composer.about) && /★/.test(composer.about) && composer.away
    ? ok("an Iranian song's Persian title in the bar; the title tapped tells about the song, a tap elsewhere shuts it; its composer finds their songs (Schumann: 5); \"/\" goes to the search")
    : fail(`the composer's link or "/": ${JSON.stringify(composer)}`);
  checkErrors("the composer's link");
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Keep playing: the songs opened last, the last first, in a row of
  // their own (not counted among the levels' songs); gone while searching.
  const recent = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    for (const id of ['hot-cross-buns', 'fur-elise']) { location.hash = '#/play/' + id; await wait(400); }
    location.hash = '#/'; await wait(300);
    const ids = () => [...document.querySelectorAll('#recent .song')].map(a => a.getAttribute('href').slice(7));
    const r = { first: ids().slice(0, 2), levels: document.querySelectorAll('#songs .row').length, all: document.querySelectorAll('#songs .song').length };
    const s = document.querySelector('#search'); s.value = 'elise'; s.dispatchEvent(new Event('input'));
    r.searching = document.querySelector('#recent').hidden;
    s.value = ''; s.dispatchEvent(new Event('input'));
    return r;`);
  recent.first.join() === 'fur-elise,hot-cross-buns' && recent.levels === 5 && recent.all === SONGS.length && recent.searching
    ? ok(`keep playing: the last opened first (${recent.first.join(', ')}); five level rows still hold all ${recent.all} songs; hidden while searching`)
    : fail(`keep playing went wrong: ${JSON.stringify(recent)}`);
  checkErrors('keep playing');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // A level's See all opens it as a grid (kept), Show less folds it back;
  // searching shows grids, with no See all.
  const seeAll = await b.js(`
    const lvl = () => document.querySelectorAll('#songs .level')[1];
    const r = { before: lvl().querySelector('.row').classList.contains('grid') };
    // (Pressed further down the page, the heading stays where it was.)
    document.querySelector('#home').scrollTop = 600;
    const y = lvl().querySelector('h3').getBoundingClientRect().top;
    lvl().querySelector('.see-all').click();
    r.stays = Math.abs(lvl().querySelector('h3').getBoundingClientRect().top - y) < 2;
    r.open = lvl().querySelector('.row').classList.contains('grid') && lvl().querySelector('.see-all').textContent === 'Show less';
    r.kept = JSON.parse(localStorage.getItem('hannah.open')).length === 1;
    lvl().querySelector('.see-all').click();
    r.closed = !lvl().querySelector('.row').classList.contains('grid');
    const s = document.querySelector('#search'); s.value = 'minuet'; s.dispatchEvent(new Event('input'));
    r.search = [...document.querySelectorAll('#songs .row')].every(x => x.classList.contains('grid')) && !document.querySelector('#songs .see-all');
    s.value = ''; s.dispatchEvent(new Event('input'));
    return r;`);
  !seeAll.before && seeAll.stays && seeAll.open && seeAll.kept && seeAll.closed && seeAll.search
    ? ok('see all: a level opens as a grid where it is on the page, kept, and folds back; a search shows grids')
    : fail(`see all went wrong: ${JSON.stringify(seeAll)}`);
  checkErrors('see all');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Just a piano: from the songs page; big keys, an octave or two; a key
  // tapped sounds, says its name big, and brings its cat; the arrows move
  // an octave; the computer's keys play it too; back to the songs.
  const piano = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/'; await wait(400);
    document.querySelector('.piano-link').click(); await wait(600);
    const kb = document.querySelector('#piano-keyboard');
    const r = { shown: !document.querySelector('#piano').hidden, whites: kb.querySelectorAll('.key.white').length,
      width: Math.round(kb.querySelector('.key.white').getBoundingClientRect().width), from: document.querySelector('#octave-map').dataset.from };
    const k = kb.querySelector('.key[data-midi="60"]'), box = k.getBoundingClientRect();
    k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: box.x + box.width / 2, clientY: box.bottom - 20, pointerId: 7 }));
    await wait(200);
    r.note = document.querySelector('#piano-note').textContent;
    r.cat = document.querySelectorAll('#piano-catlayer .cat:not(.leaving)').length;
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 })); await wait(100);
    // A tap on the map, an octave and a half up: the keys go there.
    { const m = document.querySelector('#octave-map'), b = m.getBoundingClientRect(), x = b.x + (23.5 + 0.5 + 10.5) / 53 * b.width;
      m.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: b.y + 5, pointerId: 8 }));
      m.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x, clientY: b.y + 5, pointerId: 8 })); await wait(100); }
    r.up = document.querySelector('#octave-map').dataset.from;
    // Dragging the frame, by its middle, to the map's right end moves the keys up there.
    const map = document.querySelector('#octave-map'), mb = map.getBoundingClientRect();
    const mid = (q => q.x + q.width / 2)(map.querySelector('.win').getBoundingClientRect());
    map.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: mid, clientY: mb.y + 5, pointerId: 9 }));
    map.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: mb.right - 2, clientY: mb.y + 5, pointerId: 9 }));
    map.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: mb.right - 2, clientY: mb.y + 5, pointerId: 9 }));
    r.dragged = +map.dataset.from;
    if (r.dragged !== 108 - 12 * Math.round(r.whites / 7)) r.dragged = -1;   // (to the top)
    // Its left end dragged two octaves down: two more, the top staying; and back.
    { const at = m => { const q = map.querySelectorAll('.end')[0].getBoundingClientRect(); return q.x + q.width / 2 + m / 53 * mb.width; }, was = [map.dataset.from, kb.querySelectorAll('.key.white').length];
      const drag = by => { const x = at(0); for (const [type, to] of [['pointerdown', 0], ['pointermove', by], ['pointerup', by]]) map.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x + to / 53 * mb.width, clientY: mb.y + 25, pointerId: 9 })); };
      drag(-14); const more = [was[0] - map.dataset.from, kb.querySelectorAll('.key.white').length - was[1], JSON.parse(localStorage.getItem('hannah.pianoOctaves'))];
      drag(14); r.ends = more.join() === [24, 14, (was[1] - 1) / 7 + 2].join() && [map.dataset.from, kb.querySelectorAll('.key.white').length].join() === was.join() && JSON.parse(localStorage.getItem('hannah.pianoOctaves')) === null || more.join(); }
    // (And back, by middle C, for the computer's keys.)
    const back = mb.x + (23.5 + 0.5) / 53 * mb.width;
    map.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: back, clientY: mb.y + 5, pointerId: 9 }));
    map.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: back, clientY: mb.y + 5, pointerId: 9 }));
    await wait(100);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', bubbles: true })); await wait(100);
    r.typed = document.querySelector('#piano-note').textContent;
    document.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', bubbles: true }));
    location.hash = '#/'; await wait(400);
    r.back = !document.querySelector('#home').hidden;
    return r;`);
  piano.shown && piano.whites >= 8 && piano.width >= 60 && piano.note === 'C' && piano.cat === 1 && piano.up !== piano.from && piano.dragged > +piano.up && piano.ends === true && piano.typed === 'E' && piano.back
    ? ok(`just a piano: ${piano.whites} white keys ${piano.width}px wide (from ${piano.from}); middle C says C, with its cat; a tap on the map moves it to ${piano.up}, dragging the map to ${piano.dragged}, its end for two octaves more; the computer's D plays E; back to the songs`)
    : fail(`just a piano: ${JSON.stringify(piano)}`);
  checkErrors('piano');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The beat: on by default, clicks on each beat (in 6/8 the dotted
  // quarter, a pickup's count-in on its beats), off with a tap and kept.
  const beat = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const { beatsOf } = await import('./js/player.js'), { prepare } = await import('./js/music.js'), { SONGS } = await import('./js/songs.js');
    const at = id => beatsOf(prepare(SONGS.find(s => s.id === id))).slice(0, 5).map(c => c.t + (c.accent ? '!' : '')).join(' ');
    location.hash = '#/play/happy-farmer'; await wait(400);
    const r = { on: window.__hannah.player.beatOn && document.querySelector('#beat').classList.contains('on'),
      pickup: at('happy-farmer'), six: at('row-row-row-your-boat'), three: at('fur-elise'), slow: at('khabha-ye-talayi') };
    // Every song's count-in: 3, 2, 1, each just on a click (Für Elise's once wasn't),
    // and none slower than a second.
    const { Player } = await import('./js/player.js'), p = new Player({});
    r.off321 = SONGS.filter(s => {
      p.setSong(prepare(s)); p.playing = true;
      const clicks = p.clicks.filter(c => c.t < -1e-6).map(c => c.t);
      const said = clicks.map(t => { p.beat = t - 1e-4; const before = p.countIn(); p.beat = t; return before + '>' + p.countIn(); }).join(' ');
      p.beat = 0; const after = p.countIn(); p.playing = false;
      return clicks[0] !== p.leadIn() || !/^\\d>3 3>2 2>1$/.test(said) || after !== 0 || (clicks[1] - clicks[0]) * 60 / s.tempo > 1 + 1e-9;
    }).map(s => s.id);
    document.querySelector('#beat').click();
    r.off = !window.__hannah.player.beatOn && JSON.parse(localStorage.getItem('hannah.beat')) === false;
    document.querySelector('#beat').click();
    localStorage.removeItem('hannah.beat');
    location.hash = '#/'; await wait(300);
    return r;`);
  beat.on && beat.off && beat.pickup === '-2.5 -1.5 -0.5 0.5! 1.5' && beat.six === '-4.5 -3 -1.5 0! 1.5' && beat.slow === '-1.5 -1 -0.5 0! 1.5' && beat.three === '-1.5 -1 -0.5 0 0.5!' && !beat.off321.length
    ? ok(`the beat: on, clicking ${beat.pickup} for a pickup of an eighth, ${beat.six} in 6/8 (a slow one counted in in eighths, ${beat.slow}); off with a tap, and kept`)
    : fail(`the beat: ${JSON.stringify(beat)}`);
  checkErrors('the beat');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Wait for me: turned on with both hands the app's, they're all hers to
  // play; the song waits at her first note, its key beating; a wrong key
  // doesn't move it, the right one does; striking each in turn plays it
  // to the end; off, the app plays them again.  One hand given to the app:
  // the song waits for the other alone.
  const wait = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const h = window.__hannah, p = h.player;
    location.hash = '#/play/hot-cross-buns?plays=both&wait=off&tempo=240'; await wait(500);
    document.querySelector('#wait').click();
    const r = { took: h.settings.plays === 'both' && h.settings.wait && /wait=on/.test(location.hash) };
    // Whose each hand is, as it says; the hands the song waits for / those the app sounds.
    const tap = q => document.querySelector(q).click(), now = () => [...new Set(p.gates.flatMap(g => g.notes.map(n => n.hand)))].sort().join('+') + '/' + [...new Set(p.song.notes.filter(n => p.soundFor(n)).map(n => n.hand))].sort().join('+');
    const whose = () => [...document.querySelectorAll('[data-plays]')].filter(b => !b.hidden).map(b => b.querySelector('.who').textContent).join('+') + ' ' + now();
    location.hash = '#/play/minuet-in-g?plays=both&mute=off&wait=on'; await wait(500);
    const hands = [whose()]; for (const q of ['#wait', '[data-plays=left]', '#wait', '#sound', '#sound', '[data-plays=right]', '[data-plays=left]', '[data-plays=right]']) { tap(q); hands.push(whose()); }
    r.hands = hands.join(', '); r.nothing = !h.settings.wait;   // (both given to the app: nothing to wait for)
    // The left the app's, the right hers: faint, and sounding as she strikes the note it's due with.
    tap('#wait'); tap('[data-plays=left]'); p.seek(0); await p.play();
    for (let i = 0; i < 40 && !p.pending(); i++) await wait(50);
    await wait(100);
    const sounding = () => [...p.stops.keys()].map(n => n.hand).join(), key = (hand, not) => document.querySelectorAll('#keyboard .key[data-hand=' + hand + ']' + (not ? ':not(.faint)' : '.faint')).length;
    r.faint = key('left') > 0 && !key('left', true) && !key('right') && key('right', true) > 0;
    const before = sounding(); for (const m of [...p.pending()]) { h.keyboard.onPress(m); h.keyboard.onRelease(m); } await wait(80);
    r.together = before === '' && /^left(,left)*$/.test(sounding()); p.pause();
    // Another song, by its card (its link says none of this), one hand only: it's hers; and back.
    const faintHand = () => [...document.querySelectorAll('#hands .hand.faint')].map(e => e.dataset.hand).join();
    location.hash = '#/play/minuet-in-g?plays=right&mute=off&wait=on&view=falling&fingers=on'; await wait(500); r.cards = whose() + ' ' + faintHand();
    location.hash = '#/play/hot-cross-buns'; await wait(500); r.cards += ', ' + whose() + ' ' + faintHand();
    location.hash = '#/play/minuet-in-g'; await wait(500); r.cards += ', ' + whose() + ' ' + faintHand();
    // Links from before the speaker was apart: waiting, the hand they name is hers, the other silent.
    location.hash = '#/play/minuet-in-g?plays=right&wait=on'; await wait(500); r.old = whose();
    location.hash = '#/play/minuet-in-g?plays=none&wait=off'; await wait(500); r.old += ', ' + whose();
    location.hash = '#/play/hot-cross-buns?plays=left&wait=on&tempo=240'; await wait(500); r.other = now();   // (a song with no left hand)
    location.hash = '#/play/hot-cross-buns?plays=both&mute=off&wait=on&tempo=240'; await wait(500);
    p.setSpeed(4);   // (quick: it's the waiting that's tested)
    document.querySelector('#playpause').click();
    for (let i = 0; i < 40 && !p.pending(); i++) await wait(100);
    const first = p.pending() && [...p.pending()][0];
    r.held = first === p.song.notes[0].midi && Math.abs(p.beat - p.song.notes[0].t) < 1e-6;
    await wait(300);
    r.still = Math.abs(p.beat - p.song.notes[0].t) < 1e-6 && document.querySelectorAll('#keyboard .key.await').length === 1;
    h.keyboard.onPress(first + 1); h.keyboard.onRelease(first + 1);
    r.wrong = !!p.pending() && document.querySelectorAll('#keyboard .key.wrong').length === 1;
    let steps = 0;
    for (let i = 0; i < 400 && p.playing; i++) {
      const n = p.pending();
      if (n) { for (const m of [...n]) { h.keyboard.onPress(m); h.keyboard.onRelease(m); } steps++; }
      await wait(40);
    }
    r.ended = !p.playing && p.beat >= p.song.length - 1e-6;
    p.setSpeed(h.settings.speed);
    r.steps = steps;
    document.querySelector('#wait').click();   // (and the app plays on, both)
    r.off = h.settings.plays === 'both' && !h.settings.wait && !document.querySelector('#wait').classList.contains('on');
    localStorage.removeItem('hannah.finished');
    location.hash = '#/'; await wait(300);
    return r;`);
  wait.took && wait.hands === 'you+you left+right/, app+app /left+right, you+app /right, you+app left/right, you+app left/, you+app left/right, you+you left+right/, app+you right/left, app+app /left+right'
    && wait.nothing && wait.cards === 'you+app left/right right, you right/ , you+app left/right right' && wait.faint && wait.together && wait.old === 'app+you right/, app+app /' && wait.other === 'right/' && wait.held && wait.still && wait.wrong && wait.ended && wait.off
    ? ok(`wait for me: it waits for her hands, the app plays the other, faint, as she strikes; both the app's, it stops waiting; older links as they were; it waits at the first note, a wrong key doesn't move it; ${wait.steps} notes struck to the end; off, the app plays them again`)
    : fail(`wait for me: ${JSON.stringify(wait)}`);
  checkErrors('wait');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // The hands kept from before the speaker was apart from them: waiting,
  // they were hers, the other left out; neither, not waiting, was silence.
  const got = [];
  for (const [plays, wait] of [['right', true], ['both', true], ['none', false], ['left', false]]) {
    await b.js(`localStorage.clear(); localStorage.setItem('hannah.plays', '"${plays}"'); localStorage.setItem('hannah.wait', '${wait}'); return 1;`);
    await b.send('Page.navigate', { url: 'about:blank' });
    await b.go('#/');
    got.push(await b.js(`const s = window.__hannah.settings; return s.plays + (s.mute ? ' silent' : '') + (s.wait ? ' waiting' : '');`));
  }
  got.join() === 'left silent waiting,both waiting,both silent,left' ? ok('hands kept from before are as they were') : fail('hands kept from before: ' + got.join());
  checkErrors('hands kept from before');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Listen: on, it waits (she takes both hands) and the microphone opens;
  // a note played to it (a tone, in place of the microphone) that the
  // song waits for lets it go on, one that it doesn't, doesn't; Listen
  // off, or waiting off, or the song left, the microphone is closed.
  const listen = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const h = window.__hannah, p = h.player;
    location.hash = '#/play/hot-cross-buns?plays=both&wait=off&listen=off&tempo=120'; await wait(500);
    document.querySelector('#listen').click();
    for (let i = 0; i < 30 && !h.listener?.on; i++) await wait(100);
    const L = h.listener, track = () => L.stream?.getTracks()[0]?.readyState;
    const r = { took: h.settings.plays === 'both' && h.settings.wait && h.settings.listen && /listen=on/.test(location.hash),
      open: track() === 'live' && document.querySelector('#listen').classList.contains('hearing') };
    document.querySelector('#playpause').click();
    for (let i = 0; i < 40 && !p.pending(); i++) await wait(100);
    const first = [...p.pending()][0], ctx = L.ctx;
    const tone = async midi => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth';   // (partials, as a piano's; and dying away as one's: a steady tone is a voice's, whose first note may be any)
      o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      g.gain.value = 0.3;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
      o.connect(g); L.attach(g); o.start();
      await wait(500);
      o.stop(); L.detach();
    };
    const stream = L.stream;
    await tone(first + 2);
    r.wrong = !!p.pending()?.has(first);
    await tone(first);
    r.heard = !p.pending()?.has(first) && p.beat > p.song.notes[0].t;
    r.shown = !!h.keyboard.keys[first]?.classList.contains('heard');
    L.stream = stream;
    document.querySelector('#listen').click();
    const shut = !h.listener.on; document.querySelector('#listen').click(); for (let i = 0; i < 30 && !L.on; i++) await wait(100);
    p.pause(); const other = L.stream;
    // (The app playing her left hand: it starts as she's heard, and isn't taken for hers.)
    location.hash = '#/play/minuet-in-g?plays=left&mute=off&wait=on&tempo=60'; await wait(600);
    p.seek(0); await p.play(); for (let i = 0; i < 40 && !p.pending(); i++) await wait(100);
    const silent = !p.stops.size; await tone([...p.pending()][0]);
    const left = [...p.on].filter(n => n.hand === 'left').map(n => n.midi);
    r.along = silent && p.gate === 1 && left.length > 0 && left.every(m => L.quiet.get(m) > ctx.currentTime) && [...p.stops.keys()].some(n => n.hand === 'left');
    p.pause(); L.stream = other; if (h.settings.listen) document.querySelector('#listen').click();
    r.closed = shut && !h.listener.on && stream.getTracks()[0].readyState === 'ended' && !document.querySelector('#listen').classList.contains('hearing') && h.settings.wait;
    p.pause();
    location.hash = '#/'; await wait(300);
    return r;`);
  listen.took && listen.open && listen.wrong && listen.heard && listen.shown && listen.along && listen.closed
    ? ok(`listen: waiting too, the microphone opens; a wrong note heard doesn't move it, the right one does, its key ringed; the app's left hand starts as her note's heard; off, it's closed`)
    : fail(`listen: ${JSON.stringify(listen)}`);
  checkErrors('listen');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Record on the piano: two notes kept (from the first, how long each
  // held), in the songbook as "My song 1"; played back with the keys lit
  // and named; a second recording is "My song 2", first in the songbook,
  // whose rows choose; renamed; deleted on a second tap; leaving stops it.
  const rec = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    for (const k of ['take', 'book', 'bookAt']) localStorage.removeItem('hannah.' + k);
    location.hash = '#/piano'; await wait(400);
    const state = () => document.querySelector('#take').dataset.state, card = () => document.querySelector('#take');
    const book = () => JSON.parse(localStorage.getItem('hannah.book') || '[]');
    const r = { noTake: state() === 'empty' };
    document.querySelector('#rec').click();
    r.recording = state() === 'recording';
    key('keydown', 'KeyA'); await wait(300); key('keyup', 'KeyA'); await wait(100);
    key('keydown', 'KeyG'); await wait(300); key('keyup', 'KeyG');
    document.querySelector('#rec').click();
    r.ready = state() === 'ready' && /2 notes/.test(card().innerText) && document.querySelector('#take-name').value === 'My song 1';
    const take = book()[0]?.notes || [];
    r.take = take.map(n => n.m).join();
    r.timing = take.length === 2 && take[0].t === 0 && take[1].t > 0.3 && take[0].d > 0.2;
    document.querySelector('#replay').click(); await wait(300);
    r.lit = !!document.querySelector('#piano-keyboard .key.pressed[data-midi="60"]');
    r.note = document.querySelector('#piano-note').textContent;
    await wait(1100);
    r.done = state() === 'ready';
    // Space: plays it, pauses it (where it was), plays on; ends a
    // recording (whatever has the focus).
    const space = () => document.querySelector('#rec').dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    const at = () => document.querySelector('#take .take-more').textContent;
    document.querySelector('#rec').focus();
    space(); r.space = state() === 'playing';
    await wait(450);
    space(); r.space = r.space && state() === 'paused' && at().startsWith('0:00 /') && document.querySelector('#take-name').offsetWidth > 0;
    await wait(300);
    const kept = document.querySelector('#take .take-bar i').style.width;
    r.space = r.space && parseFloat(kept) > 20;
    space(); r.space = r.space && state() === 'playing' && parseFloat(document.querySelector('#take .take-bar i').style.width) >= parseFloat(kept) - 1;
    document.querySelector('#rec').click(); key('keydown', 'KeyE'); await wait(100); key('keyup', 'KeyE');
    space(); r.space = r.space && state() === 'ready';
    document.querySelector('#take-del').click(); document.querySelector('#take-del').click();   // (that one, gone)
    r.space = r.space && JSON.parse(localStorage.getItem('hannah.book')).length === 1;
    // A second: My song 2, first; the songbook lists both, a row chooses.
    document.querySelector('#rec').click();
    key('keydown', 'KeyD'); await wait(200); key('keyup', 'KeyD');
    document.querySelector('#rec').click();
    r.second = book().map(x => x.name).join() === 'My song 2,My song 1' && document.querySelector('#take-book span').textContent === '2';
    document.querySelector('#take-book').click();
    const rows = document.querySelectorAll('#book .rec-row');
    r.rows = rows.length;
    rows[1].click();
    r.chose = document.querySelector('#book').hidden && document.querySelector('#take-name').value === 'My song 1';
    // Renamed.
    const name = document.querySelector('#take-name');
    name.value = 'Cat song'; name.dispatchEvent(new Event('change'));
    r.renamed = book()[1].name === 'Cat song';
    // Leaving while it plays stops it.
    document.querySelector('#replay').click(); await wait(100);
    location.hash = '#/'; await wait(300);
    r.left = state() !== 'playing';
    // Delete: a tap asks, a second deletes (then the other is chosen).
    location.hash = '#/piano'; await wait(300);
    document.querySelector('#take-del').click(); r.asked = book().length === 2;
    document.querySelector('#take-del').click(); r.deleted = book().map(x => x.name).join() === 'My song 2' && document.querySelector('#take-name').value === 'My song 2';
    for (const k of ['take', 'book', 'bookAt']) localStorage.removeItem('hannah.' + k);
    return r;`);
  rec.noTake && rec.recording && rec.ready && rec.take === '60,67' && rec.timing && rec.lit && rec.note === 'C' && rec.done && rec.space
    && rec.second && rec.rows === 2 && rec.chose && rec.renamed && rec.left && rec.asked && rec.deleted
    ? ok(`record on the piano: C and G kept, timed, as My song 1; played back, middle C lit and named; space plays, pauses where it was, plays on, ends a recording; My song 2 first in the songbook, a row chooses; renamed; stopped on leaving; deleted on a second tap`)
    : fail(`record on the piano: ${JSON.stringify(rec)}`);
  checkErrors('record');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Your songs: a recording is on the song list (and found by its name);
  // its card plays it on the piano.  Sent: the link holds all of it, and
  // opened where the songbook is empty, it's there, ready.
  const mine = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const key = (type, code) => document.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    const book = () => JSON.parse(localStorage.getItem('hannah.book') || '[]');
    for (const k of ['book', 'bookAt']) localStorage.removeItem('hannah.' + k);
    location.hash = '#/piano'; await wait(400);
    document.querySelector('#rec').click();
    key('keydown', 'KeyA'); await wait(150); key('keyup', 'KeyA'); await wait(100);
    key('keydown', 'KeyS'); await wait(150); key('keyup', 'KeyS');
    document.querySelector('#rec').click();
    const name = document.querySelector('#take-name');
    name.value = 'Cat song'; name.dispatchEvent(new Event('change'));
    const notes = JSON.stringify(book()[0].notes);
    location.hash = '#/'; await wait(400);
    const search = q => { const s = document.querySelector('#search'); s.value = q; s.dispatchEvent(new Event('input')); };
    const r = { row: !document.querySelector('#mine').hidden && document.querySelector('#mine .song.mine .t')?.textContent === 'Cat song' };
    search('cat so'); r.found = !document.querySelector('#mine').hidden;
    search('zebra'); r.notFound = document.querySelector('#mine').hidden;
    search('');
    document.querySelector('#mine .song.mine').click(); await wait(400);
    r.plays = location.hash === '#/piano' && document.querySelector('#take').dataset.state === 'playing';
    // Its bar dragged back to the start while it plays: it plays on from there.
    await wait(300);
    const bar = document.querySelector('#take .take-bar'), bb = bar.getBoundingClientRect();
    const ptr = (type, x) => bar.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: bb.y + bb.height / 2, pointerId: 1, bubbles: true, cancelable: true }));
    ptr('pointerdown', bb.x + bb.width / 2); ptr('pointermove', bb.x + 1);
    const held = document.querySelector('#take .take-more').textContent;
    ptr('pointerup', bb.x + 1);
    r.scrub = held.startsWith('0:00 /') && document.querySelector('#take').dataset.state === 'playing';
    await wait(600);
    let url = null;
    const had = navigator.share;
    navigator.share = async d => { url = d.url; };
    document.querySelector('#take-share').click(); await wait(300);
    navigator.share = had;
    r.link = !!url && url.includes('#/piano?rec=') && /^[ab][A-Za-z0-9_-]+$/.test(url.split('rec=')[1]) && url.length;
    document.querySelector('#take-del').click(); document.querySelector('#take-del').click();   // (gone from here: as if elsewhere)
    r.deleted = !book().some(x => x.name === 'Cat song');
    location.hash = '#/'; await wait(300);
    location.hash = url.slice(url.indexOf('#')); await wait(600);
    const got = book()[0], cats = () => book().filter(x => x.name === 'Cat song').length;
    r.received = cats() === 1 && got.name === 'Cat song' && JSON.stringify(got.notes.map(n => n.m)) === JSON.stringify(JSON.parse(notes).map(n => n.m))
      && document.querySelector('#take-name').value === 'Cat song' && location.hash === '#/piano' && /songbook/.test(document.querySelector('#toast').textContent);
    location.hash = url.slice(url.indexOf('#')); await wait(600);
    r.once = cats() === 1;
    for (const k of ['book', 'bookAt']) localStorage.removeItem('hannah.' + k);
    location.hash = '#/'; await wait(300);
    return r;`);
  mine.row && mine.found && mine.notFound && mine.plays && mine.scrub && mine.link && mine.deleted && mine.received && mine.once
    ? ok(`your songs: a recording on the list, found by name; its card plays it, its bar dragged back, on from there; sent as a link of ${mine.link} characters, opened elsewhere it's in the songbook (once)`)
    : fail(`your songs: ${JSON.stringify(mine)}`);
  checkErrors('your songs');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Share: with no share sheet (as here), the link copied, or a word on
  // why not; either way, a word that comes and goes.
  const shared = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/play/gol-e-gandom'; await wait(900);
    document.querySelector('#song-about').click(); document.querySelector('#share').click(); await wait(300);
    const t = document.querySelector('#toast'), r = { shown: !t.hidden && t.textContent };
    await wait(2400);
    r.gone = t.hidden;
    location.hash = '#/'; await wait(300);
    return r;`);
  shared.shown && shared.gone ? ok(`share: "${shared.shown}", then gone`) : fail(`share: ${JSON.stringify(shared)}`);
  checkErrors('share');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Tapping the sheet music: the song goes to the note tapped (paused,
  // it stays paused there).
  const onSheet = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const h = window.__hannah, p = h.player;
    location.hash = '#/play/minuet-in-g?view=sheet'; await wait(900);
    const r = [];
    for (const k of [20, 45, 3]) {
      const n = h.song.notes.filter(n => n.hand === 'right')[k];
      h.sheet.heads.get(n.pitch).head.scrollIntoView({ block: 'center' }); await wait(300);
      const b2 = h.sheet.heads.get(n.pitch).head.getBoundingClientRect();
      document.querySelector('#sheet').dispatchEvent(new MouseEvent('click', { clientX: b2.x + b2.width / 2, clientY: b2.y + b2.height / 2, bubbles: true }));
      await wait(100);
      r.push([n.t, +p.beat.toFixed(3), p.playing]);
    }
    location.hash = '#/'; await wait(300);
    return r;`);
  onSheet.every(([t, beat, playing]) => Math.abs(t - beat) < 1e-6 && !playing)
    ? ok(`tapping the sheet music: the song goes to the note tapped (beats ${onSheet.map(x => x[0]).join(', ')}), paused`)
    : fail(`tapping the sheet music: ${JSON.stringify(onSheet)}`);
  checkErrors('tapping the sheet');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // A loop's in the song's address, by its measures' printed numbers, and
  // opened from it; not the next song's; nonsense is no loop.
  const looped = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms)), said = () => new URLSearchParams(location.hash.split('?')[1]).get('loop');
    const loop = () => { const l = window.__hannah.sheet.loop, p = window.__hannah.player.loop; return l && p ? l.a + ',' + l.b + ' ' + said() : 'none ' + said(); };
    const r = {}, open = async h => { location.hash = h; await wait(700); return loop(); };
    r.plain = await open('#/play/jingle-bells?view=sheet&loop=2-3');   // (measures 1 and 2, from 0)
    document.querySelector('#loop').click(); r.off = loop();
    document.querySelector('#loop').click(); r.on = loop();
    // Turned on again with the song still in it, the same; elsewhere, there.
    r.reopened = await open('#/') && await open('#/play/jingle-bells?loop=2-5');
    const tap = () => document.querySelector('#loop').click(), p = window.__hannah.player;
    tap(); p.seek(12); tap(); r.again = loop();
    tap(); p.seek(28); tap(); r.elsewhere = loop();
    r.next = await open('#/play/hot-cross-buns');
    r.pickup = await open('#/play/fur-elise?loop=1-4');
    await open('#/'); r.long = await open('#/play/hot-cross-buns?loop=3-999');
    const n = window.__hannah.song.bars.length; r.long = r.long === '2,' + (n - 1) + ' 3-' + n;
    await open('#/'); r.bad = await open('#/play/jingle-bells?loop=9-2');
    await open('#/'); return r;`);
  const looks = { plain: '1,2 2-3', off: 'none null', on: '1,2 2-3', reopened: '1,4 2-5', again: '1,4 2-5', elsewhere: '7,8 8-9', next: 'none null', pickup: '1,4 1-4', long: true, bad: 'none null' };
  JSON.stringify(looped) === JSON.stringify(looks) ? ok('a loop is in the address, by its measures’ numbers, and opens from it') : fail('a loop in the address: ' + JSON.stringify(looped));
  checkErrors('a loop in the address');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Copyable addresses: one opens a song as it says, and the address
  // follows changes; the song list's says its choices.
  const url = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/play/fur-elise?tempo=60&view=sheet&sound=off&cats=off&labels=letters'; await wait(900);
    const r = { view: !document.querySelector('.sheet-view').hidden, sound: !document.querySelector('[data-plays].on'),   // (an old link's sound=off: neither hand)
      cats: !document.querySelector('#cats').classList.contains('on'), tempo: document.querySelector('#tempo .mid')?.textContent || document.querySelector('.speed').textContent };
    document.querySelector('#cats').click(); await wait(100);
    r.after = location.hash;
    location.hash = '#/?style=classical&q=minuet'; await wait(500);
    r.home = [document.querySelector('#style').value, document.querySelector('#search').value, document.querySelectorAll('#songs .song').length];
    const s = document.querySelector('#search'); s.value = ''; s.dispatchEvent(new Event('input'));
    const st = document.querySelector('#style'); st.value = 'all'; st.dispatchEvent(new Event('change'));
    r.cleared = location.hash;
    location.hash = '#/play/fur-elise?view=falling&sound=on&cats=on&labels=fingers'; await wait(700);
    document.querySelector('#tempo span.own').click(); await wait(300);   // (back to the song's own tempo)
    location.hash = '#/'; await wait(300);
    return r;`);
  url.view && url.sound && url.cats && /tempo=60/.test(url.after) && /cats=on/.test(url.after) && url.home[0] === 'classical' && url.home[1] === 'minuet' && url.home[2] > 0 && url.cleared === '#/'
    ? ok(`addresses: a song's opens it as it says (the sheet, silent, no cats, ♩ = 60), and follows a change (${url.after.split('?')[1]}); the list's sets its choices; cleared, it's #/`)
    : fail(`addresses went wrong: ${JSON.stringify(url)}`);
  checkErrors('addresses');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The hands: each the app's or hers.  The left alone the app's: it
  // sounds the left hand and not the right (which she plays), both still
  // lit on the keys; in the address; tapped back, both.  The speaker
  // silences them, and they're still the app's.
  const practice = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const h = window.__hannah, p = h.player;
    location.hash = '#/play/minuet-in-g?plays=left&view=sheet'; await wait(900);
    const hands = () => [...new Set(h.song.notes.filter(n => p.soundFor(n)).map(n => n.hand))].sort().join() || 'none';
    const r = { on: [...document.querySelectorAll('[data-plays].on')].map(b => b.dataset.plays).join(), sounds: hands() };
    p.seek(0); p.play(); let left = 0, right = 0;
    for (let i = 0; i < 25; i++) { await wait(80);
      left = Math.max(left, document.querySelectorAll('.key[data-hand=left]').length);
      right = Math.max(right, document.querySelectorAll('.key[data-hand=right]').length); }
    p.pause();
    r.lit = left > 0 && right > 0;
    r.hash = location.hash;
    document.querySelector('[data-plays=left]').click(); await wait(100);
    r.none = hands();
    document.querySelector('[data-plays=right]').click(); document.querySelector('[data-plays=left]').click(); await wait(100);
    r.both = hands();
    document.querySelector('#sound').click(); await wait(100);
    r.speakerOff = hands(); r.still = [...document.querySelectorAll('.who')].map(w => w.textContent).join() === 'app,app' && /mute=on/.test(location.hash);
    document.querySelector('#sound').click(); await wait(100);
    r.speakerOn = hands();
    location.hash = '#/play/twinkle-twinkle'; await wait(700);
    r.oneHand = [...document.querySelectorAll('[data-plays]')].filter(b => !b.hidden).map(b => b.dataset.plays).join();
    location.hash = '#/'; await wait(300);
    return r;`);
  practice.on === 'left' && practice.sounds === 'left' && practice.lit && /plays=left/.test(practice.hash) && practice.none === 'none' && practice.both === 'left,right' && practice.speakerOff === 'none' && practice.still && practice.speakerOn === 'left,right' && practice.oneHand === 'right'
    ? ok(`the hands the app plays: the left alone sounds the left (she plays the right), both lit on the keys; in the address; neither, then both; the speaker silences both, still the app's, and brings both back; a song for the right hand shows that hand only`)
    : fail(`the hands the app plays went wrong: ${JSON.stringify(practice)}`);
  checkErrors('one hand');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Search: a word finds its songs (ignoring accents), Persian too; nothing
  // found says so; cleared, every song is back.
  const found = await b.js(`
    location.hash = '#/'; await new Promise(r => setTimeout(r, 300));
    const s = document.querySelector('#search'), n = () => document.querySelectorAll('#songs .song').length;
    const all = n();
    const typed = async q => { s.value = q; s.dispatchEvent(new Event('input')); return [...document.querySelectorAll('#songs .song .t')].map(t => t.textContent); };
    const r = { all, frere: await typed('frere'), gol: await typed('gol gandom'), fa: await typed('گندم'), none: (await typed('zzzz')).length, said: !document.querySelector('#no-songs').hidden };
    await typed('');
    r.back = n();
    return r;`);
  found.frere.includes('Frère Jacques') && found.gol.includes('Gol-e Gandom') && found.fa.includes('Gol-e Gandom') && found.none === 0 && found.said && found.back === found.all
    ? ok(`search: "frere" finds ${found.frere.join(', ')}; "gol gandom" and "گندم" find Gol-e Gandom; nothing found says so; cleared, all ${found.all} are back`)
    : fail(`search went wrong: ${JSON.stringify(found)}`);
  checkErrors('search');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The sound, chosen under a song's title: the same choice as in Settings,
  // with no sound of its own; in the song playing too, and kept for the next song.
  // (What sounds is told by what a note's made of, not by what the menu says.)
  {
    const got = await b.js(`const wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), r = {}, p = window.__hannah.player, menu = $('#song-sound');
      const made = {}, C = BaseAudioContext.prototype;
      for (const k of ['createOscillator', 'createBufferSource', 'createBiquadFilter', 'createGain']) { const was = C[k]; C[k] = function (...a) { made[k] = (made[k] || 0) + 1; return was.apply(this, a); }; }
      const sound = await import(performance.getEntriesByType('resource').map(e => e.name).find(u => /js\\/sound\\.js/.test(u)));
      const clear = () => { for (const k in made) delete made[k]; }, note = () => { clear(); sound.playNote(60, 0, 0.1)?.(); return JSON.stringify(made); };
      const state = () => [menu.value, $('[data-instrument].on').dataset.instrument, JSON.parse(localStorage.getItem('hannah.instrument'))].join();
      const pick = v => { menu.value = v; menu.dispatchEvent(new Event('change')); };
      location.hash = '#/play/hot-cross-buns?view=falling'; await wait(500);
      r.pictures = [...document.querySelectorAll('[data-instrument], .sounds option')].filter(x => x.querySelector('svg.picture')).length;
      r.all = [...menu.options].map(o => o.value).join() === [...document.querySelectorAll('[data-instrument]')].map(x => x.dataset.instrument).join() && menu.options.length;
      sound.unlock(); const piano = note();
      $('#song-about').click(); clear(); pick('organ'); r.silent = !made.createOscillator && !made.createBufferSource; r.organ = state(); r.open = !$('#song-info').hidden;
      const organ = note(); r.heard = organ !== piano;
      await p.play(); await wait(200); pick('tar'); const tar = note(); r.playing = [p.playing, tar !== organ && tar !== piano].join(); p.pause();
      location.hash = '#/'; await wait(150); location.hash = '#/play/silent-night'; await wait(400); r.next = [state(), note() === tar].join();
      location.hash = '#/piano'; await wait(300); const title = $('#piano-sound');
      r.title = [title.selectedOptions[0].text, $('.piano-sound .picture') && $('.piano-sound .sound-picture').dataset.of].join();
      title.value = 'santur'; title.dispatchEvent(new Event('change')); const santur = note();
      r.piano = [state(), $('.piano-sound .sound-picture').dataset.of, santur !== tar && santur !== piano, title.getBoundingClientRect().width > 60].join();
      // (At the end of each game's bar: its picture and name, all of it on the screen; a round paused as it's opened.)
      r.games = [];
      for (const [id, v, play] of [['space', 'harp', '#space-play'], ['copy', 'box', '#copy-play'], ['walk', 'organ', '#walk-play'], ['burglar', 'santur', '#burglar-play']]) {
        location.hash = '#/' + id; await wait(300);
        const own = $('#' + id + ' .sounds'), was = own.value, bar = $('#' + id + ' .bar').getBoundingClientRect(), at = own.getBoundingClientRect();
        if (at.width < 60 || at.right > bar.right || at.left < $('#' + id + ' .title').getBoundingClientRect().right) r.games.push(id + ' has no room for it');
        if (play) {
          $(play).click(); await wait(100); const on = $('#' + id + '-card').hidden;
          own.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(50);
          if (!on || $('#' + id + '-card').hidden) r.games.push(id + ' not paused');
        }
        own.value = v; own.dispatchEvent(new Event('change'));
        if (state() !== [v, v, v].join() || $('#' + id + ' .sound-picture').dataset.of !== v || was === v) r.games.push(id + ': ' + state());
      }
      r.games = r.games.join('; '); localStorage.removeItem('hannah.burglarDay');
      $('[data-instrument=piano]').click(); r.settings = [state(), note() === piano].join();
      localStorage.removeItem('hannah.instrument');
      return r;`);
    const want = { pictures: 112, all: 16, silent: true, organ: 'organ,organ,organ', open: true, heard: true, playing: 'true,true', next: 'tar,tar,tar,true', title: 'Tar,tar', piano: 'santur,santur,santur,santur,true,true', games: '', settings: 'piano,piano,piano,true' };
    const off = Object.keys(want).filter(k => got[k] !== want[k]);
    off.length ? fail(`the sound, under a song's title: ${off.map(k => `${k}: ${JSON.stringify(got[k])}`).join('; ')}`) : ok("the sound, chosen under a song's title: the sixteen, each with its picture, silent as it's chosen, heard at the next note, kept, and the same choice as in Settings, and in the piano's bar and the games'");
    checkErrors("the sound, under a song's title");
  }
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The cats' mouths, on the Cats sound: open as a song's note sounds, shut
  // when it's paused; a key's, after its M, till it's let go; none for a hand
  // that's silent, or on another sound.  And the pictures play what's heard.
  {
    const got = await b.js(`const wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), r = {}, p = window.__hannah.player;
      const mouths = () => [...document.querySelectorAll('#catlayer .cat:not(.leaving)')].map(c => { const m = c.querySelector('.meow'); return m ? new DOMMatrix(getComputedStyle(m).transform).d : -1; });
      const choose = v => $('[data-instrument=' + v + ']').click();
      location.hash = '#/settings'; await wait(100);
      const still = [];
      for (const x of document.querySelectorAll('[data-instrument]')) { x.click(); if (!x.querySelector('.picture').getAnimations({ subtree: true }).length) still.push(x.dataset.instrument); }
      r.still = still.join();
      choose('cats'); location.hash = '#/play/silent-night?view=falling&cats=on'; await wait(500);
      r.beside = $('.song-sound .sound-picture').dataset.of;
      p.seek(0); await p.play(); while (p.beat < 0.6) await wait(20);
      const on = mouths(); r.song = on.length > 0 && on.every(d => d > 0.4);
      $('#playpause').click(); await wait(400); const off = mouths(); r.paused = off.length > 0 && off.every(d => d === 0);
      const mouth = () => { const m = document.querySelector('#catlayer .cat:last-child .meow'); return m ? new DOMMatrix(getComputedStyle(m).transform).d : -1; };
      p.seek(0); await wait(100);
      $('#keyboard .key[data-midi="76"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 7 }));
      await wait(50); const hum = mouth(); await wait(900); const held = mouth();
      window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7 }));
      await wait(300); r.key = [hum === 0, held === 1, mouth() <= 0.2 || !$('#catlayer .cat:not(.leaving)')].join();
      $('#sound').click(); p.seek(0); await wait(400); await p.play(); while (p.beat < 0.6) await wait(20); r.silent = mouths().length > 0 && mouths().every(d => d <= 0); $('#playpause').click(); $('#sound').click();
      choose('piano'); p.seek(0); await wait(400); await p.play(); while (p.beat < 0.6) await wait(20); r.piano = mouths().length > 0 && mouths().every(d => d <= 0); $('#playpause').click();
      localStorage.removeItem('hannah.instrument');
      return r;`);
    const want = { still: '', beside: 'cats', song: true, paused: true, key: 'true,true,true', silent: true, piano: true };
    const off = Object.keys(want).filter(k => got[k] !== want[k]);
    off.length ? fail(`the cats' mouths: ${off.map(k => `${k}: ${JSON.stringify(got[k])}`).join('; ')}`) : ok("the cats' mouths, on their sound: open with the note, shut when paused, none when silent; every instrument's picture plays");
    checkErrors("the cats' mouths");
  }
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The sounds: each chosen in Settings is kept, plays a few notes, and
  // plays on the piano's keys, held and let go, with nothing left sounding.
  {
    const got = await b.js(`const wait = ms => new Promise(r => setTimeout(r, ms)), r = {}, { INSTRUMENTS, RECIPES, LEVELS } = await import('./js/instruments.js');
      const made = [], C = AudioContext.prototype, was = C.createOscillator;
      C.createOscillator = function () { const o = was.call(this); made.push(o); o.addEventListener('ended', () => { o.over = true; }); return o; };
      location.hash = '#/settings'; await wait(200);
      const buttons = [...document.querySelectorAll('[data-instrument]')];
      r.all = buttons.map(x => x.dataset.instrument).sort().join() === [...INSTRUMENTS].sort().join();
      r.known = INSTRUMENTS.every(n => n === 'piano' || (LEVELS[n]?.length === 22 && LEVELS[n].every(Number.isFinite) && (n === 'cats' || RECIPES[n])));
      r.wrong = [];
      for (const x of buttons) {
        const n = x.dataset.instrument, before = made.length;
        location.hash = '#/settings'; await wait(60); x.click();
        const sampled = made.length - before;
        if (!x.classList.contains('on') || document.querySelectorAll('[data-instrument].on').length !== 1 || JSON.parse(localStorage.getItem('hannah.instrument')) !== n || sampled < 4) r.wrong.push(n + ' chosen');
        location.hash = '#/piano'; await wait(120);
        const { holdNote, playNote, audioContext } = await import('./js/sound.js'), at = made.length;
        for (const [m, v] of [[31, 0.2], [60, 0.8], [96, 1.1]]) { const stop = holdNote(m, v); await wait(25); stop(); }
        playNote(60, audioContext().currentTime + 1, 1)();   // (stopped before it's begun)
        r[n] = made.length - at;
      }
      // (A bowl rings on for some four seconds.)
      buttons[0].click(); for (let i = 0; i < 60 && made.some(o => !o.over); i++) await wait(100);
      r.left = made.filter(o => !o.over).length;
      C.createOscillator = was; localStorage.removeItem('hannah.instrument');
      return r;`);
    got.all && got.known && !got.wrong.length && !got.left ? ok('the sounds: each chosen, kept, heard, and nothing left sounding') : fail(`the sounds: ${JSON.stringify(got)}`);
    checkErrors('the sounds');
  }
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Settings: the fingers, and each way of naming the notes, both at once
  // on a lit key (the name above the finger) and on the sheet music.
  await b.js(`location.hash = '#/settings'; return true;`);
  await sleep(200);
  const lit = async (fingers, names) => b.js(`
      document.querySelector('[data-fingers=${fingers}]').click();
      document.querySelector('[data-names=${names}]').click();
      location.hash = '#/play/${SONGS[0].id}';
      await new Promise(r => setTimeout(r, 300));
      const p = window.__hannah.player;
      p.seek(0); await p.play(); await new Promise(r => setTimeout(r, 200)); p.pause();
      p.seek(0); await p.play(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const keys = [...document.querySelectorAll('#keyboard .key[data-hand]')].map(k => [k.querySelector('.name').textContent, k.querySelector('.finger').textContent]);
      const order = [...document.querySelectorAll('#keyboard .key[data-hand]')].every(k => !k.querySelector('.name').textContent || !k.querySelector('.finger').textContent || k.querySelector('.name').getBoundingClientRect().bottom <= k.querySelector('.finger').getBoundingClientRect().top + 1);
      p.pause();
      document.querySelector('[data-view=sheet]').click();
      await new Promise(r => setTimeout(r, 200));
      const sheet = { names: [...document.querySelectorAll('.score .finger.name')].slice(0, 3).map(t => t.textContent), fingers: document.querySelectorAll('.score .finger:not(.name)').length };
      document.querySelector('[data-view=falling]').click();
      location.hash = '#/settings';
      await new Promise(r => setTimeout(r, 200));
      return { keys, order, sheet };`);
  for (const [names, want] of [['letters', /^[A-G][♯♭]*$/], ['solfege', /^(Do|Ré|Mi|Fa|Sol|La|Si)[♯♭]*$/], ['persian', /^(دو|ر|می|فا|سل|لا|سی)[♯♭]*$/]]) {
    const got = await lit(true, names);
    got.keys.length && got.keys.every(([n, f]) => want.test(n) && /^[1-5]$/.test(f)) && got.order && got.sheet.names.length && got.sheet.names.every(n => want.test(n)) && got.sheet.fingers > 0
      ? ok(`fingers and ${names}: the lit keys say ${got.keys.map(([n, f]) => `${n} over ${f}`).join(', ')}; the sheet music ${got.sheet.names.join(' ')} with its fingers`)
      : fail(`fingers and ${names}: ${JSON.stringify(got)}`);
    checkErrors(`fingers and ${names}`);
  }
  const none = await lit(false, 'none');
  none.keys.length && none.keys.every(([n, f]) => !n && !f) && !none.sheet.names.length && !none.sheet.fingers
    ? ok('no fingers and no names: the lit keys and the sheet music plain') : fail(`no fingers, no names: ${JSON.stringify(none)}`);
  const fingersOnly = await lit(true, 'none');
  fingersOnly.keys.every(([n, f]) => !n && /^[1-5]$/.test(f)) && fingersOnly.sheet.fingers > 0 && !fingersOnly.sheet.names.length
    ? ok(`fingers alone: ${fingersOnly.keys.map(([, f]) => f).join(', ')}`) : fail(`fingers alone: ${JSON.stringify(fingersOnly)}`);
  checkErrors('fingers alone');
  // The names written on the keyboard: the Cs' alone, or every white key's, small or big.
  const written = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const r = {};
    for (const names of ['none', 'persian']) for (const w of ['small', 'big', 'cs']) {
      document.querySelector('[data-names=' + names + ']').click();
      document.querySelector('[data-written=' + w + ']').click();
      location.hash = '#/piano'; await wait(700);
      const ls = [...document.querySelectorAll('#piano-keyboard .octave')].filter(l => l.textContent);
      r[names + ' ' + w] = ls.slice(0, 7).sort((a, b) => a.parentNode.dataset.midi - b.parentNode.dataset.midi).map(l => l.textContent).join(' ') + (ls.length > 7 ? '…' : '')
        + ' ' + parseFloat(getComputedStyle(ls[1]).fontSize) + (ls.every(l => l.scrollWidth <= l.parentNode.clientWidth) ? '' : ' (too wide)');
      location.hash = '#/settings'; await wait(200);
    }
    document.querySelector('[data-names=none]').click();
    return r;`);
  JSON.stringify(written) === JSON.stringify({ 'none small': 'C3 D E F G A B… 11', 'none big': 'C3 D E F G A B… 28', 'none cs': 'C3 C4 C5 11', 'persian small': 'دو۳ ر می فا سل لا سی… 12', 'persian big': 'دو۳ ر می فا سل لا سی… 28', 'persian cs': 'دو۳ دو۴ دو۵ 12' })
    ? ok("the names written on the keyboard: the Cs', or all, small or big") : fail('the names written on the keyboard: ' + JSON.stringify(written));
  checkErrors('names on the keyboard');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // A phone held upright, a wide song: a hint to turn it, twice at most; none for a narrow one, or held sideways.
  const size = (width, height) => b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
  const hint = id => b.js(`
    document.querySelector('#toast').hidden = true; document.querySelector('#toast').textContent = '';
    location.hash = '#/'; await new Promise(r => setTimeout(r, 200));
    location.hash = '#/play/${id}'; await new Promise(r => setTimeout(r, 1200));
    return /sideways/.test(document.querySelector('#toast').textContent) && !document.querySelector('#toast').hidden;`);
  await b.js(`localStorage.removeItem('hannah.turnHints')`);
  await size(844, 390);
  const got = [await hint('fur-elise')];
  await size(390, 844);
  for (const id of ['twinkle-twinkle', 'fur-elise', 'maple-leaf-rag', 'fur-elise']) got.push(await hint(id));
  await size(1180, 820);
  got.join() === 'false,false,true,true,false' ? ok('a phone upright, its keys slivers: a hint to turn it, twice') : fail(`the hint to turn the phone: ${got.join()}`);
  checkErrors('the hint to turn the phone');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // The piano: the notes of a chord named together, each over its key, none
  // over another or off the screen; one let go, its name goes, a moment later.
  const got = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/piano'; await wait(900);
    const kb = document.querySelector('#piano-keyboard'), box = m => kb.querySelector('.key[data-midi="' + m + '"]').getBoundingClientRect();
    const down = [60, 61, 63, 64, 67];
    let one = 0;
    for (const [i, m] of down.entries()) { if (i === 1) one = getComputedStyle(document.querySelector('#piano-note')).fontSize; const r = box(m); kb.querySelector('.key[data-midi="' + m + '"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + r.width / 2, clientY: r.bottom - 8, pointerId: 20 + i })); }
    await wait(500);
    const spans = () => [...document.querySelectorAll('#piano-note span')], r = {}, at = spans().map(s => s.getBoundingClientRect());
    r.steady = getComputedStyle(document.querySelector('#piano-note')).fontSize === one;
    r.all = spans().map(s => s.dataset.midi).join() === down.join();
    r.over = at.every((a, i) => { const k = box(down[i]); return Math.abs(a.x + a.width / 2 - k.x - k.width / 2) < 3 && a.bottom <= k.top + 1; });
    r.apart = at.every((a, i) => a.left >= 0 && a.right <= innerWidth && at.every((c, j) => i === j || a.right <= c.left || c.right <= a.left || a.bottom <= c.top + 1 || c.bottom <= a.top + 1));
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 20 })); await wait(80);
    r.stays = spans().length === 5; await wait(350);
    const top = m => Math.round(document.querySelector('#piano-note [data-midi="' + m + '"]').getBoundingClientRect().bottom), black = top(61);
    r.goes = spans().map(s => s.dataset.midi).join() === down.slice(1).join();
    for (let i = 1; i < 5; i++) window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 20 + i }));
    await wait(400); r.read = spans().length === 4;
    // (A black key alone: in the same place as with white ones.)
    { const q = box(61); kb.querySelector('.key[data-midi="61"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: q.x + q.width / 2, clientY: q.bottom - 8, pointerId: 30 })); }
    await wait(500); r.alone = spans().length === 1 && top(61) === black;
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 30 }));
    location.hash = '#/'; await wait(300);
    return r;`);
  Object.values(got).every(Boolean) ? ok("the piano names a chord's notes, each over its key") : fail('naming a chord went wrong: ' + JSON.stringify(got));
  checkErrors('naming a chord');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // The piano on a phone held sideways: its keys half the screen, down
  // to its bottom; the recorder in the bar, on one line, clear of the map.
  const got = [];
  for (const [width, height] of [[952, 427], [952, 340], [667, 375]]) {
    await b.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    got.push(await b.js(`
      location.hash = '#/'; await new Promise(r => setTimeout(r, 200)); location.hash = '#/piano'; await new Promise(r => setTimeout(r, 900));
      const q = s => document.querySelector(s).getBoundingClientRect(), k = q('.piano-keys'), t = q('.take'), what = q('.take-info');
      return Math.abs(k.height - innerHeight / 2 - 15) < 1 && Math.abs(k.bottom - innerHeight) < 1 && t.bottom <= q('#piano .bar').bottom && t.right <= q('#octave-map').left && what.height < 24;`));
  }
  await b.send('Emulation.setDeviceMetricsOverride', { width: 1180, height: 820, deviceScaleFactor: 1, mobile: true });
  await b.js(`location.hash = '#/'; await new Promise(r => setTimeout(r, 300));`);
  // (The page's height isn't from dvh, too tall on Android just updated: css/app.css.)
  got.push(await b.js(`return ![...document.styleSheets].some(s => { try { return [...s.cssRules].some(r => r.selectorText === 'main' && /dvh/.test(r.cssText)); } catch { return false; } });`));
  got.every(Boolean) ? ok('the piano on a phone held sideways: the keys half the screen, the recorder in the bar') : fail('the piano on a phone held sideways went wrong: ' + got.join());
  checkErrors('the piano on a phone held sideways');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // Updating itself: a newer build found is loaded, though not in the
  // middle of a song; "Updated", seen, the first time a build is, and
  // not on a first visit.
  const said = () => b.js(`await new Promise(r => setTimeout(r, 900));
    const t = document.querySelector('#toast'), r = t.getBoundingClientRect();
    return !t.hidden && t.textContent === 'Updated' && r.width > 0 && r.top > 0 && r.bottom <= innerHeight;`);
  const load = async before => { await b.js(before); await b.send('Page.reload'); await sleep(500); };
  const got = {};
  await load(`localStorage.clear();`); got.first = !await said();
  await load(''); got.same = !await said();
  await load(`localStorage.setItem('hannah.built', '"2026-01-01 00:00Z"'); location.hash = '#/';`); got.home = await said();
  await load(`localStorage.setItem('hannah.built', '"2026-01-01 00:00Z"'); location.hash = '#/settings';`); got.settings = await said();
  // (An older one's kept nothing of it.)
  await load(`localStorage.removeItem('hannah.built'); localStorage.setItem('hannah.cats', 'true');`); got.old = await said();
  const newer = `window.__old = true; const real = window.fetch; window.fetch = (u, o) => u === 'index.html' ? Promise.resolve(new Response('<meta name="hannah-built" content="2099-01-01 00:00Z">')) : real(u, o);`;
  await load(`location.hash = '#/';`); await b.js(newer); await sleep(2600); got.loaded = await b.js('return !window.__old;');
  await load(`location.hash = '#/play/hot-cross-buns';`);
  await b.js(newer + `const p = window.__hannah.player; p.seek(4);`); await sleep(2600); got.midsong = await b.js('return !!window.__old;');
  await b.js(`location.hash = '#/';`); await sleep(1200); got.after = await b.js('return !window.__old;');
  // A game's round left waiting holds it off, but not for ever.
  await load(`location.hash = '#/space';`);
  await b.js(`document.querySelector('#space-play').click();` + newer); await sleep(2600); got.midround = await b.js('return !!window.__old;');
  await b.js(`location.hash = '#/';`); await sleep(1200); got.waiting = await b.js('return !!window.__old;');
  await b.js(`const now = Date.now; Date.now = () => now() + 31 * 60000; location.hash = '#/settings';`); await sleep(1200); got.forgotten = await b.js('return !window.__old;');
  Object.values(got).every(Boolean) ? ok('it updates itself, at a quiet moment, and says so') : fail('updating itself went wrong: ' + JSON.stringify(got));
  checkErrors('updating itself');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // The sheet music says the song's own tempo, whatever it's played at;
  // tapped, it's played at it.
  await b.go('#/play/fur-elise?view=sheet&tempo=40'); await sleep(500);
  const tempo = await b.js(`const { player, song } = window.__hannah, t = document.querySelector('.score-tempo');
    const own = player.song.tempo, said = t.textContent, slow = Math.round(player.bpm), mid = document.querySelector('#tempo .mid')?.textContent; t.click(); await new Promise(r => setTimeout(r, 300));
    return { own, said, slow, mid, after: Math.round(player.bpm), still: t.isConnected ? t.textContent : document.querySelector('.score-tempo').textContent };`);
  tempo.said.endsWith('= ' + tempo.own) && tempo.slow === 40 && tempo.mid === '40' && tempo.after === tempo.own && tempo.still === tempo.said ? ok('the sheet music says the song’s own tempo; tapped, it plays at it') : fail('the sheet music’s tempo: ' + JSON.stringify(tempo));
  checkErrors('the sheet music’s tempo');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // The sheet music's line: on each note just as it's played, and never
  // going back, nor changing speed at once, though the notes are unevenly
  // spaced (Für Elise's are).
  await b.go('#/play/fur-elise?view=sheet'); await sleep(500);
  const line = await b.js(`
    const { sheet, player } = window.__hannah, c = document.querySelector('.score-box .cursor'); player.pause();
    const at = t => { sheet.update(t); return new DOMMatrix(c.style.transform).e + 1; };
    let off = 0, back = 0, jerk = 0;
    for (const s of sheet.systems) {
      const a = s.anchors;
      for (const p of a.slice(0, -1)) off = Math.max(off, Math.abs(at(p.t + 1e-7) - p.x));
      let x = at(a[0].t + 1e-7), v = null;
      for (let t = a[0].t + .005; t < a.at(-1).t - 1e-6; t += .005) {
        const y = at(t), w = (y - x) / .005;
        back = Math.max(back, x - y); if (v !== null) jerk = Math.max(jerk, Math.abs(w - v)); x = y; v = w;
      }
    }
    return { lines: sheet.systems.length, off, back, jerk };`);
  line.lines > 3 && line.off < .1 && line.back <= 0 && line.jerk < 200 ? ok('the sheet music’s line runs smoothly, and is on each note as it’s played') : fail('the sheet music’s line: ' + JSON.stringify(line));
  checkErrors('the sheet music’s line');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // The hands' fingers, tapped: as the song waits, the lit one strikes its
  // key and the song goes on; an unlit one does nothing; paused, it only sounds.
  const fingers = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms)), r = {};
    location.hash = '#/play/fur-elise?wait=on&plays=none&view=falling&fingers=on&cats=on&tempo=60'; await wait(700);
    const p = window.__hannah.player, tap = async d => { for (const type of ['pointerdown', 'pointerup']) { d.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, isPrimary: true })); await wait(30); } };
    const lit = () => document.querySelector('#hands .digit.on'), gate = () => p.gate;
    p.seek(0); await p.play(); await wait(200);
    r.first = lit().dataset.f === String(p.gates[0].notes[0].finger);
    await tap(document.querySelector('#hands .hand[data-hand=left] .digit:not(.on)')); r.unlit = gate();
    for (let i = 0; i < 4; i++) { for (let k = 0; k < 40 && !p.pending(); k++) await wait(30); await tap(lit()); }
    r.four = gate(); r.up = !document.querySelector('#keyboard .key.wrong');
    for (let k = 0; k < 40 && !p.pending(); k++) await wait(30);
    p.pause(); const at = gate(); await tap(lit()); r.paused = gate() - at;
    location.hash = '#/'; await wait(200); return r;`);
  JSON.stringify(fingers) === JSON.stringify({ first: true, unlit: 0, four: 4, up: true, paused: 0 }) ? ok('the finger the song waits for, tapped on the hands, strikes its key, and it goes on') : fail('fingers tapped: ' + JSON.stringify(fingers));
  checkErrors('fingers tapped');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // Petals: a note of hers struck as the song waits, its finger's flowers
  // up from its key, then gone; not for a wrong key, nor with the cats off.
  const petals = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms)), r = {}, n = () => document.querySelectorAll('.petals i').length;
    for (const cats of ['on', 'off']) {
      location.hash = '#/play/fur-elise?wait=on&plays=none&view=falling&cats=' + cats; await wait(700);
      const p = window.__hannah.player; p.seek(0); await p.play(); await wait(150);
      const hers = [...p.pending()][0], key = m => document.querySelector('#keyboard [data-midi="' + m + '"]');
      const tap = async m => { for (const type of ['pointerdown', 'pointerup']) key(m).dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, isPrimary: true })); };
      tap(hers - 12); const wrong = n(); tap(hers); r[cats] = wrong + ' ' + n();
      if (cats === 'on') { const k = key(hers).getBoundingClientRect(), at = document.querySelector('.petals').getBoundingClientRect(); r.over = Math.abs(at.left - k.left - k.width / 2) < 2; await wait(800); r.gone = !n(); }
      p.pause(); location.hash = '#/'; await wait(300);
    }
    return r;`);
  petals.on === '0 4' && petals.off === '0 0' && petals.over && petals.gone ? ok('petals up from a key of hers, struck as the song waits; not for a wrong one, nor with the cats off') : fail('petals: ' + JSON.stringify(petals));
  checkErrors('petals');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // A MIDI keyboard (a pretend one, its ports named as Chrome names a real
  // one's on Linux): connected in Settings, its keys play the song and the
  // piano; its buttons work the recorder, and never sound; Linux's own port
  // is left alone.
  const midi = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const $ = q => document.querySelector(q), say = () => $('#midi-say').textContent;
    const port = (id, name) => ({ id, name, state: 'connected' });
    const keys = port('k', 'Keystation 61 MK3(USB MIDI)'), buttons = port('b', 'Keystation 61 MK3(Transport)'), through = port('t', 'Midi Through Port-0');
    const access = { inputs: new Map([['t', through], ['k', keys], ['b', buttons]]) };
    const r = {};
    location.hash = '#/settings'; await wait(200);
    navigator.requestMIDIAccess = () => Promise.reject(new Error('no'));
    $('#midi-connect').click(); await wait(50);
    r.refused = /didn't allow/.test(say()) && !$('#midi-connect').hidden;
    navigator.requestMIDIAccess = async () => access;
    $('#midi-connect').click(); await wait(50);
    r.named = say() === 'Connected: Keystation 61 MK3. Play a key!' && $('#midi-connect').hidden;
    const { midiName } = await import('./js/midi.js');
    r.names = ['Keystation 61 MK3:Keystation 61 MK3 MIDI 1 20:0', 'Keystation 61 MK3:Keystation 61 MK3(Transport) 20:1', 'Keystation 61 MK3', 'MIDIIN2 (Keystation 61 MK3)',
      'Keystation 61 MK3 USB MIDI', 'Keystation 61 MK3 Transport'].every(name => midiName({ name }) === 'Keystation 61 MK3') && midiName({ name: 'Digital Piano' }) === 'Digital Piano';
    r.others = !through.onmidimessage;
    const send = (...d) => keys.onmidimessage({ data: new Uint8Array(d) });
    const on = (m, v = 80) => send(0x90, m, v), off = m => send(0x80, m, 0), lit = m => !!$('#piano-keyboard [data-midi="' + m + '"]')?.classList.contains('pressed');
    location.hash = '#/piano'; await wait(700);
    on(60); r.lit = lit(60); send(0x90, 60, 0); r.let = !lit(60);
    // (Its tab hidden: nothing; what was held is let go all the same.)
    on(60); Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
    on(62); off(60); r.hidden = !lit(62) && !lit(60); off(62); delete document.hidden;
    // (The pedal: it rings on till it's up.)
    send(0xb0, 64, 127); on(62); off(62); r.pedal = lit(62); on(62); off(62); send(0xb0, 64, 0); r.up = !lit(62);
    // (Its volume slider, and its two wheels, each only its own.)
    const { volume } = await import('./js/sound.js'), loud = [volume()];
    for (const [cc, v] of [[7, 0], [1, 90], [7, 64], [7, 127], [7, 0]]) { send(0xb0, cc, v); loud.push(+volume().toFixed(1)); }
    r.volume = loud.join() === '1,0,0,0.5,1,0';
    const { turned } = await import('./js/sound.js'), turns = [], now = () => turns.push(turned.bend.toFixed(1) + '/' + turned.wobble.toFixed(1));
    now(); on(60); send(0xe0, 0, 0); now(); send(0xe0, 127, 127); now(); send(0xe0, 0, 64); now(); send(0xb0, 1, 127); now(); off(60); send(0xe0, 0, 96); now();
    r.wheels = turns.join() === '0.0/0.7,-1.0/0.7,1.0/0.7,0.0/0.7,0.0/1.0,0.5/1.0';
    // (A key beyond those on screen: the keys widen to it, the held one still down.)
    // (Its cat too, the same one, on its key where it is now, its new size.)
    on(60); const cat = $('#piano-catlayer .cat:not(.leaving)'); on(36);
    { const c = cat?.getBoundingClientRect(), k = $('#piano-keyboard [data-midi="60"]').getBoundingClientRect();
      r.cats = !!cat?.isConnected && document.querySelectorAll('#piano-catlayer .cat:not(.leaving)').length === 2 && Math.abs(c.x + c.width / 2 - k.x - k.width / 2) < 2 && c.width <= k.width; }
    r.wide = lit(36) && lit(60) && !!$('#piano-keyboard [data-midi="72"]'); off(60); off(36); r.none = !$('#piano-keyboard .pressed');
    // (Recorded.)
    $('#rec').click(); await wait(100); on(64); await wait(60); off(64); $('#rec').click(); await wait(100);
    r.kept = JSON.parse(localStorage.getItem('hannah.book') || '[]').some(t => t.notes.length === 1 && t.notes[0].m === 64);
    // (Its buttons, a press and its release: Record, a note, Stop, and it's kept; Play, and
    // again to pause; Stop, back to the start; Record twice with nothing played keeps nothing.)
    const book = () => JSON.parse(localStorage.getItem('hannah.book') || '[]'), is = () => $('#take').dataset.state;
    const push = async n => { buttons.onmidimessage({ data: new Uint8Array([0x90, n, 127]) }); buttons.onmidimessage({ data: new Uint8Array([0x90, n, 0]) }); await wait(60); };
    const [STOP, PLAY, REC] = [93, 94, 95], had = book().length, did = [];
    for (const n of [STOP, PLAY, REC, 91, 60]) { await push(n); did.push(is()); if (n === PLAY || n === REC) await push(STOP); }
    r.buttons = did.join(' ') === 'ready playing recording ready ready' && book().length === had;
    await push(REC); on(65); await wait(400); off(65); await push(STOP);
    r.taken = is() === 'ready' && book().length === had + 1 && book()[0].notes.length === 1 && book()[0].notes[0].m === 65;
    await push(PLAY); const a = is(); await push(PLAY); const c = is(); await push(PLAY); const d = is(); await push(STOP);
    r.played = [a, c, d, is()].join(' ') === 'playing paused playing ready';
    await push(REC); await push(REC); r.empty = is() === 'ready' && book().length === had + 1;
    r.silent = !$('#piano-keyboard .pressed');
    // (Wait for me: a wrong key and it waits on; the right one and it goes on.)
    location.hash = '#/play/hot-cross-buns'; await wait(600);
    const p = window.__hannah.player;
    if (!window.__hannah.settings.mute) $('#sound').click();
    if (!window.__hannah.settings.wait) $('#wait').click();
    await push(REC); await push(PLAY); r.elsewhere = is() === 'ready' && !p.playing;
    p.seek(0); await p.play(); await wait(200);
    const first = [...p.pending() || []][0];
    on(first + 1); off(first + 1); r.wrong = p.pending()?.has(first);
    on(first); r.right = !p.pending()?.has(first) || p.beat > 0; off(first);
    p.pause(); $('#wait').click(); $('#sound').click();
    // (Unplugged with a key down: let go.)
    location.hash = '#/piano'; await wait(700);
    on(60); keys.state = buttons.state = 'disconnected'; access.onstatechange(); r.gone = !lit(60); r.loudAgain = volume() === 1 && !turned.bend && !turned.wobble;
    location.hash = '#/settings'; await wait(100); r.lost = /None found/.test(say());
    return r;`);
  Object.values(midi).every(Boolean) ? ok('a MIDI keyboard: connected, its keys, pedal, volume slider, wheels and recording, its buttons working the recorder, the song waiting for it, unplugged') : fail('a MIDI keyboard went wrong: ' + JSON.stringify(midi));
  checkErrors('a MIDI keyboard');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // The volume, and the speakers: named once the microphone's allowed, one
  // chosen, unplugged (the computer's own, then), and back.
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const $ = q => document.querySelector(q), kept = k => JSON.parse(localStorage.getItem('hannah.' + k)), r = {};
    const { unlock } = await import('./js/sound.js');
    location.hash = '#/settings'; await wait(200);
    const ctx = unlock(), gains = [], was = AudioParam.prototype.setTargetAtTime;
    r.loud = $('#volume').value === '0.85';
    AudioParam.prototype.setTargetAtTime = function (v, ...a) { gains.push(v); return was.call(this, v, ...a); };
    $('#volume').value = 0.5; $('#volume').dispatchEvent(new Event('input'));
    AudioParam.prototype.setTargetAtTime = was;
    r.volume = gains.join() === '0.125' && kept('volume') === 0.5;
    const md = navigator.mediaDevices, out = (deviceId, label) => ({ kind: 'audiooutput', deviceId, label });
    let allowed = false, open = 0, sink = '', plugged = [out('default', 'Default - Speakers'), out('a', 'Speakers'), out('b', 'Headphones (0d8c:0014)')];
    Object.defineProperty(ctx, 'sinkId', { get: () => sink });
    ctx.setSinkId = async id => { sink = id; };
    md.enumerateDevices = async () => allowed ? plugged : [out('', '')];
    const list = () => $('#speaker-list').hidden ? null : [...document.querySelectorAll('#speaker-list button')].map(x => x.firstChild.textContent + (x.classList.contains('on') ? '*' : '')).join();
    const say = () => $('#speakers-say').hidden ? '' : $('#speakers-say').textContent, change = async () => { md.dispatchEvent(new Event('devicechange')); await wait(50); };
    await change(); r.unnamed = list() === null && !$('#speakers-ask').hidden && /microphone is allowed/.test(say());
    md.getUserMedia = async () => { throw new DOMException('', 'NotAllowedError'); };
    $('#speakers-ask').click(); await wait(50); r.refused = list() === null && /is off for this page/.test(say());
    md.getUserMedia = async () => { allowed = true; open++; return { getTracks: () => [{ stop: () => { open--; } }] }; };
    $('#speakers-ask').click(); await wait(50); r.named = list() === 'Automatic*,Speakers,Headphones' && $('#speakers-ask').hidden && !say() && open === 0;
    document.querySelectorAll('#speaker-list button')[2].click(); await wait(50);
    r.chosen = list() === 'Automatic,Speakers,Headphones*' && sink === 'b' && kept('speakers').id === 'b';
    const all = plugged; plugged = all.slice(0, 2); await change();
    r.gone = list() === 'Automatic*,Speakers' && sink === '' && /^Headphones: not plugged in/.test(say()) && kept('speakers').id === 'b';
    plugged = all; await change(); r.back = sink === 'b' && list() === 'Automatic,Speakers,Headphones*' && !say();
    document.querySelector('#speaker-list button').click(); await wait(50); r.automatic = sink === '' && kept('speakers') === null;
    // (Listening: softer while the microphone's open, and back.)
    const quiet = ctx.createMediaStreamDestination().stream, turns = [];
    md.getUserMedia = async () => quiet;
    AudioParam.prototype.setTargetAtTime = function (v, ...a) { turns.push(+v.toFixed(5)); return was.call(this, v, ...a); };
    location.hash = '#/play/ode-to-joy'; await wait(300);
    if (!$('#listen').classList.contains('hearing')) $('#listen').click();
    await wait(300); r.softer = $('#listen').classList.contains('hearing') && turns.at(-1) === 0.04375;
    location.hash = '#/settings'; await wait(300); r.again = turns.at(-1) === 0.125;
    AudioParam.prototype.setTargetAtTime = was;
    return r;`);
  Object.values(r).every(Boolean) ? ok('the volume; the speakers: named, chosen, unplugged and back') : fail('the volume or the speakers went wrong: ' + JSON.stringify(r));
  checkErrors('the volume and the speakers');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // Just the notes on the sheet music: no names or fingers by them.
  const bare = await b.js(`
    document.querySelector('[data-sheet-labels=false]').click();
    location.hash = '#/play/${SONGS[0].id}';
    await new Promise(r => setTimeout(r, 300));
    document.querySelector('[data-view=sheet]').click();
    await new Promise(r => setTimeout(r, 200));
    const n = document.querySelectorAll('.score .finger').length;
    location.hash = '#/settings';
    await new Promise(r => setTimeout(r, 200));
    document.querySelector('[data-sheet-labels=true]').click();
    return n;`);
  bare === 0 ? ok('just the notes on the sheet music, when asked') : fail(`"just the notes": the sheet music still has ${bare} labels`);
  await b.js(`location.hash = '#/play/${SONGS[0].id}'; return true;`);
  await sleep(300);
  await b.js(`document.querySelector('[data-view=falling]').click(); return true;`);

  // Tempo, on the drum: scrolled to another number, it's the tempo once it
  // settles; tapping a number chooses it; tapping the middle one goes back
  // to the song's own.
  const tempo = await b.js(`
    const d = document.querySelector('#tempo'), p = window.__hannah.player;
    const now = () => Math.round(p.song.tempo * p.speed);
    const r = [now()];
    const h = d.firstElementChild.offsetHeight, i = [...d.children].findIndex(e => +e.dataset.bpm === now());
    d.scrollTop = (i - 3) * h;
    await new Promise(res => setTimeout(res, 600)); r.push(now());
    d.children[i + 2].click(); r.push(now());
    await new Promise(res => setTimeout(res, 600));
    d.children[i + 2].click(); r.push(now());
    return r;`);
  const [own, scrolled, tapped, back] = tempo;
  scrolled < own && tapped > own && back === own ? ok(`tempo on the drum: ${tempo.join(' → ')} (scrolled down three, tapped two up, tapped again for the song's own)`)
    : fail(`the tempo drum didn't do as it should: ${tempo.join(' → ')}`);

  // Space plays and pauses, even with a button focused (without pressing it).
  const space = await b.js(`
    const p = window.__hannah.player, beat = document.querySelector('#beat');
    p.seek(p.leadIn());
    beat.focus();
    const before = beat.classList.contains('on');
    const key = type => document.activeElement.dispatchEvent(new KeyboardEvent(type, { key: ' ', bubbles: true, cancelable: true }));
    key('keydown'); key('keyup');
    await new Promise(r => setTimeout(r, 500));
    const playing = p.playing;
    key('keydown'); key('keyup');
    await new Promise(r => setTimeout(r, 100));
    return { playing, paused: !p.playing, beatSame: beat.classList.contains('on') === before };`);
  space.playing && space.paused && space.beatSame ? ok('space plays and pauses, even with a button focused')
    : fail(`space: ${JSON.stringify(space)}`);
  checkErrors('space');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  await b.js(`location.hash = '#/play/${SONGS[0].id}'; await new Promise(r => setTimeout(r, 600)); return 1;`);

  // Tab goes nowhere.
  const tab = await b.js(`
    const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    document.querySelector('#cats').dispatchEvent(e);
    return e.defaultPrevented;`);
  tab ? ok('tab goes nowhere') : fail('tab: not stopped');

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
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  await b.js(`document.querySelector('#back').click(); return true;`);
  await sleep(200);
  (await b.js(`return !document.querySelector('#home').hidden;`)) ? ok('back to the songs') : fail('the back button');
  checkErrors('back');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Listen, in the games: a piano's note (tones, in place of the microphone)
  // is a key struck; a wrong one a miss, after a moment; nothing heard while
  // the cats sing; the microphone open in a round only.
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), h = window.__hannah, r = {};
    const until = async is => { for (let i = 0; i < 80 && !is(); i++) await wait(50); return !!is(); };
    location.hash = '#/copy'; await wait(300);
    const c = h.copy, s = h.space;
    $('#copy-ear').click(); await wait(300);
    r.waits = !h.listener?.on && $('#copy-ear').hasAttribute('data-on');
    h.copyPlay(h.tunes().find(t => t.song.id === 'ode-to-joy'));
    r.opens = await until(() => h.listener?.on) && $('#copy .ear.small').classList.contains('hearing');
    const L = h.listener, ctx = L.ctx, stream = L.stream;
    const tone = async midi => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
      g.gain.value = 0.3; g.gain.setTargetAtTime(0, ctx.currentTime, 0.6);
      o.connect(g); L.attach(g); o.start(); await wait(550); o.stop(); L.detach();
    };
    const n = c.tune.notes;
    c.manual = true;
    await tone(n[0].midi);
    r.deafToCats = c.state === 'sing' && c.misses === 0;
    for (let i = 0; i < 200 && c.state !== 'turn'; i++) c.step(0.05);
    await wait(1200);   // (the app's own notes, over)
    await tone(n[0].midi + 5);
    r.wrong = c.state === 'turn' && c.at === 0 && c.misses === 1;
    await tone(n[0].midi);
    r.right = c.at === 1 && c.misses === 1;
    L.stream = stream;
    location.hash = '#/space'; await wait(300);
    r.closed = !L.on && stream.getTracks()[0].readyState === 'ended' && $('#space-ear').hasAttribute('data-on');
    $('#space-play').click(); s.manual = true;
    r.again = await until(() => L.on);
    const other = L.stream, due = s.due;
    await tone(due.midi);
    r.caught = s.done.length === 1 && s.done[0].first;
    L.stream = other;
    $('.ear.small[data-on]:not([hidden])').click();
    r.off = !L.on && other.getTracks()[0].readyState === 'ended' && !$('#space-ear').hasAttribute('data-on');
    // Catwalk: any note a jump, judged by when it was struck; a pot not missed till it could have been told; closed paused, and left.
    location.hash = '#/walk'; await wait(300);
    const w = h.walk, to = t => { while (w.time < t - 1e-9) w.step(Math.min(0.01, t - w.time)); };
    $('#walk-ear').click(); await wait(300); r.walkWaits = !L.on;
    $('#walk-play').click(); w.manual = true; r.walkHears = await until(() => L.on && w.hears) && !$('#walk .ear.small').hidden;
    w.earLag = 0.05; const mic = L.stream, [n1, n2] = w.notes; await wait(300);
    to(n1.t + 0.15); await tone(64); r.jump = Math.abs(n1.hit) < 0.13 && w.offs.length === 0 && w.earOffs.length === 1 && w.held;
    to(n2.t + 0.45); r.patient = n2.hit === null; to(n2.t + 0.6); r.missed = Number.isNaN(n2.hit);
    L.attach(ctx.createGain()); L.stream = mic; $('#walk-pause').click(); r.walkPaused = !L.on && !w.hears && !w.held && mic.getTracks()[0].readyState === 'ended';
    $('#walk-play').click(); w.manual = true; r.walkOn = await until(() => L.on && w.hears); const last = L.stream;
    location.hash = '#/'; await wait(300); r.walkLeft = !L.on && last.getTracks()[0].readyState === 'ended' && !w.hears;
    // Cat Burglar: any note on its keys, her next; paused, closed.
    location.hash = '#/burglar'; await wait(300);
    const g = h.burglar; $('#burglar-play').click(); r.guessHears = await until(() => L.on) && !$('#burglar .ear.small').hidden; const ear = L.stream;
    await wait(300); await tone(64); await tone(67); r.guess = g.now.join() === '64,67'; await tone(48); r.guess &&= g.now.length === 2;   // (that one's not on the keys)
    L.attach(ctx.createGain()); L.stream = ear; $('#burglar-pause').click(); r.guessPaused = !L.on && ear.getTracks()[0].readyState === 'ended';
    localStorage.removeItem('hannah.gameListen'); localStorage.removeItem('hannah.burglarDay');
    location.hash = '#/'; await wait(300);
    return r;`);
  Object.values(r).every(v => v === true) ? ok('listen in the games: heard notes are keys struck, a wrong one a miss, the cats not heard; open in a round only') : fail('listen in the games: ' + JSON.stringify(r));
  checkErrors('listen in the games');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // The games' cards' cats: dragged and thrown, inside their card, not opening it; tapped, it opens.
  const at = sel => b.js(`const r = document.querySelector('${sel}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2];`);
  await b.js(`location.hash = '#/'; await new Promise(r => setTimeout(r, 400)); document.querySelector('#home').scrollTop = 0;`);
  const tossed = {};
  for (const [name, cat, card] of [['space', '.space-cat', '.space-link'], ['roof', '.copy-cats span:last-child', '.copy-link']]) {
    const [x, y] = await at(cat);
    const touch = (type, dx, dy) => b.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y + dy }] });
    await touch('touchStart', 0, 0);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', -i * 14, -i * 2); await sleep(12); }
    const held = await b.js(`const c = document.querySelector('${cat}'), r = c.getBoundingClientRect(); return c.classList.contains('held') && r.left + r.width / 2 < ${x - 100};`);
    await touch('touchEnd');
    await sleep(2500);
    // (Thrown, it may come back off the edge to where it was.)
    tossed[name] = held && await b.js(`const c = document.querySelector('${cat}').getBoundingClientRect(), k = document.querySelector('${card}').getBoundingClientRect();
      return location.hash === '#/' && c.left >= k.left - 4 && c.right <= k.right + 4 && c.top >= k.top - 12 && c.bottom <= k.bottom + 12;`);
    const [x3, y3] = await at(cat);
    for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x: x3, y: y3, button: 'left', clickCount: 1 });
    await sleep(500);
    tossed[name + ' opens'] = await b.js(`const h = location.hash; location.hash = '#/'; await new Promise(r => setTimeout(r, 400)); return h === '${name === 'space' ? '#/space' : '#/copy'}';`);
  }
  Object.values(tossed).every(Boolean) ? ok("the games' cards' cats are dragged and thrown, and a tap opens the game") : fail('the cats to play with: ' + JSON.stringify(tossed));
  checkErrors('the cards’ cats');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Copycat's moon: pulled about in her turn, the tune not sung again for it; a tap on it, it is.
  await b.js(`location.hash = '#/copy'; await new Promise(r => setTimeout(r, 400)); const { copy: c, copyPlay, tunes } = window.__hannah;
    copyPlay(tunes()[0]); c.manual = true; for (let i = 0; i < 300 && c.state !== 'turn'; i++) c.step(0.05);`);
  const moon = () => b.js(`const r = document.querySelector('.cc-town b').getBoundingClientRect(), s = document.querySelector('#copy .stage').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, in: r.left >= s.left && r.right <= s.right && r.top >= s.top && r.bottom <= s.bottom, state: window.__hannah.copy.state };`);
  const mouse = (type, x, y) => b.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const m0 = await moon();
  await mouse('mousePressed', m0.x, m0.y);
  for (let i = 1; i <= 10; i++) { await mouse('mouseMoved', m0.x - i * 20, m0.y + i * 8); await sleep(12); }
  const m1 = await moon();
  await sleep(120);
  await mouse('mouseReleased', m0.x - 200, m0.y + 80);
  await sleep(200);
  const m2 = await moon();
  await mouse('mousePressed', m2.x, m2.y);
  await mouse('mouseReleased', m2.x, m2.y);
  const m3 = await moon();
  await b.js(`location.hash = '#/'; await new Promise(r => setTimeout(r, 300));`);
  Math.abs(m1.x - m0.x + 200) < 3 && Math.abs(m1.y - m0.y - 80) < 3 && m2.in && Math.abs(m2.x - m1.x) < 12 && m2.state === 'turn' && m3.state === 'sing'
    ? ok("Copycat's moon is pulled about, and stays; a tap on it is the sky's") : fail('the moon: ' + JSON.stringify([m0, m1, m2, m3]));
  // And Space Cats' suns, each by itself.
  await b.js(`location.hash = '#/space'; await new Promise(r => setTimeout(r, 400)); document.querySelector('#space-play').click(); window.__hannah.space.manual = true;`);
  const suns = () => b.js(`return [...document.querySelectorAll('.solaris b')].map(s => { const r = s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });`);
  const pulled = [];
  for (const i of [0, 1]) {
    const s0 = await suns(), [x, y] = s0[i], way = i ? -1 : 1;
    await mouse('mousePressed', x, y);
    for (let k = 1; k <= 8; k++) { await mouse('mouseMoved', x + way * k * 12, y); await sleep(12); }
    await sleep(120);
    await mouse('mouseReleased', x + way * 96, y);
    await sleep(100);
    const s1 = await suns();
    pulled.push(Math.abs(s1[i][0] - x - way * 96) < 6 && Math.abs(s1[1 - i][0] - s0[1 - i][0]) < 1);
  }
  const going = await b.js(`const on = window.__hannah.space.state === 'falling'; location.hash = '#/'; await new Promise(r => setTimeout(r, 300)); return on;`);
  pulled.every(Boolean) && going ? ok("Space Cats' two suns are pulled about, each by itself, the round going on") : fail('the suns: ' + JSON.stringify([pulled, going]));
  checkErrors('the moon and suns');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Copycat, on a clock of its own: a tune sung, played back, a note more
  // each time, to its name; misses, the wrong octave, and leaving midway.
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/'; await wait(300);
    const box = q => document.querySelector(q).getBoundingClientRect(), r = {};
    r.front = box('.space-link').top >= box('.piano-link').bottom && Math.abs(box('.space-link').top - box('.copy-link').top) < 1 && box('.copy-link').left >= box('.space-link').right;
    document.querySelector('.copy-link').click(); await wait(300);
    const { copy: c, copyPlay, tunes, rangeFor } = window.__hannah, $ = q => document.querySelector(q);
    const press = m => { const k = $('#copy-keyboard [data-midi="' + m + '"]'); const at = { bubbles: true, pointerId: 1, button: 0, clientX: k.getBoundingClientRect().left + 3, clientY: k.getBoundingClientRect().bottom - 6 }; k.dispatchEvent(new PointerEvent('pointerdown', at)); k.dispatchEvent(new PointerEvent('pointerup', at)); };
    const until = is => { for (let i = 0; i < 600 && !is(); i++) c.step(0.05); return is(); };
    const lit = () => [...document.querySelectorAll('#copy-keyboard .await')].map(k => +k.dataset.midi).join();
    // Every opening: notes enough, ones with a cat, on the keys of a tablet and of a phone held upright.
    const all = tunes();
    r.tunes = all.length > 80 && all.every(t => t.notes.length >= 6 && t.notes.length <= 11 && t.notes.every(n => n.cat >= 1 && n.cat <= 5 && n.for > 0)
      && t.notes.every(n => t.notes.every(o => Math.sign(n.midi - o.midi) === Math.sign(n.cat - o.cat)))   // (a cat a note, low to high)
      && [true, false].every(w => { const g = rangeFor(t, w); return g && t.notes.every(n => n.midi >= g[0] && n.midi <= g[1]); }));
    r.easy = all.every((t, i) => !i || t.hard >= all[i - 1].hard);
    copyPlay(all.find(t => t.song.id === 'gol-e-gandom')); c.manual = true;
    const n = c.tune.notes.map(o => o.midi);
    r.hidden = $('#copy-card').hidden && !$('#copy').textContent.includes('Gandom');
    // While they sing: a key only sounds; and, at first, each sung is lit.
    until(() => c.at === 1); press(n[0] + 1);
    r.singing = c.state === 'sing' && c.misses === 0 && lit() === String(n[0]);
    until(() => c.at === 2); r.shown = lit() === String(n[1]);
    r.turn = until(() => c.state === 'turn') && c.count === 2 && lit() === String(n[0]);
    // In another octave: said so, and she keeps her place.
    press(n[0]); r.said = $('.cc-say b').textContent === 'Your turn!'; press(n[1] - 12);
    r.octave = c.state === 'turn' && c.at === 1 && c.misses === 0 && $('#copy .nearly').textContent.includes('Higher');
    // Missed: another try, from there; missed twice, sung again; three times, lit till it's played.
    press(n[1] + 1);
    r.missed = c.state === 'turn' && c.at === 1 && lit() === '' && $('#copy .nearly').textContent.startsWith('Oops');
    press(n[1] + 1);
    r.sungAgain = c.state === 'wrong' && until(() => c.state === 'turn') && c.count === 2;
    press(n[0]); r.unlit = lit() === ''; press(n[1] + 1);
    r.slow = c.pace === 1;
    r.helped = c.state === 'turn' && c.at === 1 && lit() === String(n[1]);
    press(n[1]);
    r.right = c.state === 'right' && lit() === '' && until(() => c.state === 'turn') && c.count === 3;
    press(n[0]); r.once = lit() === '' && c.at === 1;
    $('.cc-again').click();
    r.again = c.state === 'sing' && c.misses === 3 && until(() => c.state === 'turn') && c.count === 3;
    let turns = 0;
    while (c.state === 'turn' && turns++ < 12) { for (const m of n.slice(0, c.count)) press(m); until(() => c.state === 'turn' || c.state === 'over'); }
    r.over = c.state === 'over' && !$('#copy-card').hidden && $('#copy-card h3').textContent === 'That was Gol-e Gandom!' && $('#copy-card .fa').textContent === 'گل گندم' && $('#copy-song').getAttribute('href') === '#/play/gol-e-gandom';
    r.kept = JSON.stringify(Object.entries(localStorage)).includes('gol-e-gandom');
    // Tried again: the same tune from its start; with no miss, nothing to retry.
    r.retry = !$('#copy-retry').hidden; $('#copy-retry').click(); c.manual = true;
    r.retried = c.state === 'sing' && c.count === 2 && c.misses === 0 && c.tune.song.id === 'gol-e-gandom';
    // (Sung a little faster each time: a third, by the end.)
    let took = 0;
    for (turns = 0; c.state !== 'over' && turns < 12; turns++) { until(() => c.state === 'sing' || c.state === 'over'); if (c.state === 'sing') took = 0; while (c.state === 'sing') { c.step(0.01); took += 0.01; } if (c.state === 'turn') for (const m of n.slice(0, c.count)) press(m); }
    { const last = c.tune.notes.at(-1); r.faster = Math.abs(c.pace - 4 / 3) < 1e-6; r.sung = Math.abs(took * 4 / 3 - 0.25 - last.at - Math.min(0.55, last.for)) < 0.05; }
    r.perfect = c.state === 'over' && $('#copy-retry').hidden;
    // Its song played, and back (the arrow, Esc): the card as it was, counted once.
    const skill = localStorage.getItem('hannah.copySkill');
    const esc = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    // (Opened to be heard, whatever her settings, which are back after; one changed there is kept.)
    const H = window.__hannah.settings, hers = { plays: 'left', mute: true, wait: true, speed: 0.5, view: 'sheet' }, had = {};
    for (const k in hers) { had[k] = H[k]; H[k] = hers[k]; localStorage.setItem('hannah.' + k, JSON.stringify(hers[k])); }
    $('#copy-song').click(); await wait(300); r.song = !$('#play').hidden && $('#back').title === 'Copycat';
    r.toHear = H.plays === 'both' && !H.mute && !H.wait && H.speed === 1 && window.__hannah.player.speed === 1 && !$('.falling-view').hidden && $('.sheet-view').hidden && localStorage.getItem('hannah.plays') === '"left"';
    $('#back').click(); await wait(300);
    r.hers = Object.keys(hers).every(k => H[k] === hers[k]) && window.__hannah.player.speed === 0.5;
    $('#copy-song').click(); await wait(300); r.plain = !$('#hands .hand.faint'); $('#wait').click(); $('#back').click(); await wait(300);
    r.changed = H.wait === true && H.plays === 'left';
    for (const k in had) { H[k] = had[k]; localStorage.setItem('hannah.' + k, JSON.stringify(had[k])); }
    window.__hannah.player.setSpeed(H.speed);
    r.back = !$('#copy').hidden && $('#copy-card h3').textContent === 'That was Gol-e Gandom!' && localStorage.getItem('hannah.copySkill') === skill;
    $('#copy-song').click(); await wait(300); esc(); await wait(300); r.esc = !$('#copy').hidden && c.state === 'over';
    location.hash = '#/'; await wait(300); r.fresh = c.state === 'ready';
    location.hash = '#/play/lightly-row'; await wait(300); $('#back').click(); await wait(300); r.songs = !$('#home').hidden;
    location.hash = '#/copy'; await wait(300);
    // The next, by Enter, a few heard by now: only the new note lit; after ten, none; left midway, it's silent and put away.
    localStorage.setItem('hannah.copyHeard', JSON.stringify(['gol-e-gandom', 'twinkle-twinkle', 'jingle-bells']));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    c.manual = true;
    r.next = c.state === 'sing' && c.tune.song.id !== 'gol-e-gandom';
    r.few = c.show === 'new' && until(() => c.state === 'turn');
    for (const o of c.tune.notes.slice(0, 2)) press(o.midi);
    const seen = [];
    until(() => { if (c.state === 'sing' && lit()) seen.push(c.at); return c.state === 'turn'; });
    r.newOnly = seen.length > 0 && seen.every(i => i === 3);
    c.stop(); localStorage.setItem('hannah.copyHeard', JSON.stringify(all.slice(0, 10).map(t => t.song.id)));
    copyPlay(); c.manual = true; until(() => c.at === 1); r.byEar = lit() === '' && $('.cc-say b').textContent.startsWith('By ear');
    let hushed = 0; const was = c.hush; c.hush = () => { hushed++; was(); };
    location.hash = '#/'; await wait(300);
    r.left = c.paused && hushed === 1 && !$('#home').hidden;
    return r;`);
  Object.values(r).every(v => v === true) ? ok('Copycat: a tune sung, played back a note more each time, and named; misses, octaves, and left midway') : fail('Copycat: ' + JSON.stringify(r));
  checkErrors('Copycat');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Cat Burglar, on a clock of its own: the day's tune, tries judged on
  // the dials and the notepad, a note taken back, left and come back to,
  // the tune heard once, cracked; then another, not found in six.
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    localStorage.removeItem('hannah.burglarDay'); localStorage.removeItem('hannah.burglarHeard'); localStorage.removeItem('hannah.burglarBlack');
    location.hash = '#/'; await wait(300);
    const box = q => document.querySelector(q).getBoundingClientRect(), $ = q => document.querySelector(q), r = {};
    r.front = Math.abs(box('.burglar-link').top - box('.space-link').top) < 1 && box('.burglar-link').left >= box('.walk-link').right && $('.cb-today').textContent === 'Today’s tune';
    $('.burglar-link').click(); await wait(300);
    const { burglar: g, locks } = window.__hannah;
    r.card = !$('#burglar').hidden && !$('#burglar-card').hidden && $('#burglar-card h3').textContent === 'Cat Burglar' && $('#burglar-play').textContent === 'Play' && $('#burglar-keys').hidden;
    // Every lock: five notes, three of them different at least, on its keys.
    const all = locks();
    r.locks = all.length > 40 && all.every(t => t.notes.length === 5 && new Set(t.notes.map(n => n.midi)).size >= 3 && t.notes.every(n => n.midi >= t.keys[0] && n.midi <= t.keys[1]));
    const press = m => { const k = $('#burglar-keyboard [data-midi="' + m + '"]'), q = k.getBoundingClientRect(), at = { bubbles: true, pointerId: 1, button: 0, clientX: q.left + 3, clientY: q.bottom - 6 }; k.dispatchEvent(new PointerEvent('pointerdown', at)); k.dispatchEvent(new PointerEvent('pointerup', at)); };
    const until = is => { for (let i = 0; i < 400 && !is(); i++) g.step(0.05); return is(); };
    const arrows = () => document.querySelectorAll('#burglar .cb-row.done .arrow').length;
    $('#burglar-play').click(); g.manual = true;
    const t = g.tune.notes.map(n => n.midi), [lo, hi] = g.tune.keys;
    const off = (m, k) => { for (const d of [k, -k, 2 * k, -2 * k]) if (m + d >= lo && m + d <= hi && (m + d - m) % 12) return m + d; };
    const wrong = t.map((m, i) => i ? off(m, 1 + (i % 2)) : m);
    r.daily = g.state === 'guess' && !g.tune.black && $('#burglar-keyboard [data-midi="' + t[0] + '"]').classList.contains('await')
      && [...document.querySelectorAll('#burglar-keyboard .key.black')].every(k => k.classList.contains('ruled')) && $('#burglar-card').hidden;
    // The cat over a note's dial sings it; the dials are one size, whatever's in them.
    const singing = () => [...document.querySelectorAll('.cb-cats .sings')].at(-1)?.dataset.cat, mid = e => { const q = e.getBoundingClientRect(); return q.x + q.width / 2; };
    r.sings = !singing();
    const naming = g.name; g.name = () => 'Sol♯';
    // A note taken back.
    press(wrong[0]); r.sings &&= singing() === '1'; press(wrong[1]); r.sings &&= singing() === '2';
    const dials = [...document.querySelectorAll('.cb-dial')], wins = dials.map(d => d.firstChild.offsetWidth);
    r.dials = Math.max(...wins) - Math.min(...wins) <= 1 && dials.every((d, i) => Math.abs(mid(d) - mid($('.cb-cats [data-cat="' + (i + 1) + '"]'))) < 3)
      && dials.slice(0, 2).every(d => { const text = document.createRange(); text.selectNodeContents(d.firstChild); return text.getBoundingClientRect().width < d.firstChild.getBoundingClientRect().width * 0.9; });
    g.name = naming;
    $('.cb-undo').click();
    r.undo = g.now.length === 1 && !$('#burglar-keyboard .await') && document.querySelectorAll('#burglar .cb-row.now text').length === 2;   // (the clef, and one note)
    // Esc pauses it, keys only sounding, and goes on with it; the button too, and its name.
    const esc = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    esc(); press(wrong[1]);
    r.paused = location.hash === '#/burglar' && !$('#burglar-card').hidden && $('#burglar-card h3').textContent === 'Paused' && $('#burglar-play').textContent === 'Go on' && $('#burglar-pause').hidden && !$('#burglar-restart').hidden && g.now.length === 1;
    esc(); r.paused &&= $('#burglar-card').hidden && !$('#burglar-pause').hidden && g.state === 'guess' && g.now.length === 1;
    $('#burglar .title').click(); r.paused &&= g.paused; esc();
    for (const m of wrong.slice(1)) press(m);
    // (Judged half way, it waits, and goes on from there.)
    for (let i = 0; i < 12; i++) g.step(0.05);
    const at = g.at; $('#burglar-pause').click(); for (let i = 0; i < 60; i++) g.step(0.05);
    r.paused &&= g.state === 'check' && g.at === at && at < 5; $('#burglar-play').click(); r.paused &&= !g.paused && g.state === 'check' && g.at === at;
    r.check = g.state === 'check' && until(() => g.state === 'guess') && g.rows.length === 1 && arrows() === 4
      && document.querySelectorAll('.cb-dial.right').length === 1 && $('.cb-dial.right .cb-win').textContent.length > 0;
    // The help on the keys, note by note: the first given, lit; the next, the key tried for it, its arrow.
    const key = m => $('#burglar-keyboard [data-midi="' + m + '"]'), hints = () => document.querySelectorAll('#burglar-keyboard [data-hint]').length;
    r.cues = key(t[0]).classList.contains('await') && !hints();
    press(t[0]);
    r.cues &&= !$('#burglar-keyboard .await') && hints() === 1 && key(wrong[1]).dataset.hint === (t[1] > wrong[1] ? '→' : '←');
    $('.cb-undo').click();
    r.cues &&= key(t[0]).classList.contains('await') && !hints();
    // Left, and come back to: the day's kept.
    location.hash = '#/'; await wait(300); location.hash = '#/burglar'; await wait(300);
    r.waits = g.paused && $('#burglar-card h3').textContent === 'Paused' && !$('#burglar-exit').hidden && g.rows.length === 1;
    // (And opened anew, on its first card.)
    g.stop(); location.hash = '#/'; await wait(300); location.hash = '#/burglar'; await wait(300);
    r.kept = g.state === 'ready' && !$('#burglar-exit').hidden && $('#burglar-card .cc-tell').textContent.includes('1 try so far') && $('#burglar-play').textContent === 'Go on' && !$('#burglar-restart').hidden && !$('#burglar-ear').hidden;
    // Start over: the tries forgotten; then as they were, to go on.
    const day1 = localStorage.getItem('hannah.burglarDay'); $('#burglar-restart').click();
    r.over = $('#burglar-play').textContent === 'Play' && $('#burglar-restart').hidden && !JSON.parse(localStorage.getItem('hannah.burglarDay')).rows.length;
    localStorage.setItem('hannah.burglarDay', day1);
    $('#burglar-play').click(); g.manual = true;
    r.resumed = g.state === 'guess' && g.rows.length === 1 && arrows() === 4 && $('.cb-hear').hidden;
    for (let i = 0; i < 2; i++) { for (const m of wrong) press(m); until(() => g.state === 'guess'); }
    // After three, the tune once.
    const sung = []; const was = g.sound; g.sound = (m, s) => { sung.push(m); return was(m, s); };
    r.hint = !$('.cb-hear').hidden; $('.cb-hear').click();
    r.heard = g.state === 'hear' && until(() => g.state === 'guess') && sung.join() === t.join() && $('.cb-hear').hidden && g.heard;
    g.sound = was;
    for (const m of t) press(m);
    r.cracked = until(() => g.state === 'open') && g.result.won && g.result.tries === 4 && document.querySelectorAll('.cb-inside .n').length === 5 && !$('#burglar-card').hidden && $('#burglar-card h3').textContent === 'You cracked it!'
      && $('#burglar-song').getAttribute('href') === '#/play/' + g.tune.song.id && !$('#burglar-keys').hidden && $('#burglar-play').textContent === 'Another tune';
    const day = JSON.parse(localStorage.getItem('hannah.burglarDay'));
    r.stored = day.done && day.won && day.tries === 4 && day.heard && day.rows.length === 4;
    // Heard again, from its start, as often as she likes: tapped twice, not twice at once; left, silent.
    await wait(300); sung.length = 0; g.sound = (m, s) => { sung.push(m); return was(m, s); };
    { const q = $('.cb-again').getBoundingClientRect(); await wait(1500); r.told1 = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2) === $('.cb-again'); }
    $('.cb-again').click(); await wait(100); sung.length = 0; $('.cb-again').click();
    const long = g.tune.notes.at(-1).at * 1000; await wait(long + 250);
    r.again = sung.join() === t.join() && singing() === '5' && document.querySelectorAll('.cb-inside .n.on').length === 1;
    $('.cb-again').click(); await wait(100); g.quiet(); sung.length = 0; await wait(Math.min(long, 1200)); r.quiet = !sung.length && !$('.cb-inside .n.on'); g.sound = was;
    // (The open door's other side is what's seen, not the dials through it.)
     { const q = $('.cb-back').getBoundingClientRect(); r.solid = !!document.elementFromPoint(q.x + q.width * 0.5, q.y + q.height * 0.3)?.closest('.cb-back'); }
    location.hash = '#/'; await wait(300);
    r.pill = $('.cb-today').textContent === '✓ Today’s';
    location.hash = '#/burglar'; await wait(300);
    r.done = $('#burglar-card .cc-tell').textContent.includes('cracked in 4 tries') && $('#burglar-play').textContent === 'Another tune';
    // Another: not the day's; white keys, then black ones too, as chosen; not found in six, still told.
    const todays = g.tune;
    $('#burglar-play').click(); g.manual = true;
    r.another = g.tune !== todays && !g.tune.black && g.state === 'guess';
    const u = g.tune.notes.map(n => n.midi), [lo2, hi2] = g.tune.keys;
    for (let n = 0; n < 6; n++) { for (const m of u) press(m === hi2 ? m - 1 : m + 1); until(() => g.state !== 'check'); }
    r.told = g.state === 'open' && !g.result.won && $('#burglar-card h3').textContent === 'Here’s the tune!';
    r.recent = JSON.parse(localStorage.getItem('hannah.burglarHeard'))[0] === g.tune.song.id;
    document.querySelector('[data-burglar-keys=blacks]').click();
    let black = false; for (let i = 0; i < 60 && !black; i++) { g.stop(); $('#burglar-play').click(); black = g.tune.black; }
    r.blacks = black && localStorage.getItem('hannah.burglarBlack') === 'true';
    // Left midway: paused.
    g.strike(g.tune.notes[0].midi);
    location.hash = '#/'; await wait(300);
    r.left = g.paused && !!g.tune && !$('#home').hidden;
    localStorage.removeItem('hannah.burglarDay');
    return r;`);
  Object.values(r).every(v => v === true) ? ok("Cat Burglar: the day's tune, tries judged and kept, the keys' help, a note taken back, heard once, cracked, the tune in the safe; another, not found in six") : fail('Cat Burglar: ' + JSON.stringify(r));
  checkErrors('Cat Burglar');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // Several games waiting at once: none hears another's keys (Enter is a note in some), and
  // a computer's keys are each page's own, as it was left.
  const r = await b.js(`const wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), h = window.__hannah, r = {};
    const go = async p => { location.hash = '#/' + p; await wait(300); };
    const key = (code, key = '') => { const send = type => document.body.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true })); send('keydown'); const on = [...document.querySelectorAll('.screen:not([hidden]) .key.pressed')].map(k => k.dataset.midi).join(); send('keyup'); return on; };
    await go('copy'); $('#copy-play').click(); await wait(100); await go('');
    await go('burglar'); $('#burglar-play').click(); await wait(100); r.enter = key('Enter', 'Enter') === '' && h.burglar.now.length === 0;
    r.burglarKeys = key('KeyA') === '60' && h.burglar.now.length === 1; await go('');
    await go('space'); $('[data-space-hand=left]').click(); if ($('[data-space-hand=right]').classList.contains('on')) $('[data-space-hand=right]').click();
    $('#space-play').click(); await wait(100); r.spaceKeys = key('KeyA') === '48'; await go('');
    r.waiting = h.copy.paused && h.space.paused && h.burglar.paused;
    await go('burglar'); r.kept = $('#burglar-card h3').textContent === 'Paused' && h.burglar.now.length === 1; $('#burglar-play').click(); await wait(100); r.burglarAgain = key('KeyA') === '60'; await go('');
    await go('space'); $('#space-play').click(); await wait(100); r.spaceAgain = key('KeyA') === '48'; await go('piano'); r.piano = key('KeyA') === '60';
    for (const id of ['space', 'copy', 'burglar']) h[id].stop();
    localStorage.removeItem('hannah.burglarDay'); await go('');
    return r;`);
  Object.values(r).every(v => v === true) ? ok('games waiting, a few at once: none takes another\'s keys, each as it was left') : fail('games waiting: ' + JSON.stringify(r));
  checkErrors('games waiting');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // Esc in a game: the round paused; on again, by the button or Esc; left by the arrow.
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), r = {}, h = window.__hannah, corners = [];
    const esc = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    for (const id of ['space', 'copy', 'walk']) {
      const g = h[id], card = $('#' + id + '-card'), play = $('#' + id + '-play');
      location.hash = '#/' + id; await wait(300);
      play.click(); g.manual = true; g.step(0.8);
      const was = g.state, button = $('#' + id + '-pause'), at = button.getBoundingClientRect(); corners.push(at.right + ',' + at.top); button.click(); r[id + ' button'] = g.paused && button.hidden; play.click(); g.manual = true; esc();
      r[id + ' paused'] = g.paused && !card.hidden && card.querySelector('h3').textContent === 'Paused' && play.textContent === 'Go on' && !$('#' + id).hidden && card.querySelectorAll('.cc-steps li').length > 1 && card.querySelector('.cc-steps').clientHeight > 0;
      play.click(); g.manual = true;
      r[id + ' on'] = !g.paused && card.hidden && g.state === was;
      esc(); esc(); g.manual = true; r[id + ' esc on'] = !g.paused && card.hidden && g.state === was && !$('#' + id).hidden;
      if (id === 'copy') {
        for (let i = 0; i < 400 && g.state !== 'turn'; i++) g.step(0.05);
        const n = g.tune.notes[0].midi; esc(); g.strike(n); r.still = g.at === 0; play.click(); r.turn = g.state === 'turn'; g.strike(n); r.goes = g.at === 1;
      }
      const again = $('#' + id + '-restart'); r[id + ' no restart'] = again.hidden; esc(); r[id + ' restart'] = !again.hidden; again.click();
      r[id + ' over'] = g.state === 'ready' && !g.paused && !card.hidden && again.hidden && play.textContent === 'Play' && !$('#' + id).hidden && card.querySelector('h3').textContent !== 'Paused';
      play.click(); g.manual = true; g.step(0.8); r[id + ' anew'] = g.state !== 'ready' && card.hidden;
      esc(); $('#' + id + ' .home-link').click(); await wait(300); r[id + ' left'] = !$('#home').hidden && g.paused;
      // (Left, it waits: there again, paused, to go on with.  Left from the card, by Exit; and in a round.)
      const there = () => !card.hidden && card.querySelector('h3').textContent === 'Paused' && play.textContent === 'Go on' && !again.hidden && !$('#' + id + '-exit').hidden;
      const come = async () => { location.hash = '#/' + id; await wait(300); };
      await come(); r[id + ' waits'] = there(); $('#' + id + '-exit').click(); await wait(300); r[id + ' exit'] = !$('#home').hidden && g.paused;
      await come(); r[id + ' waits'] &&= there(); play.click(); g.manual = true; r[id + ' goes on'] = !g.paused && card.hidden && g.state !== 'ready';
      location.hash = '#/'; await wait(300); await come(); r[id + ' waits'] &&= there(); again.click(); r[id + ' fresh'] = card.querySelector('h3').textContent !== 'Paused' && !$('#' + id + '-exit').hidden;
      esc(); await wait(300); r[id + ' card'] = !$('#home').hidden;
    }
    r.corner = new Set(corners).size === 1;
    return r;`);
  Object.values(r).every(v => v === true) ? ok('Esc in the games: paused, and again, on; left by the arrow or Exit, there paused to go on with') : fail('Esc in the games: ' + JSON.stringify(r));
  // The right mouse button, as the left: Play, the scene, a key; once each, no menu.
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  const right = async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type, x, y, button: 'right', buttons: type === 'mousePressed' ? 2 : 0, clickCount: 1 }); await sleep(60); };
  const mid = q => b.js(`const r = document.querySelector('${q}').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.8];`);
  const did = {};
  await b.js(`window.menus = 0; window.addEventListener('contextmenu', e => { if (!e.defaultPrevented) window.menus++; });`);
  for (const id of ['space', 'copy', 'walk']) {
    await b.js(`location.hash = '#/${id}'; await new Promise(r => setTimeout(r, 300));`);
    await right(...await mid(`#${id}-play`));
    did[id + ' plays'] = await b.js(`const g = window.__hannah.${id}; g.manual = true; window.got = []; g.${id === 'space' ? 'hear' : id === 'copy' ? 'again' : 'strike'} = () => window.got.push(1); return !['ready', 'over'].includes(g.state) && document.querySelector('#${id}-card').hidden;`);
    await right(200, 300);
    did[id + ' scene'] = await b.js(`return window.got.length === 1;`);
    await b.js(`window.__hannah.${id}.strike = () => window.got.push(2);`);
    await right(...await mid(`#${id}-keyboard [data-midi="64"]`));
    did[id + ' key'] = await b.js(`return window.got.join() === '1,2';`);
    await right(...await mid(`#${id}-pause`));
    did[id + ' pause'] = await b.js(`return window.__hannah.${id}.paused;`);
  }
  did.menus = await b.js(`location.hash = '#/'; await new Promise(r => setTimeout(r, 300)); return window.menus === 0;`);
  Object.values(did).every(v => v === true) ? ok('the right mouse button does as the left in the games') : fail('the right button: ' + JSON.stringify(did));
  checkErrors('Esc in the games');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  // Catwalk, on a clock of its own: rhythms jumped right, early, late, by
  // a slow speaker, missed; a tap in a rest; paused; and the stages.
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms)), $ = q => document.querySelector(q), r = {};
    location.hash = '#/'; await wait(300);
    $('.walk-link').click(); await wait(300);
    const w = window.__hannah.walk, { rhythms, parse, BEAT, TIMES, after, fromSong } = await import('./js/catwalk.js'), { SONGS } = await import('./js/songs.js'), { prepare } = await import('./js/music.js');
    const ALL = TIMES.flatMap((t, time) => t.notes.flatMap((_, notes) => [false, true].map(rests => ({ time, notes, rests }))));
    const pick = (time, notes, rests, fog = false) => { $('[data-walk-time="' + time + '"]').click(); $('[data-walk-notes="' + notes + '"]').click(); for (const [q, on] of [['#walk-rests', rests], ['#walk-fog', fog]]) if ($(q).classList.contains('on') !== on) $(q).click(); };
    const chosen = () => $('#walk-times .on').dataset.walkTime + $('#walk-notes .on').dataset.walkNotes + ['rests', 'fog'].map(q => $('#walk-' + q).classList.contains('on') ? 1 : 0).join('');
    const told = () => $('#walk-card .cc-steps').textContent.includes('pterodactyl');
    pick(0, 2, true, true); r.picked = chosen() === '0211' && told(); $('#walk-rests').click(); r.toldRests = !told() && $('#walk-card .cc-steps').textContent.includes('hold'); $('#walk-rests').click(); $('[data-walk-time="2"]').click(); r.fewer = chosen() === '2111' && document.querySelectorAll('[data-walk-notes]').length === 2; pick(0, 0, false);
    // (What's next, from the first to the last: each choice once.)
    { let c = ALL[0], n = 1; for (let x; (x = after(c, true, true)).say; c = x.choice) n++; r.path = n === ALL.length && c.time === 2 && c.notes === 1 && c.rests; }
    r.bars = ALL.every(k => { for (let i = 0; i < 40; i++) { const all = rhythms(k); if (new Set(all).size !== 5 || !all.every(x => x.split(' | ').length === 2 && x.split(' | ').every(bar => parse(bar).reduce((a, n) => a + n.beats, 0) === TIMES[k.time].meter.bar) && /[rx]/.test(x) === k.rests)) return false; } return true; });
    const Q = 'q q q r | e e q h', begin = (fog = false) => { w.lag = 0; w.start({ time: 0, notes: 1, rests: true }, fog, [Q, Q, Q, Q, Q]); w.manual = true; };
    const until = is => { for (let i = 0; i < 4000 && !is(); i++) w.step(0.01); return is(); };
    const to = t => { while (w.time < t - 1e-9) w.step(Math.min(0.01, t - w.time)); };
    // One rhythm, each jump so late; those in skip not made.
    const jumps = (late = () => 0, skip = []) => { const ns = w.notes.slice(); ns.forEach((n, i) => { if (skip.includes(i)) return; to(n.t + late(i)); w.strike(); }); until(() => w.state === 'cheer'); };
    { const cat = $('.cw-cat .side')?.getBoundingClientRect(), card = $('#walk-card').getBoundingClientRect(); r.scene = !!$('.cw-wall') && cat?.width > 40 && cat.right < card.left + 8; }
    $('#walk-play').click(); r.plays = $('#walk-card').hidden && w.on;
    begin(); w.strike(); r.free = w.faults.extra === 0;   // (while it's read: only a hop)
    r.counted = until(() => $('.cw-count').textContent === '1') && until(() => $('.cw-count').textContent === '4') && until(() => w.state === 'walk') && $('.cw-count').textContent === '';
    // (The clicks: a bar's first, the beats, and faint between, if there are eighths.)
    r.eighths = [[0, 0, '2111'], [0, 1, '20101010'], [0, 2, '20101010'], [1, 0, '211'], [1, 1, '201010'], [2, 0, '200100']].every(([time, notes, bar]) => {
      const was = w.click, all = []; w.click = (at, how) => { all.push([at, how]); return () => {}; };
      w.start({ time, notes, rests: false }, false); w.manual = true; to(0.5 + w.bar * 2); w.click = was;
      return all.slice(0, bar.length * 2).map(c => c[1]).join('') === bar + bar && all.every((c, i) => Math.abs(c[0] - 0.5 - i * w.bar / bar.length) < 1e-6);
    });
    begin(); jumps();
    r.right = w.done.length === 1 && w.done[0].first && document.querySelectorAll('.cw-paper .on').length === 8 && $('.cw-paper [data-r]').getAttribute('class') === 'on' && !$('.cw-pots .tipped');
    until(() => w.i === 1); jumps(i => i ? 0 : 0.2); r.oneLate = w.done[1].first && w.late === 1;
    until(() => w.i === 2); jumps(i => [-0.2, 0.2][i] || 0);
    r.wobbly = w.done.length === 2 && w.early === 1 && w.late === 2;
    // Not right: shown how it goes (a tap then is nothing), then hers again.
    r.shown = until(() => w.state === 'show') && until(() => w.state === 'read') && w.again;
    jumps(); r.second = w.done.length === 3 && w.done[2].right && !w.done[2].first;
    // A pot missed: knocked over, the beat going on; and twice, on to the next.
    until(() => w.i === 3); const before = w.beat; jumps(() => 0, [1]);
    r.missed = w.done.length === 3 && w.faults.missed === 1 && w.faults.extra === 0 && document.querySelectorAll('.cw-pots .tipped').length === 1 && w.beat > before;
    until(() => w.state === 'show'); until(() => w.state === 'read'); jumps(() => 0, [4, 5]); r.goesOn = w.done.length === 4 && !w.done[3].right && until(() => w.i === 4);
    // A tap in a rest; two keys at once are one jump.
    { const [a, b2, c] = w.notes; for (const n of [a, b2, c]) { to(n.t); w.strike(); to(n.t + 0.02); w.strike(); } r.together = w.faults.extra === 0; to(c.t + BEAT); w.strike(); r.rest = w.faults.extra === 1 && $('.cw-top .nearly').textContent.includes('rest') && $('.cw-flyers').children.length === 1 && !!$('.cw-flyers .bumped') && $('.cw-paper [data-r]').getAttribute('class') === 'missed' && w.notes[3].hit === null; }
    until(() => w.state === 'show'); until(() => w.state === 'read'); jumps();
    r.over = until(() => w.state === 'over') && !$('#walk-card').hidden && $('#walk-card h3').textContent === '4 of 5 rhythms!' && w.result.good === 2 && !w.result.up && document.querySelectorAll('#walk-row svg').length === 4;
    // A slow speaker: all of them as late, soon allowed for; and the next stage, or fog.
    pick(0, 0, false);
    w.lag = 0; w.start({ time: 0, notes: 0, rests: false }, false); w.manual = true;
    for (let i = 0; i < 5; i++) { until(() => w.i === i); jumps(() => 0.12); }
    r.lag = Math.abs(w.lag - 0.12) < 0.015 && w.late === 0 && until(() => w.state === 'over') && w.result.good === 5 && $('#walk-card h3').textContent === 'Perfect walk!';
    r.fogNext = $('#walk-play').textContent === 'Next round' && chosen() === '0001';
    $('#walk-play').click(); w.lag = 0; w.manual = true; r.fog = w.fog && $('#walk-sky').classList.contains('foggy') && !$('.cw-paper .count');
    for (let i = 0; i < 5; i++) { until(() => w.i === i); jumps(); }
    until(() => w.state === 'over'); r.stageNext = chosen() === '0010' && $('#walk-card').textContent.includes('Next, rests');
    // Songs' rhythms: some for each stage, each two bars of its tune, Iranian ones too.
    const songs = ALL.map(k => SONGS.map(s => fromSong(prepare(s), k)).filter(Boolean));
    r.songs = songs.every((all, k) => all.length >= 2 && all.every(s => { const ns = parse(s.rhythm).filter(n => !n.rest); return s.rhythm.split(' | ').every(bar => parse(bar).reduce((a, n) => a + n.beats, 0) === TIMES[ALL[k].time].meter.bar)
      && ns.length <= new Set(s.tune.map(t => t.at)).size && ns.every(n => s.tune.some(t => Math.abs(t.at - (n.at - ns[0].at + s.tune[0].at) * 60 / s.song.tempo) < 1e-6 || ns[0].at > 0)); })) && songs.flat().some(s => s.song.origin === 'iranian');
    // 6/8: counted to six, jumped, and the last one's song told, played, and come back from.
    pick(1, 0, false); $('#walk-play').click(); w.manual = true; w.lag = 0;
    r.three = until(() => $('.cw-count').textContent === '3') && until(() => w.state === 'walk') && Math.abs(w.end - w.at - 4.5) < 1e-6;
    for (let i = 0; i < 5; i++) { until(() => w.i === i); jumps(); }
    // (The tempo: slower, by the button; kept; and the rounds as slow.)
    r.threeOver = until(() => w.state === 'over') && w.result.good === 5;
    const D = $('#walk-tempo'), tempo = () => D.querySelector('.mid').textContent, scroll = by => { D.scrollTop += by * D.firstElementChild.offsetHeight; };
    await wait(100); r.tempo = tempo() === '80'; $('#walk-slower').click(); $('#walk-slower').click(); await wait(600); r.slower = tempo() === '72'; $('#walk-play').click(); w.manual = true; r.asSlow = Math.abs(w.bar - 3 * 60 / 72) < 1e-6;
    // (Paused, scrolled two up, and on at once; then scrolled, and settled; a number tapped.)
    $('#walk-pause').click(); await wait(100); r.pausedTempo = $('#walk-what').hidden && $('#walk-rests').hidden && D.clientHeight > 0 && tempo() === '72'; scroll(2); $('#walk-play').click(); w.manual = true; r.asFast = Math.abs(w.bar - 3 * 60 / 80) < 1e-6;
    $('#walk-pause').click(); await wait(100); scroll(-3); await wait(900); r.scrolled = tempo() === '69' && localStorage.getItem('hannah.walkTempo').includes('69');
    D.querySelector('[data-bpm="76"]').click(); await wait(600); r.tapped = tempo() === '76' && localStorage.getItem('hannah.walkTempo').includes('76');
    location.hash = '#/'; await wait(300); location.hash = '#/walk'; await wait(400); r.keptTempo = tempo() === '76'; $('#walk-restart').click(); await wait(100);
    $('[data-walk-time="1"]').click(); await wait(100); r.usual = tempo() === '80' && !localStorage.getItem('hannah.walkTempo').includes('76') && chosen()[0] === '1';
    pick(2, 1, false); r.sixTempo = (await wait(100), tempo() === '48'); $('#walk-play').click(); w.manual = true; w.lag = 0;
    r.six = w.song && w.rhythms[4] === w.song.rhythm && until(() => $('.cw-count').textContent === '6') && !$('.cw-paper .count')?.textContent.includes('&');
    for (let i = 0; i < 5; i++) { until(() => w.i === i); jumps(); }
    r.told = until(() => w.state === 'over') && w.result.good === 5 && $('#walk-card').textContent.includes('The last one was from ' + w.song.song.title) && !$('#walk-song').hidden && $('#walk-song').getAttribute('href') === '#/play/' + w.song.song.id;
    $('#walk-song').click(); await wait(300); r.toSong = !$('#play').hidden && $('#back').title === 'Catwalk';
    $('#back').click(); await wait(300); r.fromSong = !$('#walk').hidden && $('#walk-card h3').textContent === 'Perfect walk!' && !$('#walk-song').hidden;
    // Short rests: kept, coloured; a tap in one bumps into its flyer; one just before the note's its own, early.
    { const X = 'x e e x e e | q x d'; w.lag = 0; w.start({ time: 2, notes: 1, rests: true }, false, [X, X, X, X, X]); w.manual = true; jumps();
      r.short = w.done.length === 1 && w.done[0].first && document.querySelectorAll('.cw-paper [data-r].on').length === 3 && document.querySelectorAll('.cw-flyers .small').length === 3;
      until(() => w.i === 1); const [a, , c] = w.notes; to(a.t - 0.15); w.strike(); r.soon = a.hit < -0.1 && w.faults.extra === 0; to(w.notes[1].t); w.strike(); to(c.t - 0.25); w.strike(); r.bump = w.faults.extra === 1 && c.hit === null && document.querySelectorAll('.cw-flyers .bumped').length === 1; }
    // As fast on a wide screen as on a tablet, a pot under the cat when it should be.
    { begin(); until(() => w.state === 'walk'); const x = (i = 0) => new DOMMatrix($('.cw-pots').children[i].style.transform).e + w.potWidth / 2, wide = w.width, go = width => { w.width = width; w.draw(); const a = x(); w.step(0.1); const b = x(); w.time -= 0.1; return (a - b) * 10; }, near = (a, b) => Math.abs(a - b) < 2.5;
      r.pace = near(go(2560), 383.5) && near(go(1180), 383.5) && near(go(800), 260); w.width = 2560; to(w.notes[2].t + 0.2); r.under = Math.abs(x(2) - 926) < 1; w.width = wide; }
    // Away: paused; and on, from that rhythm's start.  In a round, the space bar, the up arrow and the garden are jumps; the button and Enter pause.
    begin(); jumps(); until(() => w.i === 1 && w.state === 'walk'); window.dispatchEvent(new Event('blur'));
    r.paused = w.paused && !$('#walk-card').hidden && $('#walk-card h3').textContent === 'Paused';
    $('#walk-play').click(); w.manual = true; r.on = w.i === 1 && w.state === 'read' && $('#walk-card').hidden && w.done.length === 1;
    const garden = up => $('#walk-sky').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 300, clientY: $('#walk-sky').getBoundingClientRect().bottom - up }));
    const enter = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
    { const j = w.jumped; w.step(0.3); garden(200); r.garden = !w.paused && w.jumped > j; } $('#walk-pause').click(); r.button = w.paused && $('#walk-pause').hidden; garden(200); r.tapOn = !w.paused && w.state === 'read'; w.manual = true;
    enter(); r.enter = w.paused; enter(); r.enterOn = !w.paused && w.on; w.manual = true;
    const press = m => { $('#walk-keyboard [data-midi="' + m + '"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 5 })); window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5 })); };
    const space = t => document.body.dispatchEvent(new KeyboardEvent(t, { key: ' ', code: 'Space', bubbles: true, cancelable: true }));
    const arrow = (key, t) => document.body.dispatchEvent(new KeyboardEvent(t, { key, code: key, bubbles: true, cancelable: true })), upArrow = t => arrow('ArrowUp', t);
    arrow('ArrowDown', 'keydown'); r.down = w.paused; arrow('ArrowDown', 'keydown'); r.downStays = w.paused; enter(); r.downOn = !w.paused && w.on; w.manual = true;
    // Held, by any of the four: it stays up till let go, or till the note's over.
    { window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 0 }));   // (the garden's, above)
      const up = () => w.up, key = $('#walk-keyboard [data-midi="64"]'), H = 'h h | q q h';
      const ways = { space: [() => space('keydown'), () => space('keyup')], arrow: [() => upArrow('keydown'), () => upArrow('keyup')], garden: [() => garden(200), () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 0 }))],
        key: [() => key.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerId: 5 })), () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 5 }))] };
      for (const [way, [down, off]] of Object.entries(ways)) {
        w.lag = 0; w.start({ time: 0, notes: 0, rests: false }, false, [H, H, H, H, H]); w.manual = true;
        const [a, b2, c] = w.notes; to(a.t); down(); to(a.t + 0.9); const glides = w.held && up() === 1; off(); to(a.t + 1.2); const falls = !w.held && up() < 0.06;
        to(b2.t); down(); to(b2.t + 1.1); const most = up() === 1; to(c.t); const lands = w.held && up() < 0.06; off();
        to(c.t); down(); off(); to(c.t + 0.51); r['held ' + way] = glides && falls && most && lands && up() < 0.06;
      }
      space('keydown'); window.dispatchEvent(new Event('blur')); r.heldAway = !w.held && w.paused;
      begin(); jumps(); until(() => w.i === 1 && w.state === 'walk'); }
    to(w.notes[0].t); space('keydown'); space('keyup'); to(w.notes[1].t); press(62);
    to(w.notes[2].t); press(64);
    r.early = (to(w.notes[3].t - 0.2), w.strike(), $('.cw-say + .nearly').textContent === 'Early!');
    r.ways = w.notes.slice(0, 3).every(n => Math.abs(n.hit) < 0.02) && w.faults.extra === 0;
    jumps(() => 0, [0, 1, 2, 3]); window.dispatchEvent(new Event('blur')); $('#walk-play').click(); w.manual = true; r.cheered = w.i === 2 && w.done.length === 2;
    location.hash = '#/'; await wait(300); r.left = w.paused && !w.run; w.stop();
    return r;`);
  Object.values(r).every(v => v === true) ? ok('Catwalk: on the beat, early, late, missed, in a rest; shown again; fog and the next stage; paused, and left') : fail('Catwalk: ' + JSON.stringify(r));
  // For real, on the audio's clock: the clicks set for just when the beat's seen.
  const real = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    location.hash = '#/walk'; await wait(300);
    const w = window.__hannah.walk, was = w.click, { audioContext } = await import('./js/sound.js'), set = [], seen = [];
    w.manual = false; w.lag = 0;
    let got = 0;
    w.click = (at, first) => { got = at; return was(at, first); };
    const make = AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource = function () { const s = make.call(this), start = s.start; s.start = function (t) { set.push([got, t]); return start.call(this, t); }; return s; };
    document.querySelector('#walk-play').click();
    for (let i = 0; i < 9; i++) { await wait(800); const ctx = audioContext(), late = Math.min(0.35, ctx.outputLatency || ctx.baseLatency || 0); seen.push(ctx.currentTime - late - (w.time + w.from)); }
    AudioContext.prototype.createBufferSource = make; w.click = was;
    const gaps = set.slice(1).map((s, i) => s[1] - set[i][1]);
    const gap = Math.max(...gaps.map(g => Math.abs(g - w.tick * w.meter.quarter)));
    location.hash = '#/'; await wait(200);
    return { clicks: set.length, gap, off: Math.max(...seen.map(Math.abs)), seen };`);
  real.clicks >= 9 && real.gap < 0.012 && real.off < 0.05 ? ok(`Catwalk for real: ${real.clicks} clicks, even to ${(real.gap * 1000).toFixed(1)} ms, and what's seen with them`) : fail('Catwalk for real: ' + JSON.stringify(real));
  checkErrors('Catwalk');
});

PARTS.push(async ({ b, ok, fail, checkErrors }) => {

  // Space Cats, on a clock of its own: the right key's flower, a wrong
  // one's nothing, a landing's lit key and the note back, a round's end.
  const r = await b.js(`
    const wait = ms => new Promise(r => setTimeout(r, ms));
    document.querySelector('.space-link').click(); await wait(300);
    const s = window.__hannah.space, notes = window.__hannah.SPACE_NOTES, r = {};
    const press = m => { s.kb.onPress(m); s.kb.onRelease(m); };
    const until = (is, max = 900) => { for (let i = 0; i < max && !is(); i++) s.step(0.05); return is(); };
    const away = () => { const k = s.kb.geometry.keys[s.cat.note.midi]; return Math.abs(s.cat.x - k.x - k.w / 2) >= k.w * 2.4; };
    r.staff = notes.right.map(n => n.step + n.octave + ':' + n.midi).join() === 'C4:60,D4:62,E4:64,F4:65,G4:67,A4:69,B4:71,C5:72,D5:74,E5:76,F5:77,G5:79' && notes.right.every(n => s.kb.keys[n.midi]);
    r.bass = notes.left.map(n => n.step + n.octave + ':' + n.midi).join() === 'C4:60,B3:59,A3:57,G3:55,F3:53,E3:52,D3:50,C3:48,B2:47,A2:45,G2:43,F2:41' && notes.both.length === 23;
    document.querySelector('#space-play').click(); s.manual = true;
    r.starts = s.state === 'falling' && s.chosen.map(n => n.id).join() === 'C4,D4,E4,F4,G4' && document.querySelectorAll('#space-map.shown .w.in').length === 5 && document.querySelector('#space-card').hidden;
    // A wrong key, one that isn't on the screen, then the right one: found, but not counted as known.
    press(s.cat.note.midi + 1); press(21); r.wrong = s.state === 'falling';
    // Its note in another octave: the cat says which way; any other key, nothing; and it can still be caught.
    { const n = s.cat.note.midi, says = () => document.querySelector('.faller .nearly')?.textContent, long = () => document.querySelector('.nearly svg').clientWidth; s.strike(n + 1); r.nearNot = says().startsWith('Not that') && [...document.querySelectorAll('#space .how')].every(h => getComputedStyle(h).visibility === 'hidden');
      s.strike(n - 24); const two = long(); s.strike(n - 12); const up = says(), one = long(); s.strike(n + 12); const down = says(); s.strike(n + 2); r.nearly = up === 'Higher' && down === 'Lower' && two > one * 1.5 && says().startsWith('Not that') && document.querySelectorAll('.nearly').length === 1 && s.state === 'falling'; }
    // How to play: said in the first round, till a cat's saved.
    const how = () => !!document.querySelector('#sky .how'); r.how = how();
    // Caught: a shooting star, and the dogs jump for joy.
    press(s.cat.note.midi); r.howGone = !how(); r.star = !!document.querySelector('#sky .shooting'); s.step(0.01); r.joy = document.querySelectorAll('.dog.joy').length === 2;
    const said = () => document.querySelector('.its-name')?.textContent; const nb = document.querySelector('.its-name').getBoundingClientRect(), cb = document.querySelector('.faller .chute').getBoundingClientRect(); r.name = said() === s.cat.note.step && Math.abs(nb.left + nb.width / 2 - cb.left - cb.width / 2) < 60 && nb.top < cb.bottom; r.right = s.state === 'caught' && s.done[0].caught && s.found.size === 0 && document.querySelectorAll('#space-row svg').length === 1;
    press(60); r.once = s.done.length === 1;
    // A finger slid along the keys: only its first.  Hands on all the keys: none of it counts.
    until(() => s.state === 'falling'); r.nameGone = !said();
    { const got = [], was = s.kb.onPress; s.kb.onPress = m => got.push(m);
      const at = (type, m) => { const b = s.kb.keys[m].getBoundingClientRect(); s.kb.keys[m].dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, clientX: b.left + b.width / 2, clientY: b.bottom - 10 })); };
      at('pointerdown', 72); at('pointermove', 74); at('pointermove', 76); const held = s.kb.keys[72].classList.contains('pressed'); at('pointerup', 76); s.kb.onPress = was;
      r.noSlide = got.join() === '72' && held && !s.kb.keys[72].classList.contains('pressed'); }
    for (let m = 55; m <= 84; m++) press(m); r.slid = s.done.length === 2 && s.found.size === 0 && s.atOnce === 0;
    // One lands: its key lit; the note back after two others.
    until(() => s.state === 'falling'); const missed = s.cat.note;
    r.lands = until(() => s.state === 'landed') && s.kb.keys[missed.midi].dataset.hand === 'right' && !s.done[2].caught;
    const mb = document.querySelector('.its-name.beside').getBoundingClientRect(), lb = document.querySelector('.faller.landed .chute').getBoundingClientRect();
    r.beside = said() === missed.step && (mb.left >= lb.right || mb.right <= lb.left) && mb.left >= 0 && mb.right <= innerWidth;
    until(() => s.state === 'falling'); r.unlit = !document.querySelector('#space-keyboard [data-hand]');
    const after = []; r.away = true;
    while (s.state !== 'over') { r.away = r.away && away(); after.push(s.cat.note); press(s.cat.note.midi); until(() => s.state !== 'caught'); }
    r.back = after.indexOf(missed) === 2; r.faster = s.pace > 0.5; r.same = s.chosen.length === 5 && !s.result.fresh.length;
    r.over = s.done.length === 10 && document.querySelectorAll('.space-row .faint svg').length === 2 && document.querySelectorAll('.space-row svg').length === 9 && /^9 of 10/.test(document.querySelector('#space-card h3').textContent) && !document.querySelector('#space-card').hidden && !document.querySelector('.faller');
    // The notes not found at once: named, for a round of practice, where they come more than half the time, and that moves her on to none.
    { const missed = s.result.missed, text = document.querySelector('#space-card .these')?.textContent, all = s.pool, two = new Set(s.done.slice(0, 3).map(d => d.note));   // (a wrong key first, a slide along them all, one landed)
      r.these = missed.length === two.size && [...two].every(n => missed.includes(n)) && text === 'To practice: ' + [...new Set(missed.map(n => n.step))].join(', ') && !document.querySelector('#space-these').hidden;
      const one = missed[0]; let got = 0; s.these = [one]; s.back = []; s.last = null; for (let i = 0; i < 2000; i++) got += s.pick() === one; s.these = null;
      r.theseOften = got > 1000 && got < 1400;
      document.querySelector('#space-these').click(); s.manual = true; r.theseRound = s.these?.length === two.size && s.state === 'falling' && document.querySelector('#space-card').hidden;
      document.querySelector('#space-pause').click(); r.theseHidden = s.paused && document.querySelector("#space-these").hidden; s.pause(false);
      while (s.state !== 'over') { if (s.state === 'falling') press(s.cat.note.midi); s.step(0.05); }
      r.theseStay = s.result.perfect && !s.result.fresh.length && s.chosen.length === 5 && document.querySelector('#space-these').hidden && s.pool.length === all.length; }
    document.querySelector('#space-play').click(); r.again = s.done.length === 0 && document.querySelectorAll('.faller').length === 1 && !how();
    // The space bar: paused, nothing moves or is caught; then on; and it starts a round.
    const space = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })), card = () => !document.querySelector('#space-card').hidden;
    // In a round, its cat's note is heard, only heard; a button pauses.
    const heard = [], was = s.sound; s.sound = m => heard.push(m); space(); r.heard = heard.join() === String(s.cat.note.midi) && !s.paused && !document.querySelector('#space-keyboard [data-hand]') && s.state === 'falling';
    document.querySelector('#space-pause').click(); r.button = document.querySelector('#space-pause').hidden; const at = s.cat.at; s.step(1); press(s.cat.note.midi); r.paused = s.paused && card() && s.cat.at === at && s.state === 'falling';
    // Enter: the high G, in a round; not while paused.
    const enter = () => { for (const t of ['keydown', 'keyup']) document.body.dispatchEvent(new KeyboardEvent(t, { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })); };
    let got = []; const strike = s.strike; s.strike = m => { got.push(m); return false; }; const wasPaused = s.paused; enter(); const going = !s.paused && !got.length; enter(); s.strike = strike; r.enter = wasPaused && going && got.join() === '79';
    // A tap on the sky or the cat: its note heard; not by the keys; paused, on again.
    const sky = document.querySelector('#sky'), foot = sky.getBoundingClientRect().bottom, hit = (el, y) => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 5, clientY: y })); return s.paused; };
    heard.length = 0; r.tap = [hit(s.cat.el.querySelector('.staff'), 200), hit(sky, foot - 10), hit(sky, foot - 100)].join() === 'false,false,false' && heard.length === 2;
    document.querySelector('#space-pause').click(); r.tapOn = s.paused && !hit(sky, foot - 100) && heard.length === 2; s.sound = was;
    // The small piano tapped: paused, with the window, not the hands; the notes changed, for the next cat on, the missed one left out gone.
    document.querySelector('#space-map').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const seen = q => document.querySelector(q).getClientRects().length > 0, now = s.cat.note;
    r.mid = s.paused && seen('#space-range') && !seen('.hands-choice');
    s.back.push({ note: notes.right[0], wait: 1 }); const key = document.querySelector('#space-range').getBoundingClientRect(), rg = document.querySelector('#space-range'); rg.setPointerCapture = () => {};
    for (const [type, x] of [['pointerdown', 2.5], ['pointermove', 9.5], ['pointerup', 9.5]]) rg.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 3, clientX: key.left + x * key.width / 12, clientY: key.top + 20 }));
    r.midChange = s.cat.note === now && [...document.querySelectorAll('#space-map .w')].map(e => +e.classList.contains('in')).join('') === '000000011111';
    space(); press(now.midi); until(() => s.state === 'falling'); r.midNext = s.chosen.map(n => n.id).join() === 'C5,D5,E5,F5,G5' && s.chosen.includes(s.cat.note) && !s.back.some(b => b.note === notes.right[0]);
    s.choose(notes.right);
    // Gone to another app: paused.
    Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; r.hidden = s.paused && card();
    space(); const back = !s.paused; dispatchEvent(new Event('blur')); r.blur = back && s.paused && card();
    space(); s.step(1); r.on = !s.paused && !card() && s.cat.at > at;
    // Turned mid-round: on with it.  Left: paused.
    dispatchEvent(new Event('resize')); await wait(250); r.turned = s.state === 'falling' && away();
    r.levels = getComputedStyle(document.querySelector('#songs .stars')).position === 'static';
    location.hash = '#/'; await wait(200); r.left = s.paused; s.stop();
    // A song playing on: paused, its bar not over the keys, here or on the piano; there again on the front page.
    const bar = () => !document.querySelector('#now-playing').hidden, p = window.__hannah.player;
    location.hash = '#/play/hot-cross-buns?sound=off'; await wait(400); p.seek(0); await p.play(); location.hash = '#/'; await wait(200); r.bar = bar();
    location.hash = '#/space'; await wait(200); r.noBar = !bar() && !p.playing; location.hash = '#/piano'; await wait(200); r.noBar2 = !bar(); location.hash = '#/'; await wait(200); r.barBack = bar();
    // The window on the small piano: slid, an end dragged, two at least, a tap beside; each hand's kept.
    location.hash = '#/space'; await wait(200);
    const tap = q => document.querySelector(q).click(), all = () => s.notes.every(n => s.kb.keys[n.midi]), ids = () => s.chosen.map(n => n.id).join(' ');
    const rng = document.querySelector('#space-range');
    const drag = (a, b) => { const q = rng.getBoundingClientRect(), w = q.width / s.notes.length, ev = (type, x) => rng.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, clientX: q.left + x * w, clientY: q.top + 30 })); rng.setPointerCapture = () => {}; ev('pointerdown', a); ev('pointermove', (a + b) / 2); ev('pointermove', b); ev('pointerup', b); };
    drag(2.5, 6.5); r.slides = ids() === 'G4 A4 B4 C5 D5'; drag(6.5, 30); r.stops = ids() === 'C5 D5 E5 F5 G5';
    drag(7, 9); r.end = ids() === 'E5 F5 G5'; drag(9, 14); r.least = ids() === 'F5 G5'; drag(10, 9);
    location.hash = '#/'; await wait(200); location.hash = '#/space'; await wait(200); r.kept = ids() === 'E5 F5 G5';
    s.weights.clear(); tap('#space-play'); s.manual = true; const came = new Set(); while (s.state !== 'over') { if (s.state === 'falling') { came.add(s.cat.note.id); press(s.cat.note.midi); } s.step(0.05); }
    r.perfect = s.result.perfect && s.done.map(d => d.finger).join('') === '1234554321' && document.querySelector('#space-card h3').textContent === 'Perfect round!' && document.querySelectorAll('.space-row i:not(.faint) svg').length === 10 && document.querySelectorAll('.space-party span').length === 7;
    r.onlyHigh = [...came].sort().join() === 'E5,F5,G5' && ids() === 'D5 E5 F5 G5' && s.weight(s.notes[11]) < 1;
    // The left hand's, on the bass staff; known, two more; both hands'.
    tap('[data-space-hand=right]'); r.left = ids() === 'F3 G3 A3 B3 C4' && all(); tap('#space-play'); s.manual = true;
    r.bassClef = document.querySelector('.faller .staff').textContent.includes('\uE062');
    while (s.state !== 'over') { if (s.state === 'falling') press(s.cat.note.midi); s.step(0.05); }
    r.grows = ids() === 'E3 F3 G3 A3 B3 C4' && /New next time: E$/.test(document.querySelector('#space-card p').textContent);
    tap('[data-space-hand=right]'); const two = ids(); s.grow(); s.grow(); r.bothGrow = ids() === 'G3 A3 B3 C4 D4 E4 F4'; s.choose(notes.both); r.both = two === 'A3 B3 C4 D4 E4' && s.notes.length === 23 && all(); drag(2, 2); r.beside = s.from === 0 && s.chosen.length === 5;
    r.twoOn = document.querySelectorAll('[data-space-hand].on').length === 2; tap('[data-space-hand=left]'); r.eachHand = document.querySelectorAll('[data-space-hand].on').length === 1 && ids() === 'D5 E5 F5 G5';
    // The black keys among them, as sharps and as flats, named as written.
    s.range(0, 4); tap('[data-space-keys=blacks]'); r.blacks = s.pool.map(n => n.id + ':' + n.midi).join() === 'C4:60,C#4:61,Db4:61,D4:62,D#4:63,Eb4:63,E4:64,F4:65,F#4:66,Gb4:66,G4:67';
    // Only the black ones: no white; none among them, the white after all; never both off.
    tap('[data-space-keys=whites]'); r.onlyBlacks = s.pool.every(n => n.alter) && s.pool.length === 6 && !document.querySelector('#space-range .on, #space-range .w.in'); s.range(2, 3); r.noBlacks = s.pool.map(n => n.id).join() === 'E4,F4';
    s.range(0, 4); r.growBlack = s.grow().map(n => n.id).join() === 'G#4,Ab4'; s.range(0, 4); tap('[data-space-keys=blacks]'); r.neverNone = s.whites && !s.blacks; tap('[data-space-keys=blacks]'); r.bothKeys = s.whites && s.blacks;
    const random = s.random; s.random = () => 0.999; s.choose(notes.right, ['F4', 'G4']); tap('#space-play'); s.manual = true;
    for (let i = 0; i < 40 && !s.cat?.note.alter; i++) { s.random = random; if (s.state === 'falling') press(s.cat.note.midi); s.step(0.7); if (s.state === 'over') tap('#space-play'); }
    const acc = s.cat.note, sign = document.querySelector('.faller:last-of-type .acc') || [...document.querySelectorAll('.faller .acc')].at(-1); press(acc.midi);
    r.accidental = acc.midi === 66 && s.state === 'caught' && sign.textContent === (acc.alter > 0 ? '\uE262' : '\uE260') && said() === (acc.alter > 0 ? 'F♯' : 'G♭'); s.random = random;
    // A Persian name with its sign: right to left, in the sky, on the key and on the sheet music.
    { const h = window.__hannah, was = h.settings.names, rtl = e => /[♭♯]/.test(e?.textContent) && getComputedStyle(e).direction === 'rtl';
      location.hash = '#/settings'; await wait(100); tap('[data-names=persian]'); location.hash = '#/space'; await wait(200); tap('#space-restart');
      s.choose(notes.right, ['F4', 'G4']); tap('#space-play'); s.manual = true;
      for (let i = 0; i < 40 && !s.cat?.note.alter; i++) { if (s.state === 'falling') press(s.cat.note.midi); s.step(0.7); if (s.state === 'over') tap('#space-play'); }
      until(() => s.state === 'landed'); r.persian = rtl(document.querySelector('.its-name')) && rtl(s.kb.keys[66].querySelector('.name'));
      location.hash = '#/play/fur-elise?view=sheet&names=persian&fingers=off'; await wait(900); r.persianSheet = rtl([...document.querySelectorAll('.score .finger.name')].find(e => /[♭♯]/.test(e.textContent)));
      location.hash = '#/settings'; await wait(100); tap('[data-names=' + was + ']'); }
    location.hash = '#/'; await wait(200); location.hash = '#/space'; await wait(200); r.blacksKept = s.blacks; tap('[data-space-keys=blacks]'); r.blacksOff = !s.blacks; location.hash = '#/'; await wait(200);
    // (By itself, on the real clock.)
    location.hash = '#/space'; await wait(200); s.manual = false; enter(); await wait(600); r.moves = s.cat.at > 0.01;
    location.hash = '#/'; await wait(100);
    return r;`);
  Object.values(r).every(Boolean) ? ok('Space Cats: a round of ten, the right key its flower, one landed chased off, its key lit and the note back; the notes not found at once, practised; more notes and faster; put away when left') : fail('Space Cats: ' + JSON.stringify(r));
  checkErrors('Space Cats');
});

// Quick taps don't zoom the page, as Safari would.  (Its rule, as in its
// source: only none and manipulation keep a double tap from zooming, pan-y
// doesn't; what scrolls starts afresh, not from what's round it; and taps
// that click nothing have another way to it, that only a touchend's
// preventDefault stops.  Not tried in Safari itself: this is Chrome.)
PARTS.push(async ({ b, ok, fail, checkErrors }) => {
  const zooms = await b.js(`
    const CLICKED = 'a, button, input, select, textarea, label, .sky, .cb-scene, .drum, .rec-row, .thing', wait = ms => new Promise(r => setTimeout(r, ms)), bad = new Set();
    const used = e => {
      let u = 'auto';
      for (; e; e = e.parentElement) {
        const c = getComputedStyle(e), t = c.touchAction;
        if (t === 'none') return 'none';
        if (u === 'auto' || (u === 'manipulation' && t !== 'auto')) u = t;
        if (/auto|scroll/.test(c.overflowX + c.overflowY)) break;
      }
      return u;
    };
    const fine = e => /^(none|manipulation)$/.test(used(e));
    for (const page of ['#/', '#/settings', '#/piano', '#/space', '#/copy', '#/walk', '#/burglar', '#/play/ode-to-joy?view=falling', '#/play/ode-to-joy?view=sheet']) {
      location.hash = page; await wait(700);
      for (let x = 10; x < innerWidth; x += 30) for (let y = 10; y < innerHeight; y += 20) {
        const e = document.elementFromPoint(x, y), click = e?.closest(CLICKED);
        if (e && !fine(e) && click && !fine(click)) bad.add(page + ' ' + (click.id || click.className || click.tagName));
      }
    }
    return [...bad];`);
  const r = { nowhere: zooms.length ? zooms : true };
  const taps = async (sel, n) => {
    const [x, y] = await b.js(`const q = document.querySelector('${sel}').getBoundingClientRect(); window.stopped = []; window.stopping ??= addEventListener('touchend', e => stopped.push(e.defaultPrevented)) ?? 1; return [q.left + q.width / 2, q.top + q.height * 0.8];`);
    for (let i = 0; i < n; i++) {
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await sleep(20);
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(60);
    }
    const stopped = await b.js(`return stopped.join();`);
    await sleep(500);
    return stopped;
  };
  await b.js(`location.hash = '#/play/ode-to-joy?view=falling'; await new Promise(r => setTimeout(r, 700)); return 1;`);
  // A key tapped three times sounds three times, kept from the zoom; a
  // button is clicked three times.
  await b.js(`window.struck = 0; const k = document.querySelector('#keyboard .key.white'); new MutationObserver(l => { for (const m of l) if (!/pressed/.test(m.oldValue) && k.classList.contains('pressed')) struck++; }).observe(k, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }); return 1;`);
  r.key = await taps('#keyboard .key.white', 3) === 'false,true,true' && await b.js(`return struck === 3;`);
  await b.js(`window.clicks = 0; document.querySelector('#beat').addEventListener('click', () => clicks++); return 1;`);
  r.button = await taps('#beat', 3) === 'false,false,false' && await b.js(`return clicks === 3;`);
  Object.values(r).every(v => v === true) ? ok('quick taps: nowhere do they zoom, by Safari’s rule; a key sounds each time, a button’s clicked each time') : fail('quick taps: ' + JSON.stringify(r));
  checkErrors('quick taps');
});

const WORKERS = Math.max(1, +(process.env.WORKERS || 8));
const lines = PARTS.map(() => []);
const timer = setTimeout(() => { console.log('  ✗ timed out'); process.exit(1); }, 300000);
timer.unref();
// Each browser takes the next part not yet taken, till none is left.
let next = 0;
await Promise.all(Array.from({ length: Math.min(WORKERS, PARTS.length) }, async () => {
  // (A pretend microphone, allowed: for Listen.)
  const b = await open({ width: 1180, height: 820, flags: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  try {
    try { await b.go('#/'); }
    catch (e) { failures.push(e.message); console.log(`  ✗ a browser: ${e.message}`); return; }
    while (next < PARTS.length) {
      const i = next++, say = lines[i];
      const ok = msg => say.push('  ✓ ' + msg);
      const fail = msg => { failures.push(msg); say.push('  ✗ ' + msg); };
      const checkErrors = where => { while (b.errors.length) fail(`${where}: ${b.errors.shift()}`); };
      // (Each part from a fresh page, nothing kept from another.)
      try {
        await b.js(`localStorage.clear(); sessionStorage.clear(); return 1;`);
        await b.send('Page.navigate', { url: 'about:blank' });
        await b.go('#/');
        await PARTS[i]({ b, ok, fail, checkErrors });
      }
      catch (e) { fail(`the playtest itself (part ${i}): ${e.message}`); }
    }
  } finally { b.close(); }
}));
for (const l of lines.flat()) console.log(l);
if (failures.length) { console.log(`${failures.length} problem(s)`); process.exit(1); }
console.log('All good');
process.exit(0);
