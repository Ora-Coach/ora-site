/** The small pixel portal Orbi hops into and out of on the way into and out of the Customize
 *  section, where he doesn't sit (owner, 2026-12-14). It matches the carousel's portals: a lit rim,
 *  the face one spinning spiral, one-block ripples leaving the rim, and pixels pulled in as he goes
 *  in or flung out as he comes out. Drawn on a 2D canvas, one 4 px block per canvas pixel. */
const BLK = 4, PAD = 6, N = 56, REACH = 1.6, SPREAD = 0.5;
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export function createPortal(parent) {
  const el = document.createElement('canvas');
  el.className = 'oportal'; el.setAttribute('aria-hidden', 'true');
  parent.appendChild(el);
  const g = el.getContext('2d');
  let img = null;
  const seeds = Array.from({ length: N }, () => [Math.random(), Math.random(), Math.random()]);

  /** x, y: its middle in page px; w, h: its size when open; open 0..1; spin: the spiral's turn;
   *  phase: the pixel stream's (runs up to pull in, down to fling out); flow 0..1: how many show. */
  function draw({ x, y, w, h, open, spin, phase, flow, t }) {
    if (open <= 0.001 && flow <= 0.001) { el.style.display = 'none'; return; }
    const A0 = w / 2 / BLK, B0 = h / 2 / BLK, A = A0 * open, B = B0 * open; // half sizes, in blocks
    const cw = 2 * Math.ceil(Math.max(A0 * (1 + SPREAD) + PAD, A0 * REACH + 2)), ch = 2 * Math.ceil(Math.max(B0 * (1 + SPREAD) + PAD, B0 * REACH + 2));
    if (el.width !== cw || el.height !== ch) { el.width = cw; el.height = ch; img = g.createImageData(cw, ch); }
    el.style.display = 'block';
    el.style.width = cw * BLK + 'px'; el.style.height = ch * BLK + 'px';
    el.style.transform = `translate3d(${(x - cw * BLK / 2).toFixed(1)}px,${(y - ch * BLK / 2).toFixed(1)}px,0)`;
    const D = img.data; D.fill(0);
    const put = (i, j, r, gg, b, a) => {
      if (i < 0 || j < 0 || i >= cw || j >= ch || a <= 0.01) return;
      const o = (j * cw + i) * 4, a0 = D[o + 3] / 255, ao = a + a0 * (1 - a);
      D[o] = (r * a + D[o] / 255 * a0 * (1 - a)) / ao * 255; D[o + 1] = (gg * a + D[o + 1] / 255 * a0 * (1 - a)) / ao * 255;
      D[o + 2] = (b * a + D[o + 2] / 255 * a0 * (1 - a)) / ao * 255; D[o + 3] = ao * 255;
    };
    if (A > 0.6) {
      const ov = (px, py) => Math.pow(Math.pow(Math.abs(px) / A, 2.4) + Math.pow(Math.abs(py) / B, 2.4), 1 / 2.4);
      const RA = A * (1 + SPREAD) + 3, RB = B * (1 + SPREAD) + 3; // as far as the ripples reach
      const i0 = Math.max(0, Math.floor(cw / 2 - RA)), i1 = Math.min(cw, Math.ceil(cw / 2 + RA));
      const j0 = Math.max(0, Math.floor(ch / 2 - RB)), j1 = Math.min(ch, Math.ceil(ch / 2 + RB));
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
        const px = i - cw / 2 + 0.5, py = ch / 2 - j - 0.5, r = ov(px, py);
        // How many blocks past the rim, straight out from it, so rim and rings are even all round.
        const gr = Math.hypot(ov(px + 0.5, py) - ov(px - 0.5, py), ov(px, py + 0.5) - ov(px, py - 0.5)) || 1e-6;
        const d = (r - 1) / gr, ang = Math.atan2(py / B, px / A);
        if (Math.abs(d) <= 0.8) {
          const k = 0.5 + 0.5 * Math.sin(ang * 2 - t * 1.5);
          put(i, j, 0.30 + 0.48 * k, 0.62 + 0.31 * k, 1, 1);
        } else if (d < 0) {
          const arm = Math.sin(ang * 3 + Math.log(r + 0.04) * 6 - spin), k = sm(-0.35, 0.75, arm), hi = sm(0.86, 0.98, arm) * 0.8, dim = sm(0, 0.22, r);
          let cr = 0.03 + 0.39 * k, cg = 0.14 + 0.66 * k, cb = 0.48 + 0.52 * k;
          cr += (0.85 - cr) * hi; cg += (0.96 - cg) * hi; cb += (1 - cb) * hi;
          put(i, j, cr * dim, cg * dim, cb * dim, 0.96);
        } else if (r < 1 + SPREAD + 0.1) {
          // Ripples: the rim's own shape, scaled up (this portal is flat, so rings a fixed distance
          // out came out rounder than it, owner 2026-12-14), each one block thick.
          let a = 0.4 * Math.exp(-d / 2), ring = 0;
          for (let n = 0; n < 3; n++) {
            const ph = (t * 0.7 + n / 3) % 1, at = 1 + 0.06 + SPREAD * (1 - (1 - ph) * (1 - ph));
            if (Math.abs(r - at) / gr <= 0.5) ring = Math.max(ring, Math.pow(1 - ph, 1.3) * open);
          }
          if (ring > a) put(i, j, 0.52, 0.86, 1, ring * 0.9); else put(i, j, 0.16, 0.44, 1, a * open);
        }
      }
    }
    // The pixel stream: spiralling in toward the middle, or out of it, each with a short tail.
    if (flow > 0.01) for (const [s0, s1, s2] of seeds) for (let tail = 0; tail < 3; tail++) {
      const q = ((s1 + phase * (0.75 + 0.5 * s2)) % 1 + 1) % 1 - tail * 0.025 * Math.sign(flow);
      if (q < 0 || q > 1) continue;
      const away = (1.15 + (REACH - 1.15) * s2) * (1 - Math.pow(q, 1.5)), ang = s0 * 6.2832 + q * 1.9;
      const a = sm(0, 0.25, q) * (1 - sm(0.88, 1, q)) * flow * (1 - tail * 0.3);
      const i = Math.floor(cw / 2 + Math.cos(ang) * A0 * away), j = Math.floor(ch / 2 - Math.sin(ang) * B0 * away);
      if (s2 < 0.14) put(i, j, 1, 0.83, 0.36, a); else put(i, j, 0.24 + 0.48 * s0, 0.58 + 0.34 * s0, 1, a);
    }
    g.putImageData(img, 0, 0);
  }
  return { draw, hide: () => { el.style.display = 'none'; } };
}
