// The site's pixel burn, for any element (owner, 2026-12-14: one look across the page). The element
// is masked in small blocks; a wide band of solid blue blocks in mixed shades runs across it like the
// phones' melt, and loose blocks blow off sideways. to(1) burns it away, to(0) builds it back.
const BLUES = ['#0f2f8f', '#1f4fd1', '#2b6cf0', '#3d86ff', '#5aa0ff', '#8ec5ff'];

export function pixBurn(el, { from = 'left', cell = 5, speed = 2.2, hidden = true, reduce = false } = {}) {
  const PAD = 70;
  let v = hidden ? 1 : 0, want = v, raf = 0, last = 0, cv = null, g = null, timer = 0;
  let cols = 0, rows = 0, n = null, hs = null, was = null, bits = [], thr = null, W = 0, H = 0;
  // Which side the blocks come from (and go back to): the band sweeps across from that side.
  const dir = from === 'right' ? -1 : 1;
  // Its size and place on the page are measured when a burn starts and again only if it resizes.
  // Measured every frame, after this and the other burns had written their masks, it made the
  // browser lay the page out again several times a frame while a section came in.
  let box = null, moved = '';
  new ResizeObserver(() => { box = null; }).observe(el);
  addEventListener('resize', () => { box = null; });
  function measure() {
    const r = el.getBoundingClientRect();
    box = { w: el.offsetWidth, h: el.offsetHeight, x: r.left + scrollX, y: r.top + scrollY, rw: r.width, rh: r.height };
  }
  function grid() {
    if (!box) measure();
    W = box.w; H = box.h;
    const c2 = Math.max(1, Math.ceil(W / cell)), r2 = Math.max(1, Math.ceil(H / cell));
    if (c2 === cols && r2 === rows && n) return;
    cols = c2; rows = r2; n = new Float32Array(cols * rows); hs = new Float32Array(cols * rows); was = new Uint8Array(cols * rows).fill(v < 1 ? 1 : 0);
    for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
      const along = from === 'center' ? 1 - Math.abs(q / cols - 0.5) * 2 : dir > 0 ? 1 - q / cols : q / cols;
      n[r * cols + q] = 0.22 * Math.random() + 0.78 * along; hs[r * cols + q] = Math.random();
    }
    thr = null;
  }
  function mask(t2) {
    if (t2 === thr) return; thr = t2;
    let d = '';
    for (let r = 0; r < rows; r++) {
      let q = 0;
      while (q < cols) {
        while (q < cols && n[r * cols + q] <= t2) q++;
        const s0 = q; while (q < cols && n[r * cols + q] > t2) q++;
        if (q > s0) d += `M${s0} ${r}h${q - s0}v1h${s0 - q}z`;
      }
      for (let q2 = 0; q2 < cols; q2++) {
        const k = r * cols + q2, up = n[k] > t2 ? 1 : 0;
        if (up !== was[k] && bits.length < 500 && Math.random() < 0.4) {
          const away = -dir;
          bits.push({ x: q2 * cell, y: r * cell, vx: (up ? -away : away) * (70 + Math.random() * 130), vy: (Math.random() - 0.5) * 30, l: 0, L: 0.3 + Math.random() * 0.35, c: BLUES[Math.random() * BLUES.length | 0], s: Math.random() < 0.3 ? 1.5 : 1 });
        }
        was[k] = up;
      }
    }
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${cols} ${rows}' preserveAspectRatio='none' shape-rendering='crispEdges'><path d='${d || 'M0 0'}' fill='#000'/></svg>`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    const s = el.style;
    s.maskImage = s.webkitMaskImage = url; s.maskSize = s.webkitMaskSize = `${cols * cell}px ${rows * cell}px`;
    s.maskRepeat = s.webkitMaskRepeat = 'no-repeat'; s.maskPosition = s.webkitMaskPosition = '0 0';
  }
  function unmask() { const s = el.style; s.maskImage = s.webkitMaskImage = ''; thr = null; }
  function frame() {
    raf = 0;
    if (!last) box = null; // a new run: it may have moved since the last one
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    v = want > v ? Math.min(want, v + speed * dt) : Math.max(want, v - speed * 0.85 * dt);
    grid();
    const t2 = v * 1.4 - 0.2;
    if (v <= 0 && !bits.length) { unmask(); if (cv) cv.style.display = 'none'; last = 0; return; }
    mask(v >= 1 ? 9 : t2);
    if (!cv) { cv = document.createElement('canvas'); cv.className = 'pixburn'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); g = cv.getContext('2d'); }
    const dpr = Math.min(2, devicePixelRatio || 1), W2 = cols * cell + PAD * 2, H2 = rows * cell + PAD * 2;
    // The element may be scaled by its section (--big); the overlay matches its drawn size.
    const sx = box.rw / (W || 1), sy = box.rh / (H || 1);
    if (cv.width !== Math.round(W2 * dpr) || cv.height !== Math.round(H2 * dpr)) { cv.width = Math.round(W2 * dpr); cv.height = Math.round(H2 * dpr); cv.style.width = W2 + 'px'; cv.style.height = H2 + 'px'; }
    if (cv.style.display) cv.style.display = '';
    const tf = `translate3d(${(box.x - PAD * sx).toFixed(1)}px, ${(box.y - PAD * sy).toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    if (tf !== moved) { moved = tf; cv.style.transform = tf; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W2, H2);
    if (v > 0 && v < 1) for (let k = 0; k < n.length; k++) {
      const d = n[k] - t2, h = hs[k];
      const on = d > 0 ? d < 0.2 && h < 1 - d / 0.2 * 0.85 : d > -0.14 && h < (1 + d / 0.14) * 0.6;
      if (!on) continue;
      g.fillStyle = BLUES[(h * 997 | 0) % BLUES.length];
      g.fillRect(PAD + (k % cols) * cell, PAD + Math.floor(k / cols) * cell, cell, cell);
    }
    bits = bits.filter((b) => (b.l += dt) < b.L);
    for (const b of bits) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(0.3, dt);
      g.globalAlpha = 1 - b.l / b.L; g.fillStyle = b.c;
      g.fillRect(PAD + Math.round(b.x), PAD + Math.round(b.y), cell * b.s, cell * b.s);
    }
    g.globalAlpha = 1;
    if (v !== want || bits.length) raf = requestAnimationFrame(frame); else { last = 0; if (v <= 0) { unmask(); if (cv) cv.style.display = 'none'; } } // fully shown: no mask left to trim what pokes out of the box
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  if (reduce) { el.style.opacity = 1; el.style.transform = 'none'; return { to() {}, get v() { return 0; } }; }
  el.style.opacity = 1; el.style.transform = 'none';
  if (v >= 1) { grid(); mask(9); }
  return {
    to(k, delay = 0) { clearTimeout(timer); const go2 = () => { want = k; kick(); }; if (delay) timer = setTimeout(go2, delay); else go2(); },
    get v() { return v; },
  };
}
