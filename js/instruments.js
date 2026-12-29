// The sounds there are besides the piano: what each is made of.  How
// they're played: sound.js.  (No recordings here: numbers measured on some,
// of real instruments, or written by ear.)
//
//   rows     how strong each overtone is, dB, at a few notes; between them, something between
//   ratio    the overtones' places, if not 1, 2, 3… (a bar's, a bowl's)
//   alone    the first so many have an oscillator each; the rest share, in `groups`
//   pairs    of those, how many are two strings a little out of tune, `apart` cents
//   fade     how far down overtone k of a note is after t seconds, dB
//   attack   seconds to full; release: to die away, let go
//   touch    how much brighter a harder strike is; loudness: how much louder
//   times    where the fading's worked out, seconds (straight between them)
//   sharp    plucked: its overtones start together, and it bites
//   uneven   how much louder or softer each overtone is, by chance, dB: no two plucks alike
//   top      the overtones above the rows', on up to 12 kHz: how strong (at 4 kHz, and
//            how much less an octave up), and how each fades, by how high it is
//   glide    sharp (or flat) by so many cents when plucked, and for how long
//   beside   the strings beside it, ringing with it, between its overtones
//   octave   a second set of strings an octave up, plucked so long after
//   beats    of the first few, those that are two, so many beats a second apart
//   amp      through an amplifier: how hard it's driven, dB, and how lopsidedly; grit: and
//            a second one, all its notes together; howl: how loud the feedback, held; below:
//            an octave down with it, dB
//   sway     its vibrato, cents
//   knock    what strikes it: a short burst of noise, or a few
//   off      and what's heard as it's let go
//   ting     a high partial of its own, gone at once
//   holds    sounds as long as it's held; rings: or for so many seconds, not 4

export const INSTRUMENTS = ['piano', 'electric', 'organ', 'harpsichord', 'guitar', 'steel', 'distorted', 'harp',
  'accordion', 'santur', 'tar', 'setar', 'box', 'marimba', 'bowl', 'cats'];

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
  // Quills: bright to the top, for as long as it sounds, and as loud
  // however it's struck.  Two sets of strings, the second an octave up,
  // plucked just after; and a small click as the quills fall back.
  harpsichord: {
    rows: [
      [48, [-2, 0, -6, -4, -9, -8, -10, -18, -13, -10, -12, -12, -16, -15, -18]],
      [60, [0, -1, -7, -11, -10, -6, -15, -15, -15, -17, -18, -14, -19, -20, -18]],
      [72, [0, -9, -13, -12, -13, -15, -19, -24, -17, -21, -28, -26, -28, -30, -32]],
      [84, [0, -9, -10, -9, -13, -18, -22, -26, -30, -34, -40, -44, -50, -56, -60]],
    ],
    alone: 3, pairs: 2, apart: 1.4, groups: [[4, 5], [6, 7], [8, 10], [11, 15]],
    top: { db: -20, slope: 4, fade: (t, khz) => (12 + 3.2 * khz) * t },
    fade: (t, k, m) => (9 + 1.3 * k) * 2 ** ((m - 60) / 26) * t,
    attack: 0.002, release: 0.09, touch: 0, loudness: 0.15, sharp: true, uneven: 0.6,
    beside: { db: -31, fade: 14 }, octave: { db: -5, after: 0.007 },
    knock: [{ hz: 6500, q: 0.35, db: 0, for: 0.02 }, { hz: 1100, q: 0.9, db: -6, for: 0.018 }],
    off: { hz: 1700, q: 0.7, db: -21, for: 0.014 },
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
  // tenth of a second, and then it sings.  Warm and round, from the skin:
  // only a little of the pick, and of what's above 3 kHz (with as much as a
  // real one's, it's all pluck).
  tar: {
    rows: [
      [48, [-6, -2, 0, -6, -7, -10, -10, -11, -15, -14, -17, -19, -19, -20, -22]],
      [62, [-5, -1, 0, -9, -9, -14, -14, -13, -19, -16, -21, -24, -22, -24, -26]],
      [69, [0, -6, -13, -16, -22, -23, -25, -28, -30, -29, -29, -31, -33, -36, -38]],
      [90, [0, -9, -17, -19, -28, -38, -47, -57, -60, -60, -60, -60, -60, -60, -60]],
    ],
    alone: 5, pairs: 3, apart: 2.2, groups: [[6, 7], [8, 10], [11, 15]],
    top: { db: -30, slope: 14, fade: (t, khz) => (40 + 9 * khz) * t },
    fade: (t, k, m) => drop(6 + 1.2 * Math.min(k, 5), 0.05, t) + (8 + 3.4 * k) * 2 ** ((m - 62) / 19) * t,
    times: [0.02, 0.05, 0.1, 0.2, 0.4, 1, 2.5, 6, 12],
    attack: 0.002, release: 0.13, touch: 0.8, loudness: 1, uneven: 0.8,
    glide: { cents: 4, for: 0.1 },
    knock: [{ hz: 3000, q: 0.5, db: -19, for: 0.01 }, { hz: 620, q: 1.1, db: -7, for: 0.03 }],
  },
  // Four thin metal strings on a small light box, plucked with a
  // fingernail: measured on one, note by note.  What makes it a setar: the
  // metal, overtones up to 12 kHz for the first third of a second; the
  // nail's scratch; a pluck a little sharp at first; and the strings beside
  // it, ringing with it.
  setar: {
    rows: [
      [50, [-3, -1, -7, -3, -8, -9, -1, -3, -8, -12, -11, -6, -11, -12, -14]],
      [61, [-3, -2, -9, -4, -8, -8, -1, -4, -9, -11, -10, -6, -11, -13, -15]],
      [69, [0, -11, -11, -9, -14, -12, -7, -15, -15, -18, -22, -23, -24, -27, -29]],
      [76, [0, -5, -5, -12, -11, -17, -16, -22, -27, -27, -30, -36, -40, -44, -48]],
      [90, [0, -8, -14, -20, -30, -40, -50, -60, -60, -60, -60, -60, -60, -60, -60]],
    ],
    alone: 4, pairs: 2, apart: 1.6, groups: [[5, 6], [7, 8], [9, 11], [12, 15]],
    top: { db: -20, slope: 5, fade: (t, khz) => (24 + 5 * khz) * t * (1 + t) },
    // (Its overtones hold for a moment, and then fall.)
    fade: (t, k, m) => { const hold = k < 3 ? 0.03 : 0.16; return (9 + 4 * k) * 2 ** ((m - 60) / 20) * (t < hold ? 0.25 * t : t - 0.75 * hold); },
    times: [0.03, 0.1, 0.2, 0.35, 0.6, 1, 2.5, 6, 12],
    attack: 0.002, release: 0.16, touch: 0.8, loudness: 1, sharp: true, uneven: 1.3,
    glide: { cents: 12, for: 0.15 }, beside: { db: -33, fade: 9 },
    knock: [{ hz: 5200, q: 0.35, db: -2, for: 0.03 }, { hz: 420, q: 0.8, db: -17, for: 0.014 }],
  },
  // Nylon strings on a box of thin wood, plucked with a fingertip: round,
  // and the high overtones are gone at once.  The thump under it is the box.
  guitar: {
    rows: [
      [40, [-6, 0, -8, -16, -20, -22, -21, -23, -26, -27, -29, -31, -32, -36, -36]],
      [48, [-4, 0, -9, -17, -21, -23, -21, -23, -26, -27, -28, -31, -32, -36, -36]],
      [57, [0, -9, -11, -17, -19, -24, -27, -24, -26, -24, -26, -31, -36, -36, -38]],
      [64, [0, -3, -10, -13, -19, -21, -19, -24, -23, -24, -29, -31, -33, -32, -35]],
      [72, [0, -5, -17, -25, -23, -23, -25, -28, -31, -32, -34, -33, -39, -42, -42]],
      [84, [0, -5, -24, -17, -21, -26, -31, -30, -35, -40, -44, -50, -60, -60, -60]],
    ],
    alone: 5, pairs: 0, apart: 0, groups: [[6, 7], [8, 10], [11, 15]],
    top: { db: -31, slope: 9, fade: (t, khz) => (50 + 16 * khz) * t },
    fade: (t, k, m) => (14 + 3.4 * (k - 1)) * 2 ** ((m - 60) / 28) * t,
    attack: 0.002, release: 0.22, touch: 0.9, loudness: 1, sharp: true, uneven: 1,
    knock: [{ hz: 1900, q: 0.5, db: -19, for: 0.012 }, { hz: 115, q: 1.6, db: 6, for: 0.04 }, { hz: 230, q: 2, db: 0, for: 0.03 }],
  },
  // Wooden bars, struck with a soft mallet, over tubes: the note, one two
  // octaves up, and the knock of the wood.
  marimba: {
    ratio: [1, 3, 4, 9.8],
    rows: [
      [40, [-1, -18, -2, -9]],
      [48, [0, -21, -4, -10]],
      [57, [0, -25, -5, -13]],
      [62, [0, -32, -11, -22]],
      [71, [0, -42, -17, -34]],
      [84, [0, -60, -32, -60]],
    ],
    alone: 4, pairs: 0, apart: 0, groups: [],
    fade: (t, k, m) => [34, 50, 95, 190][k - 1] * 2 ** ((m - 60) / 24) * t,
    times: [0.03, 0.1, 0.3, 0.8, 2, 6, 12],
    attack: 0.002, release: 0.35, touch: 1, loudness: 1,
    knock: { hz: 750, q: 0.8, db: -15, for: 0.012 },
  },
  // A bowl of bronze, struck with a felt mallet.  Its overtones aren't a
  // string's (the next is an octave and a fourth and a bit above it, and
  // no note of the song), so the bowl's own has to lead them, down where a
  // tablet hardly sounds it too: there the octave helps.  Each is two, a
  // beat or a few a second apart: that's the slow swell.
  bowl: {
    ratio: [1, 2, 2.71, 5.1, 7.9, 11.1],
    rows: [
      [40, [0, -3, -20, -29, -36, -44]],
      [55, [0, -10, -16, -24, -30, -38]],
      [67, [0, -22, -14, -22, -30, -40]],
      [84, [0, -60, -17, -30, -42, -60]],
    ],
    beats: [0.9, 0, 2.3, 3.6],
    alone: 6, pairs: 0, apart: 0, groups: [],
    fade: (t, k, m) => [4, 9, 6.5, 11, 20, 30][k - 1] * 2 ** ((m - 60) / 34) * t,
    attack: 0.004, release: 1.6, touch: 1, loudness: 1, rings: 12,
    knock: { hz: 800, q: 0.7, db: -27, for: 0.012 },
  },
  // Steel strings, with a pick: brighter, and they ring longer.
  steel: {
    rows: [
      [40, [-6, 0, -9, -11, -20, -14, -20, -26, -26, -29, -22, -21, -26, -32, -34]],
      [48, [-4, 0, -9, -12, -20, -14, -20, -26, -26, -29, -22, -21, -26, -32, -34]],
      [57, [0, -4, -12, -14, -18, -21, -20, -22, -29, -22, -27, -33, -26, -31, -34]],
      [64, [0, -1, -5, -12, -19, -18, -22, -19, -16, -15, -22, -22, -17, -19, -20]],
      [70, [0, -6, -16, -19, -21, -18, -21, -20, -21, -22, -19, -25, -24, -26, -25]],
      [84, [0, 0, -23, -11, -8, -17, -20, -22, -16, -17, -22, -30, -40, -60, -60]],
    ],
    alone: 5, pairs: 1, apart: 0.8, groups: [[6, 7], [8, 10], [11, 15]],
    top: { db: -24, slope: 5, fade: (t, khz) => (22 + 8 * khz) * t },
    fade: (t, k, m) => (9 + 2.3 * (k - 1)) * 2 ** ((m - 60) / 24) * t,
    attack: 0.002, release: 0.2, touch: 0.9, loudness: 1, sharp: true, uneven: 1,
    knock: [{ hz: 4200, q: 0.4, db: -11, for: 0.012 }, { hz: 115, q: 1.6, db: 4, for: 0.04 }, { hz: 230, q: 2, db: -3, for: 0.03 }],
  },
  // Strings with nothing to damp them: each rings on under the next.
  harp: {
    rows: [
      [40, [-7, 0, -9, -9, -20, -30, -32, -31, -30, -33, -30, -32, -40, -44, -50]],
      [48, [-6, 0, -10, -10, -21, -31, -33, -32, -30, -34, -30, -32, -42, -44, -50]],
      [57, [0, -8, -12, -23, -34, -31, -37, -31, -40, -46, -39, -49, -60, -60, -60]],
      [62, [0, -18, -22, -31, -25, -31, -44, -38, -44, -49, -50, -53, -60, -60, -60]],
      [71, [0, -25, -20, -36, -29, -34, -39, -38, -46, -42, -50, -50, -60, -60, -60]],
      [84, [0, -19, -7, -20, -25, -22, -38, -45, -50, -60, -60, -60, -60, -60, -60]],
    ],
    alone: 5, pairs: 1, apart: 1, groups: [[6, 7], [8, 10], [11, 15]],
    top: { db: -37, slope: 9, fade: (t, khz) => (60 + 12 * khz) * t },
    fade: (t, k, m) => (13 + 4.5 * (k - 1)) * 2 ** ((m - 60) / 34) * t,
    attack: 0.002, release: 1, touch: 0.8, loudness: 1, sharp: true, uneven: 0.6,
    knock: [{ hz: 3200, q: 0.4, db: -24, for: 0.01 }, { hz: 700, q: 0.8, db: -20, for: 0.014 }],
  },
  // Two reeds to a note, not quite in tune with each other: that's the
  // tremble in it.  It sounds as long as the key's held.
  accordion: {
    rows: [
      [40, [-3, -6, -1, 0, -2, -8, -6, -8, -8, -21, -20, -25, -23, -23, -18]],
      [48, [-3, -6, 0, -1, -2, -9, -6, -8, -8, -22, -21, -26, -24, -24, -18]],
      [57, [-1, -3, 0, -6, -1, -8, -5, -12, -8, -24, -24, -30, -30, -28, -26]],
      [62, [0, -11, -2, -10, -6, -13, -11, -18, -18, -30, -26, -31, -26, -27, -30]],
      [71, [0, -10, -1, -14, -16, -23, -25, -27, -22, -31, -26, -32, -27, -28, -32]],
      [84, [0, -20, -9, -20, -24, -28, -26, -34, -33, -40, -40, -50, -60, -60, -60]],
    ],
    alone: 3, pairs: 15, apart: 11, groups: [[4, 6], [7, 10], [11, 15]],
    fade: () => 0, holds: true,
    attack: 0.016, release: 0.1, touch: 0.5, loudness: 0.7,
  },
  // A solid guitar through an amplifier turned up far too high (sound.js):
  // what goes in is a plain bright string, and the growl is the amplifier's.
  distorted: {
    rows: [
      [40, [-6, -1, 0, -3, -6, -11, -10, -12, -14, -16, -18, -22, -24, -24, -26]],
      [52, [-3, 0, -2, -4, -10, -14, -14, -14, -16, -18, -20, -24, -26, -28, -30]],
      [64, [0, -1, -4, -10, -14, -18, -20, -20, -22, -26, -30, -36, -40, -44, -50]],
      [76, [0, -4, -10, -18, -24, -30, -36, -42, -50, -60, -60, -60, -60, -60, -60]],
      [90, [0, -12, -24, -36, -50, -60, -60, -60, -60, -60, -60, -60, -60, -60, -60]],
    ],
    alone: 4, pairs: 0, apart: 0, groups: [[5, 7], [8, 10], [11, 15]],
    fade: (t, k, m) => (5 + 1.6 * (k - 1)) * 2 ** ((m - 60) / 30) * t,
    amp: { drive: 36, lean: 0.3, grit: 5, howl: -4 }, sway: 26, glide: { cents: -80, for: 0.05 }, rings: 12,
    attack: 0.002, release: 0.16, touch: 0.6, loudness: 0.4,
    knock: { hz: 2200, q: 0.6, db: -12, for: 0.012 },
  },
};

// What makes each as loud as the piano, in dB, every third note from A1:
// measured, note by note (as the ear weighs it), then over whole songs.
export const LEVELS = {
  steel: [-5, -3.6, -4.6, -5.8, -6.1, -5.9, -5.6, -5.2, -4.2, -4.8, -5.9, -5.5, -4.5, -3.4, -2.9, -3.3, -3.2, -2.9, -2.3, -2.7, -2.3, -2],
  harp: [-1.3, -1.1, -2.9, -4.6, -5, -6, -5.4, -4.2, -3.3, -2.7, -3.5, -3.9, -3.4, -3.5, -3.4, -3.8, -3.7, -3.8, -3.3, -3.5, -3.5, -3.3],
  accordion: [-4.2, -3.9, -5.4, -6.7, -7.7, -7.9, -7.3, -7.9, -6.5, -5.4, -5.4, -4.9, -4.2, -3.1, -2.4, -2, -2.4, -2.2, -2.7, -2.7, -3.3, -3.5],
  distorted: [-16, -15.2, -16.4, -17.3, -17.7, -17.9, -17.7, -16.7, -14.7, -13.9, -14.4, -12.8, -11.2, -10.2, -10.3, -10.8, -11, -11.3, -11.9, -13, -14.6, -16.2],
  guitar: [-1.9, -1.1, -2.7, -3.4, -3.7, -4.5, -3.6, -3.6, -2.8, -3, -4.5, -4.1, -4.3, -3.5, -2.6, -2.3, -1.9, -2.7, -1.9, -2.7, -2.6, -2.4],
  marimba: [0.3, 0.3, -1, -1.7, -1.7, -1.6, -1.4, -0.7, -0.5, 0.3, -0.4, -0.5, -0.1, 0.6, 0.6, 0.6, 0.7, 0.7, 0.7, 0.8, 0.8, 0.9],
  bowl: [2.7, 2.1, -0.4, -2, -2.9, -3.6, -4, -4.2, -4.4, -4.7, -5.9, -6.3, -6.2, -5.8, -6, -6.3, -6.6, -6.9, -7.1, -7.4, -7.7, -7.9],
  harpsichord: [-8.4, -7.4, -8.5, -9, -9.3, -9, -8.9, -7.4, -9, -6.5, -7.1, -7.7, -6.7, -4.6, -3.9, -3.8, -3.5, -2.9, -2.2, -1.9, -1.4, -1.7],
  setar: [-8.3, -8.1, -9.3, -9.8, -10.4, -8.8, -9.7, -8.6, -7.6, -7.1, -6.3, -4.7, -3.6, -2.3, -2.3, -1.9, -1, -0.5, -0.4, 0.6, 0.8, 1.1],
  electric: [-2.2, -2.3, -4.2, -5.5, -6.2, -6.6, -6.7, -6.5, -6, -5.5, -5.6, -5.1, -4.4, -3.5, -3.4, -3.3, -3.1, -2.8, -2.5, -2.3, -2.4, -2.7],
  organ: [-2.8, -2.8, -4.4, -5.7, -6.6, -7.4, -7.5, -7.2, -7.1, -6.9, -7.4, -7, -6, -4.9, -4.5, -4.2, -3.8, -3.5, -3.3, -3.7, -4.7, -5.4],
  box: [0.8, 0.7, -1.1, -2.5, -3.4, -4.1, -4.4, -4.3, -4.3, -4.4, -5.2, -5.3, -4.9, -4.2, -4.2, -4.1, -4.1, -3.9, -3.8, -3.6, -3.3, -3.1],
  santur: [-1.1, -0.8, -2.3, -3.4, -4, -4.2, -4.1, -3.4, -3, -2.4, -2.3, -1.7, -0.7, 0.6, 1, 1.4, 1.6, 1.9, 1.9, 1.8, 1.8, 2],
  tar: [-4.7, -2.2, -1.1, -0.4, -0.1, 0.1, 0.3, 0.4, 1.2, 1.4, 1, 2.3, 3, 4.6, 4.5, 5.1, 4.9, 4.7, 4.7, 5.1, 4.7, 4.9],
  cats: [-9.1, -8.1, -9.1, -9.7, -9.8, -9.9, -9.5, -8.8, -8.5, -8.2, -8.8, -8.7, -8, -7.1, -7, -6.9, -7.5, -8.2, -8.1, -7.9, -7.8, -7.6],
};
