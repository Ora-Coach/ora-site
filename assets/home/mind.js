// Orbi's memory, in the coach section: cards of what he knows about you (sets, food, goal, an injury,
// last week) circle him on a tilted ring. Asked something, the cards he draws on light up and stream
// pixels into him, and his answer streams out of him into the chat (owner, 2026-12-14: make this
// section as striking as the ones around it).
export function createMind(parent, { slot, section, cards, reduce, home, orbiAt, onFeed, onPush }) {
  const back = document.createElement('canvas'), front = document.createElement('canvas');
  back.className = 'mindfx'; front.className = 'mindfx front';
  back.setAttribute('aria-hidden', 'true'); front.setAttribute('aria-hidden', 'true');
  parent.append(back, front);
  const bx = back.getContext('2d'), fx = front.getContext('2d');
  const els = cards.map((c, i) => {
    const el = document.createElement('div'); el.className = 'mem'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<img src="/assets/home/icons/${c.icon}.webp" alt=""><span><small>${c.label}</small><b>${c.value}</b></span>`;
    parent.appendChild(el);
    return { el, w: 160, h: 48, x: 0, y: 0, d: 0, a0: (i / cards.length) * Math.PI * 2, lit: false };
  });
  const BLK = 4, small = matchMedia('(max-width: 860px)');
  // spread: 0 with every card inside him, 1 out on the ring. They come out once he has landed here
  // and go back into him as he leaves (owner, 2026-12-14).
  // seen: the section is on screen. Off it, with the cards all back inside him and no streams left,
  // the loop stops (it restyled the cards and cleared two full-screen canvases every frame).
  let seen = false, S = null, dpr = 1, near = false, raf = 0, last = 0, litUntil = 0, nextTrickle = 0, spin = 0, spread = reduce ? 1 : 0, pushingWas = false;
  const bits = [];

  function measure() {
    rested = false;
    const r = slot.getBoundingClientRect(), sr = section.getBoundingClientRect();
    if (!r.width || small.matches) { S = null; return; }
    S = { cx: r.left + scrollX + r.width / 2, cy: r.top + scrollY + r.height * 0.6, foot: r.top + scrollY + r.height * 0.83, w: r.width,
      sx: sr.left + scrollX, sy: sr.top + scrollY, sw: sr.width, sh: sr.height };
    dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [back, front]) {
      c.width = Math.round(S.sw * dpr); c.height = Math.round(S.sh * dpr);
      c.style.width = S.sw + 'px'; c.style.height = S.sh + 'px'; c.style.transform = `translate(${S.sx}px, ${S.sy}px)`;
    }
    els.forEach((e) => { e.w = e.el.offsetWidth || e.w; e.h = e.el.offsetHeight || e.h; });
    draw();
  }

  // The ring the cards ride: wide and flat, centred on his body, front edge just below his feet.
  function place(t) {
    const RX = S.w * 0.6, RY = S.w * 0.25;
    els.forEach((e, i) => {
      const a = e.a0 + spin, d = Math.sin(a);
      e.d = d;
      // Each card a beat after the one before, flying out from (or back into) his middle.
      const raw = Math.min(1, Math.max(0, spread * 1.5 - i * 0.1)), q = raw * raw * (3 - 2 * raw), o = orbiAt ? orbiAt() : { x: S.cx, y: S.cy };
      e.q = q;
      e.x = o.x + (S.cx + Math.cos(a) * RX - o.x) * q;
      e.y = o.y + (S.cy + d * RY + (reduce ? 0 : Math.sin(t * 0.8 + i * 1.9) * 4) - o.y) * q - Math.sin(q * Math.PI) * 40;
      const k = (0.8 + 0.2 * (d + 1) / 2 + (e.lit ? 0.08 : 0)) * (0.25 + 0.75 * q);
      e.el.style.transform = `translate3d(${(e.x - e.w / 2).toFixed(1)}px, ${(e.y - e.h / 2).toFixed(1)}px, 0) scale(${k.toFixed(3)})`;
      e.el.style.zIndex = d > 0 && q > 0.6 ? 6 : 4; // they leave him from behind
      e.el.style.opacity = (q * (e.lit ? 1 : 0.45 + 0.55 * (d + 1) / 2)).toFixed(2);
      e.el.style.visibility = q > 0.01 ? '' : 'hidden';
    });
  }

  // One stream of pixel blocks along a gentle arc from a to b.
  function emit(ax, ay, bx2, by2, n, front2, dur = 0.7, spread = 1) {
    for (let k = 0; k < n; k++) {
      const mx = (ax + bx2) / 2 + (Math.random() - 0.5) * 60 * spread, my = Math.min(ay, by2) - 30 - Math.random() * 50 * spread;
      bits.push({ ax: ax + (Math.random() - 0.5) * 40, ay: ay + (Math.random() - 0.5) * 20, mx, my, bx: bx2 + (Math.random() - 0.5) * 24, by: by2 + (Math.random() - 0.5) * 24,
        t: -Math.random() * 0.25, dur: dur * (0.8 + Math.random() * 0.4), front: front2, c: Math.random() < 0.3 ? '#bfe9ff' : Math.random() < 0.6 ? '#5fb0ff' : '#2f7bff' });
    }
  }
  const at = (b, u) => { const v = 1 - u; return [v * v * b.ax + 2 * v * u * b.mx + u * u * b.bx, v * v * b.ay + 2 * v * u * b.my + u * u * b.by]; };

  function paint(t, dt) {
    for (const g of [bx, fx]) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S.sw, S.sh); }
    const ox = S.sx, oy = S.sy, snap = (v) => Math.floor(v / BLK) * BLK;
    // The ring itself, drawn in blocks: a dotted orbit, brighter in front, running slowly round.
    const RX = S.w * 0.6, RY = S.w * 0.25, N = 120, glow = litUntil > t ? 1 : 0;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, d = Math.sin(a);
      if (((i + Math.floor(t * 6)) % 4) !== 0) continue;
      const g = d > 0 ? fx : bx;
      g.fillStyle = `rgba(${glow ? '150,210,255' : '90,160,255'},${((0.12 + 0.22 * (d + 1) / 2 + glow * 0.25) * spread).toFixed(3)})`;
      g.fillRect(snap(S.cx + Math.cos(a) * RX - ox), snap(S.cy + d * RY - oy), BLK, BLK);
    }
    // A pad of light under his feet, pulsing while he thinks.
    const pr = S.w * (0.3 + 0.02 * Math.sin(t * 2)), pry = pr * 0.22;
    for (let ring = 0; ring < 3; ring++) {
      const rr = pr * (0.7 + ring * 0.22), ry = pry * (0.7 + ring * 0.22), M = 70;
      for (let i = 0; i < M; i++) {
        const a = (i / M) * Math.PI * 2;
        if (((i + ring * 3 + Math.floor(t * (4 + ring * 2) * (ring % 2 ? -1 : 1))) % 3) === 0) continue;
        bx.fillStyle = `rgba(110,190,255,${(0.1 + 0.1 * (2 - ring) + glow * 0.2).toFixed(3)})`;
        bx.fillRect(snap(S.cx + Math.cos(a) * rr - ox), snap(S.foot + Math.sin(a) * ry - oy), BLK, BLK);
      }
    }
    // The streams.
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t += dt / b.dur;
      if (b.t >= 1) { bits.splice(i, 1); continue; }
      if (b.t < 0) continue;
      const g = b.front ? fx : bx, u = b.t * b.t * (3 - 2 * b.t);
      for (let k = 0; k < 3; k++) {
        const [x, y] = at(b, Math.max(0, u - k * 0.05));
        g.globalAlpha = (1 - k * 0.35) * Math.min(1, (1 - b.t) * 4);
        g.fillStyle = b.c; g.fillRect(snap(x - ox), snap(y - oy), BLK, BLK);
      }
      g.globalAlpha = 1;
    }
  }

  let rested = false;
  function frame() {
    raf = 0; if (!S) return;
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    // Lit cards slow the ring, so the ones in use are easy to read.
    spin += dt * (litUntil > t ? 0.04 : 0.13);
    const want = !home || home() ? 1 : 0, was = spread;
    if (!seen && !want && !reduce && spread === 0 && !bits.length && litUntil <= t) {
      // One last frame (cards hidden, canvases cleared), then rest. Other code still asks for frames
      // while it rests; those draw nothing (they used to clear two full-screen canvases each time).
      if (!rested) { rested = true; place(t); paint(t, dt); }
      last = 0; return;
    }
    rested = false;
    // He pushes them out with his powers on, and lets go once they are all out.
    const pushing = !reduce && want === 1 && spread < 1;
    if (pushing !== pushingWas) { pushingWas = pushing; onPush?.(pushing); }
    if (!reduce) spread = Math.max(0, Math.min(1, spread + (want ? 1 / 1.1 : -1 / 0.55) * dt));
    if (!reduce && want && was < 0.05 && spread >= 0.05) { const o = orbiAt(); for (const e of els) emit(o.x, o.y, o.x + (Math.random() - 0.5) * S.w, o.y + (Math.random() - 0.5) * S.w * 0.5, 3, true, 0.6, 0.4); }
    place(t);
    if (!reduce && t > nextTrickle && litUntil < t && spread >= 1) { // now and then a card feeds him a little
      nextTrickle = t + 2.5 + Math.random() * 2;
      const e = els[Math.floor(Math.random() * els.length)];
      emit(e.x, e.y, S.cx, S.cy - S.w * 0.05, 6, e.d > 0, 0.9, 0.6);
      // The card lights while it sends, and he works the bit through as it reaches him (owner, 2026-12-14).
      e.el.classList.add('lit'); setTimeout(() => { if (!e.lit) e.el.classList.remove('lit'); }, 900);
      setTimeout(() => onFeed?.(), 750);
    }
    if (litUntil > t && !reduce) for (const e of els) if (e.lit && Math.random() < dt * 30) emit(e.x, e.y, S.cx, S.cy - S.w * 0.05, 2, e.d > 0);
    if (litUntil && litUntil <= t) { litUntil = 0; els.forEach((e) => { e.lit = false; e.el.classList.remove('lit'); }); }
    paint(t, dt);
    if (near && !document.hidden && !reduce) draw(); else last = 0;
  }
  function draw() { if (!raf && S) raf = requestAnimationFrame(frame); }

  new IntersectionObserver((es) => { near = es[es.length - 1].isIntersecting; if (near) draw(); }, { rootMargin: '200px' }).observe(section);
  // -2px: a section that only touches the screen's edge (the next one, while you sit on the one above)
  // counts as on screen to the browser; it isn't.
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) draw(); }, { rootMargin: '-2px 0px' }).observe(section);
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(section);
  small.addEventListener?.('change', measure);
  measure();

  return {
    measure,
    // He reaches for what he knows: these cards light up and feed him for a moment.
    think(uses, ms = 1500) {
      if (!S) return;
      const t = performance.now() / 1000; litUntil = t + ms / 1000;
      els.forEach((e, i) => { e.lit = uses.includes(i); e.el.classList.toggle('lit', e.lit); });
      if (!reduce) for (const e of els) if (e.lit) emit(e.x, e.y, S.cx, S.cy - S.w * 0.05, 14, e.d > 0);
      draw();
    },
    // And his answer flows out of him into the chat bubble.
    answer(el) {
      if (!S || reduce || !el) return;
      const r = el.getBoundingClientRect();
      emit(S.cx + S.w * 0.12, S.cy - S.w * 0.1, r.left + scrollX + 12, r.top + scrollY + Math.min(r.height / 2, 40), 46, true, 0.65, 1.4);
      draw();
    },
  };
}
