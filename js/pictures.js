// A picture of each instrument, for its button in Settings and in the menu
// under a song's title.  Drawn here, in the cats' style: flat colours, a
// darker outline, and only as much detail as is seen at 36px.  The santur,
// the tar and the setar are drawn from photos of real ones, and as Behdad
// says they are: a wide santur, a long neck on the tar, a small bowl on the
// setar.  viewBox 0 0 100 100.  Their parts move as they play (playPicture,
// below): what's in a .lit lights, a note each; .shakes are strings; .strikes,
// mallets, in turn; and the few with a move of their own.

import { catFor, catSvg, meow } from './cats.js';

const WOOD = '#54280f', INK = '#2f2a2d';   // (the outlines: of wood, and of what's black or metal)
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const round = (inner, more = '') => `<g stroke-linejoin="round" stroke-linecap="round"${more}>${inner}</g>`;
// A long-necked one, lying up to the right: drawn upright, the middle of
// its bowl at 0 0, then turned.
const lute = (x, y, k, inner) => round(inner, ` transform="translate(${x} ${y}) rotate(43) scale(${k})"`);
// Keys, n white ones from a C (a harpsichord's: the colours the other way).
const keys = (x, y, w, h, n, white = '#fff', black = INK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${white}" stroke="${INK}" stroke-width="1.8"/>`
  + `<g class="lit">${times(n, i => `<rect x="${x + i * w / n}" y="${y + 1}" width="${w / n}" height="${h - 2}" fill="#ff6b62"/>`)}</g>`
  + times(n - 1, i => `<path d="M${x + (i + 1) * w / n} ${y} v${h}" stroke="${black === INK ? '#8d8488' : '#a89a8c'}" stroke-width=".9"/>`)
  + times(n - 1, i => [2, 6].includes(i % 7) ? '' : `<rect x="${x + (i + 1) * w / n - w / n * 0.3}" y="${y}" width="${w / n * 0.6}" height="${h * 0.6}" fill="${black}"/>`);
// A guitar's strings, frets and neck, from its hole to its head.
const neck = (from, to, w, wood, line, frets) => `<path d="M${-w} ${to} H${w} V${from} H${-w}Z" fill="${wood}" stroke="${line}" stroke-width="2.2"/>`
  + times(frets, i => `<path d="M${-w} ${to + 5 + i * 5} H${w}" stroke="#d8d2c4" stroke-width="1.1"/>`);
const pegs = (at, w, colour) => at.map(y => `<path d="M${-w} ${y} H${w}" stroke="${colour}" stroke-width="3.4"/>`).join('');

const PICTURES = {
  // A grand, from where she sits: its lid up.
  piano: () => round(
    '<path d="M18 72 V92 M82 72 V92" stroke="#2f2a2d" stroke-width="6"/><path d="M46 72 L44 90 H56 L54 72" fill="none" stroke="#2f2a2d" stroke-width="3"/>'
    + '<path d="M10 48 V10 C36 5 48 14 56 24 C64 33 82 28 90 40 V48Z" fill="#4a4347" stroke="#1f1b1d" stroke-width="2.4"/>'
    + '<path d="M16 48 V16 C36 12 44 20 52 29 C61 38 76 34 84 43 V48Z" fill="#d9a65a"/>'
    + `<g class="shakes">${times(7, i => `<path d="M${22 + i * 8} 48 V${[18, 18, 22, 29, 36, 38, 39][i]}" stroke="#fff3d6" stroke-width="1"/>`)}</g>`
    + '<path d="M6 48 H94 V74 H6Z" fill="#3a3437" stroke="#1f1b1d" stroke-width="2.4"/>') + keys(13, 55, 74, 14, 14),
  // One of the 1970s: a coloured top, a silver strip with two knobs, thin legs.
  electric: () => round(
    '<path d="M16 66 L10 92 M84 66 L90 92" stroke="#2f2a2d" stroke-width="5.4"/><path d="M16 66 L10 92 M84 66 L90 92" stroke="#cfd6dc" stroke-width="2.4"/>'
    + '<path d="M14 20 H86 Q90 20 91 25 L94 44 H6 L9 25 Q10 20 14 20Z" fill="#3f9a92" stroke="#1d4f4a" stroke-width="2.4"/>'
    + '<path d="M22 28 H78 L80 38 H20Z" fill="#dfe5e9" stroke="#1d4f4a" stroke-width="1.6"/><circle cx="29" cy="33" r="2.6" fill="#2f2a2d"/><circle cx="38" cy="33" r="2.6" fill="#2f2a2d"/><path d="M52 33 H72" stroke="#c84e4e" stroke-width="2.4"/>'
    + '<path d="M6 44 H94 V67 H6Z" fill="#2f7a73" stroke="#1d4f4a" stroke-width="2.4"/>') + keys(12, 47, 76, 15, 14),
  // Its pipes, the longest in the middle, over two rows of keys.
  organ: () => round(
    times(7, i => { const x = 13 + i * 12.3, top = [30, 22, 13, 5, 13, 22, 30][i];
      return `<path d="M${x - 4.6} ${top + 2} Q${x} ${top - 3} ${x + 4.6} ${top + 2} V50 L${x} 62 L${x - 4.6} 50Z" fill="${i % 2 ? '#e9d28a' : '#f6e6b0'}" stroke="#7a5a1c" stroke-width="2"/><path d="M${x - 2.4} 49 Q${x} 42 ${x + 2.4} 49Z" fill="#7a5a1c"/>`; })
    + `<g class="lit">${times(7, i => { const x = 13 + i * 12.3, top = [30, 22, 13, 5, 13, 22, 30][i]; return `<path d="M${x - 3.4} ${top + 3} Q${x} ${top - 1} ${x + 3.4} ${top + 3} V42 H${x - 3.4}Z" fill="#ff9d5c"/>`; })}</g>`
    + `<path d="M5 60 H95 V94 H5Z" fill="#a8602e" stroke="${WOOD}" stroke-width="2.4"/>`) + keys(20, 65, 60, 10, 14) + keys(16, 78, 68, 11, 14),
  // Longer and narrower than a piano, its lid painted inside, and its keys
  // the other way: the big ones black.
  harpsichord: () => round(
    `<path d="M16 74 V93 M84 74 V93 M16 86 H84" stroke="${WOOD}" stroke-width="7"/><path d="M16 74 V93 M84 74 V93 M16 86 H84" stroke="#c08a3e" stroke-width="3"/>`
    + `<path d="M10 48 V4 H26 C30 26 60 32 90 42 V48Z" fill="#c9973f" stroke="${WOOD}" stroke-width="2.4"/>`
    + '<path d="M15 48 V9 H22 C27 30 56 36 80 44 V48Z" fill="#bfe0ea"/><path d="M15 48 V37 Q26 29 36 38 Q50 38 66 48Z" fill="#6fa85a"/><circle cx="20" cy="17" r="3" fill="#f6c90e"/>'
    + `<path d="M6 48 H94 V76 H6Z" fill="#2f6b5c" stroke="${WOOD}" stroke-width="2.4"/><path d="M9 51 H91 V73 H9Z" fill="none" stroke="#e7c15a" stroke-width="1.4"/>`)
    + keys(19, 53, 62, 8, 14, '#3a3032', '#fdf6e6') + keys(17, 62.5, 66, 9, 14, '#3a3032', '#fdf6e6'),
  // Wide neck, open head, a ring of inlay.
  guitar: () => lute(33, 67, 0.86,
    pegs([-86, -80, -74], 9.5, '#b98f55') + `<path d="M-5 -68 L-6.5 -91 H6.5 L5 -68Z" fill="#8a4a24" stroke="${WOOD}" stroke-width="2.4"/><path d="M-2.4 -87 V-73 M2.4 -87 V-73" stroke="${WOOD}" stroke-width="1.8"/>`
    + `<path d="M0 30 C-15 30 -25 22 -25 8 C-25 -3 -16 -7 -15 -14 C-14 -19 -19 -23 -18 -30 C-17 -38 -9 -41 0 -41 C9 -41 17 -38 18 -30 C19 -23 14 -19 15 -14 C16 -7 25 -3 25 8 C25 22 15 30 0 30Z" fill="#efb968" stroke="${WOOD}" stroke-width="2.6"/>`
    + '<circle cx="0" cy="-12" r="9" fill="#c84e4e"/><circle cx="0" cy="-12" r="7.6" fill="#f7e3b8"/><circle cx="0" cy="-12" r="6.2" fill="#3a1c0c"/>'
    + neck(-18, -68, 4.4, '#4a2a18', WOOD, 9)
    + `<path class="shakes" d="M-1.8 13 V-86 M1.8 13 V-86" stroke="#fffaf0" stroke-width=".9"/><path d="M-10 14 H10" stroke="${WOOD}" stroke-width="4.4"/>`),
  // Bigger and squarer, dark at the edges, a black guard by the hole.
  steel: () => lute(33, 67, 0.86,
    pegs([-86, -80, -74], 9.5, '#8d96a0') + `<path d="M-4 -68 L-6.5 -91 H6.5 L4 -68Z" fill="#2f2a2d" stroke="#1f1b1d" stroke-width="2.4"/>`
    + '<path d="M0 30 C-18 30 -27 24 -27 9 C-27 -2 -21 -6 -21 -13 C-21 -19 -23 -23 -22 -31 C-21 -39 -11 -41 0 -41 C11 -41 21 -39 22 -31 C23 -23 21 -19 21 -13 C21 -6 27 -2 27 9 C27 24 18 30 0 30Z" fill="#8a3417" stroke="#3a1408" stroke-width="2.6"/>'
    + '<path d="M0 24 C-14 24 -21 19 -21 8 C-21 -1 -15 -6 -15 -13 C-15 -20 -17 -24 -16 -29 C-15 -34 -8 -35 0 -35 C8 -35 15 -34 16 -29 C17 -24 15 -20 15 -13 C15 -6 21 -1 21 8 C21 19 14 24 0 24Z" fill="#e58a2e"/>'
    + '<path d="M5 -8 C12 -12 16 -4 15 4 C14 10 7 8 4 2Z" fill="#2f2a2d"/><circle cx="0" cy="-12" r="7.6" fill="#fdf6e6"/><circle cx="0" cy="-12" r="6.2" fill="#2a120a"/>'
    + neck(-18, -68, 3.4, '#3a2418', '#1f1b1d', 9)
    + '<path class="shakes" d="M-1.4 13 V-86 M1.4 13 V-86" stroke="#fffaf0" stroke-width=".9"/><path d="M-9 14 H9" stroke="#2a120a" stroke-width="4.6"/>'),
  // Two horns, no hole, its pegs all on one side; and far too loud.
  distorted: () => '<path class="bolt" d="M27 5 L9 31 H21 L14 51 L39 22 H26 L36 5Z" fill="#ffd21f" stroke="#a86e00" stroke-width="2.2" stroke-linejoin="round"/>'
    + lute(36, 68, 0.84,
      '<path d="M-8.5 -91 H0 M-8.5 -85 H0 M-8 -79 H0 M-7.5 -73 H0" stroke="#8d96a0" stroke-width="3.2"/><path d="M-4 -67 L-5.5 -92 C0 -99 9 -94 7 -87 L4 -67Z" fill="#f0c98a" stroke="#2b1650" stroke-width="2.4"/>'
      + '<path d="M0 29 C-14 33 -27 26 -26 13 C-25 4 -18 0 -19 -8 C-20 -16 -27 -22 -25 -32 C-24 -38 -17 -37 -14 -31 C-11 -25 -9 -21 -4 -21 H4 C8 -21 11 -23 13 -27 C16 -32 22 -30 22 -24 C22 -16 17 -12 18 -5 C19 3 26 6 25 14 C24 26 12 32 0 29Z" fill="#8a4fd6" stroke="#2b1650" stroke-width="2.6"/>'
      + '<path d="M-10 -14 C-4 -19 8 -18 12 -12 C13 -4 14 4 18 12 C14 20 6 16 0 18 C-8 18 -9 4 -10 -14Z" fill="#fdf6ff"/>'
      + neck(-14, -67, 3.6, '#f0c98a', '#2b1650', 9)
      + '<path d="M-6 -9 H6 M-6 1 H6" stroke="#2b1650" stroke-width="4.6"/><path class="shakes" d="M-1.4 13 V-84 M1.4 13 V-84" stroke="#6d6880" stroke-width=".9"/><path d="M-6 13 H6" stroke="#cfd6dc" stroke-width="4.4"/><circle cx="14" cy="17" r="2.4" fill="#ffd21f"/>'),
  // Its pillar, its curved neck, and the box the strings go down to.
  harp: () => round(
    `<g class="shakes">${times(10, i => { const x = 33 + i * 4.5; return `<path d="M${x} ${[20, 23, 26, 29, 31, 32, 32, 31, 29, 27][i]} V${28 + (77 - x) * 1.24}" stroke="${i % 7 === 2 ? '#c84e4e' : i % 7 === 5 ? '#3a5fb0' : '#b08a4a'}" stroke-width="1.3"/>`; })}</g>`
    + '<path d="M75 24 L86 28 L46 92 H27Z" fill="#efbd74" stroke="#7a4a12" stroke-width="2.4"/>'
    + '<path d="M25 13 C40 13 44 32 60 32 C70 32 68 16 80 18 C88 20 88 28 85 31 C80 24 76 40 60 40 C40 40 40 22 25 22Z" fill="#e2a32f" stroke="#7a4a12" stroke-width="2.4"/>'
    + '<path d="M20 12 H30 L28.5 90 H21.5Z" fill="#e9b13c" stroke="#7a4a12" stroke-width="2.4"/><path d="M17 5 H33 L31 13 H19Z M14 88 H50 V96 H14Z" fill="#e9b13c" stroke="#7a4a12" stroke-width="2.4"/>'),
  // Keys on one side, buttons on the other, the bellows open between.
  accordion: () => round(
    `<g class="bellows">${times(6, i => { const at = (x, y) => `${(50 + (x - 50) * (1 + (80 - y) * 0.0126)).toFixed(1)} ${y}`, a = 37 + i * 26 / 6, b = a + 26 / 6;
      return `<path d="M${at(a, 82)} L${at(a, 22)} L${at((a + b) / 2, 17)} L${at(b, 22)} L${at(b, 82)} L${at((a + b) / 2, 86)}Z" fill="${i % 2 ? '#f6d9b2' : '#fdf0dc'}" stroke="#6b1822" stroke-width="1.6"/>`; })}</g>`
    + '<g class="half left"><g transform="rotate(-9 37 82)"><path d="M20 20 Q20 14 26 14 H37 V88 H26 Q20 88 20 82Z" fill="#d0313f" stroke="#6b1822" stroke-width="2.4"/><path d="M25 22 H33 M25 28 H33 M25 34 H33" stroke="#f6c9a0" stroke-width="2"/>'
    + '<rect x="7" y="18" width="14" height="64" fill="#fff" stroke="#2f2a2d" stroke-width="1.8"/>' + times(8, i => `<path d="M7 ${25.1 + i * 7.1} H21" stroke="#8d8488" stroke-width=".9"/>`) + times(8, i => [2, 6].includes(i) ? '' : `<rect x="13" y="${23 + i * 7.1}" width="8" height="4.2" fill="#2f2a2d"/>`) + '</g></g>'
    + '<g class="half right"><g transform="rotate(9 63 82)"><path d="M63 14 H78 Q84 14 84 20 V82 Q84 88 78 88 H63Z" fill="#d0313f" stroke="#6b1822" stroke-width="2.4"/>' + times(18, i => `<circle cx="${69 + i % 3 * 5}" cy="${26 + Math.floor(i / 3) * 10}" r="1.7" fill="#fff"/>`) + '</g></g>', ' transform="translate(8.5 6) scale(.88)"'),
  // Two rows of nine bridges, slanting as its sides do, a course of strings
  // over each; two light mallets, curled at the tip.
  santur: () => {
    const row = i => 43 + i * 3.8, edge = y => 26 - (y - 38) * 0.6;   // (its left side, at a height)
    return round(`<path d="M2 78 L98 78 L98 87 L2 87Z" fill="#7a3f1d" stroke="${WOOD}" stroke-width="2.4"/>`
      + `<path d="M26 38 L74 38 L98 78 L2 78Z" fill="#c07a3e" stroke="${WOOD}" stroke-width="2.4"/>`
      + '<path d="M26 38 L32 38 L11 78 L2 78Z M74 38 L68 38 L89 78 L98 78Z" fill="#8c4a22"/>'
      + times(9, i => `<path d="M${edge(row(i)) + 3} ${row(i)} H${97 - edge(row(i))}" stroke="#fff3d6" stroke-width="1"/>`)
      + times(9, i => `<circle cx="${39 - i * 2.1}" cy="${row(i)}" r="1.9" fill="#fbe7c0" stroke="${WOOD}" stroke-width=".9"/><circle cx="${65 + i * 2.1}" cy="${row(i)}" r="1.9" fill="#fbe7c0" stroke="${WOOD}" stroke-width=".9"/>`)
      + ['M39 95 L47 58 Q48 51 42.5 51', 'M64 95 L57 52 Q56 45 61.5 45'].map((d, i) => `<g class="strikes" style="transform-origin: ${i ? 64 : 39}px 95px"><path d="${d}" fill="none" stroke="${WOOD}" stroke-width="5"/><path d="${d}" fill="none" stroke="#f3cf8e" stroke-width="2.6"/></g>`).join(''),
      ' transform="translate(0 -15)"');
  },
  // Two bowls with a skin over each, like two hearts, point to point; gut
  // frets on a long neck; six pegs.
  tar: () => lute(29, 71, 0.81,
    times(3, i => `<path d="M-10 ${-101 + i * 5.5} H10" stroke="${WOOD}" stroke-width="3.6"/>`)
    + `<path d="M-5 -105 H5 L4 -84 H-4Z" fill="#a34a24" stroke="${WOOD}" stroke-width="2.4"/>`
    + `<path d="M-4 -86 H4 V-36 H-4Z" fill="#fbf0d9" stroke="${WOOD}" stroke-width="2.4"/>`
    + times(10, i => `<path d="M-4 ${-82 + i * 4.6} H4" stroke="#9a6a3c" stroke-width="1.3"/>`)
    + `<path d="M-7 -11 C-21 -20 -21 -42 -5 -42 H5 C21 -42 21 -20 7 -11 C20 -6 27 5 24 15 C21 26 10 29 0 29 C-10 29 -21 26 -24 15 C-27 5 -20 -6 -7 -11Z" fill="#a34a24" stroke="${WOOD}" stroke-width="2.6"/>`
    + '<g fill="#fbf0d9" stroke="#e2bf8c" stroke-width="1.4"><path d="M0 -13 C-9 -18 -15 -25 -14 -32 C-13 -39 -4 -38 0 -34 C4 -38 13 -39 14 -32 C15 -25 9 -18 0 -13Z"/><path d="M0 -11 C-10 -6 -19 4 -18 13 C-17 22 -8 24 0 24 C8 24 17 22 18 13 C19 4 10 -6 0 -11Z"/></g>'
    + `<path class="shakes" d="M-1.8 25 V-84 M1.8 25 V-84" stroke="#8a7a66" stroke-width=".9"/><path d="M-6.5 14 H6.5" stroke="${WOOD}" stroke-width="3.6"/>`),
  // One small bowl, all of wood, a few tiny holes in it; a neck longer and
  // thinner than the tar's; four pegs.
  setar: () => lute(27, 73, 0.95,
    `<path d="M-3 -83 H9 M-3 -76 H9" stroke="${WOOD}" stroke-width="3.6"/><circle cx="0" cy="-88" r="2.4" fill="${WOOD}"/>`
    + `<path d="M-2.8 -90 H2.8 V-14 H-2.8Z" fill="#c98a45" stroke="${WOOD}" stroke-width="2.4"/>`
    + times(10, i => `<path d="M-2.8 ${-68 + i * 5.2} H2.8" stroke="#fbf0d9" stroke-width="1.5"/>`)
    + `<g transform="translate(0 2) scale(.85)"><path d="M0 -25 C5 -15 18 -8 18 7 C18 18 9 23 0 23 C-9 23 -18 18 -18 7 C-18 -8 -5 -15 0 -25Z" fill="#b8692c" stroke="${WOOD}" stroke-width="3"/>`
    + '<path d="M0 -21 C4 -11 11 -5 11 7 C11 15 6 19 0 19 C-6 19 -11 15 -11 7 C-11 -5 -4 -11 0 -21Z" fill="#efbd74"/>'
    + `<g fill="${WOOD}"><circle cx="-4.6" cy="-2" r="1.2"/><circle cx="4.6" cy="-2" r="1.2"/><circle cx="-5.6" cy="3" r="1.2"/><circle cx="5.6" cy="3" r="1.2"/></g></g>`
    + `<path class="shakes" d="M-1.1 18 V-82 M1.1 18 V-82" stroke="#fff6e0" stroke-width=".8"/><path d="M-4.4 11.5 H4.4" stroke="${WOOD}" stroke-width="3"/>`),
  // Open: its cylinder, with the pins, and the teeth they pluck; a handle.
  box: () => round(
    '<path d="M21 46 L14 10 H80 L73 46Z" fill="#c8437c" stroke="#6b1d42" stroke-width="2.4"/><path d="M27 42 L21.5 15 H72.5 L67 42Z" fill="#fbd5e4"/><path d="M47 35 C39 29 37 25 40 22 C43 19.5 46 21 47 24 C48 21 51 19.5 54 22 C57 25 55 29 47 35Z" fill="#c8437c"/>'
    + '<path d="M8 62 L21 44 H73 L86 62Z" fill="#6b1d42" stroke="#6b1d42" stroke-width="2.4"/>'
    + '<rect x="19" y="42" width="56" height="13" rx="3" fill="#efc24d" stroke="#7a5a1c" stroke-width="2"/>' + times(18, i => `<circle cx="${23.5 + i * 2.9}" cy="${[45.5, 49, 52][i * 2 % 3]}" r="1" fill="#7a5a1c"/>`)
    + times(15, i => `<path d="M${20.5 + i * 3.8} 56 V63" stroke="#dfe5e9" stroke-width="2.2"/>`)
    + `<g class="lit">${times(15, i => `<path d="M${20.5 + i * 3.8} 56 V63" stroke="#ffd21f" stroke-width="3.4"/>`)}</g>`
    + '<g class="handle"><path d="M87 77 H94 V62" fill="none" stroke="#7a5a1c" stroke-width="4"/><circle cx="94" cy="59" r="4" fill="#fdf6e6" stroke="#7a5a1c" stroke-width="1.8"/></g>'
    + '<path d="M8 62 H86 V90 H8Z" fill="#e0609a" stroke="#6b1d42" stroke-width="2.4"/><path d="M14 68 H80 V84 H14Z" fill="none" stroke="#fbd5e4" stroke-width="1.8"/>'
    + times(3, i => `<circle cx="${29 + i * 18}" cy="76" r="3.4" fill="#fbd5e4"/><circle cx="${29 + i * 18}" cy="76" r="1.4" fill="#f6c90e"/>`)),
  // Wooden bars, the longest the lowest, a pipe under each; two soft mallets.
  marimba: () => round(
    times(8, i => `<path d="M${12.5 + i * 10.7} 50 V${91 - i * 4.4}" stroke="#7a5a1c" stroke-width="8.4"/><path d="M${12.5 + i * 10.7} 50 V${91 - i * 4.4}" stroke="#efc24d" stroke-width="4.8"/>`)
    + `<path d="M4 34 L96 37 M4 58 L96 53" stroke="${WOOD}" stroke-width="3.4"/>`
    + times(8, i => `<rect x="${8 + i * 10.7}" y="${26 + i * 1.5}" width="9" height="${40 - i * 3}" rx="2" fill="${i % 2 ? '#c8643a' : '#b5532e'}" stroke="${WOOD}" stroke-width="2"/>`)
    + `<g class="lit">${times(8, i => `<rect x="${9 + i * 10.7}" y="${27 + i * 1.5}" width="7" height="${38 - i * 3}" rx="1.5" fill="#ffc46b"/>`)}</g>`
    + ['M12 6 L36 36', 'M90 6 L64 38'].map((d, i) => `<g class="strikes" style="transform-origin: ${i ? 90 : 12}px 6px"><path d="${d}" stroke="${WOOD}" stroke-width="4.6"/><path d="${d}" stroke="#f3cf8e" stroke-width="2.2"/><circle cx="${i ? 63 : 37}" cy="${i ? 39 : 37}" r="6.4" fill="${i ? '#3a8fc4' : '#f0b429'}" stroke="${i ? '#1b4f70' : '#8a5f00'}" stroke-width="2"/></g>`).join('')),
  // Bronze, on its cushion, and the stick that rubs its rim.
  bowl: () => round(
    '<path d="M10 82 C10 74 24 74 45 74 C66 74 80 74 80 82 C80 92 66 92 45 92 C24 92 10 92 10 82Z" fill="#a83258" stroke="#5e1630" stroke-width="2.4"/><circle cx="12" cy="83" r="3" fill="#f0b429"/><circle cx="78" cy="83" r="3" fill="#f0b429"/>'
    + '<path d="M9 42 C10 66 24 79 45 79 C66 79 80 66 81 42Z" fill="#dda23a" stroke="#7a4a12" stroke-width="2.4"/><path d="M13 56 C24 65 66 65 77 56" fill="none" stroke="#a86e1c" stroke-width="2.4"/><path d="M19 52 C20 60 24 67 30 71" fill="none" stroke="#f9dc8f" stroke-width="3.4"/>'
    + '<ellipse cx="45" cy="42" rx="36" ry="9" fill="#8a5a18" stroke="#7a4a12" stroke-width="2.4"/><ellipse cx="45" cy="42" rx="36" ry="9" fill="none" stroke="#f2c55c" stroke-width="1.6"/>'
    + `<g class="stick"><path d="M93 10 L70 44" stroke="${WOOD}" stroke-width="12"/><path d="M93 10 L70 44" stroke="#c98a45" stroke-width="7.6"/><path d="M80 29 L70 44" stroke="#a83258" stroke-width="7.6"/></g>`),
};

export const pictureSvg = name => name === 'cats' ? catSvg(catFor(1)).replace('<svg ', '<svg class="picture" data-of="cats" ')
  : PICTURES[name] ? `<svg class="picture" viewBox="0 0 100 100">${PICTURES[name]()}</svg>` : '';

// It plays: `notes`, [{ midi, at, secs }], in seconds from now.  Each lights
// its own key (C4 the leftmost, twice over the keyboard; a sharp, the white
// one under it), and the whole picture hops a little.
const white = midi => Math.floor(midi / 12 - 5) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][midi % 12];
export function playPicture(el, notes) {
  const svg = el?.querySelector('svg.picture');
  if (!svg || !notes.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const a of svg.getAnimations({ subtree: true })) a.cancel();
  const all = q => [...svg.querySelectorAll(q)], move = (x, frames, at, secs, more) => x.animate(frames, { delay: at * 1000, duration: secs * 1000, ...more });
  const strikes = all('.strikes'), last = notes[notes.length - 1], whole = last.at + last.secs;
  notes.forEach(({ midi, at, secs }, i) => {
    move(svg, [{ transform: 'none' }, { transform: `translateY(-5%) rotate(${i % 2 ? 2.5 : -2.5}deg)`, offset: 0.35 }, { transform: 'none' }], at, 0.21);
    for (const g of all('.lit')) { const n = g.children.length; move(g.children[(white(midi) % n + n) % n], [{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], at, Math.max(0.21, secs)); }
    for (const x of all('.shakes')) move(x, [0, 1.6, -1.6, 1.2, -1.2, 0.8, -0.8, 0.4, 0].map(d => ({ transform: `translateX(${d}px)` })), at, Math.min(0.5, secs + 0.1));
    for (const x of all('.bolt')) move(x, [{ transform: 'scale(1.25)', fill: '#fff7b0' }, { transform: 'none' }], at, 0.2);
    // (Up before the note, down on it.)
    const m = strikes[i % 2], up = i % 2 ? 13 : -13;
    if (m) move(m, [{ transform: 'none' }, { transform: `rotate(${up}deg)`, offset: 0.6 }, { transform: 'none' }], Math.max(0, at - 0.15), 0.17);
  });
  if (svg.dataset.of === 'cats') for (const { at, secs } of notes) setTimeout(() => svg.isConnected && meow(el, secs), at * 1000);
  // Its own: the bellows, in and out; the handle, round and round; the
  // stick, round the rim.
  const turns = Math.ceil(notes.length / 2), each = whole / turns, on = { iterations: turns, easing: 'ease-in-out' };
  for (const x of all('.bellows')) move(x, [{ transform: 'none' }, { transform: 'scaleX(.72)' }, { transform: 'none' }], 0, each, on);
  for (const x of all('.half')) { const k = x.matches('.left') ? 1 : -1; move(x, [{ transform: 'none' }, { transform: `translateX(${3.6 * k}px) rotate(${2.3 * k}deg)` }, { transform: 'none' }], 0, each, on); }
  for (const x of all('.handle')) move(x, [{ transform: 'none' }, { transform: 'scaleY(-1)' }, { transform: 'none' }], 0, each, on);
  for (const x of all('.stick')) move(x, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => { const a = 0.8 + i * Math.PI / 4; return { transform: `translate(${(36 * (Math.cos(a) - Math.cos(0.8))).toFixed(1)}px, ${(9 * (Math.sin(a) - Math.sin(0.8))).toFixed(1)}px)` }; }), 0, whole);
}
