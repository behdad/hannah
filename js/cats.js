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

// The same cat from the side, facing right (Catwalk), in the same box,
// standing, walking and jumping.  Its paws go as a walking cat's do, from
// Muybridge's photographs of one (Animal Locomotion, 1887): one at a time, the back one,
// then the front one of that side, then the other side's; the front paw
// folded as it swings, the heel pointing back.  Its hips roll, as on a
// catwalk: up as the back leg on our side takes its weight, down as it
// swings; its tail swings with them, and its head stays all but level.
//
// All but its head is drawn in every pose beforehand, side by side in a
// strip, and a step only slides the strip to the next (catwalk.js), so
// nothing's drawn again as it goes.
export const STAND = 0, STEPS = 16, PUSH = STEPS + 1, STRETCH = STEPS + 2, LAND = STEPS + 3, POSES = STEPS + 4;   // (1 to STEPS: a stride)
const DOWN = 0.56, REACH = 38;   // (how much of a stride a paw's on the ground, and how far it goes back)
const round = n => +n.toFixed(1), wave = at => Math.cos(2 * Math.PI * at), swell = u => u * u * (3 - 2 * u);
const LANDS = { back: [0.5, 0], front: [0.75, 0.25] };   // (when in a stride: the far one's, the near one's)
// Where a paw is at some point of its stride (0 as it lands): how far ahead of
// where its leg starts as it stands, how high, and how far its toes are down.
function paw(at, front) {
  const by = front ? 3 : 1;
  if (at < DOWN) return [by + REACH * (0.5 - at / DOWN), 0, 0];
  const t = (at - DOWN) / (1 - DOWN);
  return [by + REACH * (swell(t) - 0.5), (front ? 12 : 8.5) * Math.sin(Math.PI * t ** 0.85), (front ? 62 : 40) * Math.sin(Math.PI * Math.min(1, t * 1.15))];
}
// A pose: its back bent (1) or stretched out (0), rump and shoulders so
// far from where they stand, its hips rolled (1: ours up), and its paws,
// [far, near] of the back and the front; and its tail, up (0) or trailing (1).
function posed(pose) {
  const still = { bend: 0.25, rump: [0, 0], chest: [0, 0], roll: 0, back: [[4, 0, 0], [0, 0, 0]], front: [[5, 0, 0], [0, 0, 0]], tail: 0 };
  if (pose === STAND) return still;
  if (pose === PUSH) return { ...still, bend: 0.1, rump: [-3, 2], chest: [2, -3], back: [[-19, 1, 40], [-21, 1, 40]], front: [[15, 17, 60], [11, 15, 70]], tail: 0.5 };
  if (pose === STRETCH) return { ...still, bend: 0.1, rump: [-4, 0], chest: [3, 0], back: [[-23, 11, 80], [-26, 9, 80]], front: [[26, 14, 5], [22, 12, 12]], tail: 0.6 };
  if (pose === LAND) return { ...still, bend: 0.35, rump: [-1, -2], chest: [2, 2], back: [[-6, 14, 60], [-11, 13, 65]], front: [[21, 4, 0], [15, 1, 0]], tail: 0.4 };
  const at = (pose - 1) / STEPS, roll = wave(at - DOWN / 2), of = (end, front) => LANDS[end].map(l => paw((at - l + 1) % 1, front));
  return { bend: 0.25 + 0.12 * roll, rump: [1.6 * wave(at - 0.03), -3.4 * roll], chest: [0, -1.1 * wave(at - 0.53)], roll, back: of('back', false), front: of('front', true), tail: 0.2 - 0.26 * wave(at - 0.42) };
}
// A leg, from hip or shoulder to paw.
function leg([hx, hy], [ahead, up, toes], front) {
  // (Two bones, bent where they must be: the wrist forward, the heel back.)
  const dx = (front ? 63 : 25) + ahead - hx, A = 18.5, B = 17.5, d = Math.min(Math.hypot(dx, 105 - up - hy), A + B - 0.2), a = Math.atan2(105 - up - hy, dx), bend = Math.acos(Math.max(-1, Math.min(1, (A * A + d * d - B * B) / (2 * A * d)))) * (front ? -1 : 1);
  const jx = hx + A * Math.cos(a + bend), jy = hy + A * Math.sin(a + bend), fx = hx + d * Math.cos(a), fy = hy + d * Math.sin(a);
  // Its outline: along a curve by the joint, thinner to the ankle; and, of
  // the front one, its lower part's alone (low), to show it over the back one.
  const cx = jx + (jx - (hx + fx) / 2) * 0.45, cy = jy + (jy - (hy + fy) / 2) * 0.45, sides = [[], []], low = [[], []];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, u = 1 - t, vx = u * (cx - hx) + t * (fx - cx), vy = u * (cy - hy) + t * (fy - cy), l = Math.hypot(vx, vy) || 1, r = 3.9 + (front ? 3.2 : 6) * u ** 1.6;
    sides.forEach((side, k) => {
      const way = (k ? -1 : 1) * r / l, p = `${round(u * u * hx + 2 * u * t * cx + t * t * fx - way * vy)} ${round(u * u * hy + 2 * u * t * cy + t * t * fy + way * vx)}`;
      side.push(p);
      if (t > 0.8) low[k].push(p);
    });
  }
  return { shape: `M${sides[0].join('L')}L${sides[1].reverse().join('L')}Z`, low: low.map(o => `M${o.join('L')}`).join(''),
    foot: `<ellipse cx="2" cy=".6" rx="6" ry="3.6" transform="translate(${round(fx)} ${round(fy)}) rotate(${Math.round(toes)})"` };
}
const BODY = 'M54 57 Q45 51.5 34 52.5 Q18 54.5 13.5 67 Q11 77 13 85 Q17 91 27 90 Q36 85.5 46 86.5 Q56 90 66 89 Q78 86 79 72 Q79 62 74 55Z';   // (its back arched a little)
const SHAPES = Array.from({ length: POSES }, (_, i) => {
  const { bend, rump, chest, roll, back, front, tail } = posed(i);
  // (Each point goes with the rump or the shoulders, as near as it is to them; the middle arches.)
  const at = (x, y) => { const w = swell(Math.max(0, Math.min(1, (x - 18) / 46))); return [x + rump[0] * (1 - w) + chest[0] * w, y + rump[1] * (1 - w) + chest[1] * w - 26 * w * (1 - w) * (bend - 0.25)]; };
  const move = path => path.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => at(+x, +y).map(round).join(' ')), mix = (a, b) => round(a + (b - a) * tail);
  const [hx, hy] = at(25, 74), shoulder = at(63, 74), legs = near => [leg([hx, near ? hy : hy + 5 * roll], back[+near], false), leg(shoulder, front[+near], true)];   // (the far hip goes the other way)
  // (Its tail up as it stands, back as it jumps.)
  const [tx, ty] = at(17, 69), end = (x, y, x2, y2) => `${round(tx + mix(x, x2))} ${round(ty + mix(y, y2))}`;
  return { body: move(BODY), chest: at(72.3, 67).map(round), far: legs(false), near: legs(true), head: [round(chest[0]), round(chest[1] * (Math.abs(chest[1]) > 1.5 ? 1 : 0.5))],
    tail: `M${round(tx)} ${round(ty)} C${end(-14, 1, -9, 1)} ${end(-14, -12, -14, -4)} ${end(-10, -21, -18, -11)} C${end(-6, -30, -22, -18)} ${end(-7, -40, -27, -23)} ${end(-16, -42, -34, -21)}` };
});
export const HEADS = SHAPES.map(s => s.head);   // (how far its head goes, with each pose)
const CELL = 160;   // (a pose's, wide: 30 to spare on each side of the box)
export function catSide(cat, poses = POSES) {   // (poses: the first so many; 1: only standing)
  const line = `stroke="${cat.line}" stroke-width="2" stroke-linejoin="round"`, ink = `stroke="${cat.line}" stroke-width="4" stroke-linejoin="round"`;
  // (The body and the near legs are outlined as one: all their lines first, then all their fills.)
  const lines = l => `<path d="${l.shape}" ${ink}/>${l.foot} ${ink}/>`, fills = l => `<path d="${l.shape}"/>${l.foot}/>`, over = l => `<path d="${l.low}" fill="none" ${ink}/>${l.foot} ${ink}/>`;
  return `<i class="side"><i class="poses"><svg viewBox="0 0 ${CELL * poses} 120" style="width:${poses * 100}%">${SHAPES.slice(0, poses).map((s, i) => `<g transform="translate(${i * CELL + 30})">
  <path d="${s.tail}" fill="none" stroke="${cat.ear}" stroke-width="7" stroke-linecap="round"/><g fill="${cat.ear}">${s.far.map(l => lines(l) + fills(l)).join('')}</g>
  <g fill="${cat.coat}"><path d="${s.body}" ${ink}/>${s.near.map(lines).join('')}<path d="${s.body}"/>${fills(s.near[0])}${over(s.near[1])}${fills(s.near[1])}</g><ellipse cx="${s.chest[0]}" cy="${s.chest[1]}" rx="4.6" ry="8.5" fill="#fff" opacity=".55"/></g>`).join('')}</svg></i>
  <svg class="head" viewBox="0 0 100 110"><g transform="translate(8.2 -.6) scale(.92)">
  <path d="M71 26 L82 5 L87 30 Z" fill="${cat.ear}" ${line}/>
  <path d="M40 44 Q40 20 65 20 Q86 20 89.5 39 Q92.5 41.5 92 47.5 Q91 56 84 60 Q76 66 65 66 Q40 66 40 44Z" fill="${cat.coat}" ${line}/>
  <path d="M50 29 L58 3 L74 24 Q62 21 50 29Z" fill="${cat.coat}" ${line}/><path d="M56 23 L59.5 11 L67 21 Z" fill="${cat.ear}"/>
  <ellipse cx="77" cy="40" rx="3.9" ry="5.5" fill="#2b2b2b"/><circle cx="78.4" cy="38" r="1.5" fill="#fff"/>
  <path d="M88.4 40.4 Q93.8 40.6 93.4 44.8 Q89.6 45.4 88.4 40.4Z" fill="#e58a9a"/>
  <path d="M90.4 48 Q87.4 53.8 81 51.4" fill="none" stroke="#2b2b2b" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M77 49 L61 46 M77 52.5 L62 54.5" stroke="#2b2b2b" stroke-width="1.1" opacity=".6" stroke-linecap="round"/>
  ${cat.flower ? `<g transform="translate(48 25)">${FLOWERS[cat.flower]}</g>` : ''}
  </g></svg></i>`;
}

// Its mouth open, singing, over one from the front (Copycat's, Cat Burglar's: seen for a moment, .sings).
export const MOUTH = '<svg class="mouth" viewBox="0 0 100 110"><ellipse cx="50" cy="58" rx="5" ry="6.5" fill="#7a2438"/><ellipse cx="50" cy="61.5" rx="3" ry="2.4" fill="#f08a9c"/></svg>';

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
