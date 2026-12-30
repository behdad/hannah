// Copycat: a game for the ear.  The cats on a roof sing the opening of a
// song, two notes of it, and she plays them back; then three, and so on to
// its end, when it's told which song it was.  Each cat has a note of its
// own all through a tune, the lowest on the left.  Only which notes counts, not when.  Nobody
// loses: a wrong key, and she tries another; then they sing it again.
//
// It all goes by step(seconds), so a test can play it on a clock of its own.

import { catSvg, catFor } from './cats.js';

const START = 2;                       // notes, at first
const SHORTEST = 6, LONGEST = 11, IDEAL = 8;   // an opening's notes
const CATS = 5;                        // and so many different ones, at most
const QUICK = 0.3, LONG = 1.3;         // seconds between two: slowed to the one, cut to the other
const PRAISE = 0.9, SIGH = 1.9;        // seconds, before they sing again
const OOPS = ['Oops! Try another key.', 'Almost! Try again.', 'Not quite: try again!'];   // (said by a cat, in turn)
const FASTER = 1 / 3;                  // by its end, if none's missed
const AGAIN = 2, HELP = 3;             // so many misses at a note: sung again; its key lights

// A song's opening, to sing: { song, notes: [{ midi, pitch, cat, at, for }], hard },
// at and for in seconds; or null if it doesn't suit.  The melody as in
// app.js's tuneOf, with its rhythm; to where a long note ends a phrase.
export function opening(song) {
  const tops = new Map(), hand = song.notes.some(n => n.hand === 'right') ? 'right' : 'left';
  for (const n of song.notes) if (n.hand === hand && n.finger && !(tops.get(n.t)?.midi > n.midi)) tops.set(n.t, n);
  const all = [...tops.values()].sort((a, b) => a.t - b.t).slice(0, LONGEST + 1);
  if (all.length < SHORTEST) return null;
  const gap = i => (all[i + 1] ? all[i + 1].t - all[i].t : all[i].dur || 1);
  let end = 0, best = -Infinity;
  for (let n = SHORTEST; n <= Math.min(LONGEST, all.length); n++) {
    const different = new Set(all.slice(0, n).map(o => o.midi)).size;
    if (different > CATS) break;
    if (different < 2) continue;   // (Jingle Bells: on, past its first six the same)
    const score = gap(n - 1) - 0.15 * Math.abs(n - IDEAL);
    if (score > best) { best = score; end = n; }
  }
  if (!end) return null;
  const some = all.slice(0, end), midis = some.map(n => n.midi), span = Math.max(...midis) - Math.min(...midis);
  if (span > 12) return null;
  const beat = 60 / song.tempo, gaps = some.map((_, i) => gap(i) * beat), quickest = Math.min(...gaps.slice(0, -1));
  const slow = Math.max(1, QUICK / quickest);
  if (slow > 2.5) return null;   // (too fast a run to be sung slowly)
  const cats = catsFor(some);
  let at = 0;
  const notes = some.map((n, i) => {
    const g = Math.min(LONG, gaps[i] * slow), note = { midi: n.midi, pitch: n.pitch, cat: cats.get(n.midi), at, for: g };
    at += g;
    return note;
  });
  const leaps = midis.slice(1).map((m, i) => Math.abs(m - midis[i]));
  const black = new Set(midis.filter(m => [1, 3, 6, 8, 10].includes(m % 12))).size;
  const hard = span * 0.5 + 1.2 * leaps.reduce((a, b) => a + b, 0) / leaps.length + 0.6 * new Set(midis).size + 1.5 * black + 0.3 * end + (slow > 1 ? 1 : 0);
  return { song, notes, hard };
}
// Whose note is whose: the cat of the finger that plays it, if that gives
// each note one cat, and in order; else one after another, in the middle.
function catsFor(notes) {
  const by = new Map(notes.map(n => [n.midi, n.finger])), low = [...by.keys()].sort((a, b) => a - b);
  if (notes.every(n => by.get(n.midi) === n.finger) && low.every((m, i) => !i || by.get(m) > by.get(low[i - 1]))) return by;
  const first = 1 + Math.floor((CATS - low.length) / 2);
  return new Map(low.map((m, i) => [m, first + i]));
}
// All of them, easy to hard.
export const openings = songs => songs.map(opening).filter(Boolean).sort((a, b) => a.hard - b.hard);

// The keys for a tune, with others round it (as many as fit a finger):
// the same all through it.
const WIDE = [55, 84], NARROW = [[60, 79], [65, 84], [53, 72], [72, 91], [48, 67]];
export function rangeFor(tune, wide) {
  const midis = tune.notes.map(n => n.midi), lo = Math.min(...midis), hi = Math.max(...midis);
  const sets = wide ? [0, 12, -12, 24, -24].map(o => WIDE.map(m => m + o)) : NARROW;
  return sets.find(([a, b]) => lo >= a && hi <= b) || null;
}

const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

// `sky`: over the keys, where it's drawn; `trail`: the tune's notes, in a row; sing(midi, seconds): a note
// sounded; light(midi, on): its key; onChange: any change of state;
// listening(): is the microphone open?
export class Copycat {
  constructor({ sky, trail, sing, light, onChange, listening }) {
    Object.assign(this, { sky, trail, listening, sound: sing, light, onChange, state: 'ready', paused: false, manual: false });
  }

  // `show`: the keys lit as they're sung: 'all', the 'new' one, or 'none'.
  start(tune, { show = 'none' } = {}) {
    this.stop();
    this.tune = tune;
    this.show = show;
    this.count = START;
    this.pace = 1;                       // how fast they sing it: a little faster with each new note
    this.missed = tune.notes.map(() => 0);   // at each note, since she last found it
    this.misses = 0;
    this.sky.innerHTML = '<div class="cc-say"><b></b><button type="button" class="cc-again" title="Hear it again">♪ Again</button></div><div class="cc-cats">'
      + [1, 2, 3, 4, 5].map(k => `<span data-cat="${k}">${catSvg(catFor(k))}<svg class="mouth" viewBox="0 0 100 110"><ellipse cx="50" cy="58" rx="5" ry="6.5" fill="#7a2438"/><ellipse cx="50" cy="61.5" rx="3" ry="2.4" fill="#f08a9c"/></svg></span>`).join('') + '</div>';
    // (A dot for each note to come: how long the tune is.)
    this.trail.innerHTML = tune.notes.map(() => '<i class="dot"></i>').join('');
    this.sing(0.7, show === 'none' ? 'By ear now: listen…' : 'Listen to the cats…');
    this.run();
  }

  // Put away: silent, nothing left moving, or on the page.
  stop() {
    cancelAnimationFrame(this.raf);
    this.unlight();
    this.hush?.();
    this.hush = null;
    this.sky.replaceChildren();
    this.trail.replaceChildren();
    this.state = 'ready';
    this.paused = false;
  }

  // Its clock.  (None while paused: it may be left so a while.)
  run() {
    let was = performance.now();
    const frame = now => {
      if (this.paused || this.state === 'ready' || this.state === 'over') return;
      this.raf = requestAnimationFrame(frame);
      // (The page hidden a while: on from where it was.)
      if (!this.manual) this.step(Math.min(0.05, (now - was) / 1000));
      was = now;
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(frame);
  }

  // Paused, silent; and on: what they were singing, from its start.
  pause(on = !this.paused) {
    if (this.state === 'ready' || this.state === 'over' || on === this.paused) return;
    this.paused = on;
    if (on) { this.hush?.(); this.hush = null; } else if (this.state === 'sing') this.sing();
    if (!on) this.run();
    this.onChange?.();
  }

  to(state, say = '') {
    this.state = state;
    this.time = 0;
    this.sky.dataset.state = state;
    const b = this.sky.querySelector('.cc-say b');
    if (b) b.textContent = say;
    this.onChange?.();
  }

  // They sing the first so many (again, if she asks: any time in her turn).
  sing(after = 0.25, say = 'Listen…') {
    this.unlight();
    this.at = 0;
    this.faint();
    this.to('sing', say);
    this.time = -after;
  }
  again() { if (this.state === 'turn' && !this.paused) this.sing(); }

  step(s) {
    if (this.paused) return;
    this.time += this.state === 'sing' ? s * this.pace : s;
    const { notes } = this.tune;
    if (this.state === 'sing') {
      while (this.at < this.count && this.time >= notes[this.at].at) {
        const n = notes[this.at];
        this.hush = this.sound(n.midi, n.for / this.pace);
        if (this.show === 'all' || this.show === 'new' && (this.count === START || this.at === this.count - 1)) { this.unlight(); this.lit = n; this.light(n, true); }
        this.perform(this.at++);
      }
      // (Let go before the next, so the same key twice is seen twice.)
      const now = notes[this.at - 1];
      if (this.lit && this.time >= now.at + now.for * 0.7) this.unlight();
      const last = notes[this.count - 1];
      if (this.at === this.count && this.time >= last.at + (this.listening?.() ? last.for + 0.15 : Math.min(0.55, last.for))) this.turn();   // (listened for: not their own note, still sounding)
    } else if (this.state === 'right' && this.time >= PRAISE) {
      if (this.count === notes.length) { this.end(); return; }
      this.count++;
      this.pace += FASTER / (notes.length - START);
      this.sing(0.25, 'One more note: listen…');
    } else if (this.state === 'wrong' && this.time >= SIGH) this.sing();
  }

  turn() {
    this.at = 0;
    this.faint();
    this.to('turn', this.count === START ? 'Now you! Start on the lit key' : 'Your turn!');
    this.hint();
  }
  // The first key lit, to start from; and one missed often.
  hint() {
    this.unlight();
    const n = this.tune.notes[this.at];
    if (this.at && this.missed[this.at] < HELP) return;
    this.lit = n;
    this.light(n, true);
  }
  unlight() {
    if (this.lit) this.light(this.lit, false);
    this.lit = null;
  }

  // The note it waits for.
  get due() { return this.state === 'turn' && !this.paused ? this.tune.notes[this.at] : null; }

  // A key struck: the next note?  (While they sing, it only sounds.)
  strike(midi) {
    if (this.state !== 'turn' || this.paused) return;
    const n = this.tune.notes[this.at], off = n.midi - midi;
    this.sky.querySelector('.nearly')?.remove();
    if (!off) {
      this.unlight();
      this.missed[this.at] = 0;   // (found: its key not lit again, unless missed as often again)
      this.perform(this.at++);
      this.sky.querySelector('.cc-say b').textContent = 'Your turn!';   // (started: no key lit now)
      if (this.at < this.count) this.hint(); else this.to('right', this.count === this.tune.notes.length ? 'You did it!' : 'Purrfect!');
    } else if (off % 12 === 0) this.nearly(n, off > 0);   // (its note, in another octave: no miss)
    else {
      // (Another try, from where she is; then sung again; then its key lit.
      // The first cat says it, with room for it: not whose note it was.)
      const m = ++this.missed[this.at];
      this.misses++;
      this.pace = 1;   // (missed: as slow as at first, and up again from there)
      if (this.lit) this.bubble(1, 'Try the lit key!');
      else if (m === AGAIN) { this.to('wrong', 'We’ll sing it again…'); this.bubble(1, 'Let’s hear it again.'); }
      else if (m >= HELP) { this.hint(); this.bubble(1, 'Try the lit key!'); }
      else this.bubble(1, OOPS[(this.misses - 1) % OOPS.length]);
    }
  }

  // Its cat leaps and sings, and a note shows on the trail.
  perform(i) {
    const n = this.tune.notes[i], cat = this.sky.querySelector(`.cc-cats [data-cat="${n.cat}"]`);
    cat.classList.remove('sings');
    void cat.offsetWidth;   // (again, though it's just sung)
    cat.classList.add('sings');
    const f = this.trail.children[i];
    if (!f.innerHTML) f.innerHTML = '<svg viewBox="0 0 24 24"><ellipse cx="9" cy="18" rx="5" ry="3.9" transform="rotate(-20 9 18)"/><path d="M13.6 17V3.5c.6 3.2 5.6 3.6 4.6 8.6"/></svg>';
    f.className = '';
    void f.offsetWidth;
    f.className = 'on';
  }
  faint() { for (const f of this.trail.children) if (f.innerHTML) f.className = ''; }

  nearly({ cat }, higher) { this.bubble(cat, higher ? 'Higher →' : '← Lower'); }
  bubble(cat, text) {
    const b = document.createElement('div');
    b.className = 'nearly';
    b.textContent = text;
    b.addEventListener('animationend', () => b.remove());
    this.sky.querySelector(`.cc-cats [data-cat="${cat}"]`).append(b);
  }

  end() {
    this.unlight();
    this.result = { song: this.tune.song, misses: this.misses };
    this.to('over');
  }
}

// Where she is in them, easy to hard, after a tune with so many misses.
export const skillAfter = (skill, misses, all) => clamp(0, skill + (misses === 0 ? 5 : misses < 4 ? 3 : misses < 9 ? 1 : -3), Math.max(0, all - 1));
// The next one: from the few about there, not one of those just heard.
export function pickTune(all, skill, recent = [], random = Math.random) {
  const start = clamp(0, skill, all.length - 8), near = all.slice(start, start + 8), fresh = near.filter(t => !recent.includes(t.song.id));
  const from = fresh.length ? fresh : near;
  return from[Math.floor(random() * from.length)];
}
