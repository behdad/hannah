// The chords a song's notes make, named (Am, La m, لا مینور): worked out
// from what both hands play, the left hand counting more, a bar (or half
// a bar) at a time.  Where the notes don't make a clear chord, none is
// named, and the last one named stands.

// The shapes named, by their notes above the root (in semitones).
const SHAPES = [
  { q: '', tones: [0, 4, 7] },
  { q: 'm', tones: [0, 3, 7] },
  { q: '7', tones: [0, 4, 7, 10] },
  { q: 'm7', tones: [0, 3, 7, 10] },
  { q: 'dim', tones: [0, 3, 6] },
];
const pc = midi => ((midi % 12) + 12) % 12;

// What's sounding from a to b: each pitch class's weight (how long it
// sounds, the left hand's ×1.5) and the bass.
export function sounding(song, a, b) {
  const w = new Array(12).fill(0), wl = new Array(12).fill(0);
  let bass = null, left = false, korons = 0;
  for (const n of song.notes) {
    const over = Math.min(b, n.t + n.dur) - Math.max(a, n.t);
    if (over <= 0) continue;
    if (n.koron) { korons += over; continue; }   // (in no chord named here)
    const p = pc(n.midi);
    w[p] += over * (n.hand === 'left' ? 1.5 : 1);
    if (n.hand === 'left') wl[p] += over;
    if (n.hand === 'left') left = true;
    if (!bass || n.midi < bass.midi) bass = n;
  }
  // Both hands playing one tune in octaves (a rag's opening) isn't a chord:
  // most of the left hand's notes struck with the same note in the right.
  const ls = song.notes.filter(n => n.hand === 'left' && n.t >= a && n.t < b);
  const same = ls.filter(l => song.notes.some(r => r.hand === 'right' && r.t === l.t && pc(r.midi) === pc(l.midi))).length;
  const unison = ls.length >= 2 && same >= 0.75 * ls.length;
  return { w, wl, bass: bass && pc(bass.midi), left, unison, korons };
}

// The chord that best fits what's sounding, and how well (0–1), or null.
// Where the third isn't sounding (a bass note under a tune that doesn't
// touch it), only the key's own three main chords are named, on their
// root in the bass: I, IV and V (in a minor key i, iv and V).  Not in a song
// with korons: its thirds can be neither major nor minor.
export function best({ w, wl, bass, unison, left, korons }, key) {
  const total = w.reduce((a, b) => a + b, korons);
  // (The tune alone, or both hands on it in octaves, doesn't say a chord.)
  if (!total || unison || !left) return null;
  let top = null;
  for (let root = 0; root < 12; root++) {
    if (!w[root]) continue;
    for (const { q, tones } of SHAPES) {
      const has = tones.map(t => w[(root + t) % 12] > 0);
      const third = has[1], fifth = has[2];
      // The third says major or minor: it must be there; the fifth may be
      // left out (the root in the bass), a seventh must be there to name it,
      // a diminished chord needs all three.
      if (!third || (!fifth && bass !== root) || (q === 'dim' && !fifth)) continue;
      // A seventh, where the left hand plays it, or it's a real part of
      // the bar (not a tune's passing note).
      const sev = (root + (tones[3] ?? 0)) % 12;
      if (tones.length === 4 && !(wl[sev] > 0 || w[sev] >= 0.2 * total)) continue;
      const covered = tones.reduce((a, t) => a + w[(root + t) % 12], 0);
      const fit = covered / total;
      const score = fit + (bass === root ? 0.04 : 0) - (tones.length - 3) * 0.08 - (q === 'dim' ? 0.1 : 0);
      if (!top || score > top.score) top = { root, q, fit, score };
    }
  }
  if (top && top.fit >= 0.6) return top;
  // No third: the bass's, if it's I, IV or V and nothing sounding is against it.
  if (key && bass !== null) {
    const q = key.main.get(bass);
    if (q !== undefined) {
      const tones = q === 'm' ? [0, 3, 7] : [0, 4, 7];
      const fit = tones.reduce((a, t) => a + w[(bass + t) % 12], 0) / total;
      const against = w[(bass + (q === 'm' ? 4 : 3)) % 12] > 0;
      if (fit >= 0.75 && !against) return { root: bass, q, fit };
    }
  }
  return null;
}

// The song's key: major, or its relative minor (as the bass ends: on the
// minor's tonic, it's minor), and its main chords' roots → their kind.
function keyOf(song) {
  const major = ((song.key * 7) % 12 + 12) % 12, minor = (major + 9) % 12;
  const lastBass = song.notes.filter(n => n.hand === 'left').at(-1);
  const isMinor = lastBass && pc(lastBass.midi) === minor;
  const t = isMinor ? minor : major;
  const main = new Map(song.notes.some(n => n.koron) ? [] : isMinor
    ? [[t, 'm'], [(t + 5) % 12, 'm'], [(t + 7) % 12, '']]
    : [[t, ''], [(t + 5) % 12, ''], [(t + 7) % 12, '']]);
  return { main, sharps: song.key > 0 };
}

// A root's letter: the black keys as the key signature writes them (with
// no sharps or flats: C♯ E♭ F♯ G♯ B♭, as they come most).
const SHARP_NAMES = [['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0]];
const FLAT_NAMES = [['C', 0], ['D', -1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['G', -1], ['G', 0], ['A', -1], ['A', 0], ['B', -1], ['B', 0]];
const PLAIN_NAMES = [['C', 0], ['C', 1], ['D', 0], ['E', -1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['B', -1], ['B', 0]];
function spell(p, song) {
  const [step, alter] = (song.key > 0 ? SHARP_NAMES : song.key < 0 ? FLAT_NAMES : PLAIN_NAMES)[p];
  return { step, alter };
}

// The chords, as they change: [{ t, root: { step, alter }, q }], or
// { t, none: true } where the notes don't make a clear one.  Only for a
// song with a left hand (a tune alone doesn't say its chords).
export function chordsOf(song) {
  if (!song.notes.some(n => n.hand === 'left')) return [];
  const key = keyOf(song);
  const [num] = song.time;
  const out = [];
  const put = (t, c) => {
    const last = out[out.length - 1];
    if (!c) { if (last && !last.none) out.push({ t, none: true }); return; }
    if (last && !last.none && last.pc === c.root && last.q === c.q) return;
    out.push({ t, pc: c.root, q: c.q, root: spell(c.root, song) });
  };
  // A bar's chord; or each half's, where they're clear and differ, and fit
  // better (in 4/4, 2/2, 6/8, 12/8; down to a beat, where the left hand
  // plays in both, as a rag's does).
  const split = (a, b, s) => {
    const one = best(s, key);
    const half = (b - a) / 2;
    if (half >= 1 && Number.isInteger((b - a) / half) && (num % 2 === 0 || b - a < song.beatsPerBar)) {
      const s1 = sounding(song, a, a + half), s2 = sounding(song, a + half, b);
      const h1 = best(s1, key), h2 = best(s2, key);
      const beat = half < 2;
      if (h1 && h2 && (h1.root !== h2.root || h1.q !== h2.q) && (!beat || (s1.left && s2.left))
          && (!one || (h1.fit + h2.fit) / 2 > one.fit + (beat ? 0.1 : 0.05))) {
        split(a, a + half, s1); split(a + half, b, s2);
        return;
      }
      if (!one && !beat) { split(a, a + half, s1); split(a + half, b, s2); return; }
    }
    put(a, one);
  };
  for (const bar of song.bars) {
    if (num % 2 === 0 && num > 2) split(bar.start, bar.start + bar.len, sounding(song, bar.start, bar.start + bar.len));
    else put(bar.start, best(sounding(song, bar.start, bar.start + bar.len), key));
  }
  return out;
}

// A chord's name, in the notes' naming (letters when none is chosen).
const ROOTS = {
  letters: { C: 'C', D: 'D', E: 'E', F: 'F', G: 'G', A: 'A', B: 'B' },
  solfege: { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' },
  persian: { C: 'دو', D: 'ر', E: 'می', F: 'فا', G: 'سل', A: 'لا', B: 'سی' },
};
const KINDS = {
  letters: { '': '', m: 'm', 7: '7', m7: 'm7', dim: 'dim' },
  solfege: { '': '', m: ' m', 7: '7', m7: ' m7', dim: ' dim' },
  persian: { '': ' ماژور', m: ' مینور', 7: ' ۷', m7: ' مینور ۷', dim: ' کاسته' },
};
const SIGN = { '-1': '♭', 0: '', 1: '♯' };
export function chordName(c, naming) {
  if (c.none) return '';
  const n = ROOTS[naming] ? naming : 'letters';
  return ROOTS[n][c.root.step] + (SIGN[c.root.alter] ?? '') + KINDS[n][c.q];
}
