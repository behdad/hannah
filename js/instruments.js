// The sounds there are besides the piano: what each is made of.  How
// they're played: sound.js.  (No recordings here: numbers measured on some,
// of real instruments, or written by ear.)
//
//   rows     how strong each overtone is, dB, at a few notes; between them, something between
//   ratio    the overtones' places, if not 1, 2, 3… (a music box's)
//   alone    the first so many have an oscillator each; the rest share, in `groups`
//   pairs    of those, how many are two strings a little out of tune, `apart` cents
//   fade     how far down overtone k of a note is after t seconds, dB
//   attack   seconds to full; release: to die away, let go
//   touch    how much brighter a harder strike is; loudness: how much louder
//   knock    what strikes it: a short burst of noise
//   ting     a high partial of its own, gone at once
//   holds    sounds as long as it's held

export const INSTRUMENTS = ['piano', 'electric', 'organ', 'box', 'santur', 'tar', 'cats'];

const drop = (db, tau, t) => db * (1 - Math.exp(-t / tau));

export const RECIPES = {
  // A tuning fork by a pickup: round, and it growls when struck hard.
  electric: {
    rows: [
      [40, [-7, 0, -8, -8, -11, -17, -17]],
      [54, [-3, 0, -8, -13, -14, -23, -24]],
      [62, [0, -5, -9, -23, -19, -32, -34]],
      [73, [0, -17, -18, -32, -42, -50, -60]],
      [86, [0, -30, -32, -50, -60, -60, -60]],
    ],
    ting: { ratio: 14, db: -27, fade: 60 },
    alone: 5, pairs: 1, apart: 2, groups: [[6, 7]],
    fade: (t, k, m) => (3.5 + 3 * (k - 1)) * 2 ** ((m - 60) / 20) * t,
    attack: 0.003, release: 0.16, touch: 1.6, loudness: 1,
  },
  // Pipes: a flute at the note and the octaves and the fifth above it, as
  // loud as long as the key's down.
  organ: {
    rows: [
      [36, [0, -1, -6, -6, -16, -12, -28, -16]],
      [60, [0, -3, -10, -9, -22, -16, -32, -20]],
      [76, [0, -6, -14, -13, -28, -24, -40, -30]],
      [90, [0, -10, -20, -22, -40, -40, -60, -60]],
    ],
    alone: 4, pairs: 2, apart: 2.5, groups: [[5, 8]],
    fade: () => 0, holds: true,
    attack: 0.014, release: 0.1, touch: 0, loudness: 0.15,
    knock: { hz: 1500, q: 0.9, db: -26, for: 0.03 },
  },
  // A comb's tines: the note, one two octaves up, and a high tick.  (Low
  // notes have some of the 2nd and 3rd as well: on a tablet's small
  // speaker there'd be nothing else to hear.)
  box: {
    ratio: [1, 2, 3, 4, 10.1],
    rows: [
      [40, [0, -10, -13, -9, -24]],
      [55, [0, -18, -22, -9, -24]],
      [67, [0, -34, -40, -11, -26]],
      [84, [0, -60, -60, -15, -34]],
    ],
    alone: 5, pairs: 1, apart: 1.5, groups: [],
    fade: (t, k, m) => [11, 14, 16, 24, 90][k - 1] * 2 ** ((m - 66) / 26) * t,
    attack: 0.0015, release: 0.45, touch: 0.5, loudness: 1,
    knock: { hz: 5200, q: 1, db: -27, for: 0.005 },
  },
  // Strings in fours, struck with light wooden hammers: the overtones as
  // measured on a real one (Peyman Heydarian's, and a hammered dulcimer).  The
  // shimmer is the strings of the lowest few, not quite in tune; what's
  // above fades sooner, or it's heard as air.
  santur: {
    rows: [
      [40, [-9, 0, -6, -3, -6, -9, -15, -9, -14, -18, -21, -20, -22, -24, -24]],
      [55, [-7, 0, -6, -2, -8, -10, -17, -12, -16, -20, -22, -22, -24, -26, -26]],
      [66, [-1, 0, -4, -10, -11, -13, -14, -19, -20, -24, -27, -28, -29, -31, -32]],
      [76, [0, -2, -7, -10, -14, -20, -24, -28, -31, -36, -40, -44, -50, -56, -60]],
      [90, [0, -5, -14, -20, -30, -40, -50, -60, -60, -60, -60, -60, -60, -60, -60]],
    ],
    alone: 4, pairs: 3, apart: 3.2, groups: [[5, 6], [7, 8], [9, 11], [12, 15]],
    fade: (t, k, m) => drop(2 + 0.5 * k, 0.08, t) + (6 + 2.6 * k) * 2 ** ((m - 60) / 22) * t,
    attack: 0.002, release: 0.4, touch: 0.8, loudness: 1,
    knock: { hz: 2600, q: 0.8, db: -17, for: 0.012 },
  },
  // Pairs of strings over a skin: loud at the pluck, most of it gone in a
  // tenth of a second, and then it sings.
  tar: {
    rows: [
      [48, [-6, -2, 0, -6, -7, -10, -10, -11, -16, -14, -18, -20, -20, -22, -24]],
      [62, [-5, -1, 0, -9, -9, -14, -14, -13, -20, -17, -22, -26, -24, -26, -28]],
      [69, [0, -6, -14, -17, -24, -25, -27, -31, -33, -32, -31, -34, -36, -40, -42]],
      [90, [0, -9, -18, -20, -30, -40, -50, -60, -60, -60, -60, -60, -60, -60, -60]],
    ],
    alone: 5, pairs: 3, apart: 2.2, groups: [[6, 7], [8, 10], [11, 15]],
    fade: (t, k, m) => drop(6 + 1.2 * Math.min(k, 5), 0.05, t) + (8 + 3.6 * k) * 2 ** ((m - 62) / 18) * t,
    attack: 0.002, release: 0.14, touch: 0.8, loudness: 1,
    knock: { hz: 620, q: 1.1, db: -9, for: 0.03 },
  },
};

// What makes each as loud as the piano, in dB, every third note from A1:
// measured, note by note (as the ear weighs it), then over whole songs.
export const LEVELS = {
  electric: [-2.2, -2.3, -4.2, -5.5, -6.2, -6.6, -6.7, -6.5, -6, -5.5, -5.6, -5.1, -4.4, -3.5, -3.4, -3.3, -3.1, -2.8, -2.5, -2.3, -2.4, -2.7],
  organ: [-2.8, -2.8, -4.4, -5.7, -6.6, -7.4, -7.5, -7.2, -7.1, -6.9, -7.4, -7, -6, -4.9, -4.5, -4.2, -3.8, -3.5, -3.3, -3.7, -4.7, -5.4],
  box: [0.8, 0.7, -1.1, -2.5, -3.4, -4.1, -4.4, -4.3, -4.3, -4.4, -5.2, -5.3, -4.9, -4.2, -4.2, -4.1, -4.1, -3.9, -3.8, -3.6, -3.3, -3.1],
  santur: [-1.1, -0.8, -2.3, -3.4, -4, -4.2, -4.1, -3.4, -3, -2.4, -2.3, -1.7, -0.7, 0.6, 1, 1.4, 1.6, 1.9, 1.9, 1.8, 1.8, 2],
  tar: [3.8, 4.2, 2.8, 1.4, 0.7, 0.2, 0.3, 0.8, 1, 1.4, 1.2, 2.2, 3.5, 4.4, 4.5, 4.7, 4.8, 4.8, 4.9, 4.9, 5, 5.1],
  cats: [-0.6, 0.3, -0.9, -1.7, -2.1, -2.2, -2.1, -1.8, -1.7, -1.6, -2.6, -2.4, -2.2, -2.2, -0.3, 0.5, 1.6, 1.8, -2.7, -7.1, -6.9, -5],
};
