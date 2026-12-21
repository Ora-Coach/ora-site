/* Ora night skyline: an animated pixel-art background with small easter eggs.
   <script src="/assets/skyline.js" data-mode="home" defer></script>
   data-mode: "home" (everything, text on the left) or "calm" (lower, dimmer, no train; for reading pages).
   data-train="1" adds the train to a calm page. data-still="1" keeps the city from panning as the page scrolls. Respects prefers-reduced-motion (draws one still frame). */
(() => {
  const me = document.currentScript, MODE = (me && me.dataset.mode) || 'calm', CALM = MODE !== 'home', TRAIN_ON = !CALM || (me && me.dataset.train === '1'), STILL = !!(me && me.dataset.still === '1');
  // Home: Orbi stands on a steel pole in the middle of the city (the first screen), lit by his own glow.
  const HERO = !CALM && document.querySelector('#hero [data-slot]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = document.createElement('style');
  st.textContent = `
  #ora-sky{position:fixed;inset:0;z-index:-3;overflow:hidden;background:#03050c;pointer-events:none}
  #ora-sky canvas{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}
  #ora-sky .scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(5,8,15,.72) 0%,rgba(5,8,15,.42) 36%,rgba(5,8,15,0) 62%),linear-gradient(180deg,rgba(5,8,15,.45),rgba(5,8,15,0) 18%)}
  #ora-sky.calm canvas{opacity:.62}
  #ora-sky.calm .scrim{background:linear-gradient(180deg,rgba(5,8,15,.6),rgba(5,8,15,.4) 45%,rgba(5,8,15,.2))}
  @media (max-width:760px){#ora-sky .scrim,#ora-sky.calm .scrim{background:linear-gradient(180deg,rgba(5,8,15,.5),rgba(5,8,15,.5) 30%,rgba(5,8,15,.5))}}`;
  document.head.appendChild(st);
  const art = document.createElement('div'); art.id = 'ora-sky'; art.setAttribute('aria-hidden', 'true'); if (CALM) art.className = 'calm';
  document.body.prepend(art);
  const scrim = () => { const s = document.createElement('div'); s.className = 'scrim'; art.appendChild(s); return s; };
  // The page height is read only when the page changes size, not every frame (a read forces a layout).
  let docH = 0; const docRO = new ResizeObserver(() => { docH = 0; }); docRO.observe(document.documentElement); addEventListener('resize', () => { docH = 0; });
  // scrollY is kept from scroll events: reading it in the draw loop forces a style and layout pass whenever the page changed something that frame.
  let sy = scrollY; addEventListener('scroll', () => { sy = scrollY; }, { passive: true });
  const scrollP = () => { if (STILL) return 0; if (!docH) docH = document.documentElement.scrollHeight; const m = docH - innerHeight; return m > 0 ? Math.min(1, Math.max(0, sy / m)) : 0; };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  function loop(draw, fps = 30) {
    if (reduce) {
      // Still picture: draw it again whenever the city is rebuilt (a rebuild blanks the canvas).
      const again = () => draw(0); let to;
      again(); addEventListener('scroll', again, { passive: true });
      addEventListener('ora-hero-layout', () => requestAnimationFrame(again));
      addEventListener('resize', () => { clearTimeout(to); to = setTimeout(again, 260); });
      return;
    }
    let last = 0;
    const f = t => { requestAnimationFrame(f); if (t - last < 1000 / fps - 2) return; last = t; draw(t / 1000); };
    // The first frame is drawn right away, so the city is there on the page's first paint; a rebuild
    // (which blanks the canvas) is redrawn at once too, so it never flashes.
    paintNow = () => draw(performance.now() / 1000); paintNow();
    requestAnimationFrame(f);
  }
  let paintNow = null;
  // A star's colour strings, made once per brightness step instead of a new string per star per frame.
  const STAR_RGB = ['156,198,255', '240,246,255', '200,225,255'], starMemo = [new Map(), new Map(), new Map()];
  const starRGBA = (c, k, a) => { let v = starMemo[c].get(k); if (v === undefined) { v = `rgba(${STAR_RGB[c]},${a})`; starMemo[c].set(k, v); } return v; };
  function onResize(fn) { let w = innerWidth, h = innerHeight, to; addEventListener('resize', () => { clearTimeout(to); to = setTimeout(() => { if (innerWidth !== w || Math.abs(innerHeight - h) > 140) { w = innerWidth; h = innerHeight; fn(); } }, 200); }); }
  // dithered vertical gradient into ImageData
  function ditherSky(W, H, stops, span = 1) {
    const img = new ImageData(W, H), d = img.data, pal = stops.map(hex), n = pal.length - 1;
    for (let y = 0; y < H; y++) {
      const f = Math.min(1, y / (H * span)) * n, i = Math.min(n - 1, Math.floor(f)), fr = f - i;
      for (let x = 0; x < W; x++) {
        const c = fr * 16 > BAYER[y & 3][x & 3] ? pal[i + 1] : pal[i], k = (y * W + x) * 4;
        d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
      }
    }
    return img;
  }
  // midpoint-displacement ridge, values 0..1

  const ORBI = ['...hhhhh...', '..hh...hh..', '..h.....h..', '..hbbbbbh..', '.bllbbbbbb.', 'bllbbbbbbbs', 'bvvvvvvvvvs', 'bvvevvvevvs', 'bvvevvvevvs', 'bvvvvvvvvvs', '.bbbbbbbbs.', '..sssssss..'];
  const OC = { h: '#1f63d8', b: '#156CF6', l: '#5aa2ff', s: '#0d47b0', v: '#0b1424', e: '#e8f4ff' };
  function drawOrbi(g, x, y, blink, warm) {
    ORBI.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      let c = OC[ch];
      if (ch === 'e' && (blink || (j === 7 && false))) c = OC.v;
      if (warm && (ch === 'b' || ch === 's') && i >= 8) c = '#4f7fe0';
      g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1);
    }));
    if (!blink) { g.fillStyle = 'rgba(120,190,255,.35)'; g.fillRect(x + 3, y + 6, 1, 1); g.fillRect(x + 7, y + 6, 1, 1); }
  }
  const FONT = { P: ['110', '101', '110', '100', '100'], O: ['111', '101', '101', '101', '111'], R: ['110', '101', '110', '101', '101'], A: ['010', '101', '111', '101', '101'] };
  function drawText(g, s, x, y, col) { [...s].forEach((ch, k) => FONT[ch].forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') { g.fillStyle = col; g.fillRect(x + k * 4 + i, y + j, 1, 1); } }))); }
  function pixelCanvas() { const c = document.createElement('canvas'); art.appendChild(c); return c; }
  function shootingStar(g, t, W, H, period, seed, kb) {
    const k = Math.floor(t / period), ph = t / period - k; if (ph > .14) return;
    const r = rng(seed + k), x0 = W * (.15 + r() * .5), y0 = H * (.04 + r() * .18), len = W * .22, u = ph / .14;
    for (let i = 0; i < 9; i++) { const v = u - i * .02; if (v < 0) continue; g.fillStyle = `rgba(220,235,255,${(1 - i / 9) * (1 - u * .6)})`; g.fillRect(Math.round(x0 + v * len), Math.round(y0 + v * len * .35), 1, 1); }
    if (kb && k % 4 === 3) { const hx = Math.round(x0 + u * len) + 1, hy = Math.round(y0 + u * len * .35); g.fillStyle = `rgba(156,198,255,${1 - u * .5})`; g.fillRect(hx - 1, hy - 2, 3, 1); g.fillRect(hx - 1, hy - 1, 1, 1); g.fillRect(hx + 1, hy - 1, 1, 1); g.fillRect(hx - 1, hy, 3, 2); }
  }

  /* ---------- A+ easter eggs ---------- */
  const CAT_WALK = [['.....k', 't...hy', '.bbbb.', '.l..l.'], ['.....k', 't...hy', '.bbbb.', '..ll..']];
  const CAT_SIT = ['k..k.', 'hyyh.', '.bb..', '.bb.t', '.bbt.'];
  function sprite(g, rows, x, y, pal, flip) { rows.forEach((row, j) => [...row].forEach((ch, i) => { const c = pal[ch]; if (!c) return; g.fillStyle = c; g.fillRect(flip ? x + row.length - 1 - i : x + i, y + j, 1, 1); })); }
  function buildEggs(W, H, LW, L, roofX) {
    const r = rng(99), E = {};
    if (TRAIN_ON) {
    E.trackY = Math.round(H * .812);
    const tc = document.createElement('canvas'); tc.width = LW; tc.height = H; const tg = tc.getContext('2d');
    tg.fillStyle = '#050b1f'; for (let x = 6; x < LW; x += 18) tg.fillRect(x, E.trackY + 2, 2, H);
    tg.fillStyle = '#0e1b3d'; tg.fillRect(0, E.trackY, LW, 1); tg.fillStyle = '#070f26'; tg.fillRect(0, E.trackY + 1, LW, 1);
    E.track = tc;
    E.pigeons = [.57, .595, .62, .9].map(u => ({ lx: Math.round(W * u), ph: r() * 6 }));
    }
    // cat on a near roof on the right
    const nb = L[2].blds.filter(b => b.x > W * .68 && b.x + b.w < W * .98 && b.w > 18 && Math.abs(b.x - roofX) > 30);
    const cb = nb.find(b => !b.rail) || nb[0];
    if (cb) E.cat = { a: cb.x + 1, b: cb.x + cb.w - 7, y: cb.rail ? cb.top - 3 : cb.top };
    // window scenes on the mid layer
    const mb = L[1].blds.filter(b => b.x > W * .56 && b.x < W * .96 && b.top < H * .66 && b.w >= 9);
    const clear = (x, y, w, h) => { L[1].wins = L[1].wins.filter(q => q.x < x - 1 || q.x > x + w || q.y < y - 1 || q.y > y + h); };
    if (mb[0]) { E.tv = { x: mb[0].x + 2, y: mb[0].top + 4 }; clear(E.tv.x, E.tv.y, 5, 4); }
    if (mb[2] || mb[1]) { const b = mb[2] || mb[1]; E.lifter = { x: b.x + 2, y: b.top + 4 }; clear(E.lifter.x, E.lifter.y, 5, 4); }
    // crane on the far layer
    const fb = L[0].blds.filter(b => b.x > W * .47 && b.x < W * .56)[0];
    if (fb) { const cx = fb.x + 2, top = fb.top, cg = L[0].cv.getContext('2d'); cg.fillStyle = '#0c1a40'; cg.fillRect(cx, top - 18, 1, 18); for (let y = top - 17; y < top; y += 2) cg.fillRect(cx + 1, y, 1, 1); cg.fillRect(cx - 6, top - 18, 24, 1); cg.fillRect(cx, top - 21, 1, 3); cg.fillRect(cx - 6, top - 17, 3, 2); E.crane = { x: cx, top }; }
    // steam vents on near roofs
    E.vents = L[2].blds.filter(b => b.x > W * .55 && b.w > 16).slice(0, 2).map(b => { const x = b.x + b.w - 5; L[2].cv.getContext('2d').fillStyle = '#0b1633'; L[2].cv.getContext('2d').fillRect(x, b.top - 2, 2, 2); return { x, y: b.top - 3 }; });
    return E;
  }
  const TRAIN = { per: 32, dur: 11, cars: 4 };
  function trainFront(c, W) { const len = TRAIN.cars * 17; const u = c / TRAIN.dur; return u < 1 ? W + 4 - u * (W + len + 12) : null; }

  /* =================== A · Pixel Skyline =================== */
  function optionA(EGG) {
    art.style.background = '#03050c';
    const c = pixelCanvas(); const g = c.getContext('2d'); scrim();
    let S;
    // Orbi's spot on the first screen: his blue glow behind the city, the light on the buildings facing him,
    // and the steel pole he sits on. All drawn at the skyline's pixel size; the loop fades the light and
    // slides the pole down as you leave the first screen.
    function heroArt(P, W, H, L, old) {
      const se = HERO, hero = document.getElementById('hero'), hb = hero.getBoundingClientRect(), sw = se.offsetWidth, sh = se.offsetHeight;
      const oL = (hb.left + se.offsetLeft + sw * .23) / P, oR = (hb.left + se.offsetLeft + sw * .77) / P, foot = Math.round((hb.top + scrollY + se.offsetTop + sh * .826) / P), ocx = (oL + oR) / 2, ow = oR - oL;
      const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
      const glw = mk(W, H), gw = glw.getContext('2d'), gy = foot - ow * .45, GR = Math.min(H * .55, W * .7); gw.fillStyle = 'rgba(61,139,255,.3)';
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = 1 - Math.hypot(x - ocx, (y - gy) * 1.1) / GR; if (k > 0 && BAYER[y & 3][x & 3] < k * 14) gw.fillRect(x, y, 1, 1); }
      const lit = mk(W, H), lg = lit.getContext('2d');
      for (const li of [1, 2]) for (const b of L[li].blds) { const cx = b.x + b.w / 2, d = Math.abs(cx - ocx); if (d < ow * .45 || d > W * .42) continue; const k = 1 - d / (W * .42), ex = cx < ocx ? b.x + b.w - 1 : b.x;
        lg.globalAlpha = Math.min(1, k * k * (li === 2 ? 1.3 : .9)); lg.fillStyle = li === 2 ? '#2f6fe0' : '#2557b8'; lg.fillRect(ex, b.top, 1, H - b.top); lg.fillStyle = '#4f8fff'; lg.fillRect(b.x, b.top, b.w, 1); }
      lg.globalAlpha = 1;
      const pw = Math.max(20, Math.round(ow * .8)), cw = pw + 8, PH = Math.max(8, H - foot + 6), pole = mk(cw, PH + 3), pg = pole.getContext('2d'), x0 = 4, top = 6, px = (x, y, c) => { pg.fillStyle = c; pg.fillRect(x, y, 1, 1); };
      for (let y = top; y < PH + 3; y++) for (let x = 0; x < pw; x++) {
        const u = x / (pw - 1), ring = (y - top) % 14;
        let c = u < .1 || u > .9 ? '#050b20' : u > .62 ? '#091535' : u >= .22 && u < .32 ? '#24478f' : '#0e1d4a';
        if (ring === 0) c = u < .1 || u > .9 ? '#0b1633' : '#1d3a80'; else if (ring === 1) c = '#040918';
        px(x0 + x, y, c);
      }
      pg.globalAlpha = .35; for (let y = top; y < top + 10; y++) for (let x = 0; x < pw; x++) if (BAYER[y & 3][x & 3] < (1 - (y - top) / 10) * 9) px(x0 + x, y, '#3d7be8'); pg.globalAlpha = 1;
      pg.fillStyle = '#0a1636'; pg.fillRect(0, 3, cw, 3); pg.fillStyle = '#132a63'; pg.fillRect(0, 3, cw, 1); pg.fillStyle = '#040918'; pg.fillRect(x0, top, pw, 1);
      for (let x = 0; x < cw; x++) { const k = 1 - Math.abs(x - cw / 2) / (cw * .55); if (k > 0) for (let y = 3; y < 6; y++) if (BAYER[y & 3][x & 3] < k * 17) px(x, y, y === 3 ? '#8fc0ff' : '#2a5fd0'); }
      return { glw, lit, pole, cw, ocx, foot, PH, drop: old && old.hero ? old.hero.drop : 0 };
    }
    function build() {
      const P = innerWidth < 760 ? 3 : 4, W = Math.ceil(innerWidth / P), H = Math.ceil(innerHeight / P), LW = Math.ceil(W * 1.45), r = rng(7), lo = f => CALM ? f + (1 - f) * .3 : f;
      c.width = W; c.height = H; g.imageSmoothingEnabled = false;
      const sky = document.createElement('canvas'); sky.width = W; sky.height = H;
      sky.getContext('2d').putImageData(ditherSky(W, H, ['#03050c', '#050a1a', '#081230', '#0b1a45', '#10255c', '#18337a', '#22468f'], .82), 0, 0);
      // moon
      const sg = sky.getContext('2d'), mx = Math.round(W * (HERO ? (innerWidth < 760 ? -9 : .915) : innerWidth < 760 ? .7 : .8)), my = Math.round(H * (HERO ? (innerWidth < 760 ? -9 : .335) : innerWidth < 760 ? .12 : .17)), mr = Math.max(5, Math.round(H * .055));
      for (let y = -mr * 3; y <= mr * 3; y++) for (let x = -mr * 3; x <= mr * 3; x++) {
        const d = Math.hypot(x, y);
        if (d <= mr) { const sh = Math.hypot(x - mr * .45, y - mr * .35) > mr * 1.05; sg.fillStyle = d > mr - 1 ? '#c7d6f5' : sh ? '#e6eeff' : '#b4c6ea'; sg.fillRect(mx + x, my + y, 1, 1); }
        else if (d < mr * 2.4) { const k = 1 - (d - mr) / (mr * 1.4); if (BAYER[(my + y) & 3][(mx + x) & 3] < k * k * 9) { sg.fillStyle = 'rgba(130,170,255,.22)'; sg.fillRect(mx + x, my + y, 1, 1); } }
      }
      [[-.35, -.25, .2], [.1, .3, .14], [-.15, .45, .1], [.3, -.4, .1]].forEach(([u, v, s]) => { sg.fillStyle = '#c3d1ee'; const cr = Math.max(1, Math.round(mr * s)), cx = mx + Math.round(u * mr), cy = my + Math.round(v * mr); for (let j = -cr; j <= cr; j++) for (let i = -cr; i <= cr; i++) if (i * i + j * j <= cr * cr) sg.fillRect(cx + i, cy + j, 1, 1); });
      const stars = Array.from({ length: Math.round(W * H / 260) }, () => ({ x: Math.floor(r() * W), y: Math.floor(r() * H * .62), b: .35 + r() * .65, ph: r() * 6.28, sp: .6 + r() * 2.2, big: r() < .05, blue: r() < .4 }));
      // clouds
      const clouds = Array.from({ length: 6 }, (_, i) => {
        const w = Math.round(W * (.12 + r() * .16)), h = Math.round(w * .32), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const cg = cv.getContext('2d'), blobs = Array.from({ length: 5 }, (_, k) => ({ x: w * (.15 + k * .17 + r() * .05), y: h * (.55 + r() * .15), r: h * (.3 + r() * .3) }));
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const inside = blobs.some(b => Math.hypot(x - b.x, (y - b.y) * 1.4) < b.r) && y < h * .9;
          if (!inside) continue;
          const up = !blobs.some(b => Math.hypot(x - b.x, (y - 2 - b.y) * 1.4) < b.r);
          cg.fillStyle = up ? '#2a4688' : '#13265a'; cg.fillRect(x, y, 1, 1);
        }
        return { cv, x: r() * W * 1.3, y: Math.round(H * lo(.3 + r() * .14)), sp: 1 + r() * 2.5, a: .55 + r() * .3 };
      });
      // skyline layers
      function layer(k) {
        const cv = document.createElement('canvas'); cv.width = LW; cv.height = H; const lg = cv.getContext('2d'), wins = [], lights = [], blds = [];
        const spec = [
          { top: [.36, .6], w: [5, 12], col: '#0a1638', edge: '#0f1f4a', win: .1, wc: ['#1a326d'] },
          { top: [.5, .72], w: [8, 18], col: '#060d26', edge: '#0d1a40', win: .24, wc: ['#2b5fb8', '#2b5fb8', '#3d8bff', '#9cc6ff', '#ffd45c'] },
          { top: [.82, .9], w: [16, 32], col: '#02050d', edge: '#0b1633', win: 0, wc: [] }][k];
        let x = -2;
        while (x < LW) {
          const w = Math.round(spec.w[0] + r() * (spec.w[1] - spec.w[0])), top = Math.round(H * lo(spec.top[0] + r() * (spec.top[1] - spec.top[0])));
          lg.fillStyle = spec.col; lg.fillRect(x, top, w, H - top);
          lg.fillStyle = spec.edge; lg.fillRect(x + w - 1, top, 1, H - top); lg.fillRect(x, top, w, 1);
          if (k < 2 && r() < .35) { const ax = x + Math.floor(w * .3 + r() * w * .4), ah = 3 + Math.floor(r() * 7); lg.fillStyle = spec.col; lg.fillRect(ax, top - ah, 1, ah); if (k === 1) lights.push({ x: ax, y: top - ah - 1, ph: r() * 3 }); }
          if (k === 1 && r() < .2 && w > 10) { const tx = x + 2; lg.fillStyle = '#0a1430'; lg.fillRect(tx, top - 6, 5, 4); lg.fillRect(tx, top - 2, 1, 2); lg.fillRect(tx + 4, top - 2, 1, 2); lg.fillRect(tx + 1, top - 7, 3, 1); }
          const rail = k === 2 && r() < .5; blds.push({ x, w, top, rail }); if (rail) { lg.fillStyle = '#0b1633'; for (let i = x + 1; i < x + w - 1; i += 3) lg.fillRect(i, top - 2, 1, 2); lg.fillRect(x + 1, top - 3, w - 2, 1); }
          if (spec.win) for (let wy = top + 3; wy < H - 2; wy += 3) for (let wx = x + 2; wx < x + w - 2; wx += 3) {
            if (r() < spec.win) { const wc = spec.wc[Math.floor(r() * spec.wc.length)]; if (k === 1) wins.push({ x: wx, y: wy, c: wc, on: true }); else { lg.fillStyle = wc; lg.fillRect(wx, wy, 1, 1); } }
          }
          x += w + (k === 2 ? Math.floor(r() * 6) : r() < .3 ? 1 : 0);
        }
        return { cv, wins, lights, blds };
      }
      const L = [layer(0), layer(1), layer(2)];
      // hero rooftop for Orbi on the near layer + neon ORA sign on the mid layer
      const roofX = Math.round(W * (HERO ? (innerWidth < 760 ? .05 : .15) : innerWidth < 760 ? .62 : .5)), roofTop = Math.round(H * lo(.84));
      const ng = L[2].cv.getContext('2d'); ng.fillStyle = '#02050d'; ng.fillRect(roofX - 14, roofTop, 44, H - roofTop); ng.fillStyle = '#0b1633'; ng.fillRect(roofX - 14, roofTop, 44, 1);
      const signX = Math.round(W * .9), signY = Math.round(H * (HERO ? .47 : lo(.5)));
      const mg = L[1].cv.getContext('2d'); mg.fillStyle = '#060d26'; mg.fillRect(signX - 3, signY + 4, 20, H); mg.fillStyle = '#0d1a40'; mg.fillRect(signX - 3, signY + 4, 20, 1);
      mg.fillStyle = '#0a1430'; mg.fillRect(signX + 1, signY + 6, 1, 3); mg.fillRect(signX + 11, signY + 6, 1, 3);
      S = { P, W, H, LW, sky, stars, clouds, L, roofX, roofTop, signX, signY, hero: HERO ? heroArt(P, W, H, L, S) : null };
      if (EGG) S.E = buildEggs(W, H, LW, L, roofX);
    }
    const rebuild = () => { build(); if (paintNow) paintNow(); };
    build(); onResize(rebuild); if (HERO) addEventListener('ora-hero-layout', rebuild);
    if (EGG) addEventListener('click', e => {
      if (!S.orbi || e.target.closest('a,button,input,textarea,select,label,summary,[role=button],.phone,.board,.badge,.card')) return;
      const bx = e.clientX * S.W / innerWidth, by = e.clientY * S.H / innerHeight, o = S.orbi;
      if (bx >= o.x && bx <= o.x + o.w && by >= o.y && by <= o.y + o.h) S.hop = S.t;
    });
    loop(t => {
      const { W, H, LW, sky, stars, clouds, L, roofX, roofTop, signX, signY } = S, p = scrollP(), pan = LW - W;
      g.drawImage(sky, 0, 0);
      for (const s of stars) {
        const tw = .5 + .5 * Math.sin(t * s.sp + s.ph), k = Math.round(s.b * (.35 + .65 * tw) * 3), a = k / 3; if (a <= 0) continue;
        g.fillStyle = starRGBA(s.blue ? 0 : 1, k, a); g.fillRect(s.x, s.y, 1, 1);
        if (s.big && tw > .6) { g.fillStyle = starRGBA(2, k, a * .5); g.fillRect(s.x - 1, s.y, 1, 1); g.fillRect(s.x + 1, s.y, 1, 1); g.fillRect(s.x, s.y - 1, 1, 1); g.fillRect(s.x, s.y + 1, 1, 1); }
      }
      shootingStar(g, t, W, H, 7.5, 11, !!S.E);
      if (S.E) eggSky(g, t, W, H);
      for (const cl of clouds) { const x = Math.round(((cl.x - t * cl.sp) % (W * 1.4) + W * 1.4) % (W * 1.4) - cl.cv.width); g.globalAlpha = cl.a; g.drawImage(cl.cv, x, cl.y); g.globalAlpha = 1; }
      const off = [Math.round(p * pan * .3), Math.round(p * pan * .6), Math.round(p * pan)], O = S.hero, HK = O ? Math.max(0, 1 - sy / (innerHeight * .85)) : 0;
      if (HK > 0) { g.globalAlpha = HK; g.drawImage(O.glw, 0, 0); g.globalAlpha = 1; }
      if (O) { const k = Math.min(1, sy / (innerHeight * .55)), want = k * k * (O.PH + 10); O.drop += (want - O.drop) * (reduce ? 1 : .22); if (Math.abs(want - O.drop) < .3) O.drop = want; }
      g.drawImage(L[0].cv, -off[0], 0);
      g.drawImage(L[1].cv, -off[1], 0);
      if (S.E) eggCrane(g, t, S.E, off[0]);
      const fr = Math.floor(t * 8);
      for (const w of L[1].wins) {
        if (((w.x * 7 + w.y * 13 + Math.floor(t / 3)) % 97) === 0) continue; // a few lights switch off for a while
        const x = w.x - off[1]; if (x < 0 || x >= W) continue; g.fillStyle = w.c; g.fillRect(x, w.y, 1, 1);
      }
      for (const l of L[1].lights) { const x = l.x - off[1]; if (x < 0 || x >= W) continue; if ((t + l.ph) % 2 < .45) { g.fillStyle = '#ff5a6a'; g.fillRect(x, l.y, 1, 1); g.fillStyle = 'rgba(255,90,106,.3)'; g.fillRect(x - 1, l.y, 3, 1); g.fillRect(x, l.y - 1, 1, 3); } }
      // neon ORA sign (flickers now and then)
      const sx = signX - off[1], flick = (t % 9 > 8.6 && fr % 2) || (t % 13 > 12.8);
      if (!flick) { g.fillStyle = 'rgba(61,139,255,.25)'; g.fillRect(sx - 1, signY - 1, 14, 7); drawText(g, 'ORA', sx + 1, signY, '#8fc0ff'); }
      else drawText(g, 'ORA', sx + 1, signY, '#1a2c55');
      if (S.E) eggMid(g, t, W, S.E, off[1], Math.round(p * pan * .8));
      g.drawImage(L[2].cv, -off[2], 0);
      if (HK > 0) { g.globalAlpha = HK; g.drawImage(O.lit, -off[2], 0); g.globalAlpha = 1; }
      if (O && O.drop < O.PH + 8) g.drawImage(O.pole, Math.round(O.ocx - O.cw / 2), O.foot - 3 + Math.round(O.drop));
      if (S.E) eggNear(g, t, S.E, off[2]);
      // Orbi pressing a tiny barbell on his rooftop
      S.t = t; const hu = S.hop != null ? (t - S.hop) / .7 : 9, hop = hu >= 0 && hu < 1 ? Math.round(Math.sin(Math.PI * hu) * 7) : 0;
      const ox = roofX - off[2] + 6, oy = roofTop - 12 - hop, ph = (t % 1.6) / 1.6, lift = Math.round((ph < .5 ? ph * 2 : 2 - ph * 2) * 3);
      if (ox > -20 && ox < W + 20) {
        const blink = (t % 4.2) < .14;
        drawOrbi(g, ox, oy, blink);
        const by = oy - 3 - lift;
        g.fillStyle = '#5aa2ff'; g.fillRect(ox - 1, by + 1, 1, oy + 5 - by - 1); g.fillRect(ox + 11, by + 1, 1, oy + 5 - by - 1);
        g.fillStyle = '#c9d6ea'; g.fillRect(ox - 4, by, 19, 1);
        g.fillStyle = '#3d4f72'; g.fillRect(ox - 4, by - 2, 2, 5); g.fillRect(ox + 13, by - 2, 2, 5);
        if (lift === 3) { g.fillStyle = 'rgba(255,212,92,.9)'; g.fillRect(ox + 5, by - 3, 1, 1); }
        S.orbi = { x: ox - 5, y: oy - 8, w: 21, h: 22 };
        if (S.E) {
          const rep = Math.floor(t / 1.6);
          if (rep % 9 === 8) { // PR! a tiny firework above his roof
            const cx = ox + 5, cy = oy - 16;
            for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, d = ph * 8; g.fillStyle = i % 2 ? `rgba(255,212,92,${1 - ph})` : `rgba(156,198,255,${1 - ph})`; g.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * .8), 1, 1); }
            drawText(g, 'PR', ox + 2, oy - 26 - Math.round(ph * 3), `rgba(255,212,92,${1 - ph * .6})`);
          }
          if (hop) for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(255,236,160,${1 - hu})`; g.fillRect(ox + 5 + Math.round(Math.cos(i * 1.57 + t * 6) * (6 + hu * 4)), oy + 4 + Math.round(Math.sin(i * 1.57 + t * 6) * (5 + hu * 3)), 1, 1); }
        }
      }
    });
  }

  function eggSky(g, t, W, H) { // a plane blinking across now and then
    const per = 70, dur = 30, c = t % per; if (c > dur) return;
    const u = c / dur, x = Math.round(W + 4 - u * (W + 8)), y = Math.round(H * (.09 + u * .04));
    if (Math.floor(t * 1.4) % 2 === 0) { g.fillStyle = '#ff5a6a'; g.fillRect(x, y, 1, 1); }
    if ((t % 1.3) < .12) { g.fillStyle = '#ffffff'; g.fillRect(x + 2, y, 1, 1); }
    g.fillStyle = 'rgba(200,220,255,.35)'; g.fillRect(x + 1, y, 1, 1);
  }
  function eggCrane(g, t, E, off) {
    if (!E.crane) return; const x = E.crane.x - off, top = E.crane.top, len = 4 + Math.round(3 * (.5 + .5 * Math.sin(t * .25)));
    g.fillStyle = '#0c1a40'; g.fillRect(x + 14, top - 17, 1, len); g.fillStyle = '#1e3570'; g.fillRect(x + 13, top - 17 + len, 3, 1);
    if ((t % 2.2) < .5) { g.fillStyle = '#ff5a6a'; g.fillRect(x + 17, top - 19, 1, 1); g.fillRect(x, top - 22, 1, 1); }
  }
  function eggMid(g, t, W, E, off1, offT) {
    if (E.tv) { // someone watching TV
      const x = E.tv.x - off1, y = E.tv.y, k = Math.floor(t * 2.5), cols = ['#3d8bff', '#9cc6ff', '#5a7bd6', '#2b5fb8', '#7fd1ff'];
      g.fillStyle = cols[(k * 7 + (k >> 2)) % cols.length]; g.fillRect(x, y, 5, 4); g.fillStyle = '#0a1430'; g.fillRect(x + 1, y + 2, 1, 1); g.fillRect(x + 1, y + 3, 3, 1);
    }
    if (E.lifter) { // someone doing curls by the window
      const x = E.lifter.x - off1, y = E.lifter.y, up = Math.floor(t / .8) % 2;
      g.fillStyle = '#e8bf62'; g.fillRect(x, y, 5, 4); g.fillStyle = '#4a3410';
      g.fillRect(x + 2, y, 1, 3); g.fillRect(x + 1, y + 3, 1, 1); g.fillRect(x + 3, y + 3, 1, 1);
      g.fillRect(x + 1, y + (up ? 0 : 1), 1, 1); g.fillRect(x + 3, y + (up ? 0 : 1), 1, 1);
    }
    if (!E.track) return;
    g.drawImage(E.track, -offT, 0);
    const c = t % TRAIN.per, fx = trainFront(c, W), ty = E.trackY - 6;
    // pigeons on the rail scatter when the train comes, then glide back
    for (const pg of E.pigeons) {
      const sx = pg.lx - offT; if (sx < -40 || sx > W + 40) continue;
      const uf = (W + 4 - (sx + 22)) / (W + TRAIN.cars * 17 + 12), tf = Math.max(0, uf) * TRAIN.dur, y0 = E.trackY - 2;
      let x, y, fly = false;
      if (c < tf) { x = sx; y = y0; }
      else if (c < tf + 2.5) { const f = c - tf; x = sx - f * 22 - pg.ph * 2; y = y0 - f * f * 6 - f * 6; fly = true; }
      else if (c > TRAIN.per - 4) { const f = (TRAIN.per - c) / 4; x = sx + f * 40; y = y0 - f * 22; fly = f > .05; }
      else continue;
      x = Math.round(x); y = Math.round(y);
      g.fillStyle = '#6b7ca3'; g.fillRect(x, y, 2, 1); g.fillStyle = '#8796bb';
      if (fly) { const wu = Math.floor(t * 10 + pg.ph) % 2; g.fillRect(x - 1, y + (wu ? -1 : 1), 1, 1); g.fillRect(x + 2, y + (wu ? -1 : 1), 1, 1); g.fillRect(x - 1, y, 1, 1); }
      else { const peck = Math.sin(t * 2.2 + pg.ph * 3) > .8; g.fillRect(x - 1, y - 1 + (peck ? 1 : 0), 1, 1); g.fillStyle = '#4c5a7c'; g.fillRect(x + 2, y, 1, 1); }
    }
    if (fx != null) { // the elevated train
      for (let i = 0; i < TRAIN.cars; i++) {
        const x = Math.round(fx + i * 17);
        g.fillStyle = '#13275a'; g.fillRect(x, ty, 16, 5); g.fillStyle = '#24407e'; g.fillRect(x, ty, 16, 1);
        for (let j = 2; j < 14; j += 3) { g.fillStyle = (i * 5 + j) % 7 === 0 ? '#9cc6ff' : '#ffd98a'; g.fillRect(x + j, ty + 2, 2, 1); }
        g.fillStyle = '#050a18'; g.fillRect(x + 2, ty + 5, 2, 1); g.fillRect(x + 12, ty + 5, 2, 1);
      }
      const hx = Math.round(fx); g.fillStyle = '#13275a'; g.fillRect(hx - 1, ty + 1, 1, 4); g.fillStyle = '#fff3c0'; g.fillRect(hx - 1, ty + 3, 1, 1);
      for (let d = 2; d < 16; d++) for (let v = -Math.floor(d / 5); v <= Math.floor(d / 5); v++) if (BAYER[(ty + 3 + v) & 3][(hx - d) & 3] < 8 - d / 2) { g.fillStyle = 'rgba(255,240,190,.28)'; g.fillRect(hx - d, ty + 3 + v, 1, 1); }
    }
  }
  function eggNear(g, t, E, off2) {
    for (const v of E.vents) for (let i = 0; i < 4; i++) { const f = ((t / 4) + i / 4) % 1, x = Math.round(v.x - off2 + Math.sin(t * .8 + i * 2) * f * 3), y = Math.round(v.y - f * 10); g.fillStyle = `rgba(110,135,190,${.32 * (1 - f)})`; g.fillRect(x, y, f > .5 ? 2 : 1, 1); }
    if (E.cat) { // rooftop cat: walk, sit, walk back, sit
      const CC = '#3a5288', cyc = 30, c = t % cyc, pal = { k: CC, h: CC, b: CC, l: CC, t: CC, y: (t % 5) < .15 ? CC : '#ffd45c' };
      const walk = (u, dir) => { const x = Math.round(E.cat.a + (E.cat.b - E.cat.a) * (dir > 0 ? u : 1 - u)) - off2; sprite(g, CAT_WALK[Math.floor(t * 3) % 2], x, E.cat.y - 4, pal, dir < 0); };
      const sit = x => { const rows = CAT_SIT.slice(); if (Math.floor(t * 1.5) % 3 === 0) { rows[3] = '.bb.t'; rows[4] = '.bb..'; } else { rows[3] = '.bb..'; rows[4] = '.bbtt'; } sprite(g, rows, Math.round(x) - off2, E.cat.y - 5, pal); };
      if (c < 10) walk(c / 10, 1); else if (c < 15) sit(E.cat.b); else if (c < 25) walk((c - 15) / 10, -1); else sit(E.cat.a);
    }
  }

  optionA(true);
  dispatchEvent(new Event('ora-sky'));
})();
