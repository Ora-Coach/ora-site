// The first screen: Orbi holds the two phones up with his mind. Streams of light run from his eyes to
// each phone, and a flickering edge of light hugs each phone where his hold has it (owner,
// 2026-12-14). Drawn in 4 px blocks, like the city, over the phones and under the text.
export function createPsy(parent, { hero, quads, eyes, reduce, onLevel }) {
  const cv = document.createElement('canvas'); cv.className = 'psyfx'; cv.setAttribute('aria-hidden', 'true');
  parent.appendChild(cv);
  const g = cv.getContext('2d'), BLK = 4;
  let on = false, raf = 0, last = 0, boost = 0, R = null, dpr = 1;
  function measure() {
    const r = hero.getBoundingClientRect();
    R = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(R.w * dpr); cv.height = Math.round(R.h * dpr);
    cv.style.width = R.w + 'px'; cv.style.height = R.h + 'px'; cv.style.transform = `translate(${R.x}px, ${R.y}px)`;
  }
  const snap = (v) => Math.floor(v / BLK) * BLK;
  const noise = (a) => { const s = Math.sin(a * 12.9898) * 43758.5453; return s - Math.floor(s); };
  function frame() {
    raf = 0; if (!R) return;
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    boost = Math.max(0, boost - dt * 0.6);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, R.w, R.h);
    const E = eyes(), Q = quads();
    // Only while a phone is held: the hovered one, as far as it is pulled out (owner, 2026-12-14).
    let level = 0;
    if (E && Q) {
      g.globalCompositeOperation = 'lighter';
      const ox = R.x - scrollX, oy = R.y - scrollY;
      Q.forEach((q, qi) => {
        if (!q || q.out < 0.02) return;
        const here = Math.min(1, q.here) * Math.min(1, q.out * 1.4), k = 0.8 + 0.2 * boost;
        level = Math.max(level, here);
        const P = (v) => [v[0] - ox, v[1] - oy], path = q.path.map(P), top = P(q.top), bot = P(q.bot), [cx, cy] = P(q.mid);
        const [ex, ey] = [E[qi][0] - ox, E[qi][1] - oy];
        const dx = cx - ex, dy = cy - ey, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
        for (let s2 = 0; s2 < 4; s2++) {
          const amp = 22 + s2 * 10, sp = 1.2 + s2 * 0.35, ph = s2 * 1.7 + qi * 2.3;
          const at = (u) => { const w = Math.sin(u * Math.PI) * Math.sin(u * 6 - t * sp * 2 + ph) * amp * 0.5 + Math.sin(u * Math.PI) * (s2 - 1.5) * 16; return [ex + dx * u + nx * w, ey + dy * u + ny * w]; };
          // The thread itself: a faint ribbon of blocks, reaching out as the hold takes.
          const n = Math.ceil(L / 5), reach = Math.min(1, here * 1.3);
          for (let j = 1; j < n * reach; j++) {
            const u = j / n, [x, y] = at(u), a = Math.sin(u * Math.PI) ** 0.6 * k * here * 0.38;
            g.fillStyle = `rgba(70,150,255,${a.toFixed(3)})`; g.fillRect(snap(x), snap(y), BLK, BLK);
          }
          // Sparks running along it toward the phone, each with a short tail.
          for (let j = 0; j < 14; j++) {
            const u0 = (j / 14 + t * (0.45 + s2 * 0.07)) % 1;
            if (u0 > reach) continue;
            for (let tail = 0; tail < 3; tail++) {
              const u = u0 - tail * 0.018; if (u < 0) continue;
              const [x, y] = at(u), a = Math.sin(u * Math.PI) * k * here * (1 - tail * 0.33) * (0.6 + 0.4 * noise(j + s2 * 17));
              g.fillStyle = tail ? `rgba(90,170,255,${a.toFixed(3)})` : `rgba(215,240,255,${a.toFixed(3)})`;
              g.fillRect(snap(x), snap(y), BLK, BLK);
            }
          }
        }
        // The hold: a bright flickering edge just outside the phone's own rounded outline and a softer
        // one further out, strongest at the top, thinning toward the bottom.
        const span = Math.max(1, bot[1] - top[1]);
        for (let e = 0; e < path.length; e++) {
          const A = path[e], B = path[(e + 1) % path.length], len = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(len / 5));
          for (let i = 0; i < n; i++) {
            const u = i / n, x = A[0] + (B[0] - A[0]) * u, y = A[1] + (B[1] - A[1]) * u;
            const fade = 1 - Math.min(1, Math.max(0, (y - top[1]) / span)) * 0.9;
            const vx = x - cx, vy = y - cy, vl = Math.hypot(vx, vy) || 1, id = e * 31 + i;
            const fl = noise(id * 3.1 + qi * 13 + Math.floor(t * 12));
            if (fl > 0.25) {
              g.fillStyle = `rgba(${fl > 0.85 ? '225,245,255' : '110,190,255'},${(fade * k * here * (0.35 + 0.6 * fl)).toFixed(3)})`;
              g.fillRect(snap(x + vx / vl * 4), snap(y + vy / vl * 4), BLK, BLK);
            }
            if (noise(id * 7.7 + qi * 5 + Math.floor(t * 6)) > 0.55) {
              const off = 10 + 6 * Math.sin(t * 3 + id * 0.4);
              g.fillStyle = `rgba(60,140,255,${(fade * k * here * 0.3).toFixed(3)})`;
              g.fillRect(snap(x + vx / vl * off), snap(y + vy / vl * off), BLK, BLK);
            }
          }
        }
        // Sparks circling the phone, drifting up.
        const wPx = Math.hypot(path[0][0] - path[9][0], path[0][1] - path[9][1]);
        for (let j = 0; j < 18; j++) {
          const an = j / 18 * Math.PI * 2 + t * (0.6 + 0.3 * noise(j)) * (j % 2 ? 1 : -1), life = (t * 0.25 + noise(j * 3)) % 1;
          const x = cx + Math.cos(an) * wPx * 0.7, y = cy + Math.sin(an) * span * 0.45 - life * 40;
          g.fillStyle = `rgba(${j % 3 ? '120,195,255' : '225,245,255'},${(k * here * Math.sin(life * Math.PI) * 0.8).toFixed(3)})`;
          g.fillRect(snap(x), snap(y), BLK, BLK);
        }
      });
      g.globalCompositeOperation = 'source-over';
    }
    onLevel?.(on ? level : 0);
    if (on && !reduce && !document.hidden) raf = requestAnimationFrame(frame); else { last = 0; g.clearRect(0, 0, R.w, R.h); onLevel?.(0); }
  }
  addEventListener('pointermove', () => { boost = 1; }, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(hero);
  measure();
  return {
    set(v) { if (v === on) return; on = v; if (on && !raf && !reduce) raf = requestAnimationFrame(frame); },
  };
}
