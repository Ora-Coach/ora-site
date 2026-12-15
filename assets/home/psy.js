// The first screen: Orbi holds the two phones up with his mind. Streams of light run from him to
// each phone and the phone glows, all behind the phones and behind him (owner, 2026-12-14). Drawn
// in 4 px blocks, like the city.
// Also used on the other sections (owner, 2026-12-14: reuse the effects): [hollow] lights only round a
// card's edge, not over it; [inward] runs the sparks from the card into him, as he reads it.
// [threads] false: no streams from his eyes, only the glow round what he holds (and his own glow).
export function createPsy(parent, { hero, quads, eyes, reduce, onLevel, hollow = false, inward = false, threads = true, front = false }) {
  const cv = document.createElement('canvas'); cv.className = 'psyfx' + (front ? ' front' : ''); // front: over the page's cards, so threads can cross one to reach another cv.setAttribute('aria-hidden', 'true');
  parent.appendChild(cv);
  const g = cv.getContext('2d'), BLK = 4;
  // dirty: something is drawn. While nothing is held the canvas is left alone (not cleared every frame)
  // and hidden, so an empty full-screen layer costs nothing.
  let on = false, raf = 0, last = 0, boost = 0, R = null, dpr = 1, dirty = true, shown = true;
  const show = (v) => { if (v !== shown) { shown = v; cv.style.visibility = v ? '' : 'hidden'; } };
  function measure() {
    const r = hero.getBoundingClientRect();
    R = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(R.w * dpr); cv.height = Math.round(R.h * dpr);
    cv.style.width = R.w + 'px'; cv.style.height = R.h + 'px'; cv.style.transform = `translate(${R.x}px, ${R.y}px)`;
  }
  const snap = (v) => Math.floor(v / BLK) * BLK;
  let AX = 0, AY = 0;
  const noise = (a) => { const s = Math.sin(a * 12.9898) * 43758.5453; return s - Math.floor(s); };
  function frame() {
    raf = 0; if (!R) return;
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    boost = Math.max(0, boost - dt * 0.6);
    const Q = quads(), any = !!Q && Q.some((q) => q && Math.min(1, q.here) * Math.max(q.hold, q.swap || 0) >= 0.02);
    if (any || dirty) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, R.w, R.h); dirty = any; }
    show(any);
    const E = any ? eyes() : null;
    // Only while a phone is held: the hovered one, as far as it is pulled out (owner, 2026-12-14).
    let level = 0, ripple = 0;
    if (Q) for (const q of Q) if (q) ripple = Math.max(ripple, q.swap || 0);
    if (E && Q) {
      g.globalCompositeOperation = 'lighter';
      const ox = R.x - scrollX, oy = R.y - scrollY;
      Q.forEach((q, qi) => {
        if (!q) return;
        // A screen change makes the phone glow too, without the strands (owner, 2026-12-14).
        const glowAmt = Math.min(1, q.here) * Math.max(q.hold, q.swap || 0);
        if (glowAmt < 0.02) return;
        const here = Math.min(1, q.here) * q.hold, k = 0.8 + 0.2 * boost;
        level = Math.max(level, here);
        const P = (v) => [v[0] - ox, v[1] - oy], path = q.path.map(P), top = P(q.top), bot = P(q.bot), [cx, cy] = P(q.mid);
        // q.to: [[x, y, eye], ...] ends the threads there (client px) instead of at the middle.
        const tgts = q.to ? q.to.map(([x, y, e]) => [x - ox, y - oy, e]) : [[cx, cy, q.eye ?? qi]];
        for (const [tx, ty, ei] of tgts) {
        const eye = E[ei] || E[0], [ex, ey] = [eye[0] - ox, eye[1] - oy];
        const dx = tx - ex, dy = ty - ey, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        for (let s2 = 0; s2 < (threads ? 4 : 0); s2++) {
          const amp = 22 + s2 * 10, sp = 1.2 + s2 * 0.35, ph = s2 * 1.7 + qi * 2.3;
          const at = (u) => { const w = Math.sin(u * Math.PI) * Math.sin(u * 6 - t * sp * 2 + ph) * amp * 0.5 + Math.sin(u * Math.PI) * (s2 - 1.5) * 16; AX = ex + dx * u + nx * w; AY = ey + dy * u + ny * w; }; // into AX, AY: no array per block
          // The thread itself: a faint ribbon of blocks, reaching out as the hold takes.
          const n = Math.ceil(L / 5), reach = Math.min(1, here * 1.3);
          for (let j = 1; j < n * reach; j++) {
            const u = inward ? 1 - j / n : j / n; at(u); const x = AX, y = AY, a = Math.sin(u * Math.PI) ** 0.6 * k * here * 0.38;
            g.globalAlpha = a; g.fillStyle = '#4696ff'; g.fillRect(snap(x), snap(y), BLK, BLK); // alpha set apart: no colour string built per block
          }
          // Sparks running along it toward the phone, each with a short tail.
          for (let j = 0; j < 14; j++) {
            const f0 = (j / 14 + t * (0.45 + s2 * 0.07)) % 1, u0 = inward ? 1 - f0 : f0;
            if (f0 > reach) continue;
            for (let tail = 0; tail < 3; tail++) {
              const u = u0 - (inward ? -1 : 1) * tail * 0.018; if (u < 0 || u > 1) continue;
              at(u); const x = AX, y = AY, a = Math.sin(u * Math.PI) * k * here * (1 - tail * 0.33) * (0.6 + 0.4 * noise(j + s2 * 17));
              g.globalAlpha = Math.max(0, a); g.fillStyle = tail ? '#5aaaff' : '#d7f0ff';
              g.fillRect(snap(x), snap(y), BLK, BLK);
            }
          }
        }
        }
        // The hold: the phone glows (this canvas is behind it, so only the light round its edges shows).
        const span = Math.max(1, bot[1] - top[1]);
        g.globalAlpha = 1; g.save(); g.globalCompositeOperation = 'source-over';
        g.shadowColor = `rgba(70,150,255,${(0.9 * glowAmt).toFixed(3)})`; g.shadowBlur = (26 + 8 * Math.sin(t * 3)) * dpr;
        g.fillStyle = `rgba(60,140,255,${(0.55 * glowAmt).toFixed(3)})`;
        g.beginPath(); path.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
        if (hollow) { g.shadowBlur = 0; g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(); }
        g.restore(); g.globalCompositeOperation = 'lighter';
        // Sparks circling the phone, drifting up.
        const wPx = Math.hypot(path[0][0] - path[9][0], path[0][1] - path[9][1]) * (q.orbit ?? 1);
        for (let j = 0; j < 18; j++) {
          const an = j / 18 * Math.PI * 2 + t * (0.6 + 0.3 * noise(j)) * (j % 2 ? 1 : -1), life = (t * 0.25 + noise(j * 3)) % 1;
          const x = cx + Math.cos(an) * wPx * 0.7, y = cy + Math.sin(an) * span * 0.45 - life * 40;
          g.globalAlpha = Math.max(0, k * here * Math.sin(life * Math.PI) * 0.8); g.fillStyle = j % 3 ? '#78c3ff' : '#e1f5ff';
          g.fillRect(snap(x), snap(y), BLK, BLK);
        }
      });
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    }
    onLevel?.(on ? level : 0, on ? ripple : 0);
    if (on && !reduce && !document.hidden) raf = requestAnimationFrame(frame); else { last = 0; g.clearRect(0, 0, R.w, R.h); dirty = false; show(false); onLevel?.(0, 0); }
  }
  addEventListener('pointermove', () => { boost = 1; }, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(hero);
  measure();
  return {
    set(v) { if (v === on) return; on = v; if (on && !raf && !reduce) raf = requestAnimationFrame(frame); },
  };
}
