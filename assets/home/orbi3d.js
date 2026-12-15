// 3D Orbi for the web, built from docs/product/ORBI_MASCOT_GUIDE.md:
// a glossy brand-blue ball (very slightly wider than tall), a dark visor with
// two white eyes painted on its front, and a rigid kettlebell handle. Light
// is fixed at the upper left; the visor slides round the ball as he turns.
// Interactions: follows the cursor, blinks, drag to spin, click to hop (the
// app's launch hop: crouch, jump with one full turn, jelly landing).
import * as THREE from 'three';

// Logo palette (ORBI_MASCOT_GUIDE): body #156CF6, handle #1E78FA.
const BODY = [16, 118, 246], HANDLE = 0x1e78fa, BEZEL = 0x2b58b8;
// Guide measurements, in units of the ball's horizontal radius (153 px @3x).
const RY = 137 / 153; // ball vertical radius
// Front view, in R units (R = the ball's horizontal radius), measured on the
// 3x logo art: a stadium visor with fully round ends, and tall oval eyes.
const VISOR_A = 0.75, VISOR_B = 0.385, VISOR_C = -0.03;
const EYE_X = 0.355, EYE_Y = -0.055, EYE_W = 0.108, EYE_H = 0.2;

/** Signed distance (R units) to the visor stadium in the front view. */
function visorDistance(X, Y) {
  const dx = Math.max(Math.abs(X) - (VISOR_A - VISOR_B), 0);
  const dy = Y - VISOR_C;
  return Math.sqrt(dx * dx + dy * dy) - VISOR_B;
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The bell's paint: the logo's mid blue, a touch darker underneath. */
function bodyMap() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H);
  for (let py = 0; py < H; py++) {
    const y = Math.cos(((py + 0.5) / H) * Math.PI);
    const ao = 1 - 0.1 * smooth(-0.35, -1, y);
    for (let px = 0; px < W; px++) {
      const i = (py * W + px) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 * ao; img.data[i + 3] = 255; // tinted by the material's colour, so he can turn gold
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Orbi's face screen, drawn in front-view coordinates (R units): deep navy
 *  glass with a fine pixel grid and scanlines, and two eyes made of light. */
const SCREEN = { x0: -VISOR_A, x1: VISOR_A, y0: VISOR_C - VISOR_B, y1: VISOR_C + VISOR_B };
function makeScreen() {
  const W = 1024, H = Math.round(W * (SCREEN.y1 - SCREEN.y0) / (SCREEN.x1 - SCREEN.x0));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const px = (X) => (X - SCREEN.x0) / (SCREEN.x1 - SCREEN.x0) * W;
  const py = (Y) => (SCREEN.y1 - Y) / (SCREEN.y1 - SCREEN.y0) * H;
  const unit = W / (SCREEN.x1 - SCREEN.x0);
  const stadium = (ctx) => { const r = H / 2; ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(W - r, 0); ctx.arc(W - r, r, r, -Math.PI / 2, Math.PI / 2); ctx.lineTo(r, H); ctx.arc(r, r, r, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); };
  // Static layer: glass, vignette, pixel grid, scanlines.
  const base = document.createElement('canvas'); base.width = W; base.height = H;
  const b = base.getContext('2d');
  const bg = b.createRadialGradient(W / 2, H * 0.62, H * 0.1, W / 2, H / 2, W * 0.55);
  bg.addColorStop(0, '#0d2257'); bg.addColorStop(0.55, '#071640'); bg.addColorStop(1, '#030a1f');
  b.fillStyle = bg; b.fillRect(0, 0, W, H);
  b.fillStyle = 'rgba(120,170,255,0.07)';
  for (let x = 0; x < W; x += 6) b.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += 6) b.fillRect(0, y, W, 1);
  b.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < H; y += 3) b.fillRect(0, y, W, 1);
  // Alpha: the stadium shape, softly antialiased.
  const mask = document.createElement('canvas'); mask.width = W; mask.height = H;
  const m = mask.getContext('2d'); m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.fillStyle = '#fff'; stadium(m); m.fill();
  // fx: { k: 0..1, mode: 'think' | 'psy', t: seconds }. Thinking, data runs across the glass, a scan
  // line sweeps it and rings spin round each eye; in psy mode (the first screen) the eyes burn
  // brighter and send waves out (owner, 2026-12-14).
  let happy = 0; // 0..1: his eyes curve up into ^ ^ (owner, 2026-12-14)
  function draw(open, fx, hk) {
    if (hk !== undefined) happy = hk;
    const k = fx ? fx.k : 0, t = fx ? fx.t : 0, think = fx && fx.mode === 'think', wave = fx && !think ? Math.max(k, fx.ripple || 0) : 0;
    // Gold (Rewards): his eyes burn gold too (owner, 2026-12-14), blending in with the power.
    const gk = fx && fx.mode === 'gold' ? Math.min(1, k * 1.6) : 0, mixC = (a, b) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * gk).toString(16).padStart(2, '0')).join(''); };
    g.clearRect(0, 0, W, H);
    g.drawImage(base, 0, 0);
    if (k > 0.01 && think) {
      g.save(); stadium(g); g.clip();
      // Rows of data streaming sideways, in pixel dashes.
      for (let row = 0, y = 10; y < H - 6; row++, y += 14) {
        const sp = 140 + ((row * 37) % 5) * 70, dir = row % 2 ? 1 : -1;
        for (let j = 0; j < 9; j++) {
          const len = 18 + ((row * 13 + j * 29) % 7) * 14, x = ((j * 157 + row * 61 + dir * t * sp) % (W + 200) + W + 200) % (W + 200) - 100;
          g.fillStyle = `rgba(${(row + j) % 4 ? '80,160,255' : '190,230,255'},${(0.28 * k).toFixed(3)})`;
          for (let q = 0; q < len; q += 8) g.fillRect(Math.round((x + q) / 6) * 6, y, 5, 5);
        }
      }
      // A bright scan line sweeping up and down.
      const sy = (0.5 + 0.5 * Math.sin(t * 3.1)) * H, sg = g.createLinearGradient(0, sy - 30, 0, sy + 30);
      sg.addColorStop(0, 'rgba(120,200,255,0)'); sg.addColorStop(0.5, `rgba(170,225,255,${(0.45 * k).toFixed(3)})`); sg.addColorStop(1, 'rgba(120,200,255,0)');
      g.fillStyle = sg; g.fillRect(0, sy - 30, W, 60);
      g.restore();
    }
    for (const side of [-1, 1]) {
      const cx = px(side * EYE_X), cy = py(EYE_Y), rx = EYE_W * unit * (think ? 1 - 0.25 * k : 1 + 0.06 * k), ry = Math.max(2, EYE_H * unit * open * (think ? 1 - 0.3 * k : 1 + 0.06 * k));
      if (k > 0.01 || wave > 0.01) {
        g.save(); g.lineCap = 'round';
        if (think) {
          // Two arcs spinning round the eye, opposite ways: working.
          g.shadowColor = '#4aa8ff'; g.shadowBlur = 24;
          for (const [r, w, sp, len, col] of [[1.55, 12, 5.2, 1.7, '#bfe6ff'], [1.95, 7, -3.4, 2.6, '#5fb0ff']]) {
            g.strokeStyle = col; g.globalAlpha = k; g.lineWidth = w;
            for (const off of [0, Math.PI]) { g.beginPath(); g.ellipse(cx, cy, rx * r, EYE_H * unit * 0.72 * r, 0, t * sp + off, t * sp + off + len / 2); g.stroke(); }
          }
        } else {
          // Waves of light leaving the eyes.
          g.shadowColor = mixC('#5fb0ff', '#ffaa1a'); g.shadowBlur = 20;
          for (let n = 0; n < 3; n++) {
            const ph = (t * 0.6 + n / 3) % 1;
            g.strokeStyle = mixC('#9fd6ff', '#ffd66e'); g.globalAlpha = wave * (1 - ph) * 0.7; g.lineWidth = 8 * (1 - ph) + 2;
            g.beginPath(); g.ellipse(cx, cy, rx * (1.2 + ph * 1.4), ry * (1.1 + ph * 0.9), 0, 0, Math.PI * 2); g.stroke();
          }
        }
        g.restore();
      }
      if (happy > 0.02) {
        // Happy: the eye folds up into a glowing arc, like a smile.
        const hw = EYE_W * unit * 1.05, hh = EYE_H * unit * 0.55, lw = Math.max(6, EYE_W * unit * 0.42);
        // ...and a pink blush on his cheeks (owner, 2026-12-14).
        { const bx = cx + side * EYE_W * unit * 0.55, by = cy + EYE_H * unit * 0.6, br = EYE_W * unit * 1.25, bg2 = g.createRadialGradient(bx, by, 0, bx, by, br);
          bg2.addColorStop(0, `rgba(255,125,185,${(0.95 * happy).toFixed(3)})`); bg2.addColorStop(0.55, `rgba(255,105,175,${(0.5 * happy).toFixed(3)})`); bg2.addColorStop(1, 'rgba(255,100,170,0)');
          g.save(); g.fillStyle = bg2; g.beginPath(); g.ellipse(bx, by, br, br * 0.55, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
        g.save(); g.globalAlpha = happy; g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = '#eaf6ff';
        for (const [blur, color] of [[70, '#2f86ff'], [34, '#6fb6ff'], [12, '#cfe8ff']]) { g.shadowColor = color; g.shadowBlur = blur; g.beginPath(); g.ellipse(cx, cy + hh * 0.6, hw, hh, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        g.restore();
        if (happy > 0.98) continue;
      }
      g.save(); g.globalAlpha = 1 - happy;
      // Light, not paint: a wide soft bloom, then the bright core.
      g.fillStyle = mixC('#eaf6ff', '#fff4d6');
      for (const [blur, color, gc] of (k > 0.01 && !think ? [[110, '#2f86ff', '#ff9a0a'], [60, '#6fb6ff', '#ffc23c'], [22, '#dff1ff', '#fff0c0']] : [[70, '#2f86ff', '#ff9a0a'], [34, '#6fb6ff', '#ffc23c'], [12, '#cfe8ff', '#ffeab0']])) {
        g.shadowColor = mixC(color, gc); g.shadowBlur = blur;
        g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
      }
      const core = g.createRadialGradient(cx - rx * 0.2, cy - ry * 0.25, 1, cx, cy, Math.max(rx, ry));
      core.addColorStop(0, mixC('#ffffff', '#fffbe8')); core.addColorStop(0.7, mixC('#f1f8ff', '#ffe7a0')); core.addColorStop(1, mixC('#bfe0ff', '#ffc84a'));
      g.shadowBlur = 0; g.fillStyle = core;
      g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // The pixel grid shows through the lit eyes, like a real display.
    g.save(); stadium(g); g.clip();
    g.fillStyle = 'rgba(10,40,110,0.22)';
    for (let x = 0; x < W; x += 6) g.fillRect(x, 0, 1, H);
    for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 1);
    g.restore();
    tex.needsUpdate = true;
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const alpha = new THREE.CanvasTexture(mask);
  draw(1);
  return { tex, alpha, draw };
}

/** A grid in front-view space projected onto the bell's front, so texture
 *  coordinates map straight onto the screen drawing. */
function screenGeometry(lift) {
  const geo = new THREE.PlaneGeometry(SCREEN.x1 - SCREEN.x0, SCREEN.y1 - SCREEN.y0, 96, 48);
  geo.translate(0, (SCREEN.y0 + SCREEN.y1) / 2, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const X = pos.getX(i), Y = pos.getY(i), yu = Y / RY;
    const z = Math.sqrt(Math.max(0, 1 - X * X - yu * yu));
    pos.setXYZ(i, X * lift, Y * lift, z * lift);
  }
  geo.computeVertexNormals();
  return geo;
}

/** The bezel: a glossy rim tracing the screen's stadium edge on the bell. */
function bezelGeometry(lift) {
  const pts = [], r = VISOR_B, half = VISOR_A - VISOR_B, N = 220;
  for (let k = 0; k < N; k++) {
    const t = k / N * (2 * half * 2 + 2 * Math.PI * r), P = 2 * half;
    let X, Y;
    if (t < P) { X = -half + t; Y = r; }
    else if (t < P + Math.PI * r) { const a = (t - P) / r; X = half + r * Math.sin(a); Y = r * Math.cos(a); }
    else if (t < 2 * P + Math.PI * r) { X = half - (t - P - Math.PI * r); Y = -r; }
    else { const a = (t - 2 * P - Math.PI * r) / r; X = -half - r * Math.sin(a); Y = -r * Math.cos(a); }
    Y += VISOR_C;
    const yu = Y / RY, z = Math.sqrt(Math.max(0, 1 - X * X - yu * yu));
    pts.push(new THREE.Vector3(X * lift, Y * lift, z * lift));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 400, 0.026, 16, true);
}

/** A soft studio: one big round softbox at the upper left (the guide's key
 *  light), a dim blue rim at the back right, dark navy below. Gives the
 *  logo's curved glossy streaks instead of hard square reflections. */
function studioTexture() {
  const W = 1024, H = 512;
  const paint = (draw) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); draw(g); return g.getImageData(0, 0, W, H).data;
  };
  const sky = paint((g) => {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1d4fb0'); grad.addColorStop(0.5, '#0a2462'); grad.addColorStop(1, '#020814');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
  });
  const lights = paint((g) => {
    const blob = (u, v, rx, ry, color, alpha) => {
      const grad = g.createRadialGradient(u * W, v * H, 0, u * W, v * H, rx * W);
      grad.addColorStop(0, color); grad.addColorStop(0.6, color); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.globalAlpha = alpha; g.translate(u * W, v * H); g.scale(1, ry / rx); g.translate(-u * W, -v * H);
      g.fillStyle = grad; g.beginPath(); g.arc(u * W, v * H, rx * W, 0, Math.PI * 2); g.fill(); g.restore();
    };
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    // Side strips reflect along the ball's upper-left and upper-right edges
    // (the logo's curved streaks); a dim front box gives the visor its gloss.
    blob(0.985, 0.2, 0.05, 0.08, '#ffffff', 1);     // left side, high
    blob(0.53, 0.2, 0.035, 0.065, '#e6f0ff', 0.8);  // right side, high
    blob(0.36, 0.42, 0.05, 0.12, '#5c9dff', 0.7);   // blue rim, back right
    blob(0.12, 0.42, 0.05, 0.12, '#3d7dff', 0.5);   // blue rim, back left
  });
  // Softboxes are far brighter than white, so they show in a clear coat.
  const data = new Float32Array(W * H * 4);
  const lin = (v) => Math.pow(v / 255, 2.2);
  for (let i = 0; i < W * H * 4; i += 4) {
    for (let k = 0; k < 3; k++) data[i + k] = lin(sky[i + k]) + lin(lights[i + k]) * 18;
    data[i + 3] = 1;
  }
  // Canvas rows run top-down; the equirect texture expects bottom-up.
  const flipped = new Float32Array(data.length);
  for (let y = 0; y < H; y++) flipped.set(data.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4);
  const t = new THREE.DataTexture(flipped, W, H, THREE.RGBAFormat, THREE.FloatType);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(61,139,255,0.9)');
  grad.addColorStop(0.45, 'rgba(31,111,224,0.35)');
  grad.addColorStop(1, 'rgba(31,111,224,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const easeOut = (k) => 1 - (1 - k) * (1 - k);
const easeInOutCubic = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/** The app's launch hop (OraBouncePose): crouch, a jump with one full
 *  turn, then a jelly landing. [sec] is the time since the hop started;
 *  [timing] sets the phase lengths (the app's are 0.18 / 0.75 / 0.57 s) so
 *  a page can match his airtime to a move. */
function hopPose(sec, jump, timing) {
  const { crouch, air, land } = timing;
  const HEIGHT = 2.45; // Orbi's full height in ball radii
  if (sec < crouch) {
    const k = easeOut(sec / crouch);
    return { sx: 1 + 0.08 * k, sy: 1 - 0.1 * k, lift: 0, spin: 0, glow: 0.35 };
  }
  if (sec < crouch + air) {
    const u = (sec - crouch) / air;
    const lift = jump * 4 * u * (1 - u) * HEIGHT;
    const sy = u < 0.12 ? 0.9 + (1.07 - 0.9) * (u / 0.12) : 1 + 0.07 * Math.abs(Math.cos(Math.PI * u));
    return { sx: 1 / Math.sqrt(sy), sy, lift, spin: easeInOutCubic(u) * Math.PI * 2, glow: 0.35 * (1 - Math.min(1, u * 4) * 0.8) };
  }
  const tau = Math.min(1, (sec - crouch - air) / land);
  const jelly = 0.17 * Math.exp(-5.5 * tau) * Math.cos(2 * Math.PI * 3 * tau);
  return { sx: 1 + 0.8 * jelly, sy: 1 - jelly, lift: 0, spin: 0, glow: 0.35 + 0.9 * Math.exp(-6 * tau) };
}
const APP_HOP = { crouch: 0.18, air: 0.75, land: 0.57 };

/** Poses for a flight the page drives frame by frame (see setFlight). */
function crouchPose(k) { k = easeOut(Math.min(1, k)); return { sx: 1 + 0.08 * k, sy: 1 - 0.1 * k, lift: 0, spin: 0, glow: 0.35 }; }
function airPose(u, jump) {
  const sy = u < 0.12 ? 0.9 + (1.07 - 0.9) * (u / 0.12) : 1 + 0.07 * Math.abs(Math.cos(Math.PI * u));
  return { sx: 1 / Math.sqrt(sy), sy, lift: jump * 4 * u * (1 - u) * 2.45, spin: easeInOutCubic(u) * Math.PI * 2, glow: 0.35 * (1 - Math.min(1, u * 4) * 0.8) };
}
function jellyPose(tau) {
  const jelly = 0.17 * Math.exp(-5.5 * tau) * Math.cos(2 * Math.PI * 3 * tau);
  return { sx: 1 + 0.8 * jelly, sy: 1 - jelly, lift: 0, spin: 0, glow: 0.35 + 0.9 * Math.exp(-6 * tau) };
}

export function createOrbi(parent, opts = {}) {
  const {
    autoHop = 0, // seconds between idle hops; 0 = only on click
    hopOnLoad = true,
    followPointer = true,
    distance = 7.4,
    target = 1.05,
    exposure = 1.15,
    jump = 0.48, // peak of the hop, as a share of Orbi's height (the app's is 0.48)
  } = opts;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // opts.rect: where the page has put him (client px), so he needn't measure himself every frame
  // (each measure laid the page out again).
  const elRect = () => (opts.rect ? opts.rect() : renderer.domElement.getBoundingClientRect());

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // exact logo colors: no curve shifting the blue
  renderer.toneMappingExposure = exposure;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';
  parent.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(studioTexture()).texture;
  scene.environmentIntensity = 0.8;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, target + 0.12, distance);
  camera.lookAt(0, target, 0);

  const key = new THREE.DirectionalLight(0xd8efff, 2.1); // cyan-white, so lit blue stays blue
  const under = new THREE.DirectionalLight(0x3f8cff, 1.3); // bounce from below: the underside stays bright blue
  under.position.set(2.2, -3, 0.6); // low and from the side, so it never glints on the screen
  scene.add(under);
  key.position.set(-3.5, 4.5, 4);
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0x7cc4ff, 0x1f6fe0, 1.25));
  scene.add(new THREE.AmbientLight(0x2a86ff, 0.55));
  const rim = new THREE.DirectionalLight(0x6aaeff, 1.6);
  rim.position.set(3.5, 1.5, -3);
  scene.add(rim);

  // bounce (squash at the base, lift) → turn (look + spin) → body offset
  const bounce = new THREE.Group();
  const turn = new THREE.Group();
  const inner = new THREE.Group();
  inner.position.y = RY;
  bounce.add(turn); turn.add(inner); scene.add(bounce);

  // Solid, dense painted vinyl: a soft satin base under a thin clear coat.
  const solid = { roughness: 0.38, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.18 };
  const map = bodyMap();
  // The bell swells into a soft mound where each handle leg comes out, so
  // the handle grows out of it instead of poking into a perfect sphere.
  const bell = new THREE.SphereGeometry(1, 160, 120);
  {
    const pos = bell.attributes.position, n = new THREE.Vector3();
    const feet = [-1, 1].map(sx => new THREE.Vector3(sx * 0.5, Math.sqrt(1 - 0.25), 0).normalize());
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(pos, i).normalize();
      let lift = 0;
      for (const f of feet) { const a = n.angleTo(f); lift += 0.07 * Math.exp(-((a / 0.2) ** 2)); }
      n.multiplyScalar(1 + lift);
      pos.setXYZ(i, n.x, n.y, n.z);
    }
    bell.computeVertexNormals();
  }
  const body = new THREE.Mesh(
    bell,
    new THREE.MeshPhysicalMaterial({ map, color: new THREE.Color().setRGB(BODY[0] / 255, BODY[1] / 255, BODY[2] / 255, THREE.SRGBColorSpace), ...solid, envMapIntensity: 0.55 }),
  );
  body.scale.set(1, RY, 1);
  inner.add(body);

  // Face: a curved screen set into the bell, with a glossy bezel. The eyes
  // are drawn on it as light (and blink by redrawing).
  const screen = makeScreen();
  const face = new THREE.Mesh(screenGeometry(1.004), new THREE.MeshPhysicalMaterial({
    color: 0x02060f, emissive: 0xffffff, emissiveMap: screen.tex, emissiveIntensity: 1.15,
    alphaMap: screen.alpha, transparent: true, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03,
  }));
  inner.add(face);
  const bezel = new THREE.Mesh(bezelGeometry(1.004), new THREE.MeshPhysicalMaterial({ color: BEZEL, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }));
  inner.add(bezel);
  let eyeOpen = 1;

  // Handle: a thick tube arch in the front plane, legs sunk into the ball.
  const pts = [
    [-0.5, 0.6], [-0.5, 0.92], [-0.47, 1.06], [-0.37, 1.16], [-0.2, 1.21], [0, 1.22],
    [0.2, 1.21], [0.37, 1.16], [0.47, 1.06], [0.5, 0.92], [0.5, 0.6],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const SEG = 160, RAD = 40, tube = new THREE.TubeGeometry(curve, SEG, 0.18, RAD, false);
  const pos = tube.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= SEG; i++) {
    const c = curve.getPointAt(i / SEG);
    // Widen only the last stretch of each leg into the ball (y ≈ 0.78), a
    // smooth fillet, so the handle grows out of the bell instead of poking in.
    const k = 1;
    for (let j = 0; j <= RAD; j++) {
      const idx = i * (RAD + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  tube.computeVertexNormals();
  const handle = new THREE.Mesh(
    tube,
    new THREE.MeshPhysicalMaterial({ color: HANDLE, ...solid, envMapIntensity: 0.55 }),
  );
  inner.add(handle);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.6),
    new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.002;
  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,0.75)'); grad.addColorStop(0.5, 'rgba(0,0,0,0.35)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.9), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  scene.add(shadow);
  scene.add(glow);
  // A halo behind him, for when he lights up.
  const aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(120,190,255,0.9)'); gr.addColorStop(0.35, 'rgba(47,134,255,0.45)'); gr.addColorStop(1, 'rgba(47,134,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  aura.scale.set(2.7, 2.7, 1); aura.position.set(0, RY + 0.2, -1.2); // centred on him, not his base (owner, 2026-12-14) aura.visible = false; bounce.add(aura);
  // A gold halo for when he gains XP (owner, 2026-12-14: "make orbi glow gold").
  const goldAura = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,236,160,0.95)'); gr.addColorStop(0.35, 'rgba(255,184,40,0.5)'); gr.addColorStop(1, 'rgba(255,170,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  })(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  goldAura.position.copy(aura.position); goldAura.visible = false; bounce.add(goldAura);
  const EM_BLUE = new THREE.Color(0x1d5bff), EM_GOLD = new THREE.Color(0xffa418), emNow = new THREE.Color(0x1d5bff);
  const C_BODY = body.material.color.clone(), C_HANDLE = handle.material.color.clone(), G_BODY = new THREE.Color(0xf0a81c), G_HANDLE = new THREE.Color(0xf6c14a); let goldK = 0;
  body.material.emissive = new THREE.Color(0x1d5bff); handle.material.emissive = new THREE.Color(0x1d5bff);

  // ---- interaction state
  let lookX = 0, lookY = 0, curX = 0, curY = 0;
  let spin = 0, spinVel = 0, dragging = false, dragMoved = 0, lastX = 0;
  let hopStart = -1, nextBlink = 1.5, blinkStart = -1, lastHop = 0;
  let hopTiming = APP_HOP;
  // A page-driven flight: { crouch: 0..1 } or { u: 0..1 }; null when grounded.
  let ext = null, landStart = -1;

  // Remember where the cursor is; the look is worked out every frame from
  // Orbi's current place, so he keeps watching it after a jump or a scroll
  // even when the mouse hasn't moved.
  let pointer = null;
  const onPointer = (e) => { if (followPointer) pointer = { x: e.clientX, y: e.clientY }; };
  let gaze = null; // a point the page asks him to look at, over the pointer
  function aim() {
    const pointer2 = gaze || pointer; if (!pointer2) return;
    const r = elRect();
    lookX = THREE.MathUtils.clamp((pointer2.x - (r.left + r.width / 2)) / (innerWidth / 2), -1, 1);
    lookY = THREE.MathUtils.clamp((pointer2.y - (r.top + r.height / 2)) / (innerHeight / 2), -1, 1);
  }
  addEventListener('pointermove', onPointer, { passive: true });
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => {
    dragging = true; dragMoved = 0; lastX = e.clientX; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing';
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX; lastX = e.clientX; dragMoved += Math.abs(dx);
    spin += dx * 0.012; spinVel = dx * 0.012 * 60;
  });
  el.addEventListener('pointerup', () => {
    dragging = false; el.style.cursor = 'grab';
    if (dragMoved < 6) hop();
  });

  const clock = new THREE.Clock();
  /** Starts a hop. [timing] overrides the phase lengths; a new hop with
   *  timing restarts even mid-hop, so a page move always gets its jump. */
  function hop(timing) {
    if (reduce) return;
    if (hopStart >= 0 && !timing) return;
    hopTiming = timing ? { ...APP_HOP, ...timing } : APP_HOP;
    hopStart = clock.getElapsedTime();
    opts.onHop?.();
  }

  function resize() {
    const w = parent.clientWidth || 1, h = parent.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(parent);
  resize();

  let visible = true;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(parent);

  // He draws at most about 60 times a second, like the phones (see FRAME_MS in phones3d.js): on a
  // 120 Hz MacBook screen his canvas and theirs together dropped frames in the glides between sections.
  let drewAt = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const at = performance.now(); if (at - drewAt < 1000 / 60 - 3) return; drewAt = at;
    const now = clock.getElapsedTime();
    const dt = Math.min(clock.getDelta() || 1 / 60, 0.05);

    let pose = { sx: 1, sy: 1, lift: 0, spin: 0, glow: 0.35 };
    if (!reduce) {
      if (ext) {
        pose = ext.crouch != null ? crouchPose(ext.crouch) : airPose(ext.u, jump);
      } else if (landStart >= 0) {
        const tau = (now - landStart) / 0.57;
        if (tau >= 1) { landStart = -1; lastHop = now; } else pose = jellyPose(tau);
      } else if (hopStart >= 0) {
        const sec = now - hopStart;
        if (sec >= hopTiming.crouch + hopTiming.air + hopTiming.land) { hopStart = -1; lastHop = now; }
        else pose = hopPose(sec, jump, hopTiming);
      } else {
        const b = Math.sin(now * 2.2) * 0.012; // breathing
        pose.sy = 1 + b; pose.sx = 1 - b * 0.6;
        if (autoHop && now - lastHop > autoHop) hop();
      }
      // Blink every few seconds.
      if (blinkStart < 0 && now > nextBlink) blinkStart = now;
      let open = 1;
      if (blinkStart >= 0) {
        const k = (now - blinkStart) / 0.16;
        if (k >= 1) { blinkStart = -1; nextBlink = now + 2.5 + Math.random() * 3; } else open = 1 - Math.sin(k * Math.PI) * 0.92;
      }
      power += (powerWant - power) * Math.min(1, dt * (powerWant > power ? 5 : 2.5));
      happyK += (happyWant - happyK) * Math.min(1, dt * 9); if (Math.abs(happyWant - happyK) < 0.005) happyK = happyWant;
      ripple += (rippleWant - ripple) * Math.min(1, dt * 5);
      if (power > 0.01 || ripple > 0.01 || powerShown) {
        eyeOpen = open; powerShown = power > 0.01 || ripple > 0.01;
        // A screen change on the first screen ripples his eyes and nothing else (owner, 2026-12-14).
        const fx = power > 0.01 ? { k: power, mode: powerMode, t: now, ripple } : ripple > 0.01 ? { k: 0, mode: 'psy', t: now, ripple } : null;
        screen.draw(open, fx, happyK);
      } else if (Math.abs(open - eyeOpen) > 0.02 || (open === 1 && eyeOpen !== 1) || Math.abs(happyK - happyShown) > 0.01) { eyeOpen = open; happyShown = happyK; screen.draw(open, null, happyK); }
      // His body lights up from inside, pulsing faster while he thinks, and a halo opens behind him.
      const pulse = powerMode === 'think' ? 0.75 + 0.25 * Math.sin(now * 9) : 0.8 + 0.2 * Math.sin(now * 2.2);
      const thinking = powerMode === 'think';
      const gold = powerMode === 'gold';
      emNow.lerp(gold ? EM_GOLD : EM_BLUE, Math.min(1, dt * 6)); body.material.emissive.copy(emNow); handle.material.emissive.copy(emNow);
      // Real gold (owner, 2026-12-14: the glow over blue read as pink): his body and handle turn gold.
      goldK += ((gold ? power : 0) - goldK) * Math.min(1, dt * 5);
      body.material.color.lerpColors(C_BODY, G_BODY, goldK); handle.material.color.lerpColors(C_HANDLE, G_HANDLE, goldK);
      body.material.emissiveIntensity = handle.material.emissiveIntensity = gold ? power * (0.16 + 0.06 * Math.sin(now * 7)) : thinking ? power * pulse * 0.55 : power * 0.08;
      goldAura.visible = gold && power > 0.01; goldAura.material.opacity = gold ? Math.min(1, power * (0.95 + 0.25 * Math.sin(now * 5))) : 0;
      goldAura.scale.setScalar(3.3 + 0.25 * Math.sin(now * 3.1));
      auraU.uGold.value += ((gold ? 1 : 0) - auraU.uGold.value) * Math.min(1, dt * 6);
      face.material.emissiveIntensity = 1.15 + power * 0.5;
      aura.material.opacity = gold ? 0 : Math.min(1, power * pulse * (thinking ? 0.75 : 1.3)); aura.visible = !gold && power > 0.01;
      aura.scale.setScalar(thinking ? 2.7 : 3.4 + 0.2 * Math.sin(now * 2.2));
      // The same aura when he thinks (owner, 2026-12-14).
      if (shell) { shell.visible = power > 0.01; auraU.uK.value = power; auraU.uT.value = now; auraPx.value = 4 * renderer.getPixelRatio(); }
      // Spin inertia, then ease back to facing the viewer.
      if (!dragging) {
        spin += spinVel * dt;
        spinVel *= Math.pow(0.04, dt);
        if (Math.abs(spinVel) < 0.4) {
          const home = Math.round(spin / (Math.PI * 2)) * Math.PI * 2;
          spin += (home - spin) * Math.min(1, dt * 3);
        }
      }
    }
    aim();
    curX += (lookX - curX) * Math.min(1, dt * 4);
    curY += (lookY - curY) * Math.min(1, dt * 4);
    bounce.scale.set(pose.sx, pose.sy, pose.sx);
    bounce.position.y = pose.lift;
    // A brief vibration of his body as he pushes the cards out (owner, 2026-12-14: not a shake;
    // the sparks, glow and shadow stay still).
    // Stronger (owner, 2026-12-14: too subtle): a buzz that holds for a moment, then dies away.
    const vu = (now - vibAt) / vibLen, va = vu >= 0 && vu < 1 ? 0.05 * vibAmp * Math.min(1, (1 - vu) * 2.2) : 0;
    inner.position.x = va * (Math.random() * 2 - 1); inner.position.y = RY + va * 0.6 * (Math.random() * 2 - 1); inner.position.z = va * 0.5 * (Math.random() * 2 - 1);
    turn.rotation.y = curX * 0.55 + spin + pose.spin;
    turn.rotation.x = curY * 0.22;
    turn.rotation.z = Math.sin(now * 3.4) * 0.15 * happyK; // happy: rocking side to side, being cute (owner, 2026-12-14)
    const g = 1 - Math.min(pose.lift / 1.6, 0.6);
    glow.scale.set(g, g, g);
    shadow.scale.set(g, g, g);
    // His shadow and floor glow belong to the floor he stands on: gone while the page carries him
    // through the air or through a portal, back as he lands (owner, 2026-12-14).
    const onGround = groundOn && !(ext && ext.u != null) ? 1 : 0;
    ground += (onGround - ground) * Math.min(1, dt * (onGround ? 7 : 16));
    shadow.material.opacity = Math.max(0.25, 1 - pose.lift / 1.2) * ground;
    glow.material.opacity = Math.min(1, pose.glow + 0.25) * ground;
    shadow.visible = glow.visible = ground > 0.01;
    renderer.render(scene, camera);
  }
  // Going through a portal he's eaten away in 4 px blocks from its surface inward, lit at the edge,
  // and put back together the same way coming out (owner, 2026-12-14). uLine: the portal's line in
  // canvas pixels from the bottom; uDir: 1 when the portal is below him, -1 above.
  const dis = { uDis: { value: 0 }, uLine: { value: 0 }, uDir: { value: 1 }, uSpan: { value: 1 }, uCellD: { value: 4 } };
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material; m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, dis);
      sh.fragmentShader = 'uniform float uDis, uLine, uDir, uSpan, uCellD;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        if (uDis > 0.0) {
          // As the phones break up: a wide band of blocks ahead of the portal, some gone, the rest
          // turned blue or pale cyan at random, lit where they meet the gap.
          vec2 c = floor(gl_FragCoord.xy / uCellD);
          float n = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
          float n2 = fract(sin(dot(c, vec2(39.3468, 11.135))) * 24634.6345);
          float left = (gl_FragCoord.y - uLine) * uDir / uSpan - mix(-0.6, 1.25, uDis) + n * 0.65;
          if (left < 0.0) discard;
          float band = 1.0 - smoothstep(0.0, 0.42, left);
          vec3 blk = n2 < 0.55 ? vec3(0.12, 0.32, 0.95) : n2 < 0.85 ? vec3(0.22, 0.52, 1.0) : vec3(0.62, 0.88, 1.0);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, blk, band * (0.45 + 0.5 * n2));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.16, 0.5, 1.0), uDis * 0.3);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.7, 0.93, 1.0), 1.0 - smoothstep(0.0, 0.05, left));
        }`);
    };
    m.needsUpdate = true;
  });
  let shownAt = 1, ground = 1, groundOn = true, power = 0, powerWant = 0, powerMode = 'think', powerShown = false, shell = null, auraPx = null, ripple = 0, rippleWant = 0, vibAt = -9, vibAmp = 1, vibLen = 0.75, happyK = 0, happyWant = 0, happyShown = 0;
  const auraU = { uK: { value: 0 }, uT: { value: 0 }, uGold: { value: 0 } };
  /** k 0..1: how far he's been eaten; line: the portal's line in his box's own px (0 at its top). */
  function setDissolve(k, line = 0, dir = 1) {
    const pr = renderer.getPixelRatio(), H = renderer.domElement.height;
    dis.uDis.value = k; dis.uDir.value = dir; dis.uLine.value = H - line * pr * H / (560 * pr);
    dis.uSpan.value = 0.61 * H; dis.uCellD.value = Math.max(1, 4 * H / 560 / shownAt);
  }
  frame();
  // His telekinetic aura (owner, 2026-12-14): a soft glow behind him, and sparks of light leaving
  // every part of his body and handle, outward in all directions, fading as they go.
  {
    const N = 1100, seed = new Float32Array(N * 4), pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      let x, y, z;
      if (i < N * 0.8) { // the bell
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
        x = r * Math.cos(a); y = u * RY; z = r * Math.sin(a);
      } else { // the handle arch
        const v = Math.random(), a = Math.PI * v; x = -Math.cos(a) * 0.5; y = 0.75 + Math.sin(a) * 0.47; z = (Math.random() - 0.5) * 0.3;
      }
      pos.set([x, y, z], i * 3); seed.set([Math.random(), 0.25 + Math.random() * 0.5, Math.random(), Math.random()], i * 4);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: { ...auraU, uPx: { value: 4 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT, uK, uPx; attribute vec4 seed; varying float vA; varying float vHot;
        void main() {
          vec3 n = normalize(position * vec3(1.0, 1.0 / ${RY.toFixed(4)}, 1.0) + vec3(0.0, 0.0001, 0.0));
          if (position.y > 0.7) n = normalize(vec3(position.x, position.y - 0.75, position.z) + vec3(0.0, 0.2, 0.0));
          float life = fract(seed.x + uT * seed.y);
          vec3 p = position + n * (0.03 + life * (0.3 + 0.45 * seed.z)) + vec3(0.0, life * 0.06, 0.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vec3 vn = normalize(mat3(modelViewMatrix) * n);
          vA = min(1.0, 1.6 * uK * (1.0 - life) * smoothstep(0.0, 0.1, life)) * (1.0 - 0.85 * smoothstep(0.35, 0.85, vn.z)); // keep his face clear
          vHot = step(0.8, seed.w);
          gl_Position = projectionMatrix * mv; gl_PointSize = uPx * (vHot > 0.5 ? 1.0 : 1.0);
        }`,
      fragmentShader: `uniform float uGold; varying float vA; varying float vHot;
        void main() { vec3 c = mix(mix(vec3(0.25, 0.6, 1.0), vec3(1.0, 0.74, 0.22), uGold), mix(vec3(0.8, 0.94, 1.0), vec3(1.0, 0.95, 0.7), uGold), vHot); gl_FragColor = vec4(c * vA, vA); }`,
    }));
    // On its own group, so the sparks stay put when his body vibrates.
    const auraG = new THREE.Group(); auraG.position.y = RY; turn.add(auraG);
    pts.frustumCulled = false; pts.visible = false; auraG.add(pts); shell = pts;
    auraPx = pts.material.uniforms.uPx;
  }
  // The effects that start hidden (his sparks, the gold aura) get their shaders compiled and first used
  // ahead, while the page is idle: compiled on first show, one froze the page for ~80 ms as he landed
  // on Rewards.
  { const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
    setTimeout(() => idle(() => {
      const hid = []; scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } });
      let p; try { p = renderer.compileAsync(scene, camera); } catch (e) { p = Promise.resolve(); }
      hid.forEach((o) => { o.visible = false; });
      Promise.resolve(p).then(() => {
        const q = []; scene.traverse((o) => { if (!o.material) return; const pr = renderer.properties.get(o.material).currentProgram; if (pr && !q.includes(pr)) q.push(pr); });
        const next = () => { const pr = q.shift(); if (!pr) return; try { pr.getUniforms(); } catch (e) {} idle(next, { timeout: 400 }); };
        idle(next, { timeout: 400 });
      }).catch(() => {});
    }, { timeout: 2000 }), 3500); }
  if (hopOnLoad) setTimeout(hop, 700);

  /** Drive a flight from the page: setFlight({ crouch: k }) to squat,
   *  setFlight({ u }) through the air (u 0..1 sets turn and stretch),
   *  setFlight(null, true) to land with the jelly settle. */
  function setFlight(f, land = false) {
    if (reduce) return;
    if (f && !ext) { hopStart = -1; opts.onHop?.(); }
    ext = f;
    if (!f && land) landStart = clock.getElapsedTime();
  }
  /** The page shows the canvas scaled by [s]; it renders for scale [renderS] (in quarter steps).
   *  The page passes a renderS that covers where he is and where he can go next, and changes it
   *  only while nothing moves: a resize reallocates the drawing buffers (a 20-30 ms stall), and a
   *  canvas kept at the first screen's size cost the graphics card ~10x the pixels on small slots. */
  function setDisplayScale(s, renderS = s) {
    shownAt = s;
    // Up to 3x, so he stays sharp when a big screen scales him past his box.
    const pr = Math.min(3, Math.max(0.5, Math.ceil(Math.min(devicePixelRatio, 3) * renderS * 4) / 4));
    if (pr === renderer.getPixelRatio()) return;
    renderer.setPixelRatio(pr);
    resize();
  }
  // Where his eyes are on screen (client px), for effects that come out of them.
  const EP = new THREE.Vector3();
  function eyePoints() {
    const r = elRect(); if (!r.width) return null;
    face.updateWorldMatrix(true, false);
    return [-1, 1].map((sd) => {
      const X = sd * EYE_X, Y = EYE_Y, z = Math.sqrt(Math.max(0, 1 - X * X - (Y / RY) ** 2));
      EP.set(X, Y, z).multiplyScalar(1.004).applyMatrix4(face.matrixWorld).project(camera);
      return [r.left + (EP.x + 1) / 2 * r.width, r.top + (1 - EP.y) / 2 * r.height];
    });
  }
  return { hop, eyePoints, setFlight, setDisplayScale, setDissolve, setRipple: (k) => { rippleWant = k; }, setShake: (k, len) => { if (k) { vibAt = clock.getElapsedTime(); vibAmp = k; vibLen = len || 0.75; } }, setPower: (k, mode) => { powerWant = k; if (mode) powerMode = mode; }, setShadow: (on) => { groundOn = on; }, setHappy: (k) => { happyWant = k; }, setGaze: (p) => { gaze = p; }, setLook: (x, y) => { lookX = x; lookY = y; }, canvas: el };
}
