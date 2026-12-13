// Two 3D phones on the first screen (owner, 2026-12-13: "3d and look as realistic as possible"):
// an iPhone with Training on the left and an Android phone with Nutrition on the right, turned toward
// Orbi in the middle. One transparent canvas covers the first screen; the camera is set so one world
// unit is one CSS pixel at depth 0, so the phones sit exactly where the page's layout puts them
// (--pw, --px, --py on #hero). Metal frames and glass reflect a soft studio light, the screens show
// the app as it is, and the phones sway a little and lean toward the cursor.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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

// Proportions in units of the phone's width. iPhone 16 Pro: 71.5 x 149.6 x 8.25 mm.
const KINDS = {
  ios: { h: 2.092, d: 0.115, r: 0.165, bez: 0.042, sr: 0.13, frame: 0x9da1a8, rough: 0.26,
    buttons: [[-1, 0.62, 0.05], [-1, 0.47, 0.11], [-1, 0.33, 0.11], [1, 0.4, 0.17], [1, -0.1, 0.09]] },
  and: { h: 2.13, d: 0.12, r: 0.12, bez: 0.045, sr: 0.085, frame: 0x50555d, rough: 0.42,
    buttons: [[1, 0.42, 0.09], [1, 0.2, 0.2]] },
};

function phone(kind, tex) {
  const k = KINDS[kind], W = 1, H = k.h, D = k.d, bev = 0.035;
  const g = new THREE.Group();
  const metal = new THREE.MeshPhysicalMaterial({ color: k.frame, metalness: 1, roughness: k.rough, clearcoat: 0.4, clearcoatRoughness: 0.2 });
  // Body: an extruded rounded rectangle with softly rounded edges.
  const body = new THREE.ExtrudeGeometry(rrect(W - 2 * bev, H - 2 * bev, k.r - bev), {
    depth: D - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 8, curveSegments: 40 });
  body.translate(0, 0, -(D - 2 * bev) / 2);
  g.add(new THREE.Mesh(body, metal));
  // Front glass: black, very glossy, catching the room's reflections.
  const zf = D / 2 + 0.0008;
  const glass = new THREE.Mesh(flat(rrect(W - 0.03, H - 0.03, k.r - 0.015)),
    new THREE.MeshPhysicalMaterial({ color: 0x030406, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03 }));
  glass.position.z = zf; g.add(glass);
  // The screen: the app exactly as it looks, not shaded.
  const sw = W - 2 * k.bez, sh = Math.min(sw * 1304 / 600, H - 2 * k.bez);
  const screen = new THREE.Mesh(flat(rrect(sw, sh, k.sr)), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.position.z = zf + 0.0006; g.add(screen);
  const top = sh / 2;
  if (kind === 'ios') { // Dynamic Island
    const isl = new THREE.Mesh(flat(rrect(0.29, 0.085, 0.0425)), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    isl.position.set(0, top - 0.035 - 0.0425, zf + 0.0012); g.add(isl);
  } else { // punch-hole camera
    const cam = new THREE.Mesh(new THREE.CircleGeometry(0.03, 32), new THREE.MeshPhysicalMaterial({ color: 0x05070c, roughness: 0.1, clearcoat: 1 }));
    cam.position.set(0, top - 0.06, zf + 0.0012); g.add(cam);
  }
  // A clear glass layer over the screen, so the screen itself also catches a faint reflection.
  const sheen = new THREE.Mesh(flat(rrect(W - 0.03, H - 0.03, k.r - 0.015)),
    new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false }));
  sheen.position.z = zf + 0.002; g.add(sheen);
  // The back: the camera bump, so a spun phone looks like a phone from behind too.
  const zb = -D / 2 - 0.0008, back = new THREE.Group(); back.rotation.y = Math.PI; g.add(back);
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x07090d, roughness: 0.05, clearcoat: 1, metalness: 0.3 });
  const ringMat = new THREE.MeshPhysicalMaterial({ color: k.frame, metalness: 1, roughness: 0.2 });
  const lens = (x, y, rad) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.03, 40), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, -zb + 0.02); back.add(ring);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.78, 40), lensGlass); gl.position.set(x, y, -zb + 0.0352); back.add(gl);
  };
  if (kind === 'ios') { // a square bump, top left as seen from behind, with three lenses
    const bump = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(0.44, 0.44, 0.1), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 4, curveSegments: 24 }),
      new THREE.MeshPhysicalMaterial({ color: 0x5c6068, metalness: 0.2, roughness: 0.35, clearcoat: 0.8 }));
    bump.position.set(0.24, H / 2 - 0.27, -zb); back.add(bump);
    lens(0.15, H / 2 - 0.18, 0.085); lens(0.15, H / 2 - 0.36, 0.085); lens(0.33, H / 2 - 0.27, 0.085);
  } else { // a camera bar across the back
    const bar = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(W - 0.06, 0.2, 0.1), { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 4, curveSegments: 24 }), ringMat);
    bar.position.set(0, H / 2 - 0.32, -zb); back.add(bar);
    lens(-0.22, H / 2 - 0.32, 0.06); lens(-0.04, H / 2 - 0.32, 0.06);
  }
  // Side buttons: [side, centre y (fraction of half height), length (fraction of height)].
  for (const [side, y, len] of k.buttons) {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, len * H, 6, 12), metal);
    b.position.set(side * (W / 2 + 0.002), y * H / 2, 0); g.add(b);
  }
  return g;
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
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-1, 1.4, 1.2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x3d8bff, 2.2); rim.position.set(0, -0.3, -1); scene.add(rim);
  const fov = 30, camera = new THREE.PerspectiveCamera(fov, 1, 10, 20000);

  const load = (src) => { const t = new THREE.TextureLoader().load(src, () => draw()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const L = phone('ios', load(images[0])), R = phone('and', load(images[1]));
  // Lean back in the phone's own frame first, then turn toward the middle: no sideways slant.
  L.rotation.order = R.rotation.order = 'YXZ';
  scene.add(L, R);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, Hh = 0, camZ = 1, place = null, mx = 0, my = 0, enterT = performance.now() / 1000, last = 0;
  function layout() {
    W = hero.clientWidth; Hh = hero.clientHeight;
    renderer.setSize(W, Hh, false);
    camZ = (Hh / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    camera.aspect = W / Hh; camera.position.set(0, 0, camZ);
    camera.updateProjectionMatrix();
    const cs = hero.style, pw = parseFloat(cs.getPropertyValue('--pw')) || 0, px = parseFloat(cs.getPropertyValue('--px')) || 0, py = parseFloat(cs.getPropertyValue('--py')) || 0;
    place = { pw, px, py, top: parseFloat(cs.getPropertyValue('--ptop')) || Hh * 0.25 };
    draw();
  }
  // Each phone: how far it is pulled out (0 at rest, 1 out), and the visitor's own spin.
  const st = new Map([[L, { side: -1, out: 0, want: 0, rx: 0, ry: 0, vx: 0, vy: 0 }], [R, { side: 1, out: 0, want: 0, rx: 0, ry: 0, vx: 0, vy: 0 }]]);
  const mix = (a, b, k) => a + (b - a) * k;
  function pose(g, t, dt) {
    const p = st.get(g), side = p.side, { pw, px, py } = place, h = KINDS[side < 0 ? 'ios' : 'and'].h * pw;
    const cx = side < 0 ? px + pw / 2 : W - px - pw / 2, cy = py + h / 2;
    // Entrance: rise from below and turn in, each phone a beat after the other.
    const e = reduce ? 1 : Math.min(1, Math.max(0, (t - enterT - (side < 0 ? 1.15 : 1.3)) / 1.1));
    const ease = 1 - Math.pow(1 - e, 3), sway = reduce ? 0 : Math.sin(t * 0.9 + (side < 0 ? 0 : 2));
    // Pulled out: the whole phone in view, a little forward and a little bigger.
    p.out = mix(p.out, p.want, 1 - Math.exp(-dt * 7));
    const k = p.out * p.out * (3 - 2 * p.out);
    // Out, it comes 140 px toward the camera and stands between the headline and the bottom edge.
    const near = camZ / (camZ - 140), topOut = place.top + 12, room = Hh - 20 - topOut;
    const big = Math.min(1.12, room / (h * near)), hOut = h * big * near;
    // Keep the whole pulled-out phone on screen (its turn adds a little width).
    const wOut = pw * big * near * 1.15, cxS = side < 0 ? Math.max(cx, wOut / 2 + 20) : Math.min(cx, W - wOut / 2 - 20);
    const cyOut = topOut + room / 2, cxOut = (cxS - W / 2) / near + W / 2;
    const X = mix(cx, cxOut, k), Y = mix(cy, (cyOut - Hh / 2) / near + Hh / 2, k);
    g.scale.setScalar(pw * mix(1, big, k));
    g.position.set(X - W / 2, Hh / 2 - Y - (1 - ease) * Hh * 0.45 + sway * 6 * (1 - k), k * 140);
    // At rest: face the camera, then turn ~24 degrees toward the middle and lean back so the screen
    // faces up and out (owner, 2026-12-13). Pulled out: face the visitor, plus their own spin.
    const x = X - W / 2, y = Hh / 2 - Y, faceY = Math.atan2(-x, camZ - k * 140), faceX = Math.atan2(y, camZ - k * 140);
    // Spin: drag sets the speed; let go and it coasts, then settles to the nearest whole turn.
    if (!p.drag) {
      p.ry += p.vy * dt; p.rx += p.vx * dt; p.vy *= Math.exp(-dt * 2.2); p.vx *= Math.exp(-dt * 2.2);
      if (Math.abs(p.vy) < 0.4 && Math.abs(p.vx) < 0.4) {
        const keep = p.want ? 0.0 : 1, tY = Math.round(p.ry / (2 * Math.PI)) * 2 * Math.PI;
        p.ry = mix(p.ry, tY, 1 - Math.exp(-dt * (p.want ? 0.6 : 4) * keep - dt * 0.6));
        p.rx = mix(p.rx, 0, 1 - Math.exp(-dt * (p.want ? 1.2 : 4)));
      }
    }
    const restX = faceX - 0.28 + my * 0.05 + (1 - ease) * 0.3;
    const restY = faceY - side * (0.42 - (1 - ease) * 0.3) + sway * 0.025 + mx * 0.08;
    g.rotation.set(mix(restX, faceX - 0.06, k) + p.rx, mix(restY, faceY - side * 0.12, k) + p.ry, side * 0.02 * (1 - k));
    g.visible = pw > 0;
  }
  let raf = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0;
    if (!place) return;
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    pose(L, t, dt); pose(R, t, dt);
    renderer.render(scene, camera);
    // Keep moving while the first screen is in view.
    if (!reduce && scrollY < innerHeight && !document.hidden) draw(); else last = 0;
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
      p.ry += dy; p.rx = Math.max(-1.2, Math.min(1.2, p.rx + dx));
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
  // The entrance replays whenever the first screen comes back (#hero gets .play again).
  new MutationObserver(() => { if (hero.classList.contains('play')) { enterT = performance.now() / 1000; draw(); } })
    .observe(hero, { attributes: true, attributeFilter: ['class'] });
  hero.classList.add('ph3d-on');
  layout();
  return { layout };
}
