// Two 3D phones on the first screen (owner, 2026-12-13: "3d and look as realistic as possible"):
// an iPhone with Training on the left and an Android phone with Nutrition on the right, turned toward
// Orbi in the middle. One transparent canvas covers the first screen; the camera is set so one world
// unit is one CSS pixel at depth 0, so the phones sit exactly where the page's layout puts them
// (--pw, --px, --py on #hero). Metal frames and glass reflect a soft studio light, the screens show
// the app as it is, and the phones sway a little and lean toward the cursor.
import * as THREE from 'three';

/** A rounded rectangle centred on 0,0. */
function rrect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
/** A flat shape whose UVs run 0..1 across its own box, so a screenshot fills it. */
function flat(shape, seg = 48) {
  const g = new THREE.ShapeGeometry(shape, seg);
  g.computeBoundingBox();
  const b = g.boundingBox, p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
  return g;
}

// Both phones are built in millimetres from the makers' published figures, then scaled to the page.
// iPhone 17 Pro Max: 163.4 x 78.0 x 8.75 mm; 6.9" 1320 x 2868 screen at 460 ppi; Dynamic Island
// 126 x 37.33 pt, 11 pt from the top; Action button and volume on the left, side button and Camera
// Control on the right. Pixel 10 Pro: 152.8 x 72.0 x 8.6 mm; 6.3" 1280 x 2856 screen at 495 ppi; the
// front camera's cut-out (Android's own config for the Pixel 10 Pro): a 98 px circle centred 102 px
// from the top; power above the volume rocker on the right.
const IN = 25.4;
const KINDS = {
  ios: {
    W: 78.0, H: 163.4, D: 8.75, edge: 0.9, sw: 1320 / 460 * IN, sh: 2868 / 460 * IN, sr: 186 / 460 * IN, r: 12.9,
    // Silver, polished like the Pixel's frame (owner, 2026-12-13: same reflectiveness on both).
    frame: 0xd2d5da, rough: 0.12, clear: 0.6,
    island: { w: 378 / 460 * IN, h: 112 / 460 * IN, top: 33 / 460 * IN },
    // [side (-1 left, 1 right), centre from the top (mm), length (mm), kind]
    buttons: [[-1, 36, 7.4, 'b'], [-1, 53, 11.5, 'b'], [-1, 68, 11.5, 'b'], [1, 60, 18, 'b'], [1, 112, 19, 'cc']],
    port: 'ios',
  },
  and: {
    W: 72.0, H: 152.8, D: 8.6, edge: 1.1, sw: 1280 / 495 * IN, sh: 2856 / 495 * IN, sr: 116 / 495 * IN, r: 9.6,
    // Moonstone: a slate blue-grey, the frame polished to a mirror finish.
    frame: 0x8e99a8, rough: 0.12, clear: 0.6,
    hole: { d: 98 / 495 * IN, y: 102 / 495 * IN },
    buttons: [[1, 41, 13, 'b'], [1, 65, 25, 'b']],
    port: 'and',
  },
};
for (const k of Object.values(KINDS)) k.h = k.H / k.W; // height in widths, for the page layout

function phone(kind, tex) {
  const k = KINDS[kind], { W, H, D, edge } = k, g = new THREE.Group(), body = new THREE.Group();
  g.add(body); body.scale.setScalar(1 / W); // the group is 1 unit wide; the page scales it to --pw
  const metal = new THREE.MeshPhysicalMaterial({ color: k.frame, metalness: 1, roughness: k.rough, clearcoat: k.clear, clearcoatRoughness: 0.12 });
  // The frame: flat sides, rounded corners, a softly rounded edge where it meets the glass.
  const geo = new THREE.ExtrudeGeometry(rrect(W - 2 * edge, H - 2 * edge, k.r - edge), {
    depth: D - 2 * edge, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 10, curveSegments: 64 });
  geo.translate(0, 0, -(D - 2 * edge) / 2);
  body.add(new THREE.Mesh(geo, metal));
  // Front glass: plain black, with no reflections, so the border never lights up (owner: no glare).
  const zf = D / 2 + 0.02;
  // The metal shows as a thin rim (about 1 mm) all round it, as on the real phones.
  const glass = new THREE.Mesh(flat(rrect(W - 2.1, H - 2.1, k.r - 1.05), 64),
    new THREE.MeshBasicMaterial({ color: 0x040406, toneMapped: false }));
  glass.position.z = zf; body.add(glass);
  // The screen: the app's real screenshot, unlit, with no glare on it.
  const screen = new THREE.Mesh(flat(rrect(k.sw, k.sh, k.sr), 64), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.z = zf + 0.02; body.add(screen);
  const top = k.sh / 2, zs = zf + 0.04, black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  if (k.island) {
    const i = k.island, isl = new THREE.Mesh(flat(rrect(i.w, i.h, i.h / 2), 48), black);
    isl.position.set(0, top - i.top - i.h / 2, zs); body.add(isl);
    // The front camera sits in the island's right end: a faint dark-blue glint.
    const lens = new THREE.Mesh(new THREE.CircleGeometry(i.h * 0.24, 32), new THREE.MeshBasicMaterial({ color: 0x0b1020 }));
    lens.position.set(i.w / 2 - i.h * 0.55, top - i.top - i.h / 2, zs + 0.01); body.add(lens);
  }
  if (k.hole) {
    const hl = new THREE.Mesh(new THREE.CircleGeometry(k.hole.d / 2 * 0.82, 48), black);
    hl.position.set(0, top - k.hole.y, zs); body.add(hl);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(k.hole.d / 2 * 0.36, 32), new THREE.MeshBasicMaterial({ color: 0x0d1424 }));
    lens.position.set(0, top - k.hole.y, zs + 0.01); body.add(lens);
  }
  // Side buttons, standing 0.6 mm proud of the frame. Camera Control is a flush sapphire key in a
  // metal surround.
  for (const [side, y, len, type] of k.buttons) {
    const yy = H / 2 - y;
    if (type === 'cc') {
      const ring = new THREE.Mesh(new THREE.CapsuleGeometry(1.25, len - 2.5, 8, 16), metal);
      ring.position.set(side * (W / 2 - 0.05), yy, 0); ring.rotation.set(0, 0, 0); body.add(ring);
      const key = new THREE.Mesh(new THREE.CapsuleGeometry(1.0, len - 2.6, 8, 16),
        new THREE.MeshPhysicalMaterial({ color: 0x2a2d33, roughness: 0.08, metalness: 0.2, clearcoat: 1 }));
      key.position.set(side * (W / 2 + 0.05), yy, 0); body.add(key);
      continue;
    }
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(1.05, len - 2.1, 8, 16), metal);
    b.scale.set(0.55, 1, 1); b.position.set(side * (W / 2 + 0.05), yy, 0); body.add(b);
  }
  // The bottom edge: USB-C port and speaker holes.
  const dark = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.6 });
  const yb = -H / 2 - 0.01;
  const usb = new THREE.Mesh(flat(rrect(8.9, 3.2, 1.6), 24), dark); usb.rotation.x = Math.PI / 2; usb.position.set(0, yb, 0); body.add(usb);
  const holes = k.port === 'ios' ? [-1, 1].flatMap(s => [0, 1, 2, 3, 4, 5].map(i => s * (9 + i * 2.1))) : [9, 11.2, 13.4, 15.6, 17.8, 20, -12];
  for (const x of holes) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), dark); h.rotation.x = Math.PI / 2; h.position.set(x, yb, 0); body.add(h); }
  // The back: matte glass, and the camera plateau/bar, so a turned phone looks right from behind.
  const back = new THREE.Group(); back.rotation.y = Math.PI; back.position.z = -D / 2 - 0.02; body.add(back);
  back.add(new THREE.Mesh(flat(rrect(W - 0.5, H - 0.5, k.r - 0.25), 64), new THREE.MeshPhysicalMaterial({ color: k.frame, roughness: 0.55, metalness: 0.1, clearcoat: 0.3 })));
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x05070b, roughness: 0.03, clearcoat: 1, metalness: 0.4 });
  const ringMat = new THREE.MeshPhysicalMaterial({ color: k.frame, metalness: 1, roughness: 0.18 });
  const lens = (x, y, rad, lift) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, lift, 48), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, lift / 2); back.add(ring);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.8, 48), lensMat); gl.position.set(x, y, lift + 0.02); back.add(gl);
  };
  if (kind === 'ios') { // the full-width plateau across the top of the back, three lenses on the left
    const plat = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(W - 3, 42, 10), { depth: 1.2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 4, curveSegments: 32 }), metal);
    plat.position.set(0, H / 2 - 23, 0); back.add(plat);
    lens(-22, H / 2 - 12.5, 6.2, 3.2); lens(-22, H / 2 - 31.5, 6.2, 3.2); lens(-8, H / 2 - 22, 6.2, 3.2);
  } else { // the camera bar
    const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(W - 6, 16, 8), { depth: 2.2, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 32 }), ringMat);
    bar.position.set(0, H / 2 - 24, 0); back.add(bar);
    lens(-18, H / 2 - 24, 4.6, 3.0); lens(-6, H / 2 - 24, 4.6, 3.0); lens(6, H / 2 - 24, 4.6, 3.0);
  }
  return g;
}

/** A photo studio for reflections: a dark room with softboxes, plus a blue light from below to match
 *  the night city. Metal and glass pick these up as long soft highlights. */
function studio() {
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: 0x5a6070, side: THREE.BackSide })));
  const panel = (w, h, color, k, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  };
  panel(10, 7, 0xffffff, 6, -9, 8, 10);   // key softbox, upper left, in front
  panel(2.2, 16, 0xffffff, 4, 13, 1, 4);   // tall strip, right
  panel(14, 1.6, 0xffffff, 3, 0, 15, -2);  // overhead strip
  panel(16, 5, 0x3d7bff, 0.9, 0, -12, 6);  // blue bounce from the city below
  panel(8, 8, 0xe6ebf5, 1.2, -14, 0, -8);  // cool fill, behind left
  return sc;
}

/** The phones end in light, not a straight cut: below a line they break up into 4 px blocks on the
 *  pixel city's grid, turning blue as they go. The same line sweeps up the whole phone when it leaves
 *  and back down when it arrives. Positions are device px from the canvas's bottom edge. */
const DISSOLVE = /* glsl */`
#include <dithering_fragment>
{
  float d = clamp((gl_FragCoord.y - uEdge) / uBand, 0.0, 1.0);
  if (d < 1.0) {
    vec2 c = floor(gl_FragCoord.xy / uCell);
    float n = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
    float th = clamp(n * 0.9 + 0.05 + 0.05 * sin(uTime * 2.2 + n * 40.0), 0.02, 0.98);
    if (d < th) discard;
    float burn = 1.0 - smoothstep(0.0, 0.3, d - th); // about to go: brightest
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.10, 0.36, 1.0), (1.0 - d) * 0.75);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.45, 0.72, 1.0), burn * (1.0 - d) * 0.9);
  }
}`;
function dissolving(g, u) {
  g.traverse((o) => {
    if (!o.isMesh || o.material.userData.dis) return;
    o.material.userData.dis = true;
    o.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.fragmentShader = 'uniform float uEdge, uBand, uCell, uTime;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', DISSOLVE);
    };
  });
}
/** A pixel portal under each phone: a glowing ring seen from the side, a swirling well inside it, and
 *  pixels that rise out of it. Its back half and the well draw behind the phone, the front half of the
 *  ring in front, so the phone stands in it. Positions are device px; the shaders snap to the city's
 *  4 px grid. */
const PORTAL = /* glsl */`
uniform float uCell, uTime, uPx, uPy, uA, uB, uAmt;
float hash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
vec4 portal(bool front) {
  if (uA < 1.0 || uAmt <= 0.0) return vec4(0.0);
  vec2 c = floor(gl_FragCoord.xy / uCell), p = (c + 0.5) * uCell;
  vec2 q = (p - vec2(uPx, uPy)) / vec2(uA, uB);
  float r = length(q), ang = atan(q.y, q.x), n = hash(c);
  // Distance to the ring in px, so it keeps an even pixel weight all the way round.
  vec2 gr = vec2(q.x / uA, q.y / uB) / max(r, 1e-3);
  float d = (r - 1.0) / max(length(gr), 1e-4);
  float thick = uCell * (0.55 + 0.35 * abs(cos(ang))); // one pixel, a touch more at the sides
  bool upper = q.y >= 0.0;
  vec3 col = vec3(0.0); float a = 0.0;
  if (!front && r < 1.0) { // the well: dark navy with bright streaks winding in
    float v = sin(r * 15.0 - uTime * 3.2 + ang * 3.0) * 0.5 + 0.5;
    float streak = step(0.78, v + (n - 0.5) * 0.35);
    col = mix(vec3(0.02, 0.05, 0.16), vec3(0.18, 0.48, 1.0), streak * 0.85);
    col += vec3(0.08, 0.26, 0.85) * (1.0 - r * r) * 0.55;
    a = 0.94 * step(n * 0.25, 1.0 - r);
  }
  if (front != upper) {
    float ring = step(abs(d), thick);
    float sw = 0.55 + 0.45 * sin(ang * 5.0 - uTime * 3.0);
    vec3 rc = mix(vec3(0.22, 0.52, 1.0), vec3(0.78, 0.92, 1.0), sw);
    col = mix(col, rc, ring); a = max(a, ring);
    // A pixel halo just outside the ring.
    float halo = exp(-max(d - thick, 0.0) / (uCell * 2.0)) * 0.22 * step(0.0, d - thick);
    float lit = step(n, halo * (0.75 + 0.25 * sin(uTime * 2.0 + n * 30.0)));
    col = mix(col, vec3(0.16, 0.44, 1.0), lit * (1.0 - ring)); a = max(a, lit * 0.6);
  }
  return vec4(col, a * uAmt);
}`;
function portal(u, cam) {
  const N = 24, seed = new Float32Array(N * 3);
  for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const own = { uPx: { value: 0 }, uPy: { value: 0 }, uA: { value: 0 }, uB: { value: 1 }, uAmt: { value: 0 }, uRise: { value: 1 }, uOut: { value: 0 }, uSize: cam.size };
  const uni = { uCell: u.uCell, uTime: u.uTime, ...own };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uCell, uTime, uPx, uPy, uA, uRise, uOut; uniform vec2 uSize; varying float vA;
      void main() {
        float life = fract(position.z + uTime * (0.10 + 0.14 * position.y));
        vec2 px = vec2(uPx + (position.x - 0.5) * uA * 1.6 + sin(uTime * 0.8 + position.z * 30.0) * uCell * 2.0, uPy + uRise * life);
        px = (floor(px / uCell) + 0.5) * uCell;
        // In front of a resting phone; behind a pulled-out one, so nothing floats over its screen.
        gl_Position = vec4(px / uSize * 2.0 - 1.0, uOut > 0.35 ? 0.99999 : 0.0, 1.0);
        gl_PointSize = uCell; vA = smoothstep(0.0, 0.12, life) * (1.0 - life);
      }`,
    fragmentShader: 'uniform float uAmt; varying float vA; void main() { gl_FragColor = vec4(0.36, 0.66, 1.0, vA * uAmt); }',
  }));
  pts.frustumCulled = false; pts.renderOrder = 3;
  const quad = (front) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, depthTest: !front,
      blending: front ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `void main() { gl_Position = vec4(position.xy, ${front ? '0.0' : '0.99999'}, 1.0); }`,
      fragmentShader: PORTAL + `void main() { gl_FragColor = portal(${front}); }`,
    }));
    m.frustumCulled = false; m.renderOrder = front ? 4 : 1; return m;
  };
  return { pts, back: quad(false), front: quad(true), own };
}

export function createPhones(hero, images) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ph3d';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; } // no WebGL: the page keeps its flat phones
  hero.appendChild(canvas);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio(), 0.02).texture;
  scene.environmentIntensity = 1.0;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-1, 1.4, 1.2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x3d8bff, 0.8); rim.position.set(0, -0.3, -1); scene.add(rim);
  const fov = 30, camera = new THREE.PerspectiveCamera(fov, 1, 10, 20000);

  let loaded = 0; // the entrance waits for both screens, so a phone never arrives blank
  const got = () => { if (++loaded === images.length) { if (hero.classList.contains('play')) arrive(0); draw(); } };
  const load = (src) => { const t = new THREE.TextureLoader().load(src, got, undefined, got); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const L = phone('ios', load(images[0])), R = phone('and', load(images[1]));
  // Lean back in the phone's own frame first, then turn toward the middle: no sideways slant.
  L.rotation.order = R.rotation.order = 'YXZ';
  scene.add(L, R);
  const shared = { uCell: { value: 4 }, uTime: { value: 0 }, size: { value: new THREE.Vector2(1, 1) } };
  const fx = new Map([L, R].map((g) => {
    const u = { uEdge: { value: 0 }, uBand: { value: 1 }, uCell: shared.uCell, uTime: shared.uTime };
    dissolving(g, u);
    const e = portal(u, shared); scene.add(e.back, e.front, e.pts);
    return [g, { u, ...e }];
  }));

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, Hh = 0, camZ = 1, place = null, mx = 0, my = 0, last = 0;
  function layout() {
    W = hero.clientWidth; Hh = hero.clientHeight;
    renderer.setSize(W, Hh, false);
    const pr = renderer.getPixelRatio(); shared.size.value.set(W * pr, Hh * pr); shared.uCell.value = 4 * pr;
    camZ = (Hh / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    camera.aspect = W / Hh; camera.position.set(0, 0, camZ);
    camera.updateProjectionMatrix();
    const cs = hero.style, pw = parseFloat(cs.getPropertyValue('--pw')) || 0, px = parseFloat(cs.getPropertyValue('--px')) || 0, py = parseFloat(cs.getPropertyValue('--py')) || 0;
    place = { pw, px, py, top: parseFloat(cs.getPropertyValue('--ptop')) || Hh * 0.25 };
    draw();
  }
  // Each phone: how far it is here (0 away, 1 in place, on a spring so it can turn round midway),
  // how far it is pulled out (0 at rest, 1 out), and the visitor's own spin.
  const state = (side) => ({ side, here: reduce ? 1 : 0, vh: 0, go: 0, goAt: 0, out: 0, want: 0, rx: 0, ry: 0, vx: 0, vy: 0 });
  const st = new Map([[L, state(-1)], [R, state(1)]]);
  // Arrive with the headline's words; leave as soon as the visitor scrolls on.
  function arrive(delay) { const t = performance.now() / 1000; for (const p of st.values()) { p.go = 1; p.goAt = t + delay + (p.side > 0 ? 0.12 : 0); } }
  function leave() { for (const p of st.values()) { p.go = 0; p.goAt = 0; p.want = 0; } }
  const TURN = 0.8, TILT = 0.5, P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
  const mix = (a, b, k) => a + (b - a) * k;
  function pose(g, t, dt) {
    const p = st.get(g), side = p.side, { pw, px, py } = place, h = KINDS[side < 0 ? 'ios' : 'and'].h * pw;
    const cx = side < 0 ? px + pw / 2 : W - px - pw / 2, cy = py + h / 2;
    if (!reduce && t >= p.goAt) {
      const w = p.go ? 6.2 : 5.6, z = p.go ? 0.82 : 1; // in: a touch of overshoot; out: quick and clean
      for (let i = 0; i < 4; i++) { p.vh += (w * w * (p.go - p.here) - 2 * z * w * p.vh) * dt / 4; p.here += p.vh * dt / 4; }
    }
    const gone = 1 - p.here, sway = reduce ? 0 : Math.sin(t * 0.9 + (side < 0 ? 0 : 2));
    // Pulled out: the whole phone in view, a little forward and a little bigger.
    p.out = mix(p.out, p.want, 1 - Math.exp(-dt * 7));
    const k = p.out * p.out * (3 - 2 * p.out);
    // Out, it comes 140 px toward the camera and stands between the headline and the bottom edge.
    const near = camZ / (camZ - 140), topOut = place.top + 12, room = Hh - 56 - topOut; // room below for the portal
    const big = Math.min(1.12, room / (h * near)), hOut = h * big * near;
    // Keep the whole pulled-out phone on screen (its turn adds a little width).
    const wOut = pw * big * near * 1.15, cxS = side < 0 ? Math.max(cx, wOut / 2 + 20) : Math.min(cx, W - wOut / 2 - 20);
    const cyOut = topOut + room / 2, cxOut = (cxS - W / 2) / near + W / 2;
    const X = mix(cx, cxOut, k), Y = mix(cy, (cyOut - Hh / 2) / near + Hh / 2, k);
    g.scale.setScalar(pw * mix(1, big, k));
    g.position.set(X - W / 2 + side * gone * pw * 0.5, Hh / 2 - Y - gone * Hh * 0.22 + sway * 6 * (1 - k), k * 140);
    // At rest: face the camera, then turn ~24 degrees toward the middle and lean back so the screen
    // faces up and out (owner, 2026-12-13). Pulled out: face the visitor, plus their own spin.
    const x = X - W / 2, y = Hh / 2 - Y, faceY = Math.atan2(-x, camZ - k * 140), faceX = Math.atan2(y, camZ - k * 140);
    // Turn: drag sets the speed; let go and it coasts, then settles facing front. It stops at about
    // 45 degrees, so the back never shows (owner, 2026-12-13).
    if (!p.drag) {
      p.ry = Math.max(-TURN, Math.min(TURN, p.ry + p.vy * dt)); p.rx = Math.max(-TILT, Math.min(TILT, p.rx + p.vx * dt)); p.vy *= Math.exp(-dt * 2.2); p.vx *= Math.exp(-dt * 2.2);
      if (Math.abs(p.vy) < 0.4 && Math.abs(p.vx) < 0.4) {
        p.ry = mix(p.ry, 0, 1 - Math.exp(-dt * (p.want ? 1.2 : 4)));
        p.rx = mix(p.rx, 0, 1 - Math.exp(-dt * (p.want ? 1.2 : 4)));
      }
    }
    const restX = faceX - 0.16 + my * 0.05 + gone * 0.25;
    const restY = faceY - side * (0.42 + gone * 0.7) + sway * 0.025 + mx * 0.08;
    g.rotation.set(mix(restX, faceX - 0.06, k) + p.rx, mix(restY, faceY - side * 0.12, k) + p.ry, side * 0.02 * (1 - k));
    g.visible = pw > 0 && p.here > 0.01;
    // The portal: low across the bottom edge at rest, wider under a pulled-out phone. It opens as the
    // phone arrives and closes as it leaves. The phone melts into it when it leaves.
    const f = fx.get(g), pr = renderer.getPixelRatio(), g01 = Math.min(1, Math.max(0, gone));
    const open = reduce ? 1 : Math.min(1, Math.max(0, p.here * 1.8));
    const aOut = Math.min(pw * big * near * 0.7, (side < 0 ? cxS : W - cxS) - 14), botOut = Math.min(Hh - 30, cyOut + hOut / 2 - hOut * 0.025);
    const pyTop = mix(Hh - 30, botOut, k), pa = mix(pw * 0.62, aOut, k) * open, pb = Math.max(10, pa * 0.17);
    // The phone comes up through the middle of the ring: hidden below its centre line, breaking into
    // pixels only just above it.
    const edge = mix(Hh - pyTop, Hh - cy + h / 2 + 20, g01), band = mix(mix(16, 8, k), 220, g01);
    f.u.uEdge.value = edge * pr; f.u.uBand.value = band * pr;
    // Centre it under the phone's base: follow the phone's long axis down to the portal's line.
    g.updateMatrixWorld();
    const s1 = P1.set(0, 0, 0).applyMatrix4(g.matrixWorld).project(camera), x1 = (s1.x + 1) / 2 * W, y1 = (1 - s1.y) / 2 * Hh;
    const s2 = P2.set(0, -KINDS[side < 0 ? 'ios' : 'and'].h / 2, 0).applyMatrix4(g.matrixWorld).project(camera), x2 = (s2.x + 1) / 2 * W, y2 = (1 - s2.y) / 2 * Hh;
    const pxC = Math.abs(y2 - y1) > 1 ? x1 + (x2 - x1) * (pyTop - y1) / (y2 - y1) : x1;
    f.own.uPx.value = pxC * pr; f.own.uPy.value = (Hh - pyTop) * pr;
    f.own.uA.value = pa * pr; f.own.uB.value = pb * pr; f.own.uRise.value = mix(150, 200, k) * pr; f.own.uOut.value = k;
    f.own.uAmt.value = open * (pw > 0 ? 1 : 0);
    f.pts.visible = !reduce && g.visible; f.back.visible = f.front.visible = pw > 0 && open > 0.01;
  }
  let raf = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    if (!place || loaded < images.length) return;
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t; shared.uTime.value = t % 1000;
    pose(L, t, dt); pose(R, t, dt);
    renderer.render(scene, camera);
    // Keep moving while the first screen is in view.
    if (!reduce && scrollY < innerHeight && !document.hidden) draw();
    else { last = 0; if (!reduce && scrollY >= innerHeight) for (const p of st.values()) if (!p.go) p.here = p.vh = 0; }
  }

  // Hover pulls a phone out; drag spins it. The canvas lets clicks through, so the page's own
  // buttons keep working: the phones answer only where the pointer is actually over one.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hit(e) {
    if (scrollY > innerHeight * 0.5) return null;
    const r = canvas.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
    // Text and buttons on top win.
    const top = document.elementFromPoint(e.clientX, e.clientY);
    if (top && top.closest('a,button,h1,p,.mrow,nav,#orbi')) return null;
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects([L, R], true)[0];
    if (!h) return null;
    let o = h.object; while (o.parent && o.parent !== scene) o = o.parent;
    return o;
  }
  let over = null, drag = null;
  function setOver(g) {
    if (g === over) return;
    if (over) st.get(over).want = 0;
    over = g; if (g) st.get(g).want = 1;
    document.documentElement.style.cursor = g ? 'grab' : '';
    draw();
  }
  addEventListener('pointermove', (e) => {
    mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
    if (e.pointerType === 'touch') return;
    if (drag) {
      const p = st.get(drag.g), now = performance.now() / 1000, d = Math.max(0.008, now - drag.t);
      const dy = (e.clientX - drag.x) * 0.012, dx = (e.clientY - drag.y) * 0.012;
      p.ry = Math.max(-TURN, Math.min(TURN, p.ry + dy)); p.rx = Math.max(-TILT, Math.min(TILT, p.rx + dx));
      p.vy = dy / d; p.vx = dx / d; drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      draw(); return;
    }
    setOver(hit(e));
  });
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const g = hit(e); if (!g) return;
    e.preventDefault(); setOver(g);
    const p = st.get(g); p.drag = true; p.vx = p.vy = 0;
    drag = { g, x: e.clientX, y: e.clientY, t: performance.now() / 1000 };
    document.documentElement.style.cursor = 'grabbing';
  });
  addEventListener('pointerup', (e) => {
    if (!drag) return;
    const p = st.get(drag.g); p.drag = false;
    // A last move older than 0.1 s means the pointer stopped before letting go: no coast.
    if (performance.now() / 1000 - drag.t > 0.1) p.vx = p.vy = 0;
    p.vy = Math.max(-14, Math.min(14, p.vy)); p.vx = Math.max(-6, Math.min(6, p.vx));
    drag = null; setOver(hit(e)); if (over) document.documentElement.style.cursor = 'grab';
  });
  document.addEventListener('pointerleave', () => { if (!drag) setOver(null); });
  addEventListener('scroll', () => { if (!drag && scrollY > innerHeight * 0.3) setOver(null); draw(); }, { passive: true });
  document.addEventListener('visibilitychange', draw);
  addEventListener('ora-hero-layout', layout);
  // They arrive each time the first screen comes back (#hero gets .play) and leave when it loses it.
  let playing = hero.classList.contains('play');
  new MutationObserver(() => {
    const now = hero.classList.contains('play'); if (now === playing) return;
    playing = now; if (now) arrive(0.2); else { setOver(null); leave(); }
    draw();
  }).observe(hero, { attributes: true, attributeFilter: ['class'] });
  layout();
  return { layout };
}
