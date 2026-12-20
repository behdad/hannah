// The built-in songs.  Each is transcribed from the source it names (see
// AGENTS.md: from a source, not from memory); the left-hand parts and the
// fingering are this app's own arrangement.  Format: see music.js.
//
// level: 1 (one hand, five-finger position) … 5 (the hardest here).

export const SONGS = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'Ludwig van Beethoven',
    origin: 'western',
    level: 1,
    tempo: 100,
    time: [4, 4],
    key: 0,
    pickup: 0,
    right: 'E4:1:3 E4:1:3 F4:1:4 G4:1:5 | G4:1:5 F4:1:4 E4:1:3 D4:1:2 | C4:1:1 C4:1:1 D4:1:2 E4:1:3 | E4:1.5:3 D4:0.5:2 D4:2:2 | E4:1:3 E4:1:3 F4:1:4 G4:1:5 | G4:1:5 F4:1:4 E4:1:3 D4:1:2 | C4:1:1 C4:1:1 D4:1:2 E4:1:3 | D4:1.5:2 C4:0.5:1 C4:2:1',
    left: 'C3:4:5 | G2+G3:4:5+1 | C3:4:5 | G2:2:5 G3:2:1 | C3:4:5 | G2+G3:4:5+1 | C3:4:5 | G2:2:5 C3:2:1',
    sources: [{ name: 'Symphony No. 9, 4th movement (public domain)', url: 'https://imslp.org/wiki/Symphony_No.9,_Op.125_(Beethoven,_Ludwig_van)' }],
  },
];
