// The cats on the games' cards, to play with: picked up, dragged about
// their card, and let go of, or thrown.  In space (`floats`) one drifts on,
// off the card's edges, till it comes to rest; on the roof it falls back
// onto it, and bounces.  They stay where they end up.
//
// A tap is still the card's, a link to its game: only a drag is caught.
// sound(cat, how hard, 0 to 1): picked up, and at each bump.
//
// And the games' moon and suns, which lie behind all the rest: `under`, the
// sky over them, is what's touched, where one is.

const SLIP = 6;          // px moved: a drag, not a tap
const FALL = 1900;       // px/s²
const FASTEST = 1500;    // px/s

const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

export function tossable(card, cats, { floats = false, under = null, sound = () => {} }) {
  let dragged = false;   // (this press: then it's no click)
  card.addEventListener('pointerdown', () => { dragged = false; }, true);
  card.addEventListener('click', e => { if (dragged) { e.preventDefault(); if (under) e.stopPropagation(); } }, !!under);
  card.addEventListener('dragstart', e => e.preventDefault());

  // (The one touched, through the sky: the front one, the last.)
  const touched = e => !e.target.closest('button') && [...cats].findLast(cat => {
    const r = cat.getBoundingClientRect();
    return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width / 2 + 8;
  });
  under?.addEventListener('pointermove', e => { under.style.cursor = !touched(e) ? '' : e.buttons ? 'grabbing' : 'grab'; });

  for (const cat of cats) {
    let x = 0, y = 0, vx = 0, vy = 0, hold = null, raf = 0, was = 0;
    const place = () => { cat.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; };
    // How far it can go, from its own place: the card's inside.
    const room = () => {
      let left = 0, top = 0;
      for (let el = cat; el && el !== card; el = el.offsetParent) { left += el.offsetLeft; top += el.offsetTop; }
      return { x0: 4 - left, x1: card.clientWidth - 4 - cat.offsetWidth - left, y0: 2 - top, y1: floats ? card.clientHeight - 2 - cat.offsetHeight - top : 0 };
    };
    const bump = v => { if (Math.abs(v) > 90) sound(cat, clamp(0.15, Math.abs(v) / 900, 1)); };

    const step = now => {
      if (!card.clientWidth) { raf = 0; return; }   // (its page left)
      const dt = Math.min(0.033, (now - was) / 1000), r = room();
      was = now;
      if (!floats) vy += FALL * dt;
      x += vx * dt;
      y += vy * dt;
      const springy = floats ? 0.8 : 0.45;
      if (x < r.x0 || x > r.x1) { x = clamp(r.x0, x, r.x1); bump(vx); vx *= -springy; }
      if (y < r.y0) { y = r.y0; if (floats) bump(vy); vy = Math.abs(vy) * springy; }
      if (y > r.y1) { y = r.y1; bump(vy); vy = Math.abs(vy) < 60 ? 0 : -Math.abs(vy) * springy; }
      if (floats) { const k = Math.exp(-0.7 * dt); vx *= k; vy *= k; }
      else if (y >= r.y1) vx *= Math.exp(-7 * dt);
      place();
      const still = Math.hypot(vx, vy) < 8 && (floats || y >= r.y1);
      raf = still ? 0 : requestAnimationFrame(step);
    };
    const go = () => { was = performance.now(); raf = requestAnimationFrame(step); };

    if (!under) cat.classList.add('toss');
    (under || cat).addEventListener('pointerdown', e => {
      if (hold || e.button !== 0 || (under && touched(e) !== cat)) return;
      cancelAnimationFrame(raf);
      hold = { id: e.pointerId, x: e.clientX, y: e.clientY, fromX: x, fromY: y, t: e.timeStamp, lastX: e.clientX, lastY: e.clientY, moved: false };
      vx = vy = 0;
    });
    window.addEventListener('pointermove', e => {
      if (e.pointerId !== hold?.id) return;
      const dx = e.clientX - hold.x, dy = e.clientY - hold.y;
      if (!hold.moved) {
        if (Math.hypot(dx, dy) < SLIP) return;
        hold.moved = dragged = true;
        cat.classList.add('held');
        sound(cat, 0.6);
      }
      const r = room(), dt = Math.max(1, e.timeStamp - hold.t) / 1000, mix = Math.min(1, dt / 0.05);
      x = clamp(r.x0, hold.fromX + dx, r.x1);
      y = clamp(r.y0, hold.fromY + dy, r.y1);
      vx += (clamp(-FASTEST, (e.clientX - hold.lastX) / dt, FASTEST) - vx) * mix;
      vy += (clamp(-FASTEST, (e.clientY - hold.lastY) / dt, FASTEST) - vy) * mix;
      Object.assign(hold, { t: e.timeStamp, lastX: e.clientX, lastY: e.clientY });
      place();
    });
    for (const type of ['pointerup', 'pointercancel']) {
      window.addEventListener(type, e => {
        if (e.pointerId !== hold?.id) return;
        // (Held still, then let go: dropped, not thrown.)
        if (e.timeStamp - hold.t > 90) vx = vy = 0;
        hold = null;
        cat.classList.remove('held');
        go();
      });
    }
    // (Another size of card: back in its place.)
    window.addEventListener('resize', () => { cancelAnimationFrame(raf); x = y = vx = vy = 0; place(); });
  }
}
