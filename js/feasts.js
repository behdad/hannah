// A few days of the year bring something to the song list (as in Eneri,
// whose feasts these follow): a card with the day's things and songs for
// it, and the day's things among the flowers when a song is played through.
//   Yalda: the longest night (Azar 29 and 30), a pomegranate and a slice
//     of watermelon.
//   Nowruz: the Persian New Year (Esfand 28 to Farvardin 13, about
//     March 19 to April 2, Sizdah Bedar), the haft-sin's
//     sabzeh and goldfish.
//   Winter holidays: Christmas to New Year (December 24 to January 1), snow
//     falling on the list.
//   Valentine's (February 13 and 14): a heart, and Hannah's rose.
// The Persian dates are the browser's Persian calendar, so they move with
// the years as the feasts do.  ?feast=yalda (nowruz, winter, valentine, none) in the
// address shows one on any day: to try it.

import { flowerSvg } from './cats.js';

const POMEGRANATE = '<g transform="translate(0 4)"><circle cy="-8.8" r="8.8" fill="#b8323f" stroke="#7e1d2a" stroke-width=".7"/>'
  + '<path d="M-3-16.8-2.2-19.9-.8-17.5 0-20.5.8-17.5 2.2-19.9 3-16.8Z" fill="#8e2330" stroke="#6a1823" stroke-width=".5" stroke-linejoin="round"/>'
  + '<path d="M3.4-6.4q1.2-2.6.4-5" fill="none" stroke="#7e1d2a" stroke-width=".6" opacity=".6"/>'
  + '<ellipse cx="-3.2" cy="-11.8" rx="1.8" ry="2.6" fill="#fff" opacity=".25"/></g>';
const WATERMELON = '<g transform="translate(0 6)"><path d="M-14-14A14 14 0 0 0 14-14Z" fill="#3f8f4e" stroke="#2a6a36" stroke-width=".6"/>'
  + '<path d="M-12.4-14A12.4 12.4 0 0 0 12.4-14Z" fill="#eef4dc"/><path d="M-11.2-14A11.2 11.2 0 0 0 11.2-14Z" fill="#e5484d"/>'
  + '<g fill="#2b2430">' + [[-5, -9], [0, -6], [5, -9], [-2.5, -11.5], [2.5, -11.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx=".8" ry="1.3"/>`).join('') + '</g></g>';
const SABZEH = '<g transform="translate(0 8)"><path d="M-10-6h20l-2.4 5h-15.2Z" fill="#f3efe6" stroke="#4b7aa8" stroke-width=".8"/>'
  + Array.from({ length: 13 }, (_, i) => { const x = -8 + i * 1.33, h = 9 + (i * 7) % 6; return `<path d="M${x.toFixed(1)}-6q${((i % 3) - 1) * 1.5} ${-h / 2} ${((i % 3) - 1) * 2.4} ${-h}" stroke="#5aa845" stroke-width="1.2" fill="none" stroke-linecap="round"/>`; }).join('')
  + '<path d="M-9-8.5q9 3 18 0" stroke="#d6303c" stroke-width="1.6" fill="none"/></g>';
const GOLDFISH = '<g transform="translate(0 2)"><circle r="10" fill="#d9eff5" fill-opacity=".8" stroke="#8fbfcd" stroke-width=".8"/>'
  + '<ellipse cx="-1" cy="1" rx="4.2" ry="2.6" fill="#f08a24"/><path d="M3 1l4-3v6Z" fill="#f08a24"/><circle cx="-3.4" cy=".3" r=".6" fill="#222"/></g>';
const SNOWFLAKE = '<g stroke="#8fb8d8" stroke-width="1.6" stroke-linecap="round" fill="none">'
  + [0, 60, 120].map(a => `<path d="M0-11V11M-3-8 0-5 3-8M-3 8 0 5 3 8" transform="rotate(${a})"/>`).join('') + '</g>';
const TREE = '<g transform="translate(0 2)"><path d="M0-12 7-2H3.5L9 6H-9L-3.5-2H-7Z" fill="#3f8f4e" stroke="#2a6a36" stroke-width=".6" stroke-linejoin="round"/>'
  + '<rect x="-1.6" y="6" width="3.2" height="4" fill="#7a4a22"/><path d="M0-14.5l1 2.2 2.3.2-1.8 1.5.6 2.3-2.1-1.3-2.1 1.3.6-2.3-1.8-1.5 2.3-.2Z" fill="#f3c63c"/>'
  + '<circle cx="-3" cy="0" r="1" fill="#e5484d"/><circle cx="2.5" cy="3" r="1" fill="#4a7fc1"/><circle cx="1" cy="-5" r="1" fill="#f3c63c"/></g>';
const HEART = '<path d="M0 10.5C-15 0-12.5-10.5-6-10.5-2.8-10.5-.9-8.6 0-6.4.9-8.6 2.8-10.5 6-10.5 12.5-10.5 15 0 0 10.5Z" fill="#e0405a" stroke="#a02740" stroke-width=".7" stroke-linejoin="round"/>'
  + '<ellipse cx="-6" cy="-5.6" rx="2" ry="2.8" transform="rotate(35 -6 -5.6)" fill="#fff" opacity=".35"/>';

export const FEASTS = {
  yalda: {
    title: 'Happy Yalda!',
    line: 'The longest night of the year: stay up late with family, pomegranates and watermelon, and play a song.',
    things: [POMEGRANATE, WATERMELON],
    songs: ['khune-ye-madarbozorge', 'yek-gol', 'barun-barune', 'gol-e-gandom'],
  },
  nowruz: {
    title: 'Happy Nowruz!',
    line: 'The Persian New Year: spring is here. Play a song by the haft-sin.',
    things: [SABZEH, GOLDFISH],
    songs: ['gol-e-pamchal', 'gol-e-gandom', 'shekar-e-ahoo', 'arusak-e-ghashang-e-man'],
  },
  winter: {
    title: 'Happy holidays!',
    line: 'Snow, lights, and songs to sing together.',
    things: [TREE, SNOWFLAKE],
    songs: ['jingle-bells', 'we-wish-you-a-merry-christmas', 'silent-night', 'auld-lang-syne'],
    snow: true,
  },
  valentine: {
    title: 'Happy Valentine’s Day!',
    line: 'Play a song for someone you love: your family, a friend, or your cat.',
    things: [HEART, flowerSvg(3)],
    songs: ['soltan-e-ghalbha', 'jan-e-maryam', 'greensleeves', 'spanish-romance'],
  },
};

// Today's feast, or null.
export function feastNow(date = new Date()) {
  const asked = new URLSearchParams(location.search).get('feast');
  if (asked) return FEASTS[asked] ? asked : null;
  let m, d;
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', { month: 'numeric', day: 'numeric' }).formatToParts(date);
    m = +parts.find(p => p.type === 'month').value;
    d = +parts.find(p => p.type === 'day').value;
  } catch { m = 0; }
  if (m === 9 && d >= 29) return 'yalda';
  if ((m === 12 && d >= 28) || (m === 1 && d <= 13)) return 'nowruz';
  const gm = date.getMonth() + 1, gd = date.getDate();
  if ((gm === 12 && gd >= 24) || (gm === 1 && gd === 1)) return 'winter';
  if (gm === 2 && (gd === 13 || gd === 14)) return 'valentine';
  return null;
}

// A thing of the feast's, as an SVG (centred, about 26 across).
export const thingSvg = (svg, cls = '') => `<svg class="${cls}" viewBox="-14 -14 28 28">${svg}</svg>`;
