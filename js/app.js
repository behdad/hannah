// HANNAH: the song list, and the player (keys, falling notes or
// sheet music, cats, sound).  The address says where: #/ (the songs) or
// #/play/<id>.

import { SONGS } from './songs.js';
import { prepare, labelFor, NAMINGS, difficulty, isBlack, whiteName } from './music.js';
import { Keyboard } from './keyboard.js';
import { Falling } from './falling.js';
import { Sheet } from './sheet.js';
import { steady, Player } from './player.js';
import { INSTRUMENTS } from './instruments.js';
import { unlock, playNote, holdNote, setInstrument, setOverheard, playClick, audioContext, setVolume, setLoudness, louder, setSpeakers, canChooseSpeakers, turn, fromKeyboard, meowing, SHUT } from './sound.js';
import { Listener } from './listen.js';
import { encodeTake, decodeTake } from './recording.js';
import { catFor, catSvg, catSide, flowerSvg, meow, hush } from './cats.js';
import { pictureSvg, playPicture } from './pictures.js';
import { Hands } from './hands.js';
import { chordsOf, chordName } from './chords.js';
import { celebrate, roundDone, petalsUp, burst } from './celebrate.js';
import { tossable } from './toss.js';
import { Copycat, openings, rangeFor, pickTune, skillAfter } from './copycat.js';
import { Catwalk, TIMES, timeOf, icon as walkIcon, beatIcon, fromSong, after as afterWalk } from './catwalk.js';
import { SpaceCats, NOTES as SPACE_NOTES, DOGS, dogSvg } from './space.js';
import { Burglar, heists, daily, another, dayOf, caper, NIGHT } from './burglar.js';
import { midiHere, midiAllowed, openMidi } from './midi.js';
import { FEASTS, feastNow, thingSvg } from './feasts.js';

const $ = s => document.querySelector(s);
// (Been here before: something's kept.  Asked before anything's kept now.)
let visited = false;
try { visited = Object.keys(localStorage).some(k => k.startsWith('hannah.')); } catch {}
const store = {
  get(k, d) { try { const v = localStorage.getItem('hannah.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('hannah.' + k, JSON.stringify(v)); } catch {} },
};
const settings = {
  // The hands that are the app's: 'both', 'left', 'right' or 'none'.  The
  // rest are hers.  (Was "mode": the app, or silent.)
  plays: store.get('plays', store.get('mode', 'app') === 'me' ? 'none' : 'both'),
  mute: store.get('mute', false),   // the app's hands silent (the speaker, between them)
  view: store.get('view', 'falling'),   // 'falling' | 'sheet'
  cats: store.get('cats', true),
  beat: store.get('beat', true),   // the practice beat: a click on each beat (on unless turned off)
  // Wait for me: the song waits at each note of her hands till she
  // strikes it on the keys here.
  wait: store.get('wait', false),
  // Listen: waiting, for her notes played on her own piano, heard by the
  // microphone (opened only from a tap: Play, or this).
  listen: store.get('listen', false),
  speed: store.get('speed', 1),
  // (Which songs: all, one place's, or one style. Was "origin": Iranian carries over.)
  style: store.get('style', store.get('origin', 'all') === 'iranian' ? 'iranian' : 'all'),
  // By the notes, on the keys and the falling notes (and the sheet, as
  // sheetLabels says): their fingers, and their names (music.js NAMINGS, or
  // 'none'), either or both.  (Was one choice, "labels": a naming carries over.)
  fingers: store.get('fingers', true),
  names: store.get('names', NAMINGS.includes(store.get('labels')) ? store.get('labels') : 'none'),
  written: store.get('written', 'cs'),   // on the keyboard itself, lit or not: the Cs' names, or all of them, 'small' or 'big'
  sheetLabels: store.get('sheetLabels', true), // the same on the sheet music, or just the notes
  lyrics: store.get('lyrics', true),    // a song's words: under the notes, and as a line
  chords: store.get('chords', true),    // the chords' names: above the notes, and by the words
  instrument: store.get('instrument', 'piano'),   // what everything sounds like (instruments.js)
  volume: store.get('volume', 0.85),    // how loud, 0 to 1
  speakers: store.get('speakers', null),   // where it's played: { id, name }, or null, the computer's own choice
};
const PLAYS = ['both', 'left', 'right', 'none'];
let listener = null;   // the microphone's, once asked for (Listen, below)
setOverheard(() => !!listener?.on);
if (!INSTRUMENTS.includes(settings.instrument)) settings.instrument = 'piano';
setInstrument(settings.instrument);
if (!(settings.volume >= 0 && settings.volume <= 1)) settings.volume = 0.85;
setLoudness(settings.volume);
setSpeakers(settings.speakers?.id ?? '');
if (!PLAYS.includes(settings.plays)) settings.plays = 'both';
// (Before there was a mute, waiting, `plays` was her hands, the rest left
// out; and none, not waiting, was silence.)
function older({ plays, wait }) {
  if (wait) return plays === 'left' ? { plays: 'right', mute: true } : plays === 'right' ? { plays: 'left', mute: true } : { plays: 'both', mute: false };
  return plays === 'none' ? { plays: 'both', mute: true } : { plays, mute: false };
}
if (store.get('mute', null) === null) {
  Object.assign(settings, older(settings));
  store.set('plays', settings.plays); store.set('mute', settings.mute);
}
// The hands the song has.  Whose is each: the app's, or hers?  With the
// song waiting for her, and every hand it has the app's, they're all hers (so
// turned off again, they're the app's as before).  And does the app sound it?
const handsIn = new WeakMap();
function songHands() {
  if (!song) return ['left', 'right'];
  if (!handsIn.has(song)) handsIn.set(song, ['left', 'right'].filter(h => song.notes.some(n => n.hand === h)));
  return handsIn.get(song);
}
const given = hand => settings.plays === 'both' || settings.plays === hand;
const apps = hand => given(hand) && !(settings.wait && songHands().every(given));
const appPlays = hand => apps(hand) && !settings.mute;
// (Waiting for hers, the app's are faint: on the keys, the hands, and falling.)
const faint = hand => settings.wait && apps(hand);
if (!settings.wait) settings.listen = false;
if (!NAMINGS.includes(settings.names)) settings.names = 'none';
if (!['cs', 'small', 'big'].includes(settings.written)) settings.written = 'cs';
const labels = () => ({ fingers: settings.fingers, names: settings.names, written: settings.written });
// What's on a lit key: its name and its finger, as chosen.
const parts = n => ({
  name: settings.names !== 'none' ? labelFor(n, settings.names) : '',
  finger: settings.fingers ? labelFor(n, 'fingers') : '',
});

// ---- The song list ----

const LEVELS = ['', 'First steps', 'Easy', 'Both hands', 'Getting there', 'Challenge'];
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);

// Search: every word typed is in the song's title, its Persian title, its
// meaning or its composer, ignoring case, accents and punctuation (so
// "frere" finds Frère Jacques, "gol e" Gol-e Gandom).
const fold = t => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
const hay = new Map(SONGS.map(s => [s, ' ' + fold([s.title, s.titleFa, s.meaning, s.composer].join(' '))]));
const matches = (s, q) => fold(q).split(' ').filter(Boolean).every(w => hay.get(s).includes(w));

// Which songs: all of them, the ones from one place (any style: the
// Iranian ones are her family's), or one style.  The menu lists a kind only
// once a song has it.
const PLACES = ['iranian', 'czech', 'german'];
const STYLES = {   // (places, then styles, in the order of their colours: app.css)
  all: 'All songs', iranian: 'Iranian', czech: 'Czech', german: 'German', children: 'Children’s songs',
  classical: 'Classical', rag: 'Rags and blues', holiday: 'Holidays', folk: 'Folk and popular',
};
const inStyle = (s, style) => style === 'all' || (PLACES.includes(style) ? s.origin : s.style) === style;
// A song's colour: among all songs an Iranian one's turquoise, any other
// its style's.  With a kind chosen, the other thing it is, as the kind
// itself is known: a place's songs by their styles, a style's by their
// places, or a faint pink for one from nowhere listed.
const kindOf = s => settings.style === 'all' ? (s.origin === 'iranian' ? s.origin : s.style)
  : PLACES.includes(settings.style) ? s.style : PLACES.includes(s.origin) ? s.origin : 'plain';
for (const [value, name] of Object.entries(STYLES)) {
  if (!SONGS.some(s => inStyle(s, value))) continue;
  const o = new Option(name, value);
  o.className = `cat-${value}`;   // (its colour, by its name)
  $('#style').append(o);
}
if (!SONGS.some(s => inStyle(s, settings.style))) settings.style = 'all';
$('#style').value = settings.style;

// Within a level, easy to hard.
const HARD = new Map(SONGS.map(s => [s, difficulty(s)]));
const hardness = s => HARD.get(s);

// A feast day (feasts.js): its card at the top of the song list, its
// things (a tap and they hop), songs for the day; snow at the winter
// holidays.
const feast = feastNow();
// (A birthday and a name were kept here for an hour, once: not any more.)
try { for (const k of ['birthday', 'name', 'order']) localStorage.removeItem('hannah.' + k); } catch {}   // (and the newest-first order, gone)
function renderFeast() {
  const f = FEASTS[feast], box = $('#feast');
  box.hidden = !f;
  if (!f) return;
  box.dataset.feast = feast;
  box.innerHTML = `<div class="things">${f.things.map(t => thingSvg(t, 'thing')).join('')}</div>`
    + '<h2></h2><div class="feast-songs"></div>';
  box.querySelector('h2').textContent = f.title;
  box.title = f.line;
  for (const id of f.songs) {
    const s = SONGS.find(x => x.id === id);
    if (!s) continue;
    const a = document.createElement('a');
    a.href = `#/play/${id}`;
    a.textContent = s.title;
    box.querySelector('.feast-songs').append(a);
  }
  for (const t of box.querySelectorAll('.thing')) {
    t.addEventListener('click', () => { t.classList.remove('hop'); void t.getBoundingClientRect(); t.classList.add('hop'); });
  }
  if (f.snow && !$('#home .snow')) {
    const snow = document.createElement('div');
    snow.className = 'snow';
    for (let i = 0; i < 36; i++) {
      const fl = document.createElement('i');
      fl.style.cssText = `left:${(i * 37) % 100}%;--s:${3 + (i % 4) * 2}px;--dx:${((i % 5) - 2) * 14}px;`
        + `animation-duration:${9 + (i % 6) * 2}s;animation-delay:-${(i * 1.9) % 14}s`;
      snow.append(fl);
    }
    $('#home').prepend(snow);
  }
}
renderFeast();

// A song's card: its title, its Persian title and its meaning, who wrote
// it (short: the whole credit is on its own page), a hand for each hand
// it plays with (in the hands' colours), its kind's colour on its edge, a
// green check once played to the end here.
// A hand (the right; the left is its mirror), as on the player's switches.
const HAND = '<path d="M15 22H9.5Q7.6 22 7.6 20V17L4.2 12.6A1.5 1.5 0 0 1 6.6 10.8L8 12.67V5.5A1.5 1.5 0 0 1 11 5.5V10V3.5A1.5 1.5 0 0 1 14 3.5V10V4.5A1.5 1.5 0 0 1 17 4.5V10V7.5A1.25 1.25 0 0 1 19.5 7.5V16Q19.5 22 15 22Z"/>';
// "Traditional (Fars, Iran)" → "Traditional · Fars"; "Hassan Radmard
// (music), …" → "Hassan Radmard": the name, and a traditional tune's place.
function composerShort(c) {
  const name = c.split(/[(;]/)[0].trim(), p = /\(([^)]*)\)/.exec(c);
  const where = p && /^Traditional$/i.test(name) ? p[1].split(/[,;]/)[0].trim() : '';
  return where ? `${name} · ${where}` : name;
}
// The composer, tapped: their songs (a search for the name, or for
// "Traditional" and its place), in every style.  Only when there are
// others: a link to the song alone would go nowhere.
function composerSearch(s) {
  const q = composerShort(s.composer).replace(' · ', ' ').replace(/^Credited to /i, '');
  return SONGS.some(x => x !== s && matches(x, q)) ? `#/?style=all&q=${encodeURIComponent(q)}` : null;
}
function songCard(s, played) {
  const a = document.createElement('a');
  a.className = `song card cat-${kindOf(s)}`;
  a.href = `#/play/${s.id}`;
  a.dataset.origin = s.origin;
  if (played.has(s.id)) a.classList.add('played');
  const hands = s.left ? ['left', 'right'] : ['right'];
  a.innerHTML = `<span class="t"></span>${s.titleFa ? '<span class="fa" lang="fa" dir="rtl"></span>' : ''}${s.meaning ? '<span class="m"></span>' : ''}<span class="c"></span>`
    + `<span class="hands" title="${s.left ? 'Both hands' : 'Right hand only'}">${hands.map(h => `<svg class="${h}" viewBox="2 2 19 21">${HAND}</svg>`).join('')}</span>`;
  a.querySelector('.t').textContent = s.title;
  if (s.titleFa) a.querySelector('.fa').textContent = s.titleFa;
  if (s.meaning) a.querySelector('.m').textContent = `“${s.meaning}”`;
  a.querySelector('.c').textContent = composerShort(s.composer);
  return a;
}

// One of her recordings, as a card: its name, how long, when; a tap
// plays it on the piano.
function myCard(r) {
  const a = document.createElement('a');
  a.className = 'song card mine';
  a.href = `#/piano?take=${r.id}`;
  a.innerHTML = '<span class="t"></span><span class="c"></span>';
  a.querySelector('.t').textContent = r.name;
  a.querySelector('.c').textContent = recorder.about(r);
  a.addEventListener('click', () => unlock());   // (its sound starts from this tap)
  return a;
}

// A row of cards under its heading, scrolling sideways (each level's own,
// so all five fit on a screen or two, and a row stays where it was).
// A row says there's more: a card is cut in half at the edge, and round
// arrows at either end (each only while there's more that way) scroll it
// by a screenful.  Its heading's "See all" opens it as a grid of all its
// songs (and "Show less" folds it back; which are open is kept).  `grid`:
// a grid anyway, with no such button (searching, or one kind of song: few
// to a level).
const ARROW = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const opened = () => new Set(store.get('open', []));
function songRow(box, key, head, songs, played, at, grid = false, card = songCard) {
  const sec = document.createElement('section');
  sec.className = 'level';
  sec.dataset.row = key;
  const n = `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}`;
  const open = !grid && key !== 'recent' && opened().has(String(key));
  sec.innerHTML = `<h3>${head}${key === 'recent' ? '' : grid || songs.length < 5 ? `<span class="count">${n}</span>` : ''}</h3><div class="row-wrap"></div>`;
  if (key !== 'recent' && !grid && songs.length >= 5) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'see-all';
    b.innerHTML = `${open ? 'Show less' : `See all ${songs.length}`}<svg viewBox="0 0 24 24"><path d="${open ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'}" /></svg>`;
    b.addEventListener('click', () => {
      const o = opened();
      if (o.has(String(key))) o.delete(String(key)); else o.add(String(key));
      store.set('open', [...o]);
      // Drawn again, the heading where it was on the screen (the list,
      // emptied for a moment, would otherwise jump to the top).
      const home = $('#home'), top = home.scrollTop, was = b.closest('h3').getBoundingClientRect().top;
      renderSongs();
      home.scrollTop = top;
      const now = home.querySelector(`.row[data-row="${key}"]`)?.closest('.level').querySelector('h3');
      if (now) home.scrollTop += now.getBoundingClientRect().top - was;
      // Opened: a halo around the songs that came, fading.
      if (o.has(String(key))) now?.closest('.level').querySelector('.row-wrap').classList.add('halo');
    });
    sec.querySelector('h3').append(b);
  }
  const row = document.createElement('div');
  row.className = grid || open ? 'row grid' : 'row';
  row.dataset.row = key;
  for (const s of songs) row.append(card(s, played));
  const wrap = sec.querySelector('.row-wrap');
  wrap.append(row);
  for (const [cls, d, dir] of [['prev', 'M15 5 8 12l7 7', -1], ['next', 'M9 5l7 7-7 7', 1]]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `more ${cls}`;
    b.title = dir > 0 ? 'More songs' : 'Back';
    b.innerHTML = ARROW(d);
    b.addEventListener('click', () => row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: 'smooth' }));
    wrap.append(b);
  }
  const sync = () => {
    wrap.classList.toggle('at-start', row.scrollLeft < 4);
    wrap.classList.toggle('at-end', row.scrollLeft + row.clientWidth > row.scrollWidth - 4);
  };
  row.addEventListener('scroll', sync, { passive: true });
  box.append(sec);
  if (at[key]) row.scrollLeft = at[key];
  sync();
}
addEventListener('resize', () => { for (const r of document.querySelectorAll('#home .row')) r.dispatchEvent(new Event('scroll')); });

const RECENT = 10;   // songs in the Keep playing row
function renderSongs() {
  const box = $('#songs'), recent = $('#recent');
  // (Each row where it was scrolled to, before it's drawn again.)
  const at = {};
  for (const r of document.querySelectorAll('#home .row')) at[r.dataset.row] = r.scrollLeft;
  box.textContent = '';
  recent.textContent = '';
  // (The kind chosen is the line round each card: its colour's the other.)
  box.className = recent.className = settings.style === 'all' ? 'songs' : `songs picked cat-${settings.style}`;
  const q = $('#search').value;
  const list = SONGS.filter(s => inStyle(s, settings.style) && matches(s, q));
  const played = new Set(store.get('finished', []));
  // Her own: the recordings in her songbook (with all songs, found by
  // their names too).
  const words = fold(q).split(' ').filter(Boolean);
  const mine = settings.style !== 'all' ? [] : recorder.book().filter(r => words.every(w => (' ' + fold(r.name)).includes(w)));
  const own = $('#mine');
  own.textContent = '';
  own.hidden = !mine.length;
  $('#no-songs').hidden = list.length + mine.length > 0;
  syncUrl();
  $('#no-songs span').textContent = q.trim();
  // Keep playing: the songs opened last, the last first (not while searching).
  const last = q.trim() ? [] : store.get('recent', []).map(id => SONGS.find(s => s.id === id)).filter(s => s && inStyle(s, settings.style));
  recent.hidden = !last.length;
  if (last.length) songRow(recent, 'recent', 'Keep playing', last, played, at);
  if (mine.length) songRow(own, 'mine', 'Your songs', mine, played, at, !!q.trim(), myCard);
  // Each level, easy to hard: rows, or grids while searching or showing
  // one kind (few songs to a level).
  const grid = !!q.trim() || settings.style !== 'all';
  for (let level = 1; level <= 5; level++) {
    const songs = list.filter(s => s.level === level).sort((a, b) => hardness(a) - hardness(b));
    if (songs.length) songRow(box, level, `<span class="stars">${stars(level)}</span> ${LEVELS[level]}`, songs, played, at, grid);
  }
}

// The title's keys and the Piano card's, slid along, just for fun: each
// plays as it's crossed, and that's all.  The title's play as they're
// touched, and only play (home is the name over them), each with its
// mirror's, as the name's a palindrome: round the D in the middle, C with
// E, as two hands in contrary motion; a tap on the card's only opens the
// piano, silently (it's a link).  (Up or down
// is still a scroll: app.css.  No menu on the title's, nor on the falling
// notes: right-click or a long press.)
for (const el of [$('.mirror-keys'), $('.falling-view')]) el.addEventListener('contextmenu', e => e.preventDefault());
function playable(el, mirror) {
  const keyAt = e => { const k = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-midi]'); return k && el.contains(k) ? k : null; };
  const play = key => {
    unlock();
    const midi = +key.dataset.midi;
    for (const m of new Set(mirror ? [midi, 2 * 62 - midi] : [midi])) {
      const k = el.querySelector(`[data-midi="${m}"]`);
      playNote(m, 0, 0.6);
      k.classList.add('on');
      setTimeout(() => k.classList.remove('on'), 120);   // (and fades: app.css)
    }
    hopCardCat(key);
  };
  let id = null, at = null, slid = false;
  el.addEventListener('pointerdown', e => {
    if (id !== null && e.isPrimary === false) return;
    slid = false;
    at = e.target.closest('[data-midi]');
    id = at && e.button === 0 ? e.pointerId : null;
    if (id !== null && mirror) { play(at); slid = true; }
  });
  window.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    // (Every point on the way, not only the last: a fast slide skips none.)
    for (const p of [...(e.getCoalescedEvents?.() || []), e]) {
      const key = keyAt(p);
      if (!key || key === at) continue;
      if (!slid) play(at);
      slid = true;
      play(at = key);
    }
  });
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, e => { if (e.pointerId === id) id = null; });
  el.addEventListener('dragstart', e => e.preventDefault());   // (the card's a link: not dragged off as one)
  el.addEventListener('click', e => { if (slid) e.preventDefault(); });
}
playable($('.mirror-keys'), true);
playable($('.piano-link'), false);

$('#search').addEventListener('input', renderSongs);
$('#search').addEventListener('keydown', e => { if (e.key === 'Escape') { e.target.value = ''; renderSongs(); } });
// Tab goes nowhere: a visual app, played by touch (and the piano's
// keys), with nothing to step through.
document.addEventListener('keydown', e => { if (e.key === 'Tab') e.preventDefault(); }, true);
// Nor do quick taps zoom the page, as they do in Safari (an iPad's):
// app.css says so, but Safari zooms still where touch-action is pan-y (the
// sheet music, the title's keys), and has another way to it, for taps that
// click nothing (the piano's keys), that doesn't ask.  So a tap right
// after another is kept from it, but where it's a click to come.
const CLICKED = 'a, button, input, select, textarea, label, .sky, .cb-scene, .drum, .rec-row, .thing';
let tapEnded = -Infinity;
document.addEventListener('touchend', e => {
  const quick = e.timeStamp - tapEnded < 400;
  tapEnded = e.timeStamp;
  if (quick && e.cancelable && !e.target.closest?.(CLICKED)) e.preventDefault();
}, { passive: false });

// "/" on the song list: to the search.  (Not on a song or the piano:
// there it's beside the keys that play.)
document.addEventListener('keydown', e => {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || $('#home').hidden) return;
  if (e.target.closest?.('input, select, textarea')) return;
  e.preventDefault();
  $('#search').focus();
  $('#search').select();
});

$('#style').addEventListener('change', e => {
  settings.style = e.target.value;
  store.set('style', settings.style);
  syncButtons();
  renderSongs();
});
// The name: back to every song (the menu to All songs, the search cleared).
$('h1 .name').addEventListener('click', () => {
  settings.style = 'all';
  store.set('style', 'all');
  $('#style').value = 'all';
  $('#search').value = '';
  syncButtons();
  renderSongs();
  $('#home').scrollTo({ top: 0, behavior: 'smooth' });
});
// (The words' setting only once a song has words.)
$('[data-lyrics]').closest('.card').hidden = !SONGS.some(s => s.lyrics);

// ---- The player ----

const keyboard = new Keyboard($('#keyboard'));
const falling = new Falling($('#falling'));
falling.setLabels(labels()); keyboard.setLabels(labels());
const sheet = new Sheet($('#sheet'));
// (The tempo printed over the music, tapped: the song's own.)
sheet.onTempo = () => { if (song) setBpm(song.tempo); };
const sheetLabels = () => sheet.setLabels(settings.sheetLabels ? labels() : null);
sheetLabels();
sheet.setLyrics(settings.lyrics);
// The chords, named as the notes are (letters with none chosen).
const chordNaming = () => settings.chords ? (settings.names === 'none' ? 'letters' : settings.names) : null;
sheet.setChords(chordNaming());

// The chord now, in the play-along view, and the next one, smaller.
const chordLine = {
  build() {
    const box = $('#chord-line');
    this.list = settings.chords && song ? song.chords : [];
    box.hidden = !this.list.some(c => !c.none);
    box.lang = settings.names === 'persian' ? 'fa' : 'en';
    this.shown = null;
    // (Its room beside the words, the same all through the song: as wide as
    // the widest it will be, every one of them laid there unseen.)
    const room = $('#chord-room'), seen = new Set();
    room.textContent = '';
    if (box.hidden) return;
    for (let i = -1; i < this.list.length; i++) {
      const p = document.createElement('p');
      p.className = 'chord-pill';
      p.lang = box.lang;
      this.write(p, i);
      if (!seen.has(p.textContent)) { seen.add(p.textContent); room.append(p); }
    }
  },
  update(beat) {
    if (!this.list?.length) return;
    const i = this.list.findLastIndex(c => c.t <= beat + 0.02);
    if (i === this.shown) return;
    this.shown = i;
    this.write($('#chord-line'), i);
  },
  // The chord `i`, and the next.
  write(box, i) {
    const now = i >= 0 ? this.list[i] : null;
    const next = this.list.slice(i + 1).find(c => !c.none);
    box.textContent = '';
    const b = document.createElement('b');
    b.textContent = now && !now.none ? chordName(now, chordNaming()) : '–';
    box.append(b);
    if (next) {
      const n = document.createElement('span');
      n.className = 'next';
      n.textContent = chordName(next, chordNaming());
      box.append(n);
    }
  },
};

// The words, in the play-along view: the whole song's on one strip, gliding
// past across the top so that what's being sung stays in one place, the
// syllable being sung lit, the ones sung dimmed.
const LYRIC_AT = 0.38;     // where along the line it's sung: more of it is what's coming
const LYRIC_SMOOTH = 1;    // beats each way the glide is evened out over
const lyricLine = {
  build() {
    const box = $('#lyric-line');
    box.textContent = '';
    this.items = [];
    this.state = '';
    const show = settings.lyrics && song && song.bars.some(b => b.right.some(it => it.lyric));
    box.hidden = !show;
    box.parentElement.classList.toggle('with-words', !!show);
    if (!show) return;
    const fa = /[\u0600-\u06FF]/.test(song.lyrics);
    box.lang = fa ? 'fa' : 'en';
    this.at = fa ? 1 - LYRIC_AT : LYRIC_AT;
    // (The window reads left to right, whatever the words do, so that the
    // strip's place in it is counted the same way for both.)
    const win = document.createElement('span'), strip = document.createElement('span');
    win.className = 'window';
    win.dir = 'ltr';
    strip.className = 'strip';
    strip.dir = fa ? 'rtl' : 'ltr';
    for (const bar of song.bars) for (const it of bar.right) {
      if (!it.lyric) continue;
      const s = document.createElement('span');
      // (Two words sung on one note, joined by ‿ on the sheet: here a space.)
      // (Its own span, styled as it's sung: the joiners keep a split
      // Persian word's letters joined, as on the sheet.)
      s.textContent = (it.lyric.shown || it.lyric.text).replaceAll('‿', ' ') + (it.lyric.more ? '' : ' ');
      strip.append(s);
      this.items.push({ t: it.t, end: it.t + it.dur, x: 0, el: s });
    }
    win.append(strip);
    box.append(win);
    this.win = win;
    this.strip = strip;
    // Measured when their sizes change (the view shown, the font come, the
    // screen turned), not at each frame.
    this.sizes ||= new ResizeObserver(() => this.measure());
    this.sizes.disconnect();
    this.sizes.observe(win);
    this.sizes.observe(strip);
    this.measure();
  },
  measure() {
    if (!this.items?.length) return;
    this.width = this.win.clientWidth;
    for (const x of this.items) x.x = x.el.offsetLeft + x.el.offsetWidth / 2;
    this.place(this.beat ?? 0);
  },
  // The strip's point sung at a beat: each syllable's middle as its note
  // starts, evenly on to the next.
  point(beat) {
    const all = this.items, i = all.findLastIndex(x => x.t <= beat);
    if (i < 0) return all[0].x;
    if (i === all.length - 1) return all[i].x;
    return all[i].x + (all[i + 1].x - all[i].x) * (beat - all[i].t) / (all[i + 1].t - all[i].t);
  },
  // Where the strip is depends on the beat alone, so that pausing, moving
  // about in the song and any speed just work.  Averaged over the beats
  // around: long and short syllables would jerk it.
  place(beat) {
    let x = 0;
    const n = 16;
    for (let k = 0; k < n; k++) x += this.point(beat + LYRIC_SMOOTH * ((2 * k + 1) / n - 1)) / n;
    this.strip.style.transform = `translateX(${(this.width * this.at - x).toFixed(2)}px)`;
  },
  update(beat) {
    this.beat = beat;
    if (!this.items?.length) return;
    this.place(beat);
    const i = this.items.findLastIndex(x => x.t <= beat);
    const over = i >= 0 && beat >= this.items[i].end + 0.05;
    const state = `${i} ${over}`;
    if (state === this.state) return;
    this.state = state;
    this.items.forEach((x, j) => {
      x.el.classList.toggle('now', j === i && !over);
      x.el.classList.toggle('sung', j < i || (j === i && over));
    });
  },
};
let song = null;

// No finger to choose the cat by (the piano, or a key she plays herself in
// a song): the five take turns, a different one at each tap.
let lastCat = 0;
const nextCat = () => (lastCat = 1 + (lastCat + Math.floor(Math.random() * 4)) % 5);

// The cats on a keyboard's keys (the song's, or the piano's).
function catsOn(kb, layer) {
  const cats = new Map(); // midi → its cat element, while on the key
  const place = (el, k) => {
    const size = Math.min(k.black ? kb.geometry.whiteWidth * 0.95 : k.w * 0.95, 70);
    el.style.width = `${size}px`;
    el.style.left = `${k.x + k.w / 2 - size / 2}px`;
  };
  // Its key struck again with the cat still on it (paused, a lit note she
  // plays herself): it jumps where it is.  (Not one only now arriving:
  // that's its jump.)
  const again = ({ el }) => {
    if (!el.classList.contains('again') && el.getAnimations().some(a => a.playState === 'running')) return;
    el.classList.remove('again'); void el.offsetWidth; el.classList.add('again');
  };
  const draw = (el, finger) => {
    el.innerHTML = catSvg(catFor(finger));
    el.dataset.flower = catFor(finger).flower;
  };
  return {
    // The finger's cat (none known: the next one's turn).  With the Cats
    // sound it's the one meowing, for `secs` (none: it's silent), after its M
    // (a song's note has that before the beat).
    on(midi, finger, secs, hum, faint = false) {
      if (!settings.cats || !kb.geometry) return;
      const k = kb.geometry.keys[midi];
      if (!k) return;
      let c = cats.get(midi);
      if (c) {
        c.count++;
        if (!faint) c.el.classList.remove('faint');
        // (Struck by her a little early, and now the song's note is here:
        // it's its finger's cat from now on.)
        if (finger && !c.finger) { c.finger = finger; draw(c.el, finger); }
        again(c);
        this.sing(midi, secs, hum);
        return;
      }
      const el = document.createElement('div');
      el.className = 'cat' + (k.black ? ' on-black' : '') + (faint ? ' faint' : '');
      place(el, k);
      draw(el, finger || nextCat());
      layer.append(el);
      cats.set(midi, { el, finger, count: 1 });
      this.sing(midi, secs, hum);
    },
    sing(midi, secs, hum) { if (secs && meowing() && cats.has(midi)) meow(cats.get(midi).el, secs, hum); },
    // (One's mouth shut, or every one's.)
    hush(midi) { for (const [m, c] of cats) if (midi === undefined || m === midi) hush(c.el); },
    off(midi) {
      const c = cats.get(midi);
      if (!c || --c.count > 0) return;
      cats.delete(midi);
      hush(c.el);
      c.el.classList.add('leaving');
      setTimeout(() => { if (c.el.classList.contains('leaving')) c.el.remove(); }, 380);
    },
    again(midi) { if (cats.has(midi)) again(cats.get(midi)); },
    faint(midi, is) { cats.get(midi)?.el.classList.toggle('faint', is); },
    // (The keys drawn again, narrower: each cat stays on its own.)
    moved() {
      for (const [midi, c] of cats) if (kb.geometry.keys[midi]) place(c.el, kb.geometry.keys[midi]);
    },
    clear() {
      for (const c of cats.values()) c.el.remove();
      cats.clear();
    },
  };
}
const songCats = catsOn(keyboard, $('#catlayer'));
const catOn = (...a) => songCats.on(...a);
const catOff = midi => songCats.off(midi);
const clearCats = () => songCats.clear();

// The two hands, their fingers lit as they play (with the fingers on).
const hands = new Hands($('#hand-left'), $('#hand-right'));
// Paused, a lit finger tapped on the hands plays its note(s) and hops,
// its cat too: to hear what each finger is holding down.  While the song waits for her,
// the finger it waits for strikes its key, held as long as the tap, and
// the song goes on.
$('#hands').addEventListener('pointerdown', e => {
  const d = e.target.closest('.digit.on');
  const need = player.pending();
  if (!d || (player.playing && !need)) return;
  e.preventDefault();
  const hand = d.closest('.hand').dataset.hand, f = +d.dataset.f;
  const hers = need ? player.gates[player.gate].notes.filter(n => n.hand === hand && n.finger === f && need.has(n.midi)).map(n => n.midi) : [];
  if (hers.length) {
    for (const m of hers) press(m);
    const up = u => {
      if (u.pointerId !== e.pointerId) return;
      for (const t of ['pointerup', 'pointercancel']) removeEventListener(t, up);
      for (const m of hers) release(m);
    };
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, up);
    return;
  }
  const notes = [...player.on].filter(n => n.hand === hand && n.finger === f);
  if (!notes.length) return;
  unlock();
  for (const n of notes) { playNote(n.midi, 0, 0.8); songCats.again(n.midi); songCats.sing(n.midi, 0.8, SHUT); }
  d.classList.remove('hop'); void d.getBoundingClientRect(); d.classList.add('hop');
});
const showHands = () => $('.falling-view').classList.toggle('with-hands', settings.fingers);
showHands();

// A song's tune, for the cats at its end: the right hand's notes, the top
// one of a chord (the left's, if it's alone), with their fingers.  (As far as
// the first koron: a cat has a key to sit on.)
function tuneOf(s) {
  const tops = new Map(), hand = s.notes.some(n => n.hand === 'right') ? 'right' : 'left';
  const end = s.notes.find(n => n.koron)?.t ?? Infinity;
  for (const n of s.notes) if (n.hand === hand && n.finger && n.t < end && !(tops.get(n.t)?.midi > n.midi)) tops.set(n.t, n);
  return [...tops.values()].sort((a, b) => a.t - b.t).map(n => ({ midi: n.midi, finger: n.finger }));
}

// (The app's own notes, from the speaker: not hers.  A koron is heard as
// either of the keys it's between.)
const ownNote = n => { for (const m of n.koron ? [n.midi, n.midi - 1] : [n.midi]) listener?.hush(m, 60 / player.bpm * n.dur + 0.3); };
// A koron is between two keys, so it's always the app's, whoever's hand it's
// in: the song doesn't wait for it, and no key, finger or cat goes with it.
const sounds = n => n.koron ? !settings.mute : appPlays(n.hand);

let rounds = 0;   // of the loop, so far
const player = new Player({
  onBeat: beat => {
    const shown = player.shownAt(beat);   // (a loop counted in: at its start)
    if (settings.view === 'falling') { falling.draw(beat, player.bpm, player.loop); lyricLine.update(shown); chordLine.update(shown); if (settings.fingers) hands.next(player.pending() ? null : shown, player.bpm, player.loop?.to); }
    else sheet.update(shown, shown !== beat);
    countdown();
    syncAwait();
    if (!seeking) $('#seek').value = Math.max(0, shown);   // (the lead-in: at the very start)
  },
  onNoteOn: n => {
    // (One due with a note of hers the song waits for sounds once that's
    // struck: strikeHers.)
    const now = sounds(n) && !player.pending();
    if (now) ownNote(n);
    if (n.koron) return;
    keyboard.light(n.midi, n.hand, { ...parts(n), faint: faint(n.hand) }); catOn(n.midi, n.finger, now && 60 / player.bpm * n.dur, undefined, faint(n.hand)); hands.on(n);
  },
  onNoteOff: n => { if (!n.koron) { keyboard.unlight(n.midi); catOff(n.midi); hands.off(n); } },
  // (A round of the loop: a cat for it, if she's playing any of it.)
  onRound: seconds => {
    rounds++;
    if (!away && settings.cats && !songHands().every(appPlays)) roundDone($('#play .stage'), rounds, seconds * 1000);
  },
  // (Played to the end away from it: put away, and the bar goes.)
  onEnd: () => {
    if (song) {
      // Played to the end: its check on the list, and (here, with the
      // cats on) a party, bigger the first time for this song.
      const done = store.get('finished', []);
      const first = !done.includes(song.id);
      if (first) store.set('finished', [...done, song.id]);
      document.querySelector(`#songs a[href="#/play/${song.id}"]`)?.classList.add('played');
      if (!away && settings.cats) celebrate({ first, things: FEASTS[feast]?.things, tune: tuneOf(song) });
    }
    if (away) { clearCats(); song = null; away = false; }
    deaf();   // (played to the end: the microphone closed till Play)
    syncPlaying();
  },
});
player.speed = settings.speed;
// A note sounds when the app plays its hand.
player.soundFor = sounds;
// (The beat's clicks: soft with the app playing both hands; full once she plays, on her own piano.)
player.softClicks = () => songHands().every(appPlays);
// Wait for me: the song waits for the notes of her hands.  (Again whenever
// the hands change.)
const applyWait = () => player.setWait(settings.wait ? n => !apps(n.hand) && !n.koron : null);
applyWait();
// While it waits, the keys to strike beat (her finger's colour, as lit);
// each struck one of a chord stops.
let awaiting = '', awaitKeys = null;
function syncAwait() {
  const need = player.pending(), now = need ? [...need].join() : '';
  if (now === awaiting && awaitKeys === keyboard.keys) return;   // (the keys drawn again: again)
  awaiting = now; awaitKeys = keyboard.keys;
  for (const k of Object.values(keyboard.keys)) k.classList.toggle('await', !!need?.has(+k.dataset.midi));
}

// She struck a key: true if the song was waiting for it, and then, with the
// cats on, a few of its finger's flowers fly up from it.
function strikeHers(midi, any) {
  const note = player.gates[player.gate]?.notes.find(n => n.midi === midi);
  const at = player.pending() && player.stop;
  if (!player.strike(midi, any)) return false;
  syncAwait();
  // (The app's notes due with it, lit already, sound now.)
  if (at !== null && player.stop !== at) for (const n of player.on) {
    if (n.t < at - 1e-6 || !sounds(n)) continue;
    ownNote(n);
    if (!n.koron) songCats.sing(n.midi, 60 / player.bpm * n.dur);
  }
  const key = keyboard.keys[midi], host = $('#play .stage');
  if (settings.cats && note && key && !away) {
    const k = key.getBoundingClientRect();
    petalsUp(host, k.left + k.width / 2 - host.getBoundingClientRect().left, note.finger);
  }
  return true;
}

// Tapping a key plays it (whatever the mode), and its cat jumps; it
// sounds until let go.  Several at once, as on a piano.
const held = new Map();   // midi → stop
function press(midi, velocity) {   // (how hard: a MIDI keyboard's; else as the app's own)
  if (held.has(midi)) return;
  unlock();
  held.set(midi, holdNote(midi, velocity));
  listener?.hush(midi, 2);
  // Waiting for her: the right key lets the song go on (its finger's cat
  // is already on it); a wrong one, while it waits, flashes, and the song
  // waits on.
  if (settings.wait && player.playing) {
    if (strikeHers(midi)) { songCats.sing(midi, Infinity, SHUT); return; }
    if (player.pending()) {
      const k = keyboard.keys[midi];
      k?.classList.remove('wrong'); void k?.offsetWidth; k?.classList.add('wrong');
    }
  }
  catOn(midi, 0, Infinity, SHUT);
}
function release(midi) {
  held.get(midi)?.();
  held.delete(midi);
  songCats.hush(midi);
  catOff(midi);
}
keyboard.onPress = press;
keyboard.onRelease = release;

// ---- Just a piano ----
// No song: big keys, an octave or more as the screen has room for (two on
// a tablet), arrows to move them; the note's name, big, as it's played;
// the cats.  Its lowest C is kept.
const pianoKb = new Keyboard($('#piano-keyboard'));
const pianoCats = catsOn(pianoKb, $('#piano-catlayer'));
const pianoHeld = new Map();
let pianoLow = store.get('pianoLow', 48);   // C3
// How many octaves: as many as she's chosen, by the ends of the map's
// frame, if the screen has room for them (a white key 20px at least); or as
// many as suit it.  (Two, at least, on a phone held sideways: keys a finger wide.)
let pianoChosen = store.get('pianoOctaves', null);
const pianoSuits = () => { const w = $('#piano-keyboard').clientWidth; return Math.max(w >= 700 ? 2 : 1, Math.min(3, Math.round(w / 560))); };
const pianoMost = () => Math.max(1, Math.min(7, Math.floor(($('#piano-keyboard').clientWidth / 20 - 1) / 7)));
const pianoOctaves = () => Math.max(1, Math.min(pianoMost(), pianoChosen ?? pianoSuits()));
// A key's name, as the notes are named (letters if none is chosen).
const STEP = ['C', 'C', 'D', 'E', 'E', 'F', 'F', 'G', 'A', 'A', 'B', 'B'], ALTER = [0, 1, 0, -1, 0, 0, 1, 0, -1, 0, -1, 0];
const keyName = midi => labelFor({ pitch: { step: STEP[midi % 12], alter: ALTER[midi % 12] } }, settings.names === 'none' ? 'letters' : settings.names);
// Where the keys on screen are, on a whole piano (its 52 white keys, A0
// to C8, and the black ones): those framed in red, a dot on middle C.
// The same in every naming (Do and دو have no octave numbers).
const whiteIndex = m => { let i = 0; for (let k = 21; k < m; k++) if (!isBlack(k)) i++; return i; };
function drawOctaveMap(lo, hi) {
  const a = whiteIndex(lo), b = whiteIndex(hi) + 1;
  let keys = '';
  for (let m = 21; m <= 108; m++) {
    const x = whiteIndex(m);
    keys += isBlack(m) ? `<rect class="b" x="${x - 0.32}" y="0" width="0.64" height="4.2" />`
      : `<rect class="w${m >= lo && m <= hi ? ' in' : ''}" x="${x}" y="0" width="1" height="7" />`;
  }
  // (The black keys after the white, to lie on them.)
  keys = keys.replace(/(<rect class="b"[^>]*>)/g, '') + keys.match(/<rect class="b"[^>]*>/g).join('');
  $('#octave-map').innerHTML = keys
    + `<circle class="mid" cx="${whiteIndex(60) + 0.5}" cy="5.8" r="0.34" />`
    + `<rect class="win" x="${a}" y="-0.25" width="${b - a}" height="7.5" rx="0.7" />`
    + [a, b].map(x => `<rect class="end" x="${x - 0.9}" y="1.2" width="1.8" height="4.6" rx="0.9" />`).join('');
  $('#octave-map').dataset.from = lo;
}
function layoutPiano() {
  if ($('#piano').hidden) return;
  const n = pianoOctaves();
  pianoLow = Math.max(24, Math.min(108 - 12 * n, pianoLow));
  pianoWide = null;
  buildPiano([pianoLow, pianoLow + 12 * n]);
}
// (Wider, for a MIDI keyboard's keys beyond those on screen: all she has
// played, till the keys are moved or the page is left.  They're played
// there, so they needn't be a finger wide here.)
let pianoWide = null;
const pianoRange = () => pianoWide || [pianoLow, pianoLow + 12 * pianoOctaves()];
function widenPiano(midi) {
  const [lo, hi] = pianoRange();
  if (midi >= lo && midi <= hi) return;
  pianoWide = [Math.max(21, Math.min(lo, 12 * Math.floor(midi / 12))), Math.min(108, Math.max(hi, 12 * Math.ceil(midi / 12)))];
  // (The keys down stay down, their cats on them.)
  const down = Object.keys(pianoKb.keys).filter(m => pianoKb.keys[m].classList.contains('pressed'));
  buildPiano(pianoWide, true);
  for (const m of [...down, ...pianoHeld.keys()]) pianoKb.keys[m]?.classList.add('pressed');
}
function buildPiano(range, held = false) {
  pianoKb.build(range, { exact: true });
  pianoKb.setLabels(labels());
  if (held) pianoCats.moved(); else pianoCats.clear();
  drawOctaveMap(...range);
  $('#piano-note').replaceChildren();   // (over keys that have moved)
}
// A key struck, by her or played back: its cat, its name, big.
function pianoStruck(midi) {
  pianoCats.on(midi, 0, Infinity, SHUT);
  namePiano(midi);
}
// The names of the keys held down together, each over its key, a black
// one's always a row higher than the white ones': each has its place.
// They stay once let go, to be read.  A key let go while others are held:
// its name goes too, but not at once, so a chord let go a finger at a time
// stays whole, and a tune's notes, overlapping a little, pass.
let nameTimer = 0;
function namePiano(struck = null) {
  clearTimeout(nameTimer);
  const down = Object.keys(pianoKb.keys).map(Number).filter(m => m === struck || pianoKb.keys[m].classList.contains('pressed')).sort((a, b) => a - b);
  if (!down.length) return;
  const p = $('#piano-note'), had = new Map([...p.children].map(s => [+s.dataset.midi, s]));
  const persian = settings.names === 'persian';
  const names = down.map(m => {
    const s = had.get(m) || document.createElement('span');
    s.dataset.midi = m;
    s.textContent = keyName(m);
    s.lang = persian ? 'fa' : 'en';
    s.className = (isBlack(m) ? 'black' : '') + (m === struck ? ' struck' : '');
    return s;
  });
  // The size: the same however many are held, so none jumps as another
  // joins it: as big as lets every key's name on screen lie beside its
  // neighbours', in two rows.  (On many narrow keys that's tiny: STEADY at
  // least, smaller only if those held need it.)
  const area = p.getBoundingClientRect(), BIG = 100, STEADY = 28, LINE = persian ? 1.5 : 1.15;
  const all = Object.keys(pianoKb.keys).map(Number).sort((a, b) => a - b).map(m => {
    const s = document.createElement('span');
    s.textContent = keyName(m);
    s.lang = persian ? 'fa' : 'en';
    return { m, s };
  });
  p.style.fontSize = `${BIG}px`;
  p.replaceChildren(...all.map(n => n.s));
  for (const n of all) {
    const k = pianoKb.keys[n.m].getBoundingClientRect();
    Object.assign(n, { black: isBlack(n.m), x: k.left + k.width / 2 - area.left, w: n.s.offsetWidth });
  }
  const inRows = list => [list.filter(n => !n.black), list.filter(n => n.black)].filter(r => r.length);
  const beside = rows => Math.min(...rows.flatMap(r => r.slice(1).map((n, i) => 0.92 * (n.x - r[i].x) / ((n.w + r[i].w) / 2))));
  const at = all.filter(n => down.includes(n.m)), rows = inRows(at);
  at.forEach((n, i) => { n.s = names[i]; });
  const fit = Math.min(1, area.height / (2 * LINE * BIG), Math.max(STEADY / BIG, beside(inRows(all))), beside(rows));
  const size = BIG * fit;
  p.replaceChildren(...names);
  p.style.fontSize = `${size}px`;
  for (const n of at) {
    const half = n.w * fit / 2;
    n.s.style.left = `${Math.max(half + 4, Math.min(area.width - half - 4, n.x)) - half}px`;
    n.s.style.bottom = `${n.black ? LINE * size : 0}px`;
    n.s.style.lineHeight = LINE;
  }
  // (The same one again: it jumps again.)
  if (had.has(struck)) had.get(struck).getAnimations().forEach(a => { a.cancel(); a.play(); });
}
function pianoLift(midi) {
  pianoCats.off(midi);
  clearTimeout(nameTimer);
  nameTimer = setTimeout(namePiano, 250);
}
pianoKb.onPress = (midi, velocity) => {
  if (pianoHeld.has(midi)) return;
  unlock();
  pianoHeld.set(midi, holdNote(midi, velocity));
  pianoStruck(midi);
  recorder.press(midi);
};
pianoKb.onRelease = midi => {
  pianoHeld.get(midi)?.();
  pianoHeld.delete(midi);
  pianoLift(midi);
  recorder.release(midi);
};

// ---- Space Cats ----
// The game (space.js): its keys, the same all along; the card before and
// after a round; the round so far in the bar, a flower for each cat found.
const spaceKb = new Keyboard($('#space-keyboard'), { slides: false });   // (a finger slid along them all would find any note)
const spaceHeld = new Map();
// (A note's name as it's written there, F sharp or G flat.)
const spaceName = n => labelFor({ pitch: n }, settings.names === 'none' ? 'letters' : settings.names);
const space = new SpaceCats({
  sky: $('#sky'), kb: spaceKb, onChange: syncSpace,
  name: n => ({ text: spaceName(n), lang: settings.names === 'persian' ? 'fa' : '' }),
  show(note, on) {
    const { midi, hand } = note;
    const k = spaceKb.keys[midi];
    if (on) spaceKb.light(midi, hand, { name: spaceName(note) }); else spaceKb.unlight(midi);
    k?.classList.toggle('await', on);
  },
});
// How to play each game, in a few steps: on its card, before a round and
// paused.  (The space bar, where there's likely one.)
const SPACE_BAR = matchMedia('(hover: hover) and (pointer: fine)').matches ? ', or press the space bar,' : '';
const HOW_TO = {
  space: ['Read the cat’s note and play it, before the cat comes down.', `Not sure? Tap the sky${SPACE_BAR} to hear the note.`],
  copy: ['The cats sing two notes: each cat has its own.', 'You play the same two.', 'They add one more, and again it’s you!', `Forgot? Tap the sky${SPACE_BAR} to hear it again.`],
  walk: ['Each note is a flowerpot. Jump right on the beat!', `To jump, play any key${SPACE_BAR ? ', tap the garden, or press the space bar or ↑' : ', or tap the garden'}.`, 'Count along, and hold the long notes for a long jump.'],
  burglar: ['The cats locked a tune in the safe: five notes of a song.', 'Play five notes to try the lock. The first one is given.', 'Green: right! An arrow: go higher, or lower. Blue: the right note, in another octave.', 'Six tries. After three, you can hear the tune once.'],
};
function howTo(id, el = $(`#${id}-card .cc-steps`)) {
  el.replaceChildren(...HOW_TO[id].map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
  return el;
}
howTo('space');
howTo('walk');
const spaceOn = () => space.state !== 'ready' && space.state !== 'over';
spaceKb.onPress = (midi, velocity) => {
  if (spaceHeld.has(midi)) return;
  unlock();
  spaceHeld.set(midi, holdNote(midi, velocity));
  listener?.hush(midi, 1);
  space.strike(midi);
};
spaceKb.onRelease = midi => { spaceHeld.get(midi)?.(); spaceHeld.delete(midi); };
// Which hand's notes, and the range of them (kept; once it was how many).
let spaceHand = store.get('spaceHand', 'right');
const spaceKnown = (n => typeof n === 'number' ? { right: n } : n)(store.get('spaceNotes', {}));
function chooseSpace(hand = spaceHand, known = spaceKnown[hand]) {
  const [lo, hi] = spaceRange(hand);
  space.choose(SPACE_NOTES[hand].filter(n => n.midi >= lo && n.midi <= hi), known);
}
function keepSpace() {
  spaceKnown[spaceHand] = space.chosen.map(n => n.id);
  store.set('spaceNotes', spaceKnown);
  store.set('spaceHand', spaceHand);
}
// The keys: the hand's notes', and as many more as fit, a finger wide.  (On
// a phone held upright, both hands' are the ones nearest middle C.)
const spaceRange = hand => $('#space-keyboard').clientWidth >= 700
  ? { right: [55, 84], left: [36, 65], both: [41, 79] }[hand] : { right: [60, 79], left: [41, 60], both: [48, 67] }[hand];
let spaceKeys = null;
space.blacks = store.get('spaceBlacks', false);
space.whites = store.get('spaceWhites', true) || !space.blacks;
function layoutSpace() {
  if ($('#space').hidden) return;
  // (In a round, the same keys, though the screen's turned.)
  if (!spaceOn()) {
    spaceKeys = spaceRange(spaceHand);
    if (space.state === 'ready') chooseSpace(); else chooseSpace(spaceHand, space.chosen.map(n => n.id));
  }
  spaceKb.build(spaceKeys, { exact: true });
  spaceKb.setLabels(labels());
  for (const m of spaceHeld.keys()) spaceKb.keys[m]?.classList.add('pressed');
  if (space.lit) space.show(space.lit, true);
  space.moved();
  syncChoice();
}
// The hand's notes as a small piano, the window over those chosen: on the
// card, and smaller, in the bar, while a round's on.
function drawRange(el, named = true) {
  const { notes, from, to, blacks, pool } = space, n = notes.length, lang = settings.names === 'persian' ? 'fa' : '';
  const across = `left:${from / n * 100}%;width:${(to - from + 1) / n * 100}%`;
  // (The colour in one piece, and the lines between the keys over it, one
  // drawing: keys with edges of their own left gaps, and uneven lines.)
  el.innerHTML = (pool.some(o => !o.alter) ? `<b class="on" style="${across}"></b>` : '')   // (only black ones: the white stay white)
    + `<svg viewBox="0 0 ${n} 1" preserveAspectRatio="none"><path d="${notes.map((o, i) => i ? `M${i} 0V1` : '').join('')}"/></svg>`
    + notes.map((o, i) => `<i class="w${pool.includes(o) ? ' in' : ''}" lang="${lang}"><span>${named ? keyName(o.midi) : ''}</span></i>`).join('')
    + notes.map((o, i) => i + 1 < n && notes[i + 1].midi - o.midi === 2 ? `<i class="b${blacks && i >= from && i < to ? ' in' : ''}" style="left:${(i + 1) / n * 100}%"></i>` : '').join('')
    + `<b class="win" style="${across}"></b>`;
  el.style.setProperty('--n', n);
  el.classList.toggle('many', n > 12);
}
// The card's choices: the hand; and on a small piano of its notes, a
// window over those to practise.
function syncChoice() {
  for (const b of document.querySelectorAll('[data-space-hand]')) b.classList.toggle('on', spaceHand === 'both' || b.dataset.spaceHand === spaceHand);
  drawRange($('#space-range'));
  drawRange($('#space-map'), false);
  for (const b of document.querySelectorAll('[data-space-keys]')) b.classList.toggle('on', space[b.dataset.spaceKeys]);
}
// (As the hands: the only one on, tapped, is the other's turn.)
for (const b of document.querySelectorAll('[data-space-keys]')) b.addEventListener('click', () => {
  const k = b.dataset.spaceKeys, other = k === 'whites' ? 'blacks' : 'whites';
  space[k] = !space[k];
  if (!space[k]) space[other] = true;
  store.set('spaceWhites', space.whites);
  store.set('spaceBlacks', space.blacks);
  syncChoice();
});
// The window: dragged by its middle it slides, by an end that end moves; a
// tap beside it brings it there.
{
  const el = $('#space-range');
  let drag = null;
  const at = e => { const r = el.getBoundingClientRect(); return (e.clientX - r.left) / r.width * space.notes.length; };
  const move = e => {
    if (drag?.id !== e.pointerId) return;
    const d = Math.round(at(e) - drag.x), { from, to, part } = drag, last = space.notes.length - 1, was = `${space.from} ${space.to}`;
    if (part === 'start') space.range(Math.min(from + d, to - 1), to);
    else if (part === 'end') space.range(from, to + d);
    else { const s = Math.max(-from, Math.min(last - to, d)); space.range(from + s, to + s); }
    if (was !== `${space.from} ${space.to}`) syncChoice();
  };
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    const key = el.clientWidth / space.notes.length, x = at(e), wide = space.to + 1 - space.from;
    // (An end's grip: a finger's width out from it, and in, but leaving the middle a half.)
    const out = 26 / key, inn = Math.min(out, wide / 4), a = x - space.from, z = x - space.to - 1;
    if (x < space.from - out || x > space.to + 1 + out) {
      const s = Math.max(0, Math.min(space.notes.length - wide, Math.round(x - wide / 2)));
      space.range(s, s + wide - 1);
      syncChoice();
    }
    drag = { id: e.pointerId, x, from: space.from, to: space.to, part: a >= -out && a <= inn ? 'start' : z >= -inn && z <= out ? 'end' : 'all' };
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel']) el.addEventListener(type, e => { if (drag?.id === e.pointerId) { drag = null; keepSpace(); } });
}
// (Each hand with its clef: what it reads.)
for (const b of document.querySelectorAll('[data-space-hand]')) {
  const h = b.dataset.spaceHand, hand = h => `<svg class="hand-of ${h}" viewBox="2 2 19 21">${HAND}</svg>`;
  const clef = { left: '<svg class="clef" viewBox="0 -12 28 40"><text>\uE062</text></svg>', right: '<svg class="clef treble" viewBox="0 -46 28 74"><text>\uE050</text></svg>' };
  b.innerHTML = h === 'left' ? `${clef.left}${hand(h)}<span>Left</span>` : `<span>Right</span>${hand(h)}${clef.right}`;
}
for (const b of document.querySelectorAll('[data-space-hand]')) b.addEventListener('click', () => {
  // (Each on or off, but never both off: the only one on, tapped, is the other's turn.)
  const h = b.dataset.spaceHand, other = h === 'left' ? 'right' : 'left';
  spaceHand = spaceHand === 'both' || spaceHand === h ? other : 'both';
  chooseSpace(); keepSpace(); layoutSpace(); });
const STAR = '<path d="M0-11 3.2-3.8 11-3 5.2 2.3 6.8 10 0 6-6.8 10-5.2 2.3-11-3-3.2-3.8Z" fill="#ffc93c" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/>';
function syncSpace() {
  syncGameEar();
  const on = spaceOn(), done = on || space.state === 'over' ? space.done : [];
  $('#space-row').innerHTML = Array.from({ length: space.total }, (_, i) =>
    `<i class="${done[i] ? done[i].caught && !done[i].first ? 'done faint' : 'done' : ''}${space.state === 'caught' && !space.paused && i === done.length - 1 ? ' new' : ''}">${done[i]?.caught ? `<svg viewBox="-13 -13 26 26">${flowerSvg(done[i].finger)}</svg>` : ''}</i>`).join('');   // (faint: caught, but not at the first key)
  $('#space-card').hidden = on && !space.paused;
  $('#space-card .cc-steps').hidden = space.state === 'over';
  $('#space-pause').hidden = !on || space.paused;
  $('#space-restart').hidden = !space.paused;
  $('#space-ear').hidden = space.state === 'over';
  $('#space-these').hidden = true;   // (at a round's end only, below)
  $('#space-choice').hidden = on && !space.paused;
  $('#space-card').classList.toggle('mid', on);   // (paused: the notes can be changed, not the hand, whose keys these are)
  $('#space-map').classList.toggle('shown', on);
  if (on) drawRange($('#space-map'), false);
  wakeLock(on && !space.paused || player.playing);
  if (on) {
    if (space.paused) {
      $('#space-card h3').textContent = 'Paused';
      $('#space-card p').textContent = 'The cat is waiting for you.';
      $('#space-play').textContent = 'Go on';
      syncChoice();
    }
    return;
  }
  const { result } = space, over = space.state === 'over';
  $('#space-card h3').textContent = over ? result.perfect ? 'Perfect round!' : `${result.caught} of ${result.cats} cats saved!` : 'Space Cats';
  const say = $('#space-card p'), names = over ? [...new Set(result.found.map(spaceName))] : [];   // (once, though in two octaves)
  say.textContent = !over ? '' : names.length ? (result.perfect ? 'Every note on the first try: ' : 'On the first try: ') : 'Another round?';
  if (names.length) {
    const b = document.createElement('b');
    b.textContent = names.join(settings.names === 'persian' ? '، ' : ', ');
    if (settings.names === 'persian') { b.lang = 'fa'; b.dir = 'rtl'; }
    say.append(b);
  }
  // (The notes not found at once, still among those chosen, for a round of practice.)
  const these = over ? result.missed.filter(n => space.pool.includes(n)) : [], comma = settings.names === 'persian' ? '، ' : ', ';
  if (these.length) {
    const to = document.createElement('span'), b = document.createElement('b');
    to.className = 'these';
    b.textContent = [...new Set(these.map(spaceName))].join(comma);
    if (settings.names === 'persian') { b.lang = 'fa'; b.dir = 'rtl'; }
    to.append('To practice: ', b);
    say.append(to);
  }
  $('#space-these').hidden = !these.length;
  if (over && result.fresh.length) {
    const more = document.createElement('span');
    more.className = 'fresh';
    more.textContent = `New next time: ${result.fresh.map(n => keyName(n.midi)).join(settings.names === 'persian' ? '، ' : ', ')}`;
    say.append(more);
  }
  $('#space-play').textContent = over ? 'Play again' : 'Play';
  syncChoice();
  if (!over) return;
  keepSpace();
  if (result.caught && !space.still) {
    const layer = document.createElement('div');
    layer.className = 'celebrate';
    // (A perfect round: gold stars among the flowers, and the cats and the dogs jump for joy.)
    if (result.perfect) {
      burst(layer, 60, { most: 54, spread: 1.6, things: [STAR] });
      const row = document.createElement('div');
      row.className = 'space-party';
      row.innerHTML = [dogSvg(DOGS[0]), ...[1, 2, 3, 4, 5].map(k => `${catSvg(catFor(k))}<i class="helmet"></i>`), dogSvg(DOGS[1])]
        .map((svg, i) => `<span class="${i % 6 ? '' : 'dog-too'}" style="animation-delay:-${(i * 0.17).toFixed(2)}s">${svg}</span>`).join('');
      layer.append(row);
    } else burst(layer, 10 + result.caught);
    $('#space .stage').append(layer);
    setTimeout(() => layer.remove(), result.perfect ? 7000 : 4500);
  }
}
const spacePlay = these => { unlock(); if (spaceOn()) { space.pause(); return; } octave = spaceHand === 'left' ? -1 : 0; space.start({ these }); };   // (a computer's keys: from middle C, or the C below)
$('#space-play').addEventListener('click', () => spacePlay());
$('#space-these').addEventListener('click', () => spacePlay(space.result?.missed));
// (A menu of instruments open, on a computer: the keys are its own.)
const inMenu = e => CSS.supports('selector(:open)') && !!e.target.closest?.('select:open');
// (Enter: the card's button, while it's there; in a round, a note, midiFor.
// Caught first, so that it isn't both.)
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || $('#space').hidden || $('#space-card').hidden || inMenu(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat) spacePlay();
}, true);
// (The small piano in the bar: paused, to change the notes on the card.)
$('#space-map').addEventListener('click', () => { if (spaceOn()) space.pause(); });
// (A tap on the sky, or the cat, sounds its note; paused, goes on.  Not by
// the keys, where a finger slips while playing.)
$('#sky').addEventListener('click', e => {
  if (!spaceOn() || e.clientY > box($('#sky')).bottom - 30) return;
  if (space.paused) space.pause(false); else space.hear();
});

let spaceSaid = null;   // (stops the last one)
space.sound = midi => {
  unlock();
  spaceSaid?.();
  listener?.hush(midi, 1.4);
  spaceSaid = playNote(midi, 0, 1.2, 0.85);
};

// (A game left in a round is paused, there to go on with when she's back.)
function leaveSpace() {
  spaceSaid?.();
  if (spaceOn()) { keepSpace(); space.pause(true); } else space.stop();
  deaf();
  for (const m of [...spaceHeld.keys()]) spaceKb.onRelease(m);
  $('#space .celebrate')?.remove();
  wakeLock(player.playing);
}
// (Gone to another app or tab: paused, to go on with when she's back.  On a
// computer the page may still be in sight behind the other's window, and
// not count as hidden: it only loses the focus.)
window.addEventListener('blur', () => space.pause(true));
document.addEventListener('visibilitychange', () => { if (document.hidden) space.pause(true); });
// The stars that twinkle: scattered, one to each square of a grid (none
// in a clump), every fifth a big one, each at its own pace.
function twinkle(el, cols, rows) {
  const r = (a, b) => a + Math.random() * (b - a);
  el.innerHTML = Array.from({ length: cols * rows }, (_, i) => {
    const size = i % 5 === 2 ? r(13, 19) : r(5, 9), slow = r(1.8, 4.5);
    return `<svg viewBox="-6 -6 12 12" style="left:${((i % cols + r(.1, .85)) / cols * 100).toFixed(1)}%;top:${((Math.floor(i / cols) + r(.1, .85)) / rows * 100).toFixed(1)}%;`
      + `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;animation-duration:${slow.toFixed(2)}s;animation-delay:-${r(0, slow).toFixed(2)}s"><path d="M0-6Q.7-.7 6 0Q.7.7 0 6Q-.7.7-6 0Q-.7-.7 0-6Z"/></svg>`;
  }).join('');
}
twinkle($('#space .night'), 7, 4);
twinkle($('.space-link .night'), 5, 2);
twinkle($('#copy .night'), 7, 4);
twinkle($('.copy-link .night'), 5, 2);
// ---- Copycat ----
// The game (copycat.js): its keys, the same all through a tune; the card
// before and after it.
const copyKb = new Keyboard($('#copy-keyboard'), { slides: false });
const copyHeld = new Map();
const copy = new Copycat({
  sky: $('#copy-sky'), trail: $('#copy-trail'), onChange: syncCopy,
  sing: (midi, seconds) => { listener?.hush(midi, seconds + 0.1); return playNote(midi, 0, seconds * 0.95, 0.85); },
  listening: () => !!listener?.on,
  light(note, on) {
    const { midi } = note;
    if (on) copyKb.light(midi, 'right', { name: settings.names === 'none' ? '' : labelFor(note, settings.names) }); else copyKb.unlight(midi);
    copyKb.keys[midi]?.classList.toggle('await', on);
  },
});
const copyOn = () => copy.state !== 'ready' && copy.state !== 'over';
copyKb.onPress = (midi, velocity) => {
  if (copyHeld.has(midi)) return;
  unlock();
  copyHeld.set(midi, holdNote(midi, velocity));
  listener?.hush(midi, 1);
  copy.strike(midi);
};
copyKb.onRelease = midi => { copyHeld.get(midi)?.(); copyHeld.delete(midi); };
let copyTunes = null;   // (all of them, easy to hard: made when first asked for)
const tunes = () => copyTunes ||= openings(SONGS.map(prepare));
const copyWide = () => $('#copy-keyboard').clientWidth >= 700;
function layoutCopy() {
  if ($('#copy').hidden) return;
  copyKb.build(copy.tune ? rangeFor(copy.tune, copyWide()) : copyWide() ? [55, 84] : [60, 79], { exact: true });
  copyKb.setLabels(labels());
  for (const m of copyHeld.keys()) copyKb.keys[m]?.classList.add('pressed');
  if (copy.lit) copy.light(copy.lit, true);
}
function syncCopy() {
  const on = copyOn() && !copy.paused, over = copy.state === 'over', { result } = copy;
  syncGameEar();
  $('#copy-ear').hidden = over;
  $('#copy-card').hidden = on;
  $('#copy-pause').hidden = !on;
  $('#copy-restart').hidden = !copy.paused;
  $('#copy-card').classList.toggle('told', over);
  wakeLock(on || player.playing);
  if (on) return;
  // (Which song it was: told only now.)
  const song = over && result.song, say = $('#copy-card .cc-tell');
  $('#copy-card h3').textContent = over ? 'That was ' : copy.paused ? 'Paused' : 'Copycat';
  if (over) {
    const name = document.createElement('span');   // (kept on a line, if it fits one)
    name.textContent = `${song.title}!`;
    $('#copy-card h3').append(name);
  }
  say.replaceChildren();
  if (copy.paused) { const p = document.createElement('p'); p.textContent = 'The cats are waiting for you.'; say.append(p); }
  if (!over) {
    const steps = document.createElement('ol');
    steps.className = 'cc-steps';
    say.append(howTo('copy', steps));
    if (!copy.paused) say.append('Play it to the end to find out which song it is.');
  }
  if (song?.titleFa) {
    const fa = document.createElement('span');
    fa.className = 'fa';
    fa.lang = 'fa';
    fa.dir = 'rtl';
    fa.textContent = song.titleFa;
    say.append(fa);
  }
  if (over) say.append([song.meaning && `“${song.meaning}”.`, copy.show === 'all' ? (result.misses ? 'You copied it to the very end.' : 'You copied it all, and not one wrong note!') : result.misses ? 'You played it by ear.' : 'All of it by ear, and not one wrong note!'].filter(Boolean).join(' '));
  $('#copy-song').hidden = !over;
  $('#copy-retry').hidden = !over || !result.misses;   // (all right: nothing to better)
  if (over) $('#copy-song').href = `#/play/${song.id}`;
  $('#copy-play').textContent = over ? 'Next tune' : copy.paused ? 'Go on' : 'Play';
  if (!over || result.counted) return;   // (come back to: counted already)
  result.counted = true;
  // (The same one tried again: no nearer to harder ones, or further.)
  if (song.id !== store.get('copyHeard', [])[0]) store.set('copySkill', skillAfter(store.get('copySkill', 0), result.misses, tunes().length));
  store.set('copyHeard', [song.id, ...store.get('copyHeard', []).filter(id => id !== song.id)].slice(0, 20));
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const layer = document.createElement('div');
    layer.className = 'celebrate';
    burst(layer, result.misses ? 24 : 50, { most: 52, spread: 1, things: result.misses ? [] : [STAR] });
    $('#copy .stage').append(layer);
    setTimeout(() => layer.remove(), 5000);
  }
}
function copyPlay(tune) {
  unlock();
  if (copy.paused) { copy.pause(false); return; }
  if (copyOn()) { copy.again(); return; }
  $('#copy .celebrate')?.remove();
  tune ||= pickTune(tunes(), store.get('copySkill', 0), store.get('copyHeard', []));
  copy.stop();
  copy.tune = tune;
  layoutCopy();
  // (A computer's keys: from the C at or below its lowest note.)
  octave = Math.floor((Math.min(...tune.notes.map(n => n.midi)) - 60) / 12);
  // (Seen as well as heard: the first few all of it, then a while the new note.)
  const heard = store.get('copyHeard', []).length;
  copy.start(tune, { show: heard < 3 ? 'all' : heard < 10 ? 'new' : 'none' });
}
$('#copy-play').addEventListener('click', () => copyPlay());
$('#copy-retry').addEventListener('click', () => copyPlay(copy.tune));
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || $('#copy').hidden || $('#copy-card').hidden || inMenu(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat) copyPlay();
}, true);
// (In her turn, a tap on the sky or the cats: sung again.)
$('#copy-sky').addEventListener('click', () => { if (copy.paused) copy.pause(false); else copy.again(); });
// (The moon, and Space Cats' suns, to pull about: silent, the one a game for the ear.)
tossable($('#space .stage'), document.querySelectorAll('.solaris b'), { floats: true, under: $('#sky') });
tossable($('#copy .stage'), [$('.cc-town b')], { floats: true, under: $('#copy-sky') });
// (To the song it named: the card kept, to come back to.)
function leaveCopy(kept) {
  deaf();
  if (copyOn()) copy.pause(true);
  else if (!kept || copy.state !== 'over') {
    copy.stop();
    copy.tune = null;
  }
  for (const m of [...copyHeld.keys()]) copyKb.onRelease(m);
  $('#copy .celebrate')?.remove();
  wakeLock(player.playing);
}
$('.copy-cats').innerHTML = [5, 1].map(k => `<span>${catSvg(catFor(k))}</span>`).join('');

// (The front page's card: one of them.)
$('.space-cat').innerHTML = `${catSvg(catFor(4))}<i class="helmet"></i>`;
// (To play with, dragged about their cards and thrown: each roof cat with
// its finger's note, C to G; the one in space, high ones, as they come.)
const SPARKS = [72, 76, 79, 84];
tossable($('.copy-link'), $('.copy-cats').children, { sound: (cat, hard) => { unlock(); playNote(cat.nextElementSibling ? 67 : 60, 0, 0.5, 0.7 * hard); } });
tossable($('.space-link'), [$('.space-cat')], { floats: true, sound: (cat, hard) => { unlock(); playNote(SPARKS[Math.floor(Math.random() * SPARKS.length)], 0, 0.6, 0.5 * hard); } });

// ---- Catwalk ----
// The game (catwalk.js): any of its keys is a jump, and so are the space
// bar and a tap on the garden; Enter pauses.  Its clock is the audio's, less the speaker's
// delay: so what's seen, and when she's to tap, is as the click is heard.
const walkKb = new Keyboard($('#walk-keyboard'), { slides: false });
const walkHeld = new Map();
let walkDelay = null, walkFrom = 0, walkSilent = false;
const speakerDelay = ctx => Math.min(0.35, ctx.outputLatency || ctx.baseLatency || 0);
const walkClock = frame => {
  const ctx = audioContext();
  // (No sound to be had, after a moment: without it.)
  if (!walkSilent && walkDelay === null && ctx?.state !== 'running') {
    if (performance.now() - walkFrom < 1500) return null;
    walkSilent = true;
  }
  if (walkSilent) return (frame ?? performance.now()) / 1000;
  // (Told only once it sounds; then followed slowly, not to be seen.)
  walkDelay = walkDelay === null ? speakerDelay(ctx) : walkDelay + (speakerDelay(ctx) - walkDelay) * 0.01;
  return steady(ctx, frame) - walkDelay;
};
const walkWhen = at => { const ctx = audioContext(); return ctx ? walk.manual || walkSilent ? ctx.currentTime + at - walk.time : walk.from + at + (walkDelay || 0) : 0; };
const walk = new Catwalk({
  sky: $('#walk-sky'), now: walkClock, onChange: syncWalk,
  click: (at, strong) => playClick(walkWhen(at), strong === 2, !walk.hears, strong ? 1 : 0.5),   // (soft, but over her own piano)
  sound: (at, seconds) => { listener?.hush(67, at - walk.time + seconds); return playNote(67, walkWhen(at), seconds, 0.85); },
  lag: store.get('walkLag', 0), keepLag: lag => store.set('walkLag', +lag.toFixed(3)),
  earLag: store.get('walkEarLag', 0.05), keepEarLag: lag => store.set('walkEarLag', +lag.toFixed(3)),
});
// (What's chosen, and one that can be: 6/8 has fewer choices of notes.)
const walkable = c => {
  const time = TIMES[c?.time] ? c.time : 0;
  return { time, notes: Math.max(0, Math.min(TIMES[time].notes.length - 1, c?.notes | 0)), rests: !!c?.rests };
};
let walkChoice = walkable(store.get('walkChoice', null)), walkFog = !!store.get('walkFog', false);
const walkOn = () => walk.on && !walk.paused;
walkKb.onPress = (midi, velocity) => {
  if (walkHeld.has(midi)) return;
  walk.strike();   // (first: it's timed)
  unlock();
  listener?.hush(midi, 1);
  walkHeld.set(midi, holdNote(midi, velocity));
  walk.held = true;
};
walkKb.onRelease = midi => { walkHeld.get(midi)?.(); walkHeld.delete(midi); walk.held = walkHeld.size > 0; };
// (The garden, by a finger, or the space bar or ↑: held as a key is.)
const walkTap = by => { walk.strike(); unlock(); listener?.hush(67, 1); walkHeld.get(by)?.(); walkHeld.set(by, holdNote(67, 0.7)); walk.held = true; };
function layoutWalk() {
  if ($('#walk').hidden) return;
  walkKb.build($('#walk-keyboard').clientWidth >= 700 ? [55, 84] : [60, 79], { exact: true });
  walkKb.setLabels(labels());
  for (const m of walkHeld.keys()) walkKb.keys[m]?.classList.add('pressed');
  if (walk.on) walk.measure();
}
// How fast, in beats a minute: one for quarters, another for 6/8's dotted
// ones.  On a drum, as a song's tempo is (below), or by the buttons, a
// number at a time.
const MAELZEL = [
  40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 63, 66, 69, 72, 76, 80, 84, 88, 92, 96,
  100, 104, 108, 112, 116, 120, 126, 132, 138, 144, 152, 160, 168, 176, 184, 192, 200, 208,
];
const walkTempos = store.get('walkTempo', {}) || {}, walkDrum = $('#walk-tempo');
const walkPaces = () => { const { meter } = timeOf(walkChoice); return MAELZEL.filter(v => v >= meter.slowest && v <= meter.fastest); };
const walkTempo = () => { const { meter } = timeOf(walkChoice), want = +walkTempos[meter.group] || meter.tempo; return walkPaces().reduce((a, v) => Math.abs(v - want) < Math.abs(a - want) ? v : a); };
let walkDrumTimer = 0, walkDrumQuiet = false;
const walkDrumAt = () => Math.max(0, Math.min(walkDrum.childElementCount - 1, Math.round(walkDrum.scrollTop / (walkDrum.firstElementChild?.offsetHeight || 1))));
const markWalkDrum = () => { const at = walkDrumAt(); for (const [k, el] of [...walkDrum.children].entries()) el.classList.toggle('mid', k === at); };
function showTempo(behavior = 'instant') {
  const { meter } = timeOf(walkChoice), paces = walkPaces(), at = paces.indexOf(walkTempo());
  $('#walk-beat').innerHTML = beatIcon(meter);
  if (walkDrum.dataset.of !== String(paces)) {
    walkDrum.dataset.of = String(paces);
    walkDrum.innerHTML = paces.map(v => `<span data-bpm="${v}">${v}</span>`).join('');
  }
  $('#walk-slower').disabled = at === 0;
  $('#walk-faster').disabled = at === paces.length - 1;
  // (Not heard as the drum's own scrolling.)
  clearTimeout(walkDrumTimer);
  walkDrumQuiet = true;
  walkDrum.scrollTo({ top: at * (walkDrum.firstElementChild.offsetHeight || 0), behavior });
  walkDrumTimer = setTimeout(() => { walkDrumQuiet = false; markWalkDrum(); }, behavior === 'instant' ? 50 : 500);
  markWalkDrum();
}
function setWalkTempo(v) {
  if (v && v !== walkTempo()) { walkTempos[timeOf(walkChoice).meter.group] = v; store.set('walkTempo', walkTempos); }
  showTempo('smooth');
}
// (Flicked or scrolled: once it settles, the number in the middle; or at
// once, if she's off already.)
function settleWalkDrum() {
  if (walkDrumQuiet || !walkDrum.offsetHeight) return;
  const v = +walkDrum.children[walkDrumAt()]?.dataset.bpm;
  if (v && v !== walkTempo()) setWalkTempo(v);
}
walkDrum.addEventListener('scroll', () => {
  markWalkDrum();
  if (walkDrumQuiet) return;
  clearTimeout(walkDrumTimer);
  walkDrumTimer = setTimeout(settleWalkDrum, 140);
});
walkDrum.addEventListener('click', e => setWalkTempo(+e.target.dataset.bpm));
for (const [id, by] of [['#walk-slower', -1], ['#walk-faster', 1]]) $(id).addEventListener('click', () => { settleWalkDrum(); const paces = walkPaces(); setWalkTempo(paces[paces.indexOf(walkTempo()) + by]); });
$('#walk-times').innerHTML = TIMES.map((t, i) => `<button type="button" data-walk-time="${i}">${t.meter.time.join('/')}</button>`).join('');
// (A time tapped, the one chosen too: at its usual tempo.)
$('#walk-times').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  delete walkTempos[TIMES[b.dataset.walkTime].meter.group];
  store.set('walkTempo', walkTempos);
  chooseWalk({ time: +b.dataset.walkTime });
});
$('#walk-notes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) chooseWalk({ notes: +b.dataset.walkNotes }); });
$('#walk-rests').innerHTML = walkIcon('r');
$('#walk-rests').addEventListener('click', () => chooseWalk({ rests: !walkChoice.rests }));
$('#walk-fog').addEventListener('click', () => chooseWalk({}, !walkFog));
function chooseWalk(change, fog = walkFog) {
  walkChoice = walkable({ ...walkChoice, ...change });
  walkFog = fog;
  store.set('walkChoice', walkChoice);
  store.set('walkFog', fog);
  $('#walk-notes').innerHTML = timeOf(walkChoice).notes.map((n, i) => `<button type="button" data-walk-notes="${i}" title="${n.title}"${i === walkChoice.notes ? ' class="on"' : ''}>${walkIcon(n.icon)}</button>`).join('');
  for (const b of $('#walk-times').children) b.classList.toggle('on', +b.dataset.walkTime === walkChoice.time);
  $('#walk-rests').classList.toggle('on', walkChoice.rests);
  $('#walk-card .cc-steps').lastElementChild.textContent = walkChoice.rests ? 'Count along. The pterodactyl is a rest: stay down!' : HOW_TO.walk.at(-1);
  $('#walk-fog').classList.toggle('on', fog);
  showTempo();
}
function syncWalk() {
  syncGameEar();
  $('#walk-ear').hidden = walk.state === 'over';
  const over = walk.state === 'over', done = walk.state === 'ready' ? [] : walk.done, { result } = walk;
  $('#walk-row').innerHTML = Array.from({ length: walk.total }, (_, i) =>
    `<i class="${done[i] ? done[i].right && !done[i].first ? 'done faint' : 'done' : ''}${walk.state === 'cheer' && i === done.length - 1 ? ' new' : ''}">${done[i]?.right ? `<svg viewBox="-13 -13 26 26">${flowerSvg(done[i].cat)}</svg>` : ''}</i>`).join('');
  $('#walk-card').hidden = walkOn();
  $('#walk-pause').hidden = !walkOn();
  $('#walk-restart').hidden = !walk.paused;
  $('#walk-what').hidden = $('#walk-rests').hidden = $('#walk-fog').hidden = walk.paused;   // (the tempo can be changed: it's counted in again)
  $('#walk-card .cc-steps').hidden = over;
  $('#walk-song').hidden = !(over && result.song);
  wakeLock(walkOn() || player.playing);
  if (walkOn()) return;
  const h = $('#walk-card h3'), p = $('#walk-card p');
  $('#walk-play').textContent = walk.paused ? 'Go on' : over ? (afterWalk(walk.choice, walk.fog, result.up).say ? 'Next round' : 'Play again') : 'Play';
  showTempo();   // (the card's back: the drum where it was)
  if (walk.paused) { h.textContent = 'Paused'; p.textContent = 'The cat is waiting for you.'; return; }
  if (!over) {
    h.textContent = 'Catwalk';
    p.textContent = '';
    chooseWalk({});
    return;
  }
  if (result.counted) return;
  result.counted = true;
  h.textContent = result.good === walk.total ? 'Perfect walk!' : `${result.right} of ${walk.total} rhythms!`;
  p.textContent = result.early > 3 && result.early > 2 * result.late ? 'You often jumped early: wait for the click.'
    : result.late > 3 && result.late > 2 * result.early ? 'You often jumped late: count along, and be ready.'
    : result.good === walk.total ? 'Every one right the first time.' : result.right ? 'The cat kept the beat, and so did you.' : 'Rhythm takes practice. Count out loud: it helps!';
  if (result.song) {
    // (Which song the last one's from: told, and its tune heard.)
    const { song: from, tune } = result.song, name = document.createElement('span'), ctx = audioContext();
    name.className = 'from-song';
    name.textContent = `The last one was from ${from.title}.`;
    if (from.titleFa) { const fa = document.createElement('span'); fa.className = 'fa'; fa.lang = 'fa'; fa.dir = 'rtl'; fa.textContent = from.titleFa; name.append(fa); }
    p.append(name);
    $('#walk-song').href = `#/play/${from.id}`;
    if (ctx?.state === 'running') walkTune = tune.map(n => playNote(n.midi, ctx.currentTime + 0.7 + n.at, n.for * 0.95, 0.8));
    store.set('walkHeard', [from.id, ...store.get('walkHeard', []).filter(id => id !== from.id)].slice(0, 8));
  }
  const next = afterWalk(walk.choice, walk.fog, result.up);
  if (next.say) {
    const say = document.createElement('span');
    say.className = 'fresh';
    say.textContent = next.say;
    p.append(say);
  }
  chooseWalk(next.choice, next.fog);
  if (result.up && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const layer = document.createElement('div');
    layer.className = 'celebrate';
    burst(layer, result.good === walk.total ? 50 : 24, { most: 52, spread: 1, things: result.good === walk.total ? [STAR] : [] });
    $('#walk .stage').append(layer);
    setTimeout(() => layer.remove(), 5000);
  }
}
function walkPlay() {
  unlock();
  if (walkOn()) return;
  settleWalkDrum();
  $('#walk .celebrate')?.remove();
  walkDelay = null;
  walkSilent = false;
  walkFrom = performance.now();
  if (walk.paused) { walk.setTempo(walkTempo()); walk.go(walk.i); return; }
  octave = 0;
  hushTune();
  // (One of its rhythms is a song's: not one of those just heard.)
  const all = SONGS.map(s => fromSong(prepare(s), walkChoice)).filter(Boolean), heard = store.get('walkHeard', []), fresh = all.filter(s => !heard.includes(s.song.id)), from = fresh.length ? fresh : all;
  walk.start(walkChoice, walkFog, null, from[Math.floor(Math.random() * from.length)] || null, walkTempo());
}
const walkPause = () => { if (walkOn()) walk.pause(); else walkPlay(); };   // (or on with it, or a round started)
$('#walk-play').addEventListener('click', walkPlay);
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || $('#walk').hidden || inMenu(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat) walkPause();
}, true);
// (↑: a jump, as in Chrome's dinosaur game; ↓: pause; with the card up, they scroll.)
for (const type of ['keydown', 'keyup']) {
  document.addEventListener(type, e => {
    const up = e.key === 'ArrowUp';
    if (!up && e.key !== 'ArrowDown' || $('#walk').hidden) return;
    if (type === 'keyup') { if (up) walkKb.onRelease('up arrow'); return; }
    if (!walkOn() || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (e.repeat) return;
    if (up) walkTap('up arrow'); else walk.pause();
  }, true);
}
// (A tap anywhere on the garden: a jump, as it's pressed; paused, goes on.)
$('#walk-sky').addEventListener('pointerdown', e => {
  if (!walk.on || e.button === 1) return;
  if (walk.paused) walkPlay(); else walkTap(`finger ${e.pointerId}`);
});
for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, e => { if (walkHeld.has(`finger ${e.pointerId}`)) walkKb.onRelease(`finger ${e.pointerId}`); });
// (Away: paused, and on from the start of that rhythm, counted in.)
window.addEventListener('blur', () => { walk.pause(); for (const by of [...walkHeld.keys()]) if (typeof by === 'string') walkKb.onRelease(by); });
document.addEventListener('visibilitychange', () => { if (document.hidden) walk.pause(); });
let walkTune = [];
const hushTune = () => { for (const stop of walkTune) stop(); walkTune = []; };
// (To the song it named: the card kept, to come back to, as Copycat's.)
function leaveWalk(kept) {
  deaf();
  hushTune();
  if (walk.on) walk.pause(); else if (!kept || walk.state !== 'over') walk.stop();
  for (const m of [...walkHeld.keys()]) walkKb.onRelease(m);
  $('#walk .celebrate')?.remove();
  wakeLock(player.playing);
}
$('.walk-cat').innerHTML = catSide(catFor(3), 1);
tossable($('.walk-link'), [$('.walk-cat')], { sound: (cat, hard) => { unlock(); playNote(64, 0, 0.5, 0.7 * hard); } });

// ---- Cat Burglar ----
// The puzzle (burglar.js): its keys, the same all through a tune; the
// day's tune kept as she goes, to come back to (and once it's found, as
// many others as she likes); the card before and after.
const burglarKb = new Keyboard($('#burglar-keyboard'), { slides: false });
const burglarHeld = new Map();
let burglarRuled = [];
const burglarName = (midi, pitch) => labelFor({ pitch }, NAMINGS.includes(settings.names) ? settings.names : 'letters');
const burglar = new Burglar({
  scene: $('#burglar-scene'), onChange: syncBurglar, name: burglarName,
  sing: (midi, seconds) => { listener?.hush(midi, seconds + 0.1); return playNote(midi, 0, seconds * 0.95, 0.85); },
  light(midi, how) {
    const k = burglarKb.keys[midi];
    if (!k) return;
    if (how === 'found') {
      burglarKb.light(midi, 'right', { name: settings.names === 'none' ? '' : burglarName(midi, burglar.spell(midi)) });
      k.classList.add('await');
    } else if (how) {
      k.dataset.hint = how.up ? '→' : '←';   // (on the keys, higher's to the right)
      k.classList.toggle('blue', how.octave);
    } else {
      if (k.dataset.hand) burglarKb.unlight(midi);
      k.classList.remove('await', 'blue');
      delete k.dataset.hint;
    }
  },
  rule(midis) {
    burglarRuled = midis;
    for (const [m, k] of Object.entries(burglarKb.keys)) k.classList.toggle('ruled', midis.includes(+m));
  },
});
const burglarOn = () => burglar.state !== 'ready' && burglar.state !== 'open';
burglarKb.onPress = (midi, velocity) => {
  if (burglarHeld.has(midi)) return;
  unlock();
  burglarHeld.set(midi, holdNote(midi, velocity));
  listener?.hush(midi, 1);
  burglar.strike(midi);
};
burglarKb.onRelease = midi => { burglarHeld.get(midi)?.(); burglarHeld.delete(midi); };
let burglarTunes = null;   // (all of them: made when first asked for)
const locks = () => burglarTunes ||= heists(SONGS.map(prepare));
// The day's: { day, rows (each try's notes), heard, done, tries, won }.
const burglarToday = () => { const day = dayOf(), kept = store.get('burglarDay', null); return kept?.day === day ? kept : { day, rows: [], heard: false }; };
let burglarDay = null;   // the day whose tune it is, or null: another
function layoutBurglar() {
  if ($('#burglar').hidden) return;
  burglarKb.build(burglar.tune?.keys || [60, 79], { exact: true });
  burglarKb.setLabels(labels());
  for (const m of burglarHeld.keys()) burglarKb.keys[m]?.classList.add('pressed');
  burglar.cue();
  burglar.rule(burglarRuled);
  burglar.fit();
}
function syncBurglar() {
  const over = burglar.state === 'open', { result } = burglar;
  // (The day's: kept as it goes.)
  if (burglarDay && burglar.tune) store.set('burglarDay', { day: burglarDay, rows: burglar.rows.map(r => r.notes), heard: burglar.heard, ...(result && { done: true, tries: result.tries, won: result.won }) });
  const { paused } = burglar, on = burglarOn() && !paused;
  syncGameEar();
  wakeLock(on || player.playing);
  $('#burglar-card').hidden = on;
  $('#burglar-pause').hidden = !on;
  if (on) return;
  const today = burglarToday(), card = $('#burglar-card'), say = $('#burglar-card .cc-tell'), h3 = $('#burglar-card h3');
  card.classList.toggle('told', over);
  say.replaceChildren();
  const line = (text, cls) => { const p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; say.append(p); return p; };
  if (over) {
    const { song, tries, won } = result;
    h3.textContent = won ? 'You cracked it!' : 'Here’s the tune!';
    const p = line('That was ');
    const b = document.createElement('b');
    b.textContent = `${song.title}${song.meaning ? '' : '.'}`;
    p.append(b);
    if (song.meaning) p.append(`: “${song.meaning}”.`);
    if (song.titleFa) { const fa = document.createElement('span'); fa.className = 'fa'; fa.lang = 'fa'; fa.dir = 'rtl'; fa.textContent = song.titleFa; say.append(fa); }
    line([won ? (tries === 1 ? 'In one try!' : `In ${tries} tries.`) : 'The cats kept it for six tries: now you know it!', burglarDay ? 'A new tune tomorrow.' : ''].filter(Boolean).join(' '));
  } else if (paused) {
    h3.textContent = 'Paused';
    line('The safe is waiting for you.');
    const steps = document.createElement('ol');
    steps.className = 'cc-steps';
    say.append(howTo('burglar', steps));
  } else {
    h3.textContent = 'Cat Burglar';
    if (today.done) line(`Today’s tune: ${today.won ? `cracked in ${today.tries === 1 ? 'one try' : `${today.tries} tries`}` : 'found'}. A new one tomorrow. Or try another:`);
    else {
      const steps = document.createElement('ol');
      steps.className = 'cc-steps';
      say.append(howTo('burglar', steps));
      line(today.rows.length ? `Today’s tune: ${today.rows.length} ${today.rows.length === 1 ? 'try' : 'tries'} so far.` : 'Today’s tune is the same for everyone.');
    }
  }
  const more = !paused && (over || today.done);
  $('#burglar-ear').hidden = over;
  // (With tries made: paused, or left and come back to.)
  $('#burglar-restart').hidden = !paused && (more || !today.rows.length);
  $('#burglar-keys').hidden = !more;
  for (const b of document.querySelectorAll('[data-burglar-keys]')) b.classList.toggle('on', (b.dataset.burglarKeys === 'blacks') === store.get('burglarBlack', false));
  $('#burglar-song').hidden = !over;
  if (over) $('#burglar-song').href = `#/play/${result.song.id}`;
  $('#burglar-play').textContent = more ? 'Another tune' : paused || today.rows.length ? 'Go on' : 'Play';
  if (!over || result.counted) return;   // (come back to: counted already)
  result.counted = true;
  if (!burglarDay) store.set('burglarHeard', [result.song.id, ...store.get('burglarHeard', []).filter(id => id !== result.song.id)].slice(0, 20));
  if (result.won && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const layer = document.createElement('div');
    layer.className = 'celebrate';
    burst(layer, result.tries <= 3 ? 50 : 24, { most: 52, spread: 1, things: result.tries <= 3 ? [STAR] : [] });
    $('#burglar .stage').append(layer);
    setTimeout(() => layer.remove(), 5000);
  }
}
function burglarPlay() {
  unlock();
  if (burglar.paused) { burglar.pause(false); return; }
  $('#burglar .celebrate')?.remove();
  const today = burglarToday(), all = locks(), todays = daily(all, today.day);
  burglarDay = today.done ? null : today.day;
  if (burglarDay) burglar.start(todays, { rows: today.rows, heard: today.heard });
  else burglar.start(another(all, { black: store.get('burglarBlack', false), recent: store.get('burglarHeard', []), not: todays }));
  layoutBurglar();
  octave = Math.floor((burglar.tune.keys[0] - 60) / 12);   // (a computer's keys: from the C at or below the lowest)
}
$('#burglar-play').addEventListener('click', burglarPlay);
for (const b of document.querySelectorAll('[data-burglar-keys]')) b.addEventListener('click', () => { store.set('burglarBlack', b.dataset.burglarKeys === 'blacks'); syncBurglar(); });
$('#burglar-scene').addEventListener('click', e => {
  if (e.target.closest('.cb-hear')) { unlock(); burglar.hear(); }
  else if (e.target.closest('.cb-undo')) burglar.undo();
  else if (e.target.closest('.cb-again')) { unlock(); burglar.tell(); }
});
document.addEventListener('keydown', e => {
  if ($('#burglar').hidden || inMenu(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Backspace' && burglarOn()) { e.preventDefault(); burglar.undo(); }
  else if (e.key === 'Enter' && !$('#burglar-card').hidden) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) burglarPlay(); }
}, true);
function putAwayBurglar() { burglar.idle(); burglarRuled = []; }
function leaveBurglar(kept) {
  if (burglarOn()) burglar.pause(true); else if (!kept || burglar.state !== 'open') putAwayBurglar(); else burglar.quiet();
  for (const m of [...burglarHeld.keys()]) burglarKb.onRelease(m);
  $('#burglar .celebrate')?.remove();
}
// (The front page's card: a piece of the safe, a cat on it, and the day's tune, till it's found.)
$('.burglar-cat').innerHTML = caper(catFor(2));
$('.cb-night').innerHTML = NIGHT;
tossable($('.burglar-link'), [$('.burglar-cat')], { sound: (cat, hard) => { unlock(); playNote(67, 0, 0.5, 0.7 * hard); } });
function syncBurglarLink() {
  const done = burglarToday().done;
  $('.cb-today').textContent = done ? '✓ Today’s' : 'Today’s tune';
  $('.cb-today').classList.toggle('done', !!done);
}
syncBurglarLink();

// The games' pause: a button in the same corner of each, in a round; and
// its name, in the bar.
for (const [id, game] of Object.entries({ space, copy, walk, burglar })) for (const q of [`#${id}-pause`, `#${id} .bar .title`]) $(q).addEventListener('click', () => game.pause(true));

// And paused, back to its first card, to choose again.
$('#space-restart').addEventListener('click', () => { keepSpace(); space.stop(); syncSpace(); });
$('#copy-restart').addEventListener('click', () => { copy.stop(); copy.tune = null; syncCopy(); });
$('#walk-restart').addEventListener('click', () => { walk.stop(); walk.scene(); syncWalk(); });
$('#burglar-restart').addEventListener('click', () => {
  putAwayBurglar();
  // (The day's: its tries forgotten.  Another: to choose again.)
  const today = burglarToday();
  if (!today.done) store.set('burglarDay', { day: today.day, rows: [], heard: false });
  layoutBurglar();
  syncBurglar();
});

// And the right button does as the left, with no menu.  (On the keys it
// does already: keyboard.js.)
for (const stage of document.querySelectorAll('#space .stage, #copy .stage, #walk .stage, #burglar .stage')) {
  stage.addEventListener('contextmenu', e => e.preventDefault());
  stage.addEventListener('auxclick', e => {
    if (e.button === 2) e.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY }));
  });
}

// Record: what she plays, kept (each note's key, when, how long; its
// clock starts at the first note), and played back, the keys lit and
// the cats on them as when she played.  Every recording goes in her
// songbook, newest first, named "My song 1", 2, … (a tap on the name
// changes it), on this device only.  A card over the keys says where
// things are: none yet, recording, one chosen (its name, how long, how
// many notes, when), playing (how far); its songbook button lists them
// all, a tap choosing one.
const recorder = (() => {
  const MAX = 3000, MAX_S = 600, MAX_BOOK = 100;   // (notes, seconds: then it stops; recordings kept)
  const card = $('#take'), list = $('#book');
  let book = store.get('book', []);
  // (Kept before there was a songbook: one recording, a list of notes or {notes, at}.)
  const old = store.get('take', null);
  if (old) {
    const notes = Array.isArray(old) ? old : old.notes;
    if (notes?.length) book.unshift({ id: Date.now(), name: 'My song 1', notes, at: old.at || 0 });
    store.set('book', book);
    try { localStorage.removeItem('hannah.take'); } catch {}
  }
  let chosen = store.get('bookAt', book[0]?.id);
  const current = () => book.find(r => r.id === chosen) || book[0] || null;
  let notes = null, t0 = 0, down = new Map(), clock = 0, full = false;
  let timers = [], stops = [], playFrom = 0, playStart = 0, playing = null, scrubAt = null, pausedAt = null;
  const now = () => performance.now() / 1000;
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const length = r => r.notes.reduce((e, n) => Math.max(e, n.t + n.d), 0);
  const count = k => `${k} ${k === 1 ? 'note' : 'notes'}`;
  const when = at => {
    if (!at) return '';
    const d = new Date(at), today = new Date().toDateString() === d.toDateString();
    return (today ? 'today ' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', ')
      + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  };
  const about = r => [mmss(length(r)), count(r.notes.length), when(r.at)].filter(Boolean).join(' · ');
  // (Saved, or not: the device's storage can be full.)
  const save = () => {
    try { localStorage.setItem('hannah.book', JSON.stringify(book)); localStorage.setItem('hannah.bookAt', JSON.stringify(chosen)); return true; }
    catch { return false; }
  };
  const state = () => notes ? 'recording' : timers.length || scrubAt !== null ? 'playing' : pausedAt !== null ? 'paused' : current() ? 'ready' : 'empty';
  function render() {
    const st = card.dataset.state = state(), r = current();
    const rec = $('#rec'), what = card.querySelector('.take-what'), more = card.querySelector('.take-more');
    rec.toggleAttribute('data-on', st === 'recording');
    rec.querySelector('span').textContent = st === 'recording' ? 'Stop' : r ? 'New' : 'Record';
    rec.title = st === 'recording' ? 'Stop recording' : r ? 'Record a new one (it goes in your songbook)' : 'Record what you play';
    $('#replay').toggleAttribute('data-on', st === 'playing');
    $('#replay').title = st === 'playing' ? 'Pause' : st === 'paused' ? 'Play on' : 'Play it back';
    card.classList.toggle('has', book.length > 0);
    $('#take-book').classList.toggle('open', !list.hidden);
    $('#take-book span').textContent = book.length;
    if (st === 'empty') { what.textContent = 'Record what you play'; more.textContent = 'and hear it back'; }
    if (st === 'recording') {
      what.textContent = notes.length ? `Recording · ${mmss(now() - t0)}` : 'Recording: play!';
      more.textContent = notes.length ? count(notes.length) : 'it starts at your first note';
    }
    if (r && document.activeElement !== $('#take-name')) $('#take-name').value = r.name;
    $('#take-name').size = Math.max(4, $('#take-name').value.length);   // (where field-sizing isn't)
    if (st === 'ready') more.textContent = full ? 'Not kept: the songbook is full' : about(r);
    if (st === 'playing' || st === 'paused') {
      // (Not back before where it started, in the moment before its first note.)
      const t = Math.max(0, Math.min(length(playing), scrubAt ?? (st === 'paused' ? pausedAt : Math.max(playStart, now() - playFrom))));
      more.textContent = `${mmss(t)} / ${mmss(length(playing))}`;
      card.querySelector('.take-bar i').style.width = `${100 * t / Math.max(0.1, length(playing))}%`;
    }
    if (!list.hidden) renderBook();
  }
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M8 4.5v15l12-7.5z" class="fill" /></svg>';
  function renderBook() {
    list.textContent = '';
    for (const r of book) {
      const row = document.createElement('div');
      row.className = 'rec-row' + (r === current() ? ' on' : '');
      row.innerHTML = `<button type="button" title="Play it">${PLAY}</button><span class="n"><b></b><small></small></span>`;
      row.querySelector('b').textContent = r.name;
      row.querySelector('small').textContent = about(r);
      row.addEventListener('click', e => {
        choose(r);
        list.hidden = true;
        if (e.target.closest('button')) play();
        render();
      });
      list.append(row);
    }
  }
  function choose(r) { stopPlay(); chosen = r.id; save(); }
  const tick = () => {
    if (notes && notes.length && (notes.length >= MAX || now() - t0 > MAX_S)) return stopRec();
    render();
  };
  function startRec() {
    stopPlay();
    list.hidden = true;
    notes = []; down = new Map(); full = false;
    clearInterval(clock); clock = setInterval(tick, 200);
    render();
  }
  function stopRec() {
    if (!notes) return;
    clearInterval(clock);
    for (const m of [...down.keys()]) release(m);
    if (notes.length) {
      const k = 1 + Math.max(0, ...book.map(r => +(/^My song (\d+)$/.exec(r.name)?.[1] || 0)));
      keep({ id: Date.now(), name: `My song ${k}`, notes, at: Date.now() });
    }
    notes = null;
    render();
  }
  // A recording into the songbook, first, and chosen.  (Full: the oldest
  // go till it fits, but never this one.)
  function keep(r) {
    full = false;
    book.unshift(r);
    book = book.slice(0, MAX_BOOK);
    chosen = r.id;
    while (!save()) {
      if (book.length <= 1) { book = book.filter(x => x !== r); chosen = book[0]?.id; full = true; save(); break; }
      book.pop();
    }
    return !full;
  }
  // One sent to her (a link): into her songbook, ready to play (one she
  // has already, chosen).
  async function receive(text) {
    const r = await decodeTake(text);
    if (!r || r === 'old') { toast(r ? "This browser can't open that recording" : "That link's recording is cut short"); return; }
    stopRec(); stopPlay();
    const same = book.find(x => x.name === r.name && JSON.stringify(x.notes) === JSON.stringify(r.notes));
    if (same) { chosen = same.id; save(); }
    else if (!keep({ id: Date.now(), name: r.name, notes: r.notes, at: Date.now() })) { render(); return; }
    render();
    toast(`“${r.name}” is in your songbook`);
  }
  // Sent: a link holding all of it (its name, its notes).
  $('#take-share').addEventListener('click', async () => {
    const r = current();
    if (!r) return;
    const url = `${location.origin}${location.pathname}#/piano?rec=${await encodeTake(r)}`;
    shareLink(url, r.name, `${r.name}, played on the piano`);
  });
  function press(midi) {
    if (!notes) return;
    if (!notes.length) t0 = now();
    const n = { m: midi, t: +(now() - t0).toFixed(3), d: 0 };
    notes.push(n);
    down.set(midi, n);
    render();
  }
  function release(midi) {
    const n = down.get(midi);
    if (!n) return;
    down.delete(midi);
    n.d = +Math.max(0.05, now() - t0 - n.t).toFixed(3);
  }
  // (From `from` seconds in: where the bar was dragged to.)
  function play(from = 0) {
    const r = current();
    if (!r) return;
    unlock();
    pausedAt = null;
    playing = r;
    // The keys on screen moved to where the recording is, if it's not all there.
    const ms = r.notes.map(n => n.m), lo = Math.min(...ms), hi = Math.max(...ms);
    const span = 12 * pianoOctaves();
    const [a, b] = pianoRange();
    if (lo < a || hi > b) {
      pianoLow = 12 * Math.round((lo + hi - span) / 24);
      layoutPiano();
    }
    playFrom = now() + 0.15 - from;
    playStart = from;
    for (const n of r.notes) {
      if (n.t < from - 1e-6) continue;
      const key = () => pianoKb.keys[n.m];
      timers.push(setTimeout(() => {
        stops.push(playNote(n.m, 0, n.d));
        key()?.classList.add('pressed');
        pianoStruck(n.m);
      }, (playFrom - now() + n.t) * 1000));
      timers.push(setTimeout(() => { key()?.classList.remove('pressed'); pianoLift(n.m); }, (playFrom - now() + n.t + n.d) * 1000));
    }
    timers.push(setTimeout(stopPlay, (playFrom - now() + length(r)) * 1000 + 300));
    clearInterval(clock); clock = setInterval(render, 100);
    render();
  }
  function stopPlay() {
    scrubAt = null;
    if (pausedAt !== null) { pausedAt = null; render(); }
    if (!timers.length) return;
    timers.forEach(clearTimeout); timers = [];
    stops.forEach(s => s()); stops = [];
    clearInterval(clock);
    for (const k of Object.values(pianoKb.keys)) k.classList.remove('pressed');
    pianoCats.clear();
    render();
  }
  // Paused: where it was kept (▶ plays on from there; played to the end,
  // or another chosen, it's from the start again).
  function pause() {
    if (!timers.length) return;
    const r = playing, t = Math.max(0, Math.min(length(r), now() - playFrom));
    stopPlay();
    playing = r;
    pausedAt = t;
    render();
  }
  // Dragging the bar while it plays: silent while the finger moves (the
  // bar following it), playing on from where it's let go.  (Paused, it
  // stays paused, there.)
  const bar = card.querySelector('.take-bar');
  const barAt = e => {
    const b = bar.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * length(playing);
  };
  let wasPlaying = false;
  bar.addEventListener('pointerdown', e => {
    if (!timers.length && pausedAt === null) return;
    e.preventDefault();
    try { bar.setPointerCapture(e.pointerId); } catch {}
    const r = playing;
    wasPlaying = timers.length > 0;
    stopPlay();
    playing = r;
    scrubAt = barAt(e);
    render();
  });
  bar.addEventListener('pointermove', e => { if (scrubAt !== null) { scrubAt = barAt(e); render(); } });
  const letGo = () => {
    if (scrubAt === null) return;
    const t = scrubAt;
    scrubAt = null;
    if (t >= length(playing) - 0.05) { render(); return; }
    chosen = playing.id;
    if (wasPlaying) play(t);
    else { pausedAt = t; render(); }
  };
  bar.addEventListener('pointerup', letGo);
  bar.addEventListener('pointercancel', letGo);
  // Its name: changed in place; Enter or a tap elsewhere keeps it (empty:
  // the name it had).
  const name = $('#take-name');
  name.addEventListener('input', () => { name.size = Math.max(4, name.value.length); });
  name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') name.blur(); });
  name.addEventListener('keyup', e => e.stopPropagation());
  name.addEventListener('change', () => {
    const r = current();
    if (r && name.value.trim()) { r.name = name.value.trim(); save(); }
    render();
  });
  name.addEventListener('blur', render);
  // Delete: a tap asks (Delete?), a second within a few seconds deletes.
  let sure = 0;
  const del = $('#take-del');
  del.addEventListener('click', () => {
    if (!del.classList.contains('sure')) {
      del.classList.add('sure');
      clearTimeout(sure); sure = setTimeout(() => del.classList.remove('sure'), 3000);
      return;
    }
    clearTimeout(sure); del.classList.remove('sure');
    stopPlay();
    const i = book.indexOf(current());
    if (i >= 0) book.splice(i, 1);
    chosen = book[Math.min(i, book.length - 1)]?.id;
    save();
    render();
  });
  $('#take-book').addEventListener('click', () => { list.hidden = !list.hidden; render(); });
  // (The songbook closes with a tap anywhere else.)
  document.addEventListener('pointerdown', e => { if (!list.hidden && !e.target.closest('#book, #take-book')) { list.hidden = true; render(); } });
  const record = () => (notes ? stopRec() : startRec());
  $('#rec').addEventListener('click', record);
  $('#replay').addEventListener('click', () => (timers.length ? pause() : play(pausedAt ?? 0)));
  render();
  return {
    press, release, record,
    stop() { stopRec(); stopPlay(); list.hidden = true; },
    get busy() { return !!notes || timers.length > 0 || pausedAt !== null; },   // (recording, or playing one back, or paused)
    book: () => book, about, receive,
    // (One of hers, from its card: chosen, and played.)
    open(id) { const r = book.find(x => x.id === id); if (!r) return; stopRec(); choose(r); render(); play(); },
    space() { if (notes) stopRec(); else if (timers.length) pause(); else play(pausedAt ?? 0); },
  };
})();
// The red frame on the map, dragged by its middle, moves the keys, an
// octave at a time; by an end, there are more of them, or fewer, as in Space
// Cats; a tap beside it brings it there.
{
  const map = $('#octave-map');
  let drag = null;
  // (In white keys, from the lowest A.  The viewBox: -0.5 to 52.5.)
  const at = e => { const r = map.getBoundingClientRect(); return (e.clientX - r.left) / r.width * 53 - 0.5; };
  const nearestC = w => 24 + 12 * Math.round((w - whiteIndex(24)) / 7);
  const set = (low, n) => {
    n = Math.max(1, Math.min(pianoMost(), n));
    low = Math.max(24, Math.min(108 - 12 * n, low));
    if (low === pianoLow && n === pianoOctaves() && !pianoWide) return;
    pianoLow = low;
    pianoChosen = n === pianoSuits() ? null : n;
    layoutPiano();
  };
  const goTo = w => { const n = pianoOctaves(); set(nearestC(w - (7 * n + 1) / 2), n); };
  map.addEventListener('pointerdown', e => {
    e.preventDefault();
    const [lo, hi] = pianoRange(), a = whiteIndex(lo), b = whiteIndex(hi) + 1, w = at(e);
    // (An end's grip: a finger's width out from it, and in, but leaving the middle most.)
    const out = 26 / map.getBoundingClientRect().width * 53, inn = Math.min(out, (b - a) / 6);
    const part = w >= a - out && w <= a + inn ? 'start' : w >= b - inn && w <= b + out ? 'end' : 'all';
    drag = { id: e.pointerId, w, a, lo: 12 * Math.ceil(lo / 12), hi: 12 * Math.floor(hi / 12), part, x: e.clientX, moved: false, beside: w < a || w > b };
    try { map.setPointerCapture(e.pointerId); } catch {}   // (no such pointer: a synthetic one)
    if (part === 'all' && drag.beside) { goTo(w); drag.a = whiteIndex(pianoLow); }
  });
  map.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) < 4) return;
    drag.moved = true;
    const { lo, hi, part } = drag, d = at(e) - drag.w;
    if (part === 'all') set(nearestC(drag.a + d), pianoOctaves());
    else if (part === 'end') set(lo, (Math.min(108, nearestC(whiteIndex(hi) + d)) - lo) / 12);
    else {
      const n = Math.max(1, Math.min(pianoMost(), (hi - Math.max(24, nearestC(whiteIndex(lo) + d))) / 12));
      set(hi - 12 * n, n);   // (its other end stays)
    }
  });
  for (const type of ['pointerup', 'pointercancel']) map.addEventListener(type, e => {
    if (drag?.id !== e.pointerId) return;
    if (type === 'pointerup' && !drag.moved && drag.beside && drag.part !== 'all') goTo(drag.w);   // (a tap, close beside it)
    drag = null;
    store.set('pianoLow', pianoLow);
    store.set('pianoOctaves', pianoChosen);
  });
}

// A computer's keyboard plays the piano too, laid out as one: the middle
// row is the white keys from middle C (A S D F G H J K L ; '), the row
// above the black keys (W E, T Y U, O P); Z and X move down and up an
// octave.  By where the keys are, not their letters, so it works in any
// layout (Persian included).
const WHITE_ROW = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'];
const BLACK_ROW = { KeyW: 1, KeyE: 3, KeyT: 6, KeyY: 8, KeyU: 10, KeyO: 13, KeyP: 15 };
const WHITE_STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
let octave = 0;
const octaves = {};   // (each page's own, as it was left: a game waits with its)
const fromKey = new Map();   // code → midi it started, so letting go stops that one
const midiFor = code => {
  const w = WHITE_ROW.indexOf(code);
  // (Enter, next in the row, only in a round of a game: its highest note, G.)
  const step = w >= 0 ? WHITE_STEPS[w] : code === 'Enter' && (gameNow() === space || gameNow() === copy) ? 19 : BLACK_ROW[code];
  return step === undefined ? null : 60 + 12 * octave + step;
};
// (The keyboard on screen: the song's, or the piano's.)
const onScreen = () => !$('#piano').hidden ? pianoKb : !$('#play').hidden ? keyboard : !$('#space').hidden ? spaceKb : !$('#copy').hidden ? copyKb : !$('#walk').hidden ? walkKb : !$('#burglar').hidden ? burglarKb : null;
document.addEventListener('keydown', e => {
  const kb = onScreen();
  if (!kb || inMenu(e) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if (e.code === 'KeyZ' || e.code === 'KeyX') { octave = Math.max(-3, Math.min(2, octave + (e.code === 'KeyX' ? 1 : -1))); return; }
  const midi = midiFor(e.code);
  if (midi === null || !kb.keys[midi]) return;
  e.preventDefault();
  fromKey.set(e.code, { midi, kb });
  kb.keys[midi].classList.add('pressed');
  kb.onPress(midi);
});
const letGo = code => {
  const { midi, kb } = fromKey.get(code);
  fromKey.delete(code);
  kb.keys[midi]?.classList.remove('pressed');
  kb.onRelease(midi);
};
document.addEventListener('keyup', e => { if (fromKey.has(e.code)) letGo(e.code); });
// (Switching away mid-note: let every key go.)
window.addEventListener('blur', () => { for (const code of [...fromKey.keys()]) letGo(code); });

// A MIDI keyboard plays the keys on screen, a song's or the piano's; on
// any other page it just sounds (so it's heard to work), the front page's
// piano lit.  Connected in Settings, once: after that, by itself.
const fromMidi = new Map();   // midi → how to let it go
// (Every tab of the app hears it: only the one that's seen sounds, or a
// forgotten one would play along, on its own sound.)
const midiOn = (midi, v) => {
  midiOff(midi);
  if (document.hidden) return;
  const velocity = 0.2 + 0.9 * v, kb = onScreen();
  if (kb) {
    if (kb === pianoKb) widenPiano(midi);
    kb.keys[midi]?.classList.add('pressed');
    fromKeyboard(() => kb.onPress(midi, velocity));
    fromMidi.set(midi, () => { kb.keys[midi]?.classList.remove('pressed'); kb.onRelease(midi); });
  } else {
    unlock();
    const stop = fromKeyboard(() => holdNote(midi, velocity)), key = $(`.piano-link [data-midi="${midi}"]`);
    key?.classList.add('on');
    if (key) hopCardCat(key);
    fromMidi.set(midi, () => { stop(); key?.classList.remove('on'); });
  }
  needsTap();
};
const midiOff = midi => { fromMidi.get(midi)?.(); fromMidi.delete(midi); };
// (A browser's sound starts only from a tap or a click on the page.)
const needsTap = () => {
  if (audioContext()?.state !== 'running') setTimeout(() => { if (audioContext()?.state !== 'running') toast('Tap the screen once, for the sound'); }, 200);
};
// Its record, play and stop buttons work the piano's recorder (and do
// nothing on any other page).
const midiButton = which => {
  if ($('#piano').hidden || document.hidden) return;
  if (which === 'record') recorder.record();
  else if (which === 'stop') recorder.stop();
  else { recorder.space(); if (recorder.busy) needsTap(); }
};
let midiState = 'off';   // 'off', 'no' (not allowed), or on: the names of the keyboards
function syncMidi() {
  const on = Array.isArray(midiState), some = on && midiState.length;
  $('#midi').hidden = !midiHere();
  $('#midi-connect').hidden = on;
  $('#midi-say').textContent = some ? `Connected: ${midiState.join(', ')}. Play a key!`
    : on ? 'None found. Plug it in, and switch it on: it connects by itself.'
    : midiState === 'no' ? "The browser didn't allow it. Allow MIDI for this page (by the address, at the top), then try again."
    : 'A keyboard or digital piano, plugged into this device by USB, plays the keys here: the song waits for them, and they can be recorded.';
}
async function connectMidi() {
  try {
    await openMidi({ on: midiOn, off: midiOff, button: midiButton, volume: setVolume, turn, changed: names => {
      const was = midiState;
      midiState = names;
      syncMidi();
      const fresh = names.filter(n => !Array.isArray(was) || !was.includes(n));
      if (fresh.length && onScreen()) toast(`${fresh.join(', ')} connected`);
    } });
  } catch { midiState = 'no'; syncMidi(); }
}
$('#midi-connect').addEventListener('click', () => { unlock(); connectMidi(); });
syncMidi();
midiAllowed().then(yes => { if (yes) connectMidi(); });

function openSong(id) {
  const s = SONGS.find(x => x.id === id);
  if (!s) { location.hash = '#/'; return; }
  // (First in the Keep playing row, kept on this device only.)
  store.set('recent', [id, ...store.get('recent', []).filter(x => x !== id)].slice(0, RECENT));
  // Back to the song playing on (from the bar at the bottom): as it is, where it is.
  if (away && song?.id === id && player.song === song) {
    away = false;
    fromUrl(s);
    show('play');
    $('.falling-view').hidden = settings.view !== 'falling';
    $('.sheet-view').hidden = settings.view !== 'sheet';
    layoutPlayer();
    player.onBeat(player.beat);
    syncPlaying();
    syncButtons();
    return;
  }
  away = false;
  song = prepare(s);
  song.chords = chordsOf(song);
  const toLoop = loopFrom(query().get('loop'));
  fromUrl(s);
  $('#song-title').textContent = s.title;
  $('#song-fa').textContent = s.titleFa || '';
  // Its title tapped: its Persian title (an Iranian song), its meaning, its composer, a line each; its level.
  closeInfo();
  $('#info-title').textContent = s.title;
  $('#info-level').innerHTML = `<span class="stars">${stars(s.level)}</span>${LEVELS[s.level]}`;
  $('#song-sub').textContent = '';
  // (The composer, a link to their other songs.)
  [s.titleFa, s.meaning && `“${s.meaning}”`, s.composer].filter(Boolean).forEach(t => {
    const others = t === s.composer && composerSearch(s);
    const b = document.createElement(others ? 'a' : 'bdi');
    b.textContent = t;
    if (others) { b.href = others; b.className = 'composer'; b.title = 'More by them'; }
    if (t === s.titleFa) { b.lang = 'fa'; b.className = 'fa'; }
    $('#song-sub').append(b);
  });
  show('play');
  // (The view, as chosen: a link may have chosen it.)
  $('.falling-view').hidden = settings.view !== 'falling';
  $('.sheet-view').hidden = settings.view !== 'sheet';
  player.setSong(song);
  loop = lastLoop = null;
  syncLoop();
  lyricLine.build();
  chordLine.build();
  layoutPlayer();
  buildDrum();
  $('#seek').min = 0;
  $('#seek').max = song.length;
  $('#seek').value = 0;
  syncPlaying();
  syncButtons();
  if (toLoop) setLoop(toLoop);
  clearTimeout(turnTimer);
  turnTimer = setTimeout(hintTurn, 900);   // (once the page has opened)
}
// On a phone held upright, a song so wide that its keys are slivers: a
// hint to turn it, twice at most.
let turnTimer = 0;
function hintTurn() {
  const seen = store.get('turnHints', 0), key = keyboard.geometry?.whiteWidth;
  if (seen >= 2 || $('#play').hidden || !(key < 20) || innerWidth > 500 || innerWidth > innerHeight || !matchMedia('(pointer: coarse)').matches) return;
  store.set('turnHints', seen + 1);
  toast('Turn your phone sideways for bigger keys', 4000);
}

// The count-in: the three beats before the first note, counted down
// 3 2 1, in time, so she knows when to start and how fast (a loop's: its
// measure).
let counted = 0;
function countdown() {
  const n = player.countIn();
  if (n === counted) return;
  counted = n;
  const el = $('#countdown');
  el.hidden = !n;
  if (!n) return;
  el.textContent = n;
  el.classList.remove('tick');
  void el.offsetWidth;            // (to start the animation again)
  el.classList.add('tick');
}

function layoutPlayer() {
  if (!song || $('#play').hidden) return;   // (playing on away from it: laid out on coming back)
  clearCats();
  keyboard.build(song.range);
  falling.setSong(song, keyboard.geometry);
  hands.setSong(song);
  for (const n of player.on) hands.on(n);
  if (settings.view === 'sheet') sheet.setSong(song);
  player.onBeat(player.beat);
  for (const n of player.on) if (!n.koron) { keyboard.light(n.midi, n.hand, parts(n)); if (settings.cats) catOn(n.midi, n.finger); }
}

function syncPlaying() {
  const b = $('#playpause');
  b.classList.toggle('playing', player.playing);
  b.title = player.playing ? 'Pause' : 'Play';
  if (!player.playing) songCats.hush();
  syncNowPlaying();
  syncEar();
  wakeLock(player.playing);
}

function playPause() {
  if (player.playing) player.pause();
  else { player.play(); hear(); }
  syncPlaying();
}
$('#playpause').addEventListener('click', playPause);

// Space: play / pause, wherever the focus is in the player or on the
// piano (not also pressing a focused button, which space would: on
// keyup, hence both).
for (const type of ['keydown', 'keyup']) {
  document.addEventListener(type, e => {
    if (e.key !== ' ' || inMenu(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    // On the piano: the recording played, or stopped (a recording being
    // made, stopped too); not while naming one.
    if (!$('#piano').hidden) {
      if (e.target.closest?.('input, textarea, select')) return;
      e.preventDefault();
      e.stopPropagation();
      if (type === 'keydown' && !e.repeat) recorder.space();
      return;
    }
    // In Space Cats: a round started, or gone on with; in it, the cat's note heard.
    if (!$('#space').hidden) {
      e.preventDefault();
      e.stopPropagation();
      if (type === 'keydown' && !e.repeat) { if (spaceOn() && !space.paused) space.hear(); else spacePlay(); }
      return;
    }
    // In Copycat: a tune started, or in her turn sung again.
    if (!$('#copy').hidden) {
      e.preventDefault();
      e.stopPropagation();
      if (type === 'keydown' && !e.repeat) copyPlay();
      return;
    }
    // In Catwalk: a round started, or gone on with; in it, a jump.
    if (!$('#walk').hidden) {
      e.preventDefault();
      e.stopPropagation();
      if (type === 'keyup') walkKb.onRelease('space'); else if (!e.repeat) { if (walkOn()) walkTap('space'); else walkPlay(); }
      return;
    }
    // In Cat Burglar: a tune started, or gone on with.
    if (!$('#burglar').hidden) {
      e.preventDefault();
      e.stopPropagation();
      if (type === 'keydown' && !e.repeat && !$('#burglar-card').hidden) burglarPlay();
      return;
    }
    // (Away from the song, with it playing on: space still plays and
    // pauses it, but not while typing a search.)
    if ($('#play').hidden && (!away || e.target.closest?.('input, textarea, select'))) return;
    e.preventDefault();
    e.stopPropagation();
    if (type === 'keydown' && !e.repeat) playPause();
  }, true);
}
$('#back').addEventListener('click', () => { location.hash = songFrom; });

let seeking = false;
$('#seek').addEventListener('input', e => {
  seeking = true;
  const v = +e.target.value;
  // (The notes there lit, cats and all, the ones no longer there let go.)
  player.seek(v > 0 ? v : player.leadIn());   // the very start: with the lead-in
});
$('#seek').addEventListener('change', () => { seeking = false; });

// ---- Loop ----
// A few measures again and again, to practise them: chosen by a drag
// across the sheet music (sheet.js), or by the button (the measure the
// song's at and the next); then a handle at each end, on the music and
// on the song's line here.  The song's only: another starts with none.
let loop = null;   // { a, b }: the first measure and the last (indices)
let lastLoop = null;   // this song's last: turned on again while still in it, the same
function setLoop(to) {
  if (!song) return;
  loop = to;
  if (to) lastLoop = to;
  rounds = 0;
  const last = to && song.bars[to.b];
  player.setLoop(to && { from: song.bars[to.a].start, to: last.start + last.len });
  syncLoop();
  syncPlaying();
  syncUrl();
}
// In the address: 5-8, the measures' numbers as the sheet music prints
// them (from the first whole one: a pickup is 0).
const firstNumber = () => song.bars[0].len < song.beatsPerBar - 1e-9 ? 0 : 1;
const loopText = () => `${loop.a + firstNumber()}-${loop.b + firstNumber()}`;
function loopFrom(text) {
  const m = /^(\d+)-(\d+)$/.exec(text || '');
  if (!m) return null;
  const a = m[1] - firstNumber(), b = Math.min(m[2] - firstNumber(), song.bars.length - 1);
  return a >= 0 && a <= b ? { a, b } : null;
}
function syncLoop(shown = loop) {
  $('#loop').classList.toggle('on', !!loop);
  $('#seek-loop').hidden = !shown;
  if (shown) {
    const last = song.bars[shown.b];
    $('#seek-loop').style.setProperty('--from', song.bars[shown.a].start / song.length);
    $('#seek-loop').style.setProperty('--to', Math.min(1, (last.start + last.len) / song.length));
  }
  sheet.setLoop(shown);
}
sheet.onLoop = setLoop;
$('#loop').addEventListener('click', () => {
  if (!song) return;
  if (loop) { setLoop(null); return; }
  const at = song.bars.findLastIndex(b => b.start <= player.beat + 1e-6), last = song.bars.length - 1;
  if (lastLoop && at >= lastLoop.a && at <= lastLoop.b) { setLoop(lastLoop); return; }
  // (At the song's end: its last two.)
  const a = Math.max(0, Math.min(at, last - 1));
  setLoop({ a, b: Math.min(a + 1, last) });
  toast(settings.view === 'sheet' ? 'Drag the ends to loop more or less' : 'Looping 2 measures: drag the ends for more');
});
for (const grip of document.querySelectorAll('#seek-loop .grip')) {
  let drag = null;
  const end = grip.dataset.end;
  grip.addEventListener('pointerdown', e => {
    if (!loop || e.button) return;
    e.preventDefault();
    drag = { x: e.clientX, loop };
    grip.setPointerCapture(e.pointerId);
  });
  grip.addEventListener('pointermove', e => {
    if (!drag) return;
    // As far as the finger has gone, from where this end was, to the
    // nearest bar line.
    const width = $('#seek').clientWidth - 16;
    const edge = i => (end === 'a' ? song.bars[i].start : song.bars[i].start + song.bars[i].len);
    const to = edge(loop[end]) + (e.clientX - drag.x) / width * song.length;
    let near = 0;
    song.bars.forEach((b, i) => { if (Math.abs(edge(i) - to) < Math.abs(edge(near) - to)) near = i; });
    drag.loop = end === 'a' ? { a: Math.min(near, loop.b), b: loop.b } : { a: loop.a, b: Math.max(near, loop.a) };
    syncLoop(drag.loop);
  });
  grip.addEventListener('pointerup', () => { if (!drag) return; const to = drag.loop; drag = null; if (to.a !== loop.a || to.b !== loop.b) setLoop(to); });
  grip.addEventListener('pointercancel', () => { if (drag) { drag = null; syncLoop(); } });
}
// Sharing the song: its address (which says the tempo, the view and the
// rest, so it opens the same), by the device's share sheet where there is
// one, else copied, saying so.  (share() straight from the tap: Safari
// wants it there.)
let toastTimer;
function toast(text, ms = 1600) {
  const t = $('#toast');
  // (Over the song, or over the piano; on the other pages, over the page.)
  const host = !$('#piano').hidden ? $('.piano-stage') : !$('#play').hidden ? $('#play .stage') : document.body;
  if (t.parentElement !== host) host.append(t);
  t.textContent = text;
  t.hidden = false;
  t.classList.remove('gone'); void t.offsetWidth;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('gone'), ms);
}
$('#toast').addEventListener('transitionend', e => { if (e.target.classList.contains('gone')) e.target.hidden = true; });
// About the song: under its title, tapped; away with a tap anywhere else.
function closeInfo() { $('#song-info').hidden = true; $('#song-about').classList.remove('open'); }
$('#song-about').addEventListener('click', () => {
  $('#song-info').hidden = !$('#song-info').hidden;
  $('#song-about').classList.toggle('open', !$('#song-info').hidden);
});
document.addEventListener('pointerdown', e => { if (!e.target.closest?.('.about')) closeInfo(); }, true);
// Esc: closes what's open over the page (About this song, the songbook),
// or pauses a game's round, and goes on with it (it's left by the arrow,
// not lost by a slip), or else goes back to the songs, as the logo does.
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.repeat || !$('#home').hidden || e.target.closest?.('select')) return;
  if (!$('#play').hidden && !$('#song-info').hidden) closeInfo();
  else if (!$('#piano').hidden && !$('#book').hidden) $('#take-book').click();
  else {
    const game = !$('#space').hidden ? space : !$('#copy').hidden ? copy : !$('#walk').hidden ? walk : !$('#burglar').hidden ? burglar : null;
    if (game && !['ready', 'over', 'open'].includes(game.state)) {
      if (!game.paused) game.pause(true); else if (game === walk) walkPlay(); else game.pause(false);
      return;
    }
    location.hash = $('#play').hidden ? '#/' : songFrom;
  }
});
$('#share').addEventListener('click', () => { closeInfo(); if (song) shareLink(location.href, song.title, `${song.title}, on the piano`); });
// A link: to the share sheet, or else copied.
function shareLink(url, title, text) {
  // (Copied the old way where the clipboard says no.)
  const oldCopy = () => {
    const t = document.createElement('textarea');
    t.value = url; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.append(t); t.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch {}
    t.remove();
    toast(done ? 'Link copied' : "Couldn't copy the link: it's the page's address");
  };
  const copy = () => navigator.clipboard ? navigator.clipboard.writeText(url).then(() => toast('Link copied'), oldCopy) : oldCopy();
  if (navigator.share) navigator.share({ title, text, url }).catch(e => { if (e.name !== 'AbortError') copy(); });
  else copy();
}

// Tapping the sheet music: the song goes there (playing on, or paused,
// the notes there lit), as the slider would take it.  (A tap, not a
// scroll: a click.)
$('#sheet').addEventListener('click', e => {
  if (e.target.closest('.score-head')) return;
  const t = sheet.beatAt(e.clientX, e.clientY);
  if (t === null || !song) return;
  player.seek(t > 0 ? t : player.leadIn());
});

// The hands changed, or the waiting: what sounds, and what the song waits for.
function handsChanged() {
  player.resound();
  applyWait();
  showFaint();
  syncButtons();
}
// (What's lit now, too, as faint as its hand is.)
function showFaint() {
  falling.faint = songHands().filter(faint);
  hands.setFaint(falling.faint);
  const lit = [...player.on].filter(n => !n.koron);
  for (const m of new Set(lit.map(n => n.midi))) {
    const is = lit.every(n => n.midi !== m || faint(n.hand));
    keyboard.setFaint(m, is); songCats.faint(m, is);
  }
  if (song && !player.playing && settings.view === 'falling' && !$('#play').hidden) falling.draw(player.beat, player.bpm, player.loop);
}
// Wait for me: the song waits for her hands.
function setWaiting(on) {
  settings.wait = on;
  store.set('wait', on);
  if (!on) listenOff();
}
$('#wait').addEventListener('click', () => {
  unlock();
  setWaiting(!settings.wait);
  handsChanged();
});

// ---- Listen ----
// The song waits for her, as above, and hears her own piano through the
// microphone: any one note of what it waits for, heard, lets it go on
// (listen.js; her right hand's, where it has notes there: the tune, the
// easiest to hear).  What it hears is only looked at, here, as it comes:
// never recorded, kept or sent.  The microphone is opened from a tap
// (Listen, or Play), and closed as soon as it isn't needed: Listen or
// waiting off, the song left, the page hidden.
async function hear() {
  if (!settings.listen || !song || away || listener?.on) return;
  unlock();
  const ctx = audioContext();
  if (!ctx || !navigator.mediaDevices?.getUserMedia) { listenOff(); toast("This browser can't listen"); return; }
  listener ??= Object.assign(new Listener(ctx), { onTurn: louder });
  listener.want = () => {
    const notes = player.upcoming();
    const right = notes.filter(n => n.hand === 'right'), asked = right.length ? right : notes;
    listener.also = new Set(notes.filter(n => !asked.includes(n)).map(n => n.midi));
    return new Set(asked.map(n => n.midi));
  };
  listener.onHear = midi => { strikeHers(midi, true); };
  listener.onSound = midi => {
    const k = keyboard.keys[midi];
    k?.classList.remove('heard'); void k?.offsetWidth; k?.classList.add('heard');
  };
  try { await listener.start(); }
  catch (e) {
    listenOff();
    toast(e?.name === 'NotAllowedError' ? 'The microphone is off for this page' : "Couldn't hear: no microphone");
    return;
  }
  // (Turned off, or the song left, while it was asked for.)
  if (!settings.listen || !song || away) { listener.stop(); return; }
  syncEar();
  requestAnimationFrame(earLevel);
}
function deaf() {
  listener?.stop();
  walk.hears = false;
  walk.held = walkHeld.size > 0;
  syncEar();
}
function listenOff() {
  if (!settings.listen) return;
  settings.listen = false;
  store.set('listen', false);
  deaf();
  syncButtons();
}
// (The microphone open: its level under it.)
function syncEar() { $('#listen').classList.toggle('hearing', !!listener?.on && settings.listen); }
function earLevel() {
  if (!listener?.on) return;
  $('#listen .listen-level b').style.transform = `scaleX(${Math.min(1, listener.level).toFixed(3)})`;
  requestAnimationFrame(earLevel);
}
$('#listen').addEventListener('click', () => {
  unlock();
  settings.listen = !settings.listen;
  store.set('listen', settings.listen);
  if (settings.listen) {
    if (!settings.wait) setWaiting(true);
    handsChanged();
    hear();
  } else { deaf(); syncButtons(); }
});
// (Hidden, closed; shown again while it plays, opened again: allowed
// already, it needs no tap.)
document.addEventListener('visibilitychange', () => { if (document.hidden) deaf(); else if (player.playing) hear(); else syncGameEar(); });

// In the games too: her own piano for their keys.  Open in a round only,
// not on the cards, nor paused.  The note a
// game waits for, heard, is a key struck; another, only if that one isn't
// heard in the moment after: a stray sound isn't a mistake.
let gameEar = store.get('gameListen', false), earOpening = false, wrongNote = 0;
const gameNow = () => spaceOn() && !space.paused ? space : copyOn() && !copy.paused ? copy : walkOn() ? walk : burglarOn() && !burglar.paused ? burglar : null;
const cantHear = e => {
  gameEar = false;
  store.set('gameListen', false);
  syncGameEar();
  toast(!e ? "This browser can't listen" : e.name === 'NotAllowedError' ? 'The microphone is off for this page' : "Couldn't hear: no microphone");
};
async function hearGame() {
  if (listener?.on || earOpening) return;
  const ctx = audioContext();
  if (!ctx || !navigator.mediaDevices?.getUserMedia) { cantHear(); return; }
  listener ??= Object.assign(new Listener(ctx), { onTurn: louder });
  const L = listener;
  let right = null;   // the last heard right: { midi, t }
  const ofIt = (m, n) => [0, 12, 19, 24].includes(Math.abs(m - n));   // (the note, or its overtone's)
  L.also = new Set();
  L.want = () => { const n = gameNow()?.due; return new Set(n ? [n.midi] : []); };
  const ring = midi => {
    const el = onScreen()?.keys[midi];
    el?.classList.remove('heard'); void el?.offsetWidth; el?.classList.add('heard');
  };
  // (Catwalk: any note, and when; the cat up till it's let go.)
  L.onStrike = gameNow() !== walk ? null : (midi, ago) => {
    if (!walkOn() || [...L.quiet].some(([m, t]) => ctx.currentTime - ago < t && ofIt(midi, m))) return;
    ring(midi);
    walk.strike(ago);
    walk.held = true;
  };
  L.onLetGo = () => { walk.held = walkHeld.size > 0; };
  L.onHear = midi => {
    const game = gameNow();
    if (game?.due?.midi !== midi) return;
    clearTimeout(wrongNote);
    right = { midi, t: ctx.currentTime };
    ring(midi);
    game.strike(midi);
  };
  L.onSound = midi => {
    const game = gameNow(), due = game?.due, now = ctx.currentTime;
    // (Cat Burglar waits for no note: any on its keys is her guess, but the
    // app's own, or an overtone of the last.)
    if (game === burglar) {
      if (burglar.state !== 'guess' || !burglarKb.keys[midi]) return;
      if (right && now - right.t < 0.5 && midi !== right.midi && ofIt(midi, right.midi)) return;
      if ([...L.quiet].some(([m, t]) => now < t && ofIt(midi, m))) return;
      right = { midi, t: now };
      ring(midi);
      burglar.strike(midi);
      return;
    }
    if (!due || midi === due.midi) return;
    if (right && now - right.t < 0.5 && ofIt(midi, right.midi)) return;
    if ([...L.quiet].some(([m, t]) => now < t && ofIt(midi, m))) return;   // (the app's own)
    ring(midi);
    clearTimeout(wrongNote);
    wrongNote = setTimeout(() => { if (gameNow() === game && game.due === due) game.strike(midi); }, 300);
  };
  earOpening = true;
  try { await L.start(); } catch (e) { earOpening = false; cantHear(e); return; }
  earOpening = false;
  // (Over, or turned off, while it was asked for.)
  if (!gameEar || !gameNow() || document.hidden) { deaf(); return; }
  syncGameEar();
  const level = () => {
    if (!L.on) return;
    for (const b of document.querySelectorAll('.ear.small')) b.style.setProperty('--level', Math.min(1, L.level).toFixed(3));
    requestAnimationFrame(level);
  };
  requestAnimationFrame(level);
}
function syncGameEar() {
  const game = gameNow();
  if (gameEar && game && !document.hidden) hearGame();
  else if (listener?.on && !song) deaf();
  if (!game) clearTimeout(wrongNote);
  walk.hears = gameEar && game === walk && !!listener?.on;
  if (!walk.hears) walk.held = walkHeld.size > 0;
  for (const b of document.querySelectorAll('.ear')) {
    b.toggleAttribute('data-on', gameEar);
    b.classList.toggle('hearing', gameEar && !!listener?.on);
    if (b.classList.contains('small')) b.hidden = !game;
  }
}
for (const b of document.querySelectorAll('.ear')) {
  b.addEventListener('click', async () => {
    unlock();
    gameEar = !gameEar;
    store.set('gameListen', gameEar);
    if (!gameEar) deaf();
    syncGameEar();
    // (On a card: allowed now, not in the middle of the first note; and closed till Play.)
    if (gameEar && !gameNow()) {
      if (!navigator.mediaDevices?.getUserMedia) { cantHear(); return; }
      try { for (const t of (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks()) t.stop(); } catch (e) { cantHear(e); }
    }
  });
}
// The hands: each the app's, or hers.  Both the app's: it plays the song;
// neither: she does; one: she practises the other with the app.  The
// speaker, between them: whether the app's sound; whose they are stays.
$('#sound').addEventListener('click', () => {
  settings.mute = !settings.mute;
  store.set('mute', settings.mute);
  handsChanged();
});
for (const b of document.querySelectorAll('[data-plays]')) {
  b.addEventListener('click', () => {
    const h = b.dataset.plays, other = h === 'left' ? 'right' : 'left';
    // (The other as it's shown; one the song hasn't, as it was.)
    const give = !apps(h), keep = songHands().includes(other) ? apps(other) : given(other);
    settings.plays = give && keep ? 'both' : give ? h : keep ? other : 'none';
    store.set('plays', settings.plays);
    // (All given to the app: nothing to wait for.)
    if (give && settings.wait && songHands().every(given)) setWaiting(false);
    handsChanged();
  });
}
for (const b of document.querySelectorAll('[data-view]')) {
  b.addEventListener('click', () => {
    settings.view = b.dataset.view;
    store.set('view', settings.view);
    syncButtons();
    syncView();
  });
}
// The practice beat: a click on each beat (the first of a bar louder),
// the count-in too, whether the app plays the notes or she does.
player.setBeat(settings.beat);
$('#beat').addEventListener('click', () => {
  unlock();
  settings.beat = !settings.beat;
  store.set('beat', settings.beat);
  player.setBeat(settings.beat);
  syncButtons();
});
// With the cats on, one sits on the Piano card's keys.  Turned on or off,
// it jumps on or off: what the switch does, seen.  Each time it's back,
// it's the next finger's, and on another key.
const cardCat = document.createElementNS('http://www.w3.org/2000/svg', 'g');
cardCat.setAttribute('class', 'card-cat');
$('.piano-link svg').append(cardCat);
let cardFinger = 1, cardKey = 40, cardJump = 0;   // (the key, by its x)
// (On a white key, at its front; on a black one, at its front, higher.)
const cardSpot = key => {
  const [x, y, w, h] = ['x', 'y', 'width', 'height'].map(a => +key.getAttribute(a));
  return { x: Math.max(0, x + w / 2 - 15), y: key.matches('.b') ? y + h - 35 : 24 };
};
let cardAt = null;
function showCardCat() {
  cardCat.innerHTML = catSvg(catFor(cardFinger));
  placeCardCat($(`.piano-link .k[x="${cardKey}"]`));
}
function placeCardCat(key) {
  cardAt = cardSpot(key);
  for (const [k, v] of Object.entries({ ...cardAt, width: 30, height: 33 })) cardCat.firstElementChild.setAttribute(k, v);
}
showCardCat();
// A finger slid along the card's keys: the cat runs after it, a hop to
// each key as it's played, from wherever it has got to, and stays on the
// last.
let cardHop = null;
function hopCardCat(key) {
  if (!settings.cats || !key.closest('.piano-link')) return;
  const now = new DOMMatrix(getComputedStyle(cardCat).transform), from = cardAt;
  cardHop?.cancel();
  placeCardCat(key);
  cardKey = +key.getAttribute('x');
  const x = from.x + now.e - cardAt.x, y = from.y + now.f - cardAt.y;
  cardHop = cardCat.animate([
    { transform: `translate(${x}px, ${y}px)` },
    { transform: `translate(${x * .25}px, ${key.matches('.b') ? -4 : -14}px) scale(.95, 1.08)`, offset: .35 },
    { transform: 'scale(1.1, .88)', offset: .8 }, { transform: 'none' },
  ], { duration: 300, easing: 'ease-out' });
}
// The cats' switch, on the song list: for every song, and the piano.
$('#cats').addEventListener('click', () => {
  settings.cats = !settings.cats;
  if (settings.cats) {
    cardFinger = cardFinger % 5 + 1;
    // (Any white key in view, a phone's few too, but the two at the ends.)
    const edge = $('.piano-link svg').getBoundingClientRect().right;
    const keys = [...document.querySelectorAll('.piano-link .k')].filter(k => k.getBoundingClientRect().right <= edge + 1)
      .slice(1, -1).map(k => +k.getAttribute('x')).filter(x => x !== cardKey);
    if (keys.length) cardKey = keys[Math.floor(Math.random() * keys.length)];
    showCardCat();
  }
  cardCat.setAttribute('class', `card-cat ${settings.cats ? 'coming' : 'leaving'}`);
  clearTimeout(cardJump);   // (once: not again each time the list is shown)
  cardJump = setTimeout(() => cardCat.setAttribute('class', 'card-cat'), 520);
  store.set('cats', settings.cats);
  if (!settings.cats) { clearCats(); pianoCats.clear(); }
  syncButtons();
});
// Tempo, in beats a minute, on a drum: a short strip of numbers to flick
// (or scroll with the mouse wheel), snapping to one, its neighbours faded
// above and below; tap one to choose it, the middle one for the song's own.
// The numbers are a metronome's (Maelzel's scale, 40 to 208: closer
// together where it's slow), and the song's own.  The tempo is kept as a
// share of the song's own, so a slower practice tempo carries over to the
// next song.
const drum = $('#tempo');
let drumValues = [], drumTimer = 0, drumQuiet = false;
const bpm = () => song ? Math.round(song.tempo * settings.speed) : 0;
const itemHeight = () => drum.firstElementChild?.offsetHeight || 1;

function buildDrum() {
  drumValues = [...new Set([...MAELZEL, song.tempo])].sort((a, b) => a - b);
  drum.innerHTML = drumValues.map(v => `<span data-bpm="${v}"${v === song.tempo ? ' class="own"' : ''}>${v}</span>`).join('');
  // The nearest number to the tempo carried over.
  const near = drumValues.reduce((a, v) => Math.abs(v - bpm()) < Math.abs(a - bpm()) ? v : a);
  setBpm(near, 'instant');
  markDrum();   // (at the first number nothing scrolls)
}
function setBpm(b, behavior = 'smooth') {
  if (!song) return;
  // (The drum come to rest where it was: nothing chosen, nothing to keep.)
  if (b !== bpm()) { settings.speed = b / song.tempo; store.set('speed', settings.speed); }
  player.setSpeed(settings.speed);
  syncButtons();
  // The drum to it (not heard as the drum's own scrolling).
  const i = drumValues.indexOf(b);
  if (i >= 0 && Math.abs(drum.scrollTop - i * itemHeight()) > 1) {
    drumQuiet = true;
    drum.scrollTo({ top: i * itemHeight(), behavior });
    clearTimeout(drumTimer);
    drumTimer = setTimeout(() => { drumQuiet = false; }, behavior === 'instant' ? 50 : 500);
  }
}
function markDrum() {
  const i = Math.max(0, Math.min(drumValues.length - 1, Math.round(drum.scrollTop / itemHeight())));
  for (const [k, el] of [...drum.children].entries()) el.classList.toggle('mid', k === i);
}
// Flicked or scrolled: once it settles, the number in the middle.
drum.addEventListener('scroll', () => {
  markDrum();
  if (drumQuiet) return;
  clearTimeout(drumTimer);
  drumTimer = setTimeout(() => {
    const v = drumValues[Math.round(drum.scrollTop / itemHeight())];
    if (v && v !== bpm()) setBpm(v);
  }, 140);
});
drum.addEventListener('click', e => {
  const v = +e.target.dataset?.bpm;
  if (!v) return;
  setBpm(v === bpm() ? song.tempo : v);
});

function syncButtons() {
  syncUrl();
  $('#sound').classList.toggle('loud', !settings.mute);
  $('#sound').title = settings.mute ? "The app's hands are silent (tap: they sound)" : "The app's hands sound (tap: silent)";
  for (const b of document.querySelectorAll('[data-plays]')) {
    const h = b.dataset.plays, app = apps(h);
    b.classList.toggle('app', app);
    b.classList.toggle('on', app && !settings.mute);
    b.querySelector('.who').textContent = app ? 'app' : 'you';
    b.title = app ? `The app plays the ${h} hand (tap: you play it)` : `You play the ${h} hand${settings.wait ? ': the song waits for it' : ''} (tap: the app plays it)`;
    // (Only the hands the song has.)
    b.hidden = !!song && !song.notes.some(n => n.hand === h);
  }
  for (const b of document.querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === settings.view);
  for (const b of document.querySelectorAll('[data-fingers]')) b.classList.toggle('on', b.dataset.fingers === String(settings.fingers));
  for (const b of document.querySelectorAll('[data-names]')) b.classList.toggle('on', b.dataset.names === settings.names);
  // (Shown in the names chosen.)
  for (const b of document.querySelectorAll('[data-written]')) {
    b.classList.toggle('on', b.dataset.written === settings.written);
    const t = b.querySelector('b');
    t.textContent = (b.dataset.written === 'cs' ? [60] : [62, 64, 65]).map(m => whiteName(m, settings.names)).join(' ');
    t.classList.toggle('fa', settings.names === 'persian');
  }
  for (const b of document.querySelectorAll('[data-sheet-labels]')) b.classList.toggle('on', b.dataset.sheetLabels === String(settings.sheetLabels));
  for (const b of document.querySelectorAll('[data-lyrics]')) b.classList.toggle('on', b.dataset.lyrics === String(settings.lyrics));
  for (const b of document.querySelectorAll('[data-chords]')) b.classList.toggle('on', b.dataset.chords === String(settings.chords));
  for (const b of document.querySelectorAll('[data-instrument]')) b.classList.toggle('on', b.dataset.instrument === settings.instrument);
  for (const el of document.querySelectorAll('.sound-picture')) {
    if (el.dataset.of === settings.instrument) continue;
    el.dataset.of = settings.instrument;
    el.innerHTML = pictureSvg(settings.instrument);
  }
  for (const menu of document.querySelectorAll('.sounds')) menu.value = settings.instrument;
  const kind = $('#song-sound').selectedOptions[0]?.className;
  $('#song-sound').parentElement.className = !kind || kind === 'cat-all' ? 'style' : `style chosen ${kind}`;
  // Not every song: the menu says so, in the kind's tint.
  $('.style').classList.toggle('chosen', settings.style !== 'all');
  $('.style').className = $('.style').className.replace(/\s*cat-\S+/g, '') + ` cat-${settings.style}`;
  // The sheet music's first choice: with what's chosen above.
  const named = settings.names !== 'none';
  const chosen = document.querySelector(named ? `[data-names=${settings.names}] b` : '[data-fingers=true] b');
  $('#sheet-with').textContent = settings.fingers && named ? 'With fingers and names' : named ? 'With note names' : settings.fingers ? 'With fingers' : 'As above (nothing)';
  $('#sheet-with-sample').textContent = chosen.textContent;
  $('#sheet-with-sample').className = chosen.className;
  $('#cats').classList.toggle('on', settings.cats);
  // (Off, nothing of theirs is left: no flowers, no cheers.  For grownups.)
  document.body.classList.toggle('no-cats', !settings.cats);
  $('#beat').classList.toggle('on', settings.beat);
  $('#wait').classList.toggle('on', settings.wait);
  $('#listen').classList.toggle('on', settings.listen);
  $('.speed').classList.toggle('changed', !!song && bpm() !== song.tempo);
  // The tempo she plays at, in beats (quarter notes) a minute, as on a metronome.
}

function syncView() {
  $('.falling-view').hidden = settings.view !== 'falling';
  $('.sheet-view').hidden = settings.view !== 'sheet';
  if (!song) return;
  if (settings.view === 'falling') falling.resize();
  else sheet.setSong(song);
  player.onBeat(player.beat);
}

// The screen stays on while a song plays (where the browser can).
let lock = null;
async function wakeLock(on) {
  try {
    if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch {}
}
// A hidden page plays on (player.js); the screen lock is let go by the
// browser then, so it's taken again on coming back.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && player.playing) wakeLock(true);
});

// ---- Settings ----

// Fingers on or off; the names, or none: both apply at once, everywhere.
function applyLabels() {
  falling.setLabels(labels()); keyboard.setLabels(labels());
  applyChords();
  showHands();
  sheetLabels();
  persianFont();
  for (const n of player.on) if (!n.koron) keyboard.light(n.midi, n.hand, parts(n));
  syncButtons();
}
for (const b of document.querySelectorAll('[data-fingers]')) {
  b.addEventListener('click', () => {
    settings.fingers = b.dataset.fingers === 'true';
    store.set('fingers', settings.fingers);
    applyLabels();
  });
}
for (const b of document.querySelectorAll('[data-names]')) {
  b.addEventListener('click', () => {
    settings.names = b.dataset.names;
    store.set('names', settings.names);
    applyLabels();
  });
}
for (const b of document.querySelectorAll('[data-written]')) {
  b.addEventListener('click', () => {
    settings.written = b.dataset.written;
    store.set('written', settings.written);
    applyLabels();
  });
}
// The falling notes are a canvas: with Persian names, draw them again once
// the Persian font is in.
const persianFont = () => settings.names === 'persian'
  && document.fonts?.load('700 16px Vazirmatn', 'دو ر می').then(() => { if (song) player.onBeat(player.beat); });
persianFont();
function applyChords() {
  sheet.setChords(chordNaming());
  chordLine.build();
  if (song && player.song) player.onBeat(player.beat);   // (not while a song's still opening)
}
for (const b of document.querySelectorAll('[data-chords]')) {
  b.addEventListener('click', () => {
    settings.chords = b.dataset.chords === 'true';
    store.set('chords', settings.chords);
    applyChords();
    syncButtons();
  });
}
// The sound: a few notes of it as it's chosen in Settings, to compare them
// (unless a song is playing on meanwhile: that turns into it); from a menu
// it's silent till she plays: no sound that isn't asked for.
// Chosen in Settings, in the menu under a song's title, or in the one at
// the end of the piano's bar and the games': the same choice.
let sample = [];
function chooseSound(name, midis = []) {
  settings.instrument = name;
  store.set('instrument', settings.instrument);
  setInstrument(settings.instrument);
  syncButtons();
  trySound(midis);
}
function trySound(midis) {
  const name = settings.instrument;
  for (const stop of sample) stop();
  const ctx = unlock();
  sample = !ctx || player.playing || recorder.busy ? [] : midis.map((m, i) => playNote(m, ctx.currentTime + 0.02 + i * 0.22, i < midis.length - 1 ? 0.21 : 0.9));
  // (Its picture plays them.)
  if (sample.length) for (const el of [$(`[data-instrument=${name}]`), ...document.querySelectorAll('.sound-picture')]) playPicture(el, midis.map((midi, i) => ({ midi, at: 0.02 + i * 0.22, secs: i < midis.length - 1 ? 0.21 : 0.9 })));
}
const CHORD = [60, 64, 67, 72];
// (The menus: Settings' names, order and colours.)
for (const b of document.querySelectorAll('[data-instrument]')) {
  const name = b.dataset.instrument, words = b.querySelector('.name').textContent, kind = b.className.match(/cat-\w+/)?.[0] || 'cat-all';
  b.insertAdjacentHTML('afterbegin', pictureSvg(name));
  b.addEventListener('click', () => chooseSound(name, CHORD));
  for (const menu of document.querySelectorAll('.sounds')) {
    const o = new Option(words, name);
    o.className = kind;
    o.insertAdjacentHTML('afterbegin', pictureSvg(name));
    menu.append(o);
  }
}
for (const menu of document.querySelectorAll('.sounds')) {
  menu.addEventListener('change', () => {
    menu.blur();   // (so the space bar plays, not opens the menu)
    chooseSound(menu.value);
  });
}
// (Closed, chosen or not, a menu gets the focus back from its rows: given
// up, so that the keys, Enter and Esc are the page's again.)
for (const menu of document.querySelectorAll('.sounds')) {
  menu.addEventListener('focus', e => { if (menu.contains(e.relatedTarget)) menu.blur(); });
}
// (In a game's round: paused while she chooses.)
for (const [id, game] of Object.entries({ space, copy, walk, burglar })) $(`#${id} .sounds`).addEventListener('pointerdown', () => game.pause(true));
// How loud: heard when it's let go of.
$('#volume').value = settings.volume;
$('#volume').addEventListener('input', e => {
  settings.volume = +e.target.value;
  store.set('volume', settings.volume);
  setLoudness(settings.volume);
});
$('#volume').addEventListener('change', () => trySound(CHORD));
// Which speakers (Chrome and Edge, on a computer): the browser names them,
// and plays on the one chosen, only while the microphone's allowed.  Asked
// for from a tap, opened and closed at once, never listened to.  Unplugged,
// it's the computer's own choice till they're back.
let outputs = [];   // those it names: [{ id, name }]
async function findSpeakers(refused) {
  if (!canChooseSpeakers) return;
  const all = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  outputs = all.filter(d => d.kind === 'audiooutput' && d.label && !['', 'default', 'communications'].includes(d.deviceId))
    .map(d => ({ id: d.deviceId, name: d.label.replace(/ \([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') }));
  const mine = settings.speakers, there = !!mine && outputs.some(o => o.id === mine.id);
  await setSpeakers(there ? mine.id : '');
  $('#speakers').hidden = false;
  $('#speakers-ask').hidden = $('#speaker-list').hidden = false;
  $(outputs.length ? '#speakers-ask' : '#speaker-list').hidden = true;
  $('#speaker-list').replaceChildren(...[null, ...outputs].map(o => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<b class="name"></b><span></span>';
    b.firstChild.textContent = o ? o.name : 'Automatic';
    b.lastChild.textContent = o ? '' : "The computer's own choice";
    b.classList.toggle('on', o ? there && o.id === mine.id : !there);
    b.addEventListener('click', async () => {
      settings.speakers = o;
      store.set('speakers', o);
      unlock();
      await findSpeakers();
      trySound(CHORD);
    });
    return b;
  }));
  const say = refused === 'NotFoundError' ? 'No microphone found: without one, the browser names no speakers.'
    : refused ? 'The microphone is off for this page. Allow it (by the address, at the top), then try again.'
    : outputs.length ? (mine && !there ? `${mine.name}: not plugged in now. It's used again when it is.` : '')
    : mine ? `${mine.name}: to play there, the browser needs the microphone allowed, on every visit.`
    : "The browser names the speakers only once the microphone is allowed, on every visit. It's opened for a moment: nothing is heard or kept.";
  $('#speakers-say').textContent = say;
  $('#speakers-say').hidden = !say;
}
$('#speakers-ask').addEventListener('click', async () => {
  let refused;
  try { for (const t of (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks()) t.stop(); } catch (e) { refused = e.name; }
  findSpeakers(refused);
});
if (canChooseSpeakers) {
  navigator.mediaDevices.addEventListener('devicechange', () => findSpeakers());
  findSpeakers();
}
for (const b of document.querySelectorAll('[data-lyrics]')) {
  b.addEventListener('click', () => {
    settings.lyrics = b.dataset.lyrics === 'true';
    store.set('lyrics', settings.lyrics);
    sheet.setLyrics(settings.lyrics);
    syncButtons();
  });
}
for (const b of document.querySelectorAll('[data-sheet-labels]')) {
  b.addEventListener('click', () => {
    settings.sheetLabels = b.dataset.sheetLabels === 'true';
    store.set('sheetLabels', settings.sheetLabels);
    sheetLabels();
    syncButtons();
  });
}
$('#open-settings').addEventListener('click', () => { location.hash = '#/settings'; });
$('#settings-back').addEventListener('click', () => { location.hash = '#/'; });

// ---- Light or dark ----
// Light (the default), dark, or as the device is ('auto'), as in Eneri.
// index.html sets it before the first paint; the sun/moon button by the
// title flips between light and dark, Settings has all three.

const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const SUN = '<svg viewBox="0 0 24 24"><circle class="fill" cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" /></svg>';
const MOON = '<svg viewBox="0 0 24 24"><path class="fill" d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z" /></svg>';
const isDark = () => document.documentElement.classList.contains('dark');
function applyTheme() {
  const mode = store.get('theme', 'light');
  document.documentElement.classList.toggle('dark', mode === 'dark' || (mode === 'auto' && darkQuery.matches));
  document.querySelector('meta[name=theme-color]').content = isDark() ? '#111112' : '#c84e4e';
  // The button shows what a tap switches to.
  for (const b of document.querySelectorAll('.theme-btn')) { b.innerHTML = isDark() ? SUN : MOON; b.title = isDark() ? 'Light' : 'Dark'; }
  for (const b of document.querySelectorAll('[data-theme]')) b.classList.toggle('on', b.dataset.theme === mode);
  // The falling notes are drawn from the colors, read once.
  falling.resize();
  if (song) player.onBeat(player.beat);
}
const setTheme = mode => { store.set('theme', mode); applyTheme(); };
for (const b of document.querySelectorAll('[data-theme]')) b.addEventListener('click', () => setTheme(b.dataset.theme));
for (const b of document.querySelectorAll('.theme-btn')) b.addEventListener('click', () => setTheme(isDark() ? 'light' : 'dark'));
darkQuery.addEventListener('change', applyTheme);
applyTheme();

// ---- Screens ----

// The address says what's on screen, so it can be copied and sent:
//   #/?style=folk&q=gol                          the songs, as chosen
//   #/play/fur-elise?tempo=60&view=sheet&plays=none&cats=on&fingers=on&names=letters
// Opening one sets those (and keeps them, as if chosen here); the address
// follows every change after (replacing itself: not a step for Back).
const query = () => new URLSearchParams(location.hash.split('?')[1] || '');
const VIEWS = ['falling', 'sheet'];
function fromUrl(s) {
  const q = query();
  if (s) {
    const tempo = +q.get('tempo');
    if (tempo >= 20 && tempo <= 300) { settings.speed = tempo / s.tempo; store.set('speed', settings.speed); }
    if (VIEWS.includes(q.get('view'))) { settings.view = q.get('view'); store.set('view', settings.view); }
    // (An older link's sound=on or off: both hands, or neither.)
    const plays = q.get('plays') ?? { on: 'both', off: 'none' }[q.get('sound')];
    if (['on', 'off'].includes(q.get('wait'))) { settings.wait = q.get('wait') === 'on'; store.set('wait', settings.wait); }
    if (PLAYS.includes(plays)) {
      Object.assign(settings, ['on', 'off'].includes(q.get('mute')) ? { plays, mute: q.get('mute') === 'on' } : older({ plays, wait: settings.wait }));
      store.set('plays', settings.plays); store.set('mute', settings.mute);
      player.resound();
    }
    // (Listening is only asked for here: the microphone waits for a tap.)
    if (['on', 'off'].includes(q.get('listen'))) { settings.listen = q.get('listen') === 'on' && settings.wait; store.set('listen', settings.listen); }
    if (!settings.wait && settings.listen) { settings.listen = false; store.set('listen', false); }
    applyWait(); showFaint();
    if (['on', 'off'].includes(q.get('cats'))) { settings.cats = q.get('cats') === 'on'; store.set('cats', settings.cats); }
    if (['on', 'off'].includes(q.get('beat'))) { settings.beat = q.get('beat') === 'on'; store.set('beat', settings.beat); player.setBeat(settings.beat); }
    if (['on', 'off'].includes(q.get('chords'))) { settings.chords = q.get('chords') === 'on'; store.set('chords', settings.chords); }
    // (An older link's labels=…: fingers, or a naming.)
    const old = q.get('labels');
    const fingers = q.get('fingers') ?? (old ? (old === 'fingers' ? 'on' : 'off') : null);
    const names = q.get('names') ?? (old ? (old === 'fingers' ? 'none' : old) : null);
    if (['on', 'off'].includes(fingers)) { settings.fingers = fingers === 'on'; store.set('fingers', settings.fingers); }
    if (names === 'none' || NAMINGS.includes(names)) { settings.names = names; store.set('names', settings.names); }
    falling.setLabels(labels()); keyboard.setLabels(labels()); sheetLabels(); persianFont(); showHands(); applyChords();
  } else {
    if (q.has('style') && [...$('#style').options].some(o => o.value === q.get('style'))) { settings.style = q.get('style'); store.set('style', settings.style); $('#style').value = settings.style; }
    if (q.has('q')) $('#search').value = q.get('q');
  }
}
let routed = false;   // (not before the address has been read)
function syncUrl() {
  if (!routed) return;
  let hash;
  if (!$('#play').hidden && song) {
    hash = `#/play/${song.id}?` + new URLSearchParams({
      tempo: bpm(), view: settings.view, plays: settings.plays, mute: settings.mute ? 'on' : 'off',
      cats: settings.cats ? 'on' : 'off', beat: settings.beat ? 'on' : 'off', wait: settings.wait ? 'on' : 'off', listen: settings.listen ? 'on' : 'off', chords: settings.chords ? 'on' : 'off', fingers: settings.fingers ? 'on' : 'off', names: settings.names,
      ...(loop ? { loop: loopText() } : {}),
    });
  } else if (!$('#home').hidden) {
    const q = new URLSearchParams();
    if (settings.style !== 'all') q.set('style', settings.style);
    if ($('#search').value.trim()) q.set('q', $('#search').value.trim());
    hash = '#/' + (q.size ? '?' + q : '');
  } else return;
  if (hash !== location.hash) history.replaceState(null, '', hash);
}

function show(name) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== name;
  syncNowPlaying();
}

// Leaving a song while it plays, it plays on (the bar at the bottom: its
// title, back to it, and play / pause); left paused, it's put away.
let away = false;
function leaveSong() {
  if (song && (away || player.playing)) away = true;
  else { player.pause(); clearCats(); song = null; away = false; if (toHear) heardSong(); }
  deaf();
  syncPlaying();
}
function syncNowPlaying() {
  const on = away && !!song && $('#piano').hidden && $('#space').hidden && $('#copy').hidden && $('#walk').hidden && $('#burglar').hidden;   // (not over keys to play: it's paused there)
  $('#now-playing').hidden = !on;
  document.body.classList.toggle('playing-on', on);
  if (!on) return;
  $('#np-title').textContent = song.title;
  $('#np-title').href = `#/play/${song.id}`;
  $('#np-play').classList.toggle('playing', player.playing);
  $('#np-play').title = player.playing ? 'Pause' : 'Play';
}
$('#np-play').addEventListener('click', playPause);

// (Back from a song: to the songs, or to Copycat, if that's what named it.)
let songFrom = '#/';
// The song Copycat named, opened from its card: to hear, whatever her
// settings: the app plays both hands, at its own tempo, not waiting, the
// notes falling.  Only while it's open: they aren't kept (one she changes
// there is), and hers are back after.
let toHear = null;   // (its id)
function hearSong(id) {
  toHear = id;
  Object.assign(settings, { plays: 'both', mute: false, wait: false, listen: false, speed: 1, view: 'falling' });
  player.setSpeed(1);
}
function heardSong() {
  toHear = null;
  for (const [k, plain] of Object.entries({ plays: 'both', mute: false, wait: false, listen: false, speed: 1, view: 'falling' })) settings[k] = store.get(k, plain);
  if (!PLAYS.includes(settings.plays)) settings.plays = 'both';
  if (!settings.wait) settings.listen = false;
  player.setSpeed(settings.speed);
  handsChanged();
}
const pageOn = () => [...document.querySelectorAll('.screen')].find(s => !s.hidden)?.id;
let leftAt = 0;   // (when a game was last left)
function route() {
  const from = pageOn();
  routed = true;
  // (Off the piano: its recording stopped and kept, its playing back stopped.)
  if (!location.hash.startsWith('#/piano')) recorder.stop();
  if (!$('#space').hidden) leaveSpace();
  const m = /^#\/play\/([\w-]+)/.exec(location.hash);
  if ($('#play').hidden || !m) songFrom = m && !$('#copy').hidden ? '#/copy' : m && !$('#walk').hidden ? '#/walk' : m && !$('#burglar').hidden ? '#/burglar' : '#/';
  $('#back').title = songFrom === '#/' ? 'Songs' : songFrom === '#/copy' ? 'Copycat' : songFrom === '#/burglar' ? 'Cat Burglar' : 'Catwalk';
  if (!$('#copy').hidden || !m && !location.hash.startsWith('#/copy')) leaveCopy(!!m);
  if (!$('#walk').hidden || !m && !location.hash.startsWith('#/walk')) leaveWalk(!!m);
  if (!$('#burglar').hidden || !m && !location.hash.startsWith('#/burglar')) leaveBurglar(!!m);
  if (toHear && m && m[1] !== toHear) heardSong();
  if (m && songFrom === '#/copy' && $('#play').hidden && m[1] === copy.result?.song.id) hearSong(m[1]);
  if (m && songFrom === '#/walk' && $('#play').hidden && m[1] === walk.result?.song?.song.id) hearSong(m[1]);
  if (m && songFrom === '#/burglar' && $('#play').hidden && m[1] === burglar.result?.song.id) hearSong(m[1]);
  if (m) openSong(m[1]);
  else if (location.hash.startsWith('#/piano')) {
    // (A song playing on: paused, so the piano is heard alone.)
    if (player.playing) playPause();
    leaveSong();
    show('piano');
    layoutPiano();
    // (A recording asked for, one of hers or one sent: then the plain
    // address, so it isn't asked for again.)
    const q = query();
    if (q.get('take') || q.get('rec')) {
      history.replaceState(null, '', '#/piano');
      if (q.get('take')) recorder.open(+q.get('take'));
      else recorder.receive(q.get('rec'));
    }
  } else if (location.hash.startsWith('#/space')) {
    if (player.playing) playPause();
    leaveSong();
    show('space');
    layoutSpace();
    syncSpace();
  } else if (location.hash.startsWith('#/copy')) {
    if (player.playing) playPause();
    leaveSong();
    show('copy');
    layoutCopy();
    syncCopy();
  } else if (location.hash.startsWith('#/walk')) {
    if (player.playing) playPause();
    leaveSong();
    show('walk');
    if (walk.state === 'ready') walk.scene();
    layoutWalk();
    syncWalk();
  } else if (location.hash.startsWith('#/burglar')) {
    if (player.playing) playPause();
    leaveSong();
    show('burglar');
    if (burglar.paused && burglarDay && burglarDay !== dayOf()) putAwayBurglar();   // (a new day, a new tune)
    layoutBurglar();
    syncBurglar();
  } else if (location.hash.startsWith('#/settings')) {
    leaveSong();
    show('settings');
    findSpeakers();
  } else {
    leaveSong();
    show('home');
    fromUrl(null);
    syncButtons();
    renderSongs();
    syncBurglarLink();
  }
  const to = pageOn();
  if (to !== from) { octaves[from] = octave; octave = octaves[to] ?? 0; }
  if (to !== from && ['space', 'copy', 'walk', 'burglar'].includes(from)) leftAt = Date.now();
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    layoutPlayer(); layoutPiano(); layoutSpace(); layoutCopy(); layoutWalk(); layoutBurglar();
    if (!$('#piano').hidden) { $('#piano-note').replaceChildren(); namePiano(); }   // (over the keys where they are now)
  }, 120);
});
window.addEventListener('hashchange', () => {
  growing?.();
  const from = shown();
  miniWas = !$('#now-playing').hidden && mini();
  // (Kept drawn, over the page come to, till it has faded away: grow.)
  if (from) from.classList.add('leaving');
  if (from?.id === 'play') lastSong = song?.id;
  route();
  if (from?.id === 'play' && shown()?.id === 'home') backToCard();
  grow(from, shown());
});

// From the front page's cards to their pages, and back.  The piano's
// card: its keys grow into the piano's.  A song's: it opens into the
// song's page, its name going up to the corner.  The page left fades away
// meanwhile; the one come to can be used all the while.
const shown = () => document.querySelector('.screen:not([hidden])');
const box = el => el.getBoundingClientRect();
let growing = null;   // (ends one under way)
function grow(from, to) {
  const page = to?.id === 'home' ? from : to;   // the piano, or the song's
  let anims = null;
  if (from && from !== to && (from.id === 'home' || to.id === 'home') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    anims = page.id === 'piano' ? growPiano(to === page) : page.id === 'play' ? growSong(to === page) : null;
  }
  if (!anims) { from?.classList.remove('leaving'); return; }
  if (to === page) anims.push(from.animate({ opacity: [1, 0] }, { duration: 300, easing: 'ease-out', fill: 'both' }));
  const end = growing = () => { growing = null; from.classList.remove('leaving'); for (const a of anims) a.cancel(); };
  anims[0].finished.then(() => { if (growing === end) end(); }, () => {});
}
const GROW = { duration: 420, easing: 'cubic-bezier(.3, 0, .15, 1)', fill: 'both' };
// Small to full, or (going back) full to small.
const growth = (el, small, full, open) => el.animate(open ? [small, full] : [full, small], GROW);
const outOfSight = r => r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth;

// The big keys start as the card's same ones, in their place and size (it
// draws more of them, smaller).
function growPiano(open) {
  const wrap = $('#piano .piano-keys'), svg = $('.piano-link svg');
  const card = box(svg), w = box(wrap);
  const big = wrap.querySelector(`[data-midi="${pianoLow}"]`);
  let small = svg.querySelector(`[data-midi="${pianoLow}"]`);
  if (!small || box(small).right > card.right) small = svg.querySelector('[data-midi="48"]');
  // (The card scrolled away: nothing to grow from, or go back to.)
  if (!big || outOfSight(card)) return null;
  // (Its keys as they're seen: the card's edge cuts their tops off.)
  const b = box(big), s = box(small), x = s.width / b.width;
  const top = Math.max(s.top, card.top), y = (Math.min(s.bottom, card.bottom) - top) / (b.bottom - w.top);
  const anims = [growth(wrap, { transform: `translate(${s.left - w.left - (b.left - w.left) * x}px, ${top - w.top}px) scale(${x}, ${y})` }, { transform: 'none' }, open)];
  // In the card's colours at first (its black keys are red), turning into
  // their own: a sheet of the card's over each black key, thinning out.
  const red = getComputedStyle(svg.querySelector('.b')).fill, line = getComputedStyle(svg.querySelector('.gaps')).fill;
  const clear = red.replace(/^rgb\((.*)\)$/, 'rgba($1, 0)');
  for (const k of wrap.querySelectorAll('.key.black')) {
    const own = getComputedStyle(k).boxShadow, sheet = c => ({ boxShadow: `inset 0 0 0 60px ${c}${own === 'none' ? '' : `, ${own}`}` });
    anims.push(growth(k, sheet(red), sheet(clear), open));
  }
  anims.push(growth(wrap, { backgroundColor: line }, { backgroundColor: getComputedStyle(wrap).backgroundColor }, open));
  if (!open) {
    anims.push(wrap.animate({ opacity: [1, 1, 0] }, { ...GROW, easing: 'linear' }));
    for (const el of $('#piano').children) if (el !== wrap) anims.push(el.animate({ opacity: [1, 0] }, { duration: 200, fill: 'both' }));
  }
  return anims;
}

// The song's page, cut to its card's shape and in its colour (a sheet of it
// over all but the bar, thinning out), opens to the whole screen.  A
// song may have two cards (in Keep playing, and in its level): it opens
// from the one tapped, and goes back into the one in the same row.
let tapped = {};
const rowOf = card => card.closest('[data-row]')?.dataset.row;
$('#home').addEventListener('click', e => { const c = e.target.closest('.song'); if (c) tapped = { href: c.getAttribute('href'), row: rowOf(c), top: box(c).top }; }, true);
const cardsOf = id => [...document.querySelectorAll(`#home .song[href="#/play/${id}"]`)];
const tappedCard = id => tapped.href === `#/play/${id}` && cardsOf(id).find(c => rowOf(c) === tapped.row);
// Back from a song: the list scrolled so its card is where it was on the
// screen when tapped (Keep playing, new above it, may have pushed it
// down); or in the middle, if that's off the screen by now (turned).
function backToCard() {
  const card = tappedCard(lastSong);
  if (!card) return;
  const r = box(card), middle = tapped.top + r.height / 2, there = middle > 0 && middle < innerHeight;
  $('#home').scrollTop += r.top - (there ? tapped.top : (innerHeight - r.height) / 2);
}
// Left playing, it goes down into the bar at the bottom instead, and opens
// from it again: the bar's box, its title's, and the title's size (as it
// was, once the page is open and the bar gone).
let miniWas = null, miniTapped = false;
const mini = () => { const t = $('#np-title'); return { bar: box($('#now-playing')), title: box(t), size: parseFloat(getComputedStyle(t).fontSize) }; };
addEventListener('click', e => { if (e.target.closest?.('a')) miniTapped = !!e.target.closest('#np-title'); }, true);
function growMini(open, m) {
  const page = $('#play'), title = $('#song-title'), p = box(page), t = box(title), c = m.bar;
  page.style.setProperty('--card', getComputedStyle($('#now-playing')).backgroundColor);
  const anims = [
    growth(page, { clipPath: `inset(${c.top - p.top}px ${p.right - c.right}px ${p.bottom - c.bottom}px ${c.left - p.left}px round ${c.height / 2}px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }, open),
    growth(title, { transform: `translate(${m.title.left - t.left}px, ${m.title.top - t.top}px) scale(${m.size / parseFloat(getComputedStyle(title).fontSize)})` }, { transform: 'none' }, open),
    page.animate({ opacity: open ? [1, 1] : [1, 1, 1, 1, 0] }, { ...GROW, easing: 'linear' }),
    page.animate({ opacity: open ? [1, 1, 0] : [0, 1, 1] }, { ...GROW, easing: 'linear', pseudoElement: '::after' }),
  ];
  if (!open) anims.push($('#now-playing').animate({ opacity: [0, 0, 0, 1, 1] }, { ...GROW, easing: 'linear' }));
  return anims;
}
function growSong(open) {
  if (open && miniTapped && miniWas) return growMini(true, miniWas);
  if (!open && !$('#now-playing').hidden) return growMini(false, mini());
  const id = open ? song?.id : lastSong;
  let card = tappedCard(id);
  if (!card || outOfSight(box(card))) card = cardsOf(id).find(c => !outOfSight(box(c)));
  if (!card) return null;
  const page = $('#play'), title = $('#song-title'), name = card.querySelector('.t');
  const p = box(page), c = box(card), t = box(title), n = box(name);
  const size = el => parseFloat(getComputedStyle(el).fontSize);
  const k = size(name) / size(title);
  page.style.setProperty('--card', getComputedStyle(card).backgroundColor);
  return [
    growth(page, { clipPath: `inset(${c.top - p.top}px ${p.right - c.right}px ${p.bottom - c.bottom}px ${c.left - p.left}px round 8px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }, open),
    growth(title, { transform: `translate(${n.left - t.left}px, ${n.top - t.top}px) scale(${k})` }, { transform: 'none' }, open),
    page.animate({ opacity: open ? [0, 1, 1, 1, 1] : [1, 1, 1, 1, 0] }, { ...GROW, easing: 'linear' }),
    page.animate({ opacity: open ? [1, 1, 0] : [0, 1, 1] }, { ...GROW, easing: 'linear', pseudoElement: '::after' }),
  ];
}
let lastSong = null;   // (the one left: put away by the time its page closes)

syncButtons();
syncView();
renderSongs();
route();
// The canvas drew its numbers before the fonts came: again, once they're here.
document.fonts?.ready.then(() => { if (song) player.onBeat(player.beat); });

// ---- Installing ----
// Offline, and installable: the service worker (sw.js).  Chrome on Android
// offers "Install app" (beforeinstallprompt): a button for it on the song
// list, on a touch screen only (on a computer it's just the page in a
// window of its own; Chrome's address bar offers it).  iPad Safari has no such event: a one-time hint, Share → Add to
// Home Screen.  Neither once it's installed.

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Offline, all of it, from the first visit (as Eneri): once the service
  // worker has the page, everything the app may need is fetched through
  // it, once, and kept: every module, the style, the icons, the sheet
  // music's font, the text fonts (Latin, with the accents of Czech and
  // French titles, and Persian), About, Privacy, Terms.  (The first
  // visit's own loads came before the service worker: so again.)
  const ahead = async () => {
    const urls = new Set(['fonts/music.woff2?v=949db85162', 'about.html', 'privacy.html', 'terms.html', 'css/app.css', 'css/page.css', 'icons/icon.svg']);
    try { for (const u of Object.values(JSON.parse($('script[type=importmap]').textContent).imports)) urls.add(u); } catch {}
    for (const el of document.querySelectorAll('link[href], script[src]')) {
      const u = new URL(el.href || el.src, location.href);
      if (u.origin === location.origin) urls.add(u.href);
    }
    try {
      const m = await (await fetch($('link[rel=manifest]').href)).json();
      for (const i of m.icons || []) urls.add(new URL(i.src, $('link[rel=manifest]').href).href);
    } catch {}
    for (const u of urls) if (!(await caches.match(u))) await fetch(u).catch(() => {});
    for (const link of document.querySelectorAll('link[rel=stylesheet][href*="fonts.googleapis"]')) {
      try {
        const css = await (await fetch(link.href)).text();
        for (const part of css.split('/* ').slice(1)) {
          if (!/^(latin|latin-ext|arabic) \*\//.test(part)) continue;
          const u = part.match(/url\((https:[^)]+\.woff2)\)/)?.[1];
          if (u && !(await caches.match(u))) await fetch(u).catch(() => {});   // (CORS, as the page's own)
        }
      } catch {}   // (offline: the page's own will do)
    }
  };
  navigator.serviceWorker.register('sw.js?v=c851a77a92').then(() => {
    if (navigator.serviceWorker.controller) setTimeout(ahead, 4000);
    else navigator.serviceWorker.addEventListener('controllerchange', () => setTimeout(ahead, 4000), { once: true });
  }).catch(() => {});
}

// Updating itself.  Installed, or in a tab left open, the app is rarely
// opened afresh: so, opened, come back to, and going to another page,
// it asks whether there's a newer build (index.html's
// hannah-built), and, if there is, loads it at a quiet moment: nothing
// playing or recording, no word being typed, no song part-way through
// (the address keeps the rest: the song, its settings), no game's round
// on, nor one left within half an hour, waiting for her (left longer, the
// new build wins).
{
  const BUILT = $('meta[name=hannah-built]')?.content;
  let newer = false, asked = 0;
  const check = async () => {
    if (newer || document.hidden || !navigator.onLine || Date.now() - asked < 5000) return;
    asked = Date.now();   // (coming back fires more than one of the events below)
    try {
      const page = await (await fetch('index.html', { cache: 'no-store' })).text();
      const built = /<meta name="hannah-built" content="([^"]*)">/.exec(page)?.[1];
      if (built && BUILT && built !== BUILT) { newer = true; navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {}); }
    } catch {}
    update();
  };
  const waiting = () => Object.entries({ space: spaceOn(), copy: copyOn(), walk: walk.on, burglar: burglarOn() })
    .some(([id, on]) => on && (!$(`#${id}`).hidden || Date.now() - leftAt < 30 * 60000));
  const quiet = () => !player.playing && !away && !recorder.busy && !waiting() && !listener?.on && !held.size && !pianoHeld.size
    && !document.activeElement?.closest?.('input, textarea, select')
    && (!song || player.beat <= player.leadIn() + 1e-6 || player.beat >= song.length - 1e-6);
  const update = () => { if (newer && !document.hidden && quiet()) location.reload(); };
  const look = () => { check(); update(); };
  document.addEventListener('visibilitychange', look);
  window.addEventListener('focus', look);
  window.addEventListener('hashchange', look);
  window.addEventListener('online', look);   // (a phone waking: its network comes back a moment later)
  setTimeout(check, 2000);   // (opened: the page may have come from the copy, on a slow connection)
  // "Updated", the first time a newer build is seen here, however it came
  // (by itself, or the page loaded again); not on a first visit.
  if (BUILT) {
    const last = store.get('built', visited ? '' : BUILT);
    if (BUILT > last) setTimeout(() => toast('Updated'), 600);
    if (BUILT !== last || !visited) store.set('built', BUILT);
  }
}
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let installEvent = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e;
  $('#install').hidden = standalone() || !matchMedia('(pointer: coarse)').matches;
});
window.addEventListener('appinstalled', () => { installEvent = null; $('#install').hidden = true; });
$('#install').addEventListener('click', async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice.catch(() => {});
  installEvent = null;
  $('#install').hidden = true;
});
const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (ios && !standalone() && !store.get('iosHint', false)) $('#ios-install').hidden = false;
$('#ios-install button').addEventListener('click', () => { store.set('iosHint', true); $('#ios-install').hidden = true; });

// For the playtest (scripts/playtest.mjs).
window.__hannah = { space, SPACE_NOTES, copy, copyPlay, walk, tunes, burglar, burglarPlay, locks, rangeFor, player, keyboard, sheet, get song() { return song; }, settings, get listener() { return listener; } };
