// The cats that jump onto the keys as they sound: each finger its own cat,
// with the flower Hannah chose for it (the same five for both hands):
// 1 (the thumb) a sunflower, 2 a lily, 3 a rose, 4 a hyacinth, 5 a tulip.
// For a key she plays herself, in a song or on the piano, no finger's known:
// the five take turns (app.js).
//
// The flowers are Hannah's; the cats' coats are still PLACEHOLDERS, until
// she says how they look.  The player only asks catFor(finger).

// Each coat's outline (line) shows it on a white key; none is so dark that
// its face is lost.
const CATS = {
  1: { coat: '#f4a259', ear: '#d9823a', line: '#b5652a', flower: 'sunflower' },
  2: { coat: '#a9bccd', ear: '#7f93a6', line: '#5f7487', flower: 'lily' },
  3: { coat: '#f8d9a4', ear: '#dfac65', line: '#b07f3c', flower: 'rose' },
  4: { coat: '#f3f1f1', ear: '#c3bcbe', line: '#8d8488', flower: 'hyacinth' },
  5: { coat: '#9692a8', ear: '#6d6880', line: '#474358', flower: 'tulip' },
};

export const catFor = finger => CATS[finger];

// Each flower, centred on 0 0, about 24 across.
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n)).join('');
const FLOWERS = {
  sunflower: ring(14, a => `<ellipse cx="0" cy="-8" rx="2.6" ry="5.5" transform="rotate(${a})" fill="#f6c90e" stroke="#d9a400" stroke-width=".5"/>`)
    + '<circle r="5.2" fill="#6b3e1d"/><circle r="3" fill="#8a5428"/>',
  lily: ring(6, a => `<path d="M0 0 Q3.6 -6 0 -12 Q-3.6 -6 0 0Z" transform="rotate(${a})" fill="#fff" stroke="#d27f97" stroke-width="1"/>`
    + `<path d="M0 -2 L0 -8" transform="rotate(${a})" stroke="#f3a5b8" stroke-width=".9"/>`)
    + ring(3, a => `<circle cx="0" cy="-3.2" r="1.1" transform="rotate(${a + 30})" fill="#c0612b"/>`),
  rose: '<path d="M-3 7 Q-10 10 -11 4 Q-5 3 -3 7Z M3 7 Q10 10 11 4 Q5 3 3 7Z" fill="#3a8a3a"/>'
    + '<circle r="8" fill="#d62839"/>'
    + '<path d="M0 0 m-1 0 a1 1 0 1 1 2 0 a2.5 2.5 0 1 1 -5 0 a4 4 0 1 1 8 0 a5.5 5.5 0 1 1 -11 0" fill="none" stroke="#9e1b2a" stroke-width="1.2" stroke-linecap="round"/>',
  hyacinth: '<path d="M0 12 L0 -6" stroke="#3a8a3a" stroke-width="1.6"/>'
    + '<path d="M0 12 Q-7 6 -6 -1 Q-3 5 0 12Z M0 12 Q7 6 6 -1 Q3 5 0 12Z" fill="#3a8a3a"/>'
    + [[0, -11], [-2.3, -8], [2.3, -8], [-3.6, -4.6], [0, -5], [3.6, -4.6], [-4, -1], [0, -1.5], [4, -1], [-2.4, 2], [2.4, 2]]
      .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="2.4" fill="${i % 3 ? '#7b6cd9' : '#9d90ee'}" stroke="#5a4cb8" stroke-width=".4"/>`).join(''),
  tulip: '<path d="M0 4 L0 12" stroke="#3a8a3a" stroke-width="1.8"/>'
    + '<path d="M0 12 Q-7 9 -7 3 Q-2 6 0 12Z" fill="#3a8a3a"/>'
    + '<path d="M-6 -3 Q-7 -11 -3 -12 L0 -7 L3 -12 Q7 -11 6 -3 Q6 4 0 4 Q-6 4 -6 -3Z" fill="#e63946" stroke="#b3202e" stroke-width=".7"/>'
    + '<path d="M-2.6 -4 Q0 -14 2.6 -4 Q0 -1 -2.6 -4Z" fill="#f25c66"/>',
};

// A finger's flower, as SVG to put in a <g> (centred, about 24 across).
export const flowerSvg = finger => FLOWERS[CATS[finger]?.flower] || '';

// A sitting cat, facing us, with its flower behind one ear.  viewBox 0 0 100 110.
export function catSvg(cat) {
  return `<svg viewBox="0 0 100 110">
  <path d="M78 92 C96 88 98 70 88 64" fill="none" stroke="${cat.ear}" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="50" cy="82" rx="30" ry="26" fill="${cat.coat}" stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"/>
  <ellipse cx="50" cy="90" rx="15" ry="14" fill="#fff" opacity=".55"/>
  <path d="M22 38 L26 8 L44 26 Z" fill="${cat.coat}" stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"/><path d="M27 30 L29 16 L38 26 Z" fill="${cat.ear}"/>
  <path d="M78 38 L74 8 L56 26 Z" fill="${cat.coat}" stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"/><path d="M73 30 L71 16 L62 26 Z" fill="${cat.ear}"/>
  <ellipse cx="50" cy="44" rx="31" ry="26" fill="${cat.coat}" stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"/>
  <ellipse cx="39" cy="42" rx="4.2" ry="5.5" fill="#2b2b2b"/><circle cx="40.3" cy="40" r="1.5" fill="#fff"/>
  <ellipse cx="61" cy="42" rx="4.2" ry="5.5" fill="#2b2b2b"/><circle cx="62.3" cy="40" r="1.5" fill="#fff"/>
  <path d="M47 51 L53 51 L50 54.5 Z" fill="#e58a9a"/>
  <path d="M50 54.5 Q46 59 42 56 M50 54.5 Q54 59 58 56" fill="none" stroke="#2b2b2b" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M30 50 L14 47 M30 54 L15 56 M70 50 L86 47 M70 54 L85 56" stroke="#2b2b2b" stroke-width="1.1" opacity=".6" stroke-linecap="round"/>
  <ellipse cx="38" cy="104" rx="9" ry="5" fill="${cat.coat}" stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"/><ellipse cx="62" cy="104" rx="9" ry="5" fill="${cat.coat}" stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"/>
  ${cat.flower ? `<g transform="translate(78 20)">${FLOWERS[cat.flower]}</g>` : ''}
</svg>`;
}

// The same cat from the side, running to the right (Catwalk), in the same
// box.  In pieces: each leg a drawing of its own under the body's, so that
// it swings as a whole about its root (catwalk.js), as Space Cats' dogs' do.
// First the far two, darker, then the near two; of each, the back one first.
const LEG = (cat, x, far) => `<svg class="leg" viewBox="0 0 100 110" style="transform-origin:${x}% 74.5%">`
  + `<path d="M${x} 82V103.5H${x + 3}" fill="none" stroke="${cat.line}" stroke-width="12.5" stroke-linecap="round" stroke-linejoin="round"/>`
  + `<path d="M${x} 82V103.5H${x + 3}" fill="none" stroke="${far ? cat.ear : cat.coat}" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export function catSide(cat) {
  const line = `stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"`;
  return `<i class="side">${LEG(cat, 31, true)}${LEG(cat, 66, true)}${LEG(cat, 23, false)}${LEG(cat, 58, false)}<svg viewBox="0 0 100 110">
  <path d="M18 72 C2 68 -4 52 7 40" fill="none" stroke="${cat.ear}" stroke-width="7" stroke-linecap="round"/>
  <path d="M14 78 Q14 62 32 62 H60 Q75 62 75 78 Q75 94 58 94 H30 Q14 94 14 78Z" fill="${cat.coat}" ${line}/>
  <path d="M30 91.5 Q44 84 60 91.5 Q59 92.6 57 92.6 H32 Q31 92.6 30 91.5Z" fill="#fff" opacity=".55"/>
  <path d="M71 26 L82 5 L87 30 Z" fill="${cat.ear}" ${line}/>
  <path d="M40 44 Q40 20 65 20 Q85 20 89 39 Q94 42 93.5 49 Q92.5 57 84 60 Q76 66 65 66 Q40 66 40 44Z" fill="${cat.coat}" ${line}/>
  <path d="M50 29 L58 3 L74 24 Q62 21 50 29Z" fill="${cat.coat}" ${line}/><path d="M56 23 L59.5 11 L67 21 Z" fill="${cat.ear}"/>
  <ellipse cx="77" cy="40" rx="3.9" ry="5.5" fill="#2b2b2b"/><circle cx="78.4" cy="38" r="1.5" fill="#fff"/>
  <path d="M89.2 40.6 Q95 41 94.6 45.4 Q90.6 46 89.2 40.6Z" fill="#e58a9a"/>
  <path d="M91.5 48.5 Q88.5 54.5 82 52" fill="none" stroke="#2b2b2b" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M77 49 L61 46 M77 52.5 L62 54.5" stroke="#2b2b2b" stroke-width="1.1" opacity=".6" stroke-linecap="round"/>
  ${cat.flower ? `<g transform="translate(48 25)">${FLOWERS[cat.flower]}</g>` : ''}
</svg></i>`;
}

// Its mouth, as it says "meow" (the Cats sound: playCat in sound.js, whose
// times these are): shut for `hum` seconds, the M; "ee", wide; "ah", for as
// long as the note is held; and "ow", small and round.  `secs`: how long the
// note is, if that's known; else it's "ah" until hush().  `el`: what the
// cat's drawn in.
const SHUT = 'scale(.6, 0)', EE = 'scale(1.1, .5)', AH = 'scale(1)', OW = 'scale(.5, .55)';
const mouthOf = el => el.querySelector('.meow');
export function meow(el, secs = Infinity, hum = 0) {
  if (!mouthOf(el)) el.querySelector('svg').insertAdjacentHTML('beforeend', '<g class="meow"><ellipse cx="50" cy="62" rx="8" ry="7.5" fill="#7a2438" stroke="#2b2b2b" stroke-width="1.4"/><ellipse cx="50" cy="66" rx="4.6" ry="2.8" fill="#f08a9c"/></g>');
  const m = mouthOf(el), known = secs < 12, ee = hum + Math.min(0.075, secs * 0.25), ah = ee + 0.07;
  const at = [[0, SHUT], [hum, SHUT], [hum + 0.02, EE], [ee, EE], [ah, AH]];
  if (known) {
    const ow = Math.max(ah, hum + (secs < 3 ? secs * 0.5 : secs - 0.05)), end = Math.max(ow + 0.14, hum + secs);
    at.push([ow, AH], [ow + 0.14, OW], [end, OW], [end + 0.12, SHUT]);
  }
  const long = at[at.length - 1][0];
  for (const a of m.getAnimations()) a.cancel();
  m.animate(at.map(([t, transform]) => ({ transform, offset: Math.min(1, t / long) })), { duration: long * 1000, fill: 'forwards' });
}
// Let go: "ow", and shut.
export function hush(el) {
  const m = mouthOf(el);
  if (!m) return;
  const from = getComputedStyle(m).transform;
  for (const a of m.getAnimations()) a.cancel();
  if (new DOMMatrix(from).d) m.animate([{ transform: from }, { transform: OW, offset: 0.4 }, { transform: SHUT }], { duration: 260 });
}
