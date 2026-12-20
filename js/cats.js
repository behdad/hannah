// The cats that jump onto the keys as they sound: each key its own cat,
// with its own flowers.
//
// PLACEHOLDERS.  Hannah has designed what each cat wears; until her ideas
// arrive these are plain cats in different coats, each with a flower in a
// different color.  Her designs replace this table (and, if need be, the
// drawing below); the player only asks catFor(midi).

const CATS = {
  // pitch class: coat, darker stripes/ears, flower petals, flower center
  0:  { name: 'C',  coat: '#f4a259', ear: '#d9823a', petal: '#e85d75', center: '#ffd23f' },
  1:  { name: 'C♯', coat: '#5b5b66', ear: '#3d3d45', petal: '#ffffff', center: '#ffd23f' },
  2:  { name: 'D',  coat: '#f7f3ee', ear: '#e6c9b9', petal: '#9b5de5', center: '#ffd23f' },
  3:  { name: 'E♭', coat: '#3a3a40', ear: '#26262b', petal: '#ff9f1c', center: '#7a3b00' },
  4:  { name: 'E',  coat: '#c9a27e', ear: '#9e7a5a', petal: '#4cc9f0', center: '#fff3b0' },
  5:  { name: 'F',  coat: '#9aa5b1', ear: '#76808c', petal: '#ff70a6', center: '#ffd23f' },
  6:  { name: 'F♯', coat: '#e0b07a', ear: '#b8885a', petal: '#f15bb5', center: '#fee440' },
  7:  { name: 'G',  coat: '#fde6c8', ear: '#f0c58f', petal: '#ef476f', center: '#ffd166' },
  8:  { name: 'A♭', coat: '#4a4038', ear: '#30291f', petal: '#00bbf9', center: '#fee440' },
  9:  { name: 'A',  coat: '#e8e8e8', ear: '#bdbdbd', petal: '#f9844a', center: '#ffe066' },
  10: { name: 'B♭', coat: '#6b5446', ear: '#4b3a30', petal: '#c77dff', center: '#ffd23f' },
  11: { name: 'B',  coat: '#d98c4a', ear: '#b06a30', petal: '#06d6a0', center: '#fff3b0' },
};

export const catFor = midi => CATS[((midi % 12) + 12) % 12];

// A sitting cat, facing us, with a flower behind one ear.  viewBox 0 0 100 110.
export function catSvg(cat) {
  const petals = [0, 72, 144, 216, 288].map(a =>
    `<ellipse cx="0" cy="-7" rx="5" ry="7" transform="rotate(${a})" fill="${cat.petal}"/>`).join('');
  return `<svg viewBox="0 0 100 110" aria-hidden="true">
  <path d="M78 92 C96 88 98 70 88 64" fill="none" stroke="${cat.ear}" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="50" cy="82" rx="30" ry="26" fill="${cat.coat}"/>
  <ellipse cx="50" cy="90" rx="15" ry="14" fill="#fff" opacity=".55"/>
  <path d="M22 38 L26 8 L44 26 Z" fill="${cat.coat}"/><path d="M27 30 L29 16 L38 26 Z" fill="${cat.ear}"/>
  <path d="M78 38 L74 8 L56 26 Z" fill="${cat.coat}"/><path d="M73 30 L71 16 L62 26 Z" fill="${cat.ear}"/>
  <ellipse cx="50" cy="44" rx="31" ry="26" fill="${cat.coat}"/>
  <ellipse cx="39" cy="42" rx="4.2" ry="5.5" fill="#2b2b2b"/><circle cx="40.3" cy="40" r="1.5" fill="#fff"/>
  <ellipse cx="61" cy="42" rx="4.2" ry="5.5" fill="#2b2b2b"/><circle cx="62.3" cy="40" r="1.5" fill="#fff"/>
  <path d="M47 51 L53 51 L50 54.5 Z" fill="#e58a9a"/>
  <path d="M50 54.5 Q46 59 42 56 M50 54.5 Q54 59 58 56" fill="none" stroke="#2b2b2b" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M30 50 L14 47 M30 54 L15 56 M70 50 L86 47 M70 54 L85 56" stroke="#2b2b2b" stroke-width="1.1" opacity=".6" stroke-linecap="round"/>
  <ellipse cx="38" cy="104" rx="9" ry="5" fill="${cat.coat}"/><ellipse cx="62" cy="104" rx="9" ry="5" fill="${cat.coat}"/>
  <g transform="translate(76 22)">${petals}<circle r="4.5" fill="${cat.center}"/></g>
</svg>`;
}
