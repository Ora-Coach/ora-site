// Two 3D phones on the first screen (owner, 2026-12-13: "3d and look as realistic as possible"):
// an iPhone with Training on the left and an Android phone with Nutrition on the right, turned toward
// Orbi in the middle. One transparent canvas covers the first screen; the camera is set so one world
// unit is one CSS pixel at depth 0, so the phones sit exactly where the page's layout puts them
// (--pw, --px, --py on #hero). Metal frames and glass reflect a soft studio light, the screens show
// the app as it is, and the phones sway a little and lean toward the cursor.
import * as THREE from 'three';

/** A rounded rectangle centred on 0,0. */
/** Compiles every shader in [scene] (its hidden parts too) without stalling the page: the browser
 *  builds them in the background and the promise settles once they are ready to draw. A plain first
 *  render would compile them on the spot and freeze the page for up to a second. */
function compileQuiet(renderer, scene, camera, warm = false) {
  const hid = []; scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } });
  let p; try { p = renderer.compileAsync(scene, camera); } catch (e) { p = Promise.resolve(); }
  hid.forEach((o) => { o.visible = false; });
  p = Promise.resolve(p).catch(() => {});
  return warm ? p.then(() => warmUp(renderer, scene)) : p;
}
// Even compiled in the background, each shader still holds up the page for 20-50 ms the first time
// it is used (the browser finishes it then). Food, Plans and Customize used to pay that as they slid
// in; here it is paid ahead, one shader at a time, while the page is otherwise idle.
function warmUp(renderer, scene) {
  const progs = new Set();
  scene.traverse((o) => { (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).forEach((m) => { const pr = renderer.properties.get(m).currentProgram; if (pr) progs.add(pr); }); });
  const q = [...progs], idle = window.requestIdleCallback || ((f) => setTimeout(f, 40));
  return new Promise((res) => { const next = () => { const pr = q.shift(); if (!pr) return res(); try { pr.getUniforms(); } catch (e) {} idle(next, { timeout: 400 }); }; idle(next, { timeout: 400 }); });
}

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

// Every phone of a kind has the same shape, so its parts are built once and shared (the lineup has
// 30 phones; building each one's own took a quarter of a second). Geometry can be shared between scenes.
const GEO_CACHE = new Map();
/** Indexed geometries with the same attributes, joined into one. */
// True while the page is gliding between sections (set by the page): background uploads wait.
const busy = () => !!window.oraBusy?.();
// While a 3D canvas is off screen, it clears one pixel once a second. Left idle for a while, its
// first frame back took the graphics card 80-280 ms (Food, Plans and Customize hitched as they slid
// in); kept warm like this it doesn't.
// The 3D scenes draw at most about 60 times a second. On a 120 Hz screen (a MacBook's) they used to
// draw at 120, and Orbi's and the phones' canvases together were more than the graphics card could
// do: the glides between sections dropped frames. Their motion runs on the clock, so it is the same
// speed either way; the page itself, and its scrolling, still run at the screen's full rate.
const FRAME_MS = 1000 / 60 - 3;
function keepWarm(renderer, isSeen) {
  setInterval(() => { if (isSeen() || document.hidden) return; renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true); renderer.clear(); renderer.setScissorTest(false); }, 1000);
}
function mergeGeos(list) {
  const out = new THREE.BufferGeometry(), names = Object.keys(list[0].attributes), idx = []; let base = 0;
  for (const name of names) {
    const sz = list[0].attributes[name].itemSize, arr = new Float32Array(list.reduce((n, g2) => n + g2.attributes[name].array.length, 0)); let o = 0;
    for (const g2 of list) { arr.set(g2.attributes[name].array, o); o += g2.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, sz));
  }
  for (const g2 of list) { const ix = g2.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base); base += g2.attributes.position.count; g2.dispose(); }
  out.setIndex(idx);
  return out;
}
const GEO = (kind, n, make) => { const key = kind + "|" + n, gc = GEO_CACHE.get(key); if (gc) return gc; const g2 = make(); GEO_CACHE.set(key, g2); return g2; };
function phone(kind, tex) {
  const k = KINDS[kind], { W, H, D, edge } = k, g = new THREE.Group(), body = new THREE.Group();
  g.add(body); body.scale.setScalar(1 / W); // the group is 1 unit wide; the page scales it to --pw
  const metal = new THREE.MeshPhysicalMaterial({ color: k.frame, metalness: 1, roughness: k.rough, clearcoat: k.clear, clearcoatRoughness: 0.12 });
  // The frame: flat sides, rounded corners, a softly rounded edge where it meets the glass.
  const geo = GEO(kind, 1, () => new THREE.ExtrudeGeometry(rrect(W - 2 * edge, H - 2 * edge, k.r - edge), {
    depth: D - 2 * edge, bevelEnabled: true, bevelThickness: edge, bevelSize: edge, bevelSegments: 10, curveSegments: 64 }).translate(0, 0, -(D - 2 * edge) / 2));
  body.add(new THREE.Mesh(geo, metal));
  // Front glass: plain black, with no reflections, so the border never lights up (owner: no glare).
  const zf = D / 2 + 0.02;
  // The metal shows as a thin rim (about 1 mm) all round it, as on the real phones.
  const glass = new THREE.Mesh(GEO(kind, 13, () => flat(rrect(W - 2.1, H - 2.1, k.r - 1.05), 64)),
    new THREE.MeshBasicMaterial({ color: 0x040406, toneMapped: false }));
  glass.position.z = zf; body.add(glass);
  // The screen: the app's real screenshot, unlit, with no glare on it.
  const screen = new THREE.Mesh(GEO(kind, 14, () => flat(rrect(k.sw, k.sh, k.sr), 64)), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  screen.material.userData.swap = { uMap2: { value: tex }, uSwap: { value: 0 } };
  screen.position.z = zf + 0.02; screen.name = 'screen'; body.add(screen);
  const top = k.sh / 2, zs = zf + 0.04, black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  if (k.island) {
    const i = k.island, isl = new THREE.Mesh(GEO(kind, 15, () => flat(rrect(i.w, i.h, i.h / 2), 48)), black);
    isl.position.set(0, top - i.top - i.h / 2, zs); body.add(isl);
    // The front camera sits in the island's right end: a faint dark-blue glint.
    const lens = new THREE.Mesh(GEO(kind, 2, () => new THREE.CircleGeometry(i.h * 0.24, 32)), new THREE.MeshBasicMaterial({ color: 0x0b1020 }));
    lens.position.set(i.w / 2 - i.h * 0.55, top - i.top - i.h / 2, zs + 0.01); body.add(lens);
  }
  if (k.hole) {
    const hl = new THREE.Mesh(GEO(kind, 3, () => new THREE.CircleGeometry(k.hole.d / 2 * 0.82, 48)), black);
    hl.position.set(0, top - k.hole.y, zs); body.add(hl);
    const lens = new THREE.Mesh(GEO(kind, 4, () => new THREE.CircleGeometry(k.hole.d / 2 * 0.36, 32)), new THREE.MeshBasicMaterial({ color: 0x0d1424 }));
    lens.position.set(0, top - k.hole.y, zs + 0.01); body.add(lens);
  }
  // Side buttons, standing 0.6 mm proud of the frame. Camera Control is a flush sapphire key in a
  // metal surround.
  for (const [side, y, len, type] of k.buttons) {
    const yy = H / 2 - y;
    if (type === 'cc') {
      const ring = new THREE.Mesh(GEO(kind, `5|${len}`, () => new THREE.CapsuleGeometry(1.25, len - 2.5, 8, 16)), metal);
      ring.position.set(side * (W / 2 - 0.05), yy, 0); ring.rotation.set(0, 0, 0); body.add(ring);
      const key = new THREE.Mesh(GEO(kind, `6|${len}`, () => new THREE.CapsuleGeometry(1.0, len - 2.6, 8, 16)),
        new THREE.MeshPhysicalMaterial({ color: 0x2a2d33, roughness: 0.08, metalness: 0.2, clearcoat: 1 }));
      key.position.set(side * (W / 2 + 0.05), yy, 0); body.add(key);
      continue;
    }
    const b = new THREE.Mesh(GEO(kind, `7|${len}`, () => new THREE.CapsuleGeometry(1.05, len - 2.1, 8, 16)), metal);
    b.scale.set(0.55, 1, 1); b.position.set(side * (W / 2 + 0.05), yy, 0); body.add(b);
  }
  // The bottom edge: USB-C port and speaker holes.
  const dark = new THREE.MeshStandardMaterial({ color: 0x050507, roughness: 0.6 });
  const yb = -H / 2 - 0.01;
  const usb = new THREE.Mesh(GEO(kind, 16, () => flat(rrect(8.9, 3.2, 1.6), 24)), dark); usb.rotation.x = Math.PI / 2; usb.position.set(0, yb, 0); body.add(usb);
  const holes = k.port === 'ios' ? [-1, 1].flatMap(s => [0, 1, 2, 3, 4, 5].map(i => s * (9 + i * 2.1))) : [9, 11.2, 13.4, 15.6, 17.8, 20, -12];
  // All the holes are one mesh (the same circles, placed in the geometry): as separate meshes they
  // were most of the draw calls, a dozen per phone and again for each reflection.
  body.add(new THREE.Mesh(GEO(kind, 'holes', () => mergeGeos(holes.map((x) => new THREE.CircleGeometry(0.62, 16).rotateX(Math.PI / 2).translate(x, yb, 0)))), dark));
  // The back: matte glass, and the camera plateau/bar, so a turned phone looks right from behind.
  const back = new THREE.Group(); back.rotation.y = Math.PI; back.position.z = -D / 2 - 0.02; body.add(back);
  back.add(new THREE.Mesh(GEO(kind, 17, () => flat(rrect(W - 0.5, H - 0.5, k.r - 0.25), 64)), new THREE.MeshPhysicalMaterial({ color: k.frame, roughness: 0.55, metalness: 0.1, clearcoat: 0.3 })));
  const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x05070b, roughness: 0.03, clearcoat: 1, metalness: 0.4 });
  const ringMat = new THREE.MeshPhysicalMaterial({ color: k.frame, metalness: 1, roughness: 0.18 });
  const lens = (x, y, rad, lift) => {
    const ring = new THREE.Mesh(GEO(kind, `9|${rad}|${lift}`, () => new THREE.CylinderGeometry(rad, rad, lift, 48)), ringMat); ring.rotation.x = Math.PI / 2; ring.position.set(x, y, lift / 2); back.add(ring);
    const gl = new THREE.Mesh(GEO(kind, `10|${rad}`, () => new THREE.CircleGeometry(rad * 0.8, 48)), lensMat); gl.position.set(x, y, lift + 0.02); back.add(gl);
  };
  if (kind === 'ios') { // the full-width plateau across the top of the back, three lenses on the left
    const plat = new THREE.Mesh(GEO(kind, 11, () => new THREE.ExtrudeGeometry(rrect(W - 3, 42, 10), { depth: 1.2, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 4, curveSegments: 32 })), metal);
    plat.position.set(0, H / 2 - 23, 0); back.add(plat);
    lens(-22, H / 2 - 12.5, 6.2, 3.2); lens(-22, H / 2 - 31.5, 6.2, 3.2); lens(-8, H / 2 - 22, 6.2, 3.2);
  } else { // the camera bar
    const bar = new THREE.Mesh(GEO(kind, 12, () => new THREE.ExtrudeGeometry(rrect(W - 6, 16, 8), { depth: 2.2, bevelEnabled: true, bevelThickness: 0.5, bevelSize: 0.5, bevelSegments: 4, curveSegments: 32 })), ringMat);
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

/** Each phone comes up through a portal lying flat in the scene: centred on the phone's own middle line
 *  and turned the way the phone faces, its long side along the phone's bottom edge (owner, 2026-12-13).
 *  The portal is a pool of light: the phone stands in it, hidden below its surface, and the surface
 *  ripples out from the phone and faintly reflects it. A bright line marks where the phone goes in;
 *  above it some blocks glow blue. Leaving, the surface rises up the phone and swallows it; arriving,
 *  it sinks back down and lets it out (owner, 2026-12-13).
 *  uEdge is the surface's height and uBand the glowing part above it, in scene units (1 = 1 CSS px);
 *  uEat breaks what is left of the phone into blocks at the very end. The portal and the glow snap to
 *  the city's 4 px blocks. */
const ON_PLANE = /* glsl */`
uniform float uCell, uTime, uCamZ, uW, uShift; uniform vec2 uSize, uView, uAxis, uR, uDir; uniform vec3 uC;
vec2 onPlane(vec2 px) {
  // device px -> place in the portal: x along the phone's width, y behind it, rim at 1. Drawn as it
  // would look at uC, then moved up or down the screen by uShift device px.
  px.y -= uShift;
  vec2 e = px / uSize * uView - uAxis; // uAxis: where the camera looks, in CSS px from the bottom left
  float t = uC.y / (uC.y < 0.0 ? min(e.y, -1.0) : max(e.y, 1.0)); // a pool below eye level, or a portal above it
  vec2 v = vec2(t * e.x - uC.x, uCamZ * (1.0 - t) - uC.z);
  return vec2(dot(v, uDir), dot(v, vec2(uDir.y, -uDir.x))) / uR;
}
float fromRim(vec2 p, float r) { // blocks from the rim, negative inside
  vec2 gr = vec2(length(onPlane(p + vec2(uCell, 0.0))) - r, length(onPlane(p + vec2(0.0, uCell))) - r);
  return (r - 1.0) / max(length(gr), 1e-4);
}
float speck(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
`;
const MELT = /* glsl */`
#include <dithering_fragment>
{
  vec2 c = floor(gl_FragCoord.xy / uCell), p = (c + 0.5) * uCell;
  float up = vWY - uEdge; // height above the surface
  float n = speck(c), m = fract(n * 91.7);
  if (up < 0.0 || n < uEat) discard;
  if (up < uBand) {
    float d = up / uBand, glow = (1.0 - d) * (1.0 - d);
    float loose = uHole * smoothstep(0.10, 0.42, d) * (1.0 - smoothstep(0.55, 1.0, d));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.10, 0.36, 1.0), glow * 0.82);
    // Blocks come and go, each on its own beat, and a lighter shimmer runs up the phone.
    float nl = speck(c + floor(uTime * 2.5 + n * 7.0) * vec2(13.1, 7.7));
    if (nl < loose) gl_FragColor.rgb = mix(vec3(0.06, 0.20, 0.62), vec3(0.14, 0.42, 1.0), 1.0 - d);
    float lit = step(speck(vec2(c.x, c.y - floor(uTime * 7.0 + speck(vec2(c.x, 3.0)) * 20.0))), glow * 0.6);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.42, 0.70, 1.0), lit * 0.75);
  }
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.74, 0.90, 1.0), 1.0 - smoothstep(1.8, 4.2, abs(up - 1.0))); // the line where it crosses
}`;
/** A screen change: the next screen sweeps up from the bottom in 4 px blocks behind a bright edge. */
const SWAP_MAP = /* glsl */`
#ifdef USE_MAP
  float swapV = floor(vMapUv.y * 140.0) / 140.0 + (speck(floor(gl_FragCoord.xy / uCell) + 7.0) - 0.5) * 0.08;
  float swapFront = uSwap * 1.2 - 0.1;
  vec4 sampledDiffuseColor = mix(texture2D(map, vMapUv), texture2D(uMap2, vMapUv), step(swapV, swapFront));
  diffuseColor *= sampledDiffuseColor;
  swapGlow = (1.0 - smoothstep(0.0, 0.05, abs(swapV - swapFront))) * step(0.001, uSwap) * step(uSwap, 0.999);
#endif`;
function melting(g, u) {
  g.traverse((o) => {
    if (!o.isMesh || o.material.userData.melt) return;
    o.material.userData.melt = true;
    o.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying float vWY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
      let f = sh.fragmentShader.replace('#include <dithering_fragment>', MELT);
      const sw = o.material.userData.swap;
      if (sw) {
        Object.assign(sh.uniforms, sw);
        f = 'uniform sampler2D uMap2; uniform float uSwap;\n' + f.replace('void main() {', 'void main() {\n  float swapGlow = 0.0;')
          .replace('#include <map_fragment>', SWAP_MAP)
          .replace(MELT, 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.55, 0.88, 1.0), swapGlow * 0.85);\n' + MELT);
      }
      sh.fragmentShader = 'varying float vWY; uniform float uEdge, uBand, uHole, uEat;\n' + ON_PLANE + f;
    };
  });
}
/** The portal itself. Every 4 px block looks along its own line of sight to the portal's plane, so the
 *  portal has true perspective. The camera is above the plane, so whatever part of the phone is still
 *  standing is always in front of it: the portal simply draws behind. */
function portal(shared, look) {
  const own = { uShift: { value: 0 }, uC: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) }, uW: { value: 1 }, uAmt: { value: 0 }, uOut: { value: 0 }, uMap: { value: look.map }, uInv: { value: new THREE.Matrix4() }, uScr: { value: look.scr }, uBody: { value: look.body } };
  const uni = { ...shared, ...own };
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.9989, 1.0); }', // behind the phones, over their reflections
    fragmentShader: ON_PLANE + /* glsl */`
      uniform float uAmt; uniform sampler2D uMap; uniform mat4 uInv; uniform vec2 uScr, uBody;
      void main() {
        // Nothing near the horizon: the plane is only drawn around the portal.
        float hy = (gl_FragCoord.y - uShift) / uSize.y * uView.y - uAxis.y;
        if (uR.x < 1.0 || (uC.y < 0.0 ? hy > uC.y * 0.5 : hy < uC.y * 0.5)) discard;
        vec2 c = floor(gl_FragCoord.xy / uCell), p = (c + 0.5) * uCell, q = onPlane(p);
        float r = length(q), ang = atan(q.y, q.x), d = fromRim(p, r), n = speck(c);
        vec3 col; float a;
        if (abs(d) <= 0.6) { col = mix(vec3(0.26, 0.56, 1.0), vec3(0.72, 0.89, 1.0), 0.5 + 0.5 * sin(ang * 2.0 - uTime * 1.2)); a = 1.0; }
        else if (d < 0.0) {
          // The pool, like a portal: a slow swirl turning in toward a bright middle, a glowing inner rim,
          // and now and then one soft ripple running out to the rim (owner, 2026-12-13: calmer inside).
          float calm = 1.0 - smoothstep(0.93, 1.0, r);
          float gr = length(vec2(length(onPlane(p + vec2(uCell, 0.0))) - r, length(onPlane(p + vec2(0.0, uCell))) - r));
          col = mix(vec3(0.20, 0.62, 1.0), vec3(0.04, 0.22, 0.58), smoothstep(0.0, 0.85, r));
          float swirl = sin(ang * 3.0 + r * 9.0 - uTime * 0.9);
          col += vec3(0.06, 0.20, 0.42) * smoothstep(0.35, 1.0, swirl) * (0.4 + 0.6 * r) * calm;
          col = mix(col, vec3(0.34, 0.74, 1.0), smoothstep(0.78, 0.98, r) * 0.55); // inner rim glow
          float rr = fract(uTime * 0.28), wave = 0.0, slope = 0.0;
          float ring = step(abs(r - (0.25 + 0.72 * rr)) / max(gr, 1e-4), 0.55) * sin(3.1416 * rr) * 0.45;
          col = mix(col, vec3(0.55, 0.88, 1.0), ring);
          slope = sin(3.1416 * rr) * exp(-pow((r - (0.25 + 0.72 * rr)) * 9.0, 2.0)) * calm;
          // A faint reflection of the phone, bent by the ripples: follow the view ray off the surface
          // to the phone's front.
          vec2 e = (p - vec2(0.0, uShift)) / uSize * uView - uAxis;
          float t = uC.y / (uC.y < 0.0 ? min(e.y, -1.0) : max(e.y, 1.0));
          vec3 H = vec3(t * e.x, uC.y, uCamZ * (1.0 - t)), dv = normalize(vec3(e.x, e.y, -uCamZ));
          vec2 qw = q.x * uDir + q.y * vec2(uDir.y, -uDir.x), aw = qw / max(length(qw), 1e-3);
          vec3 rd = reflect(dv, normalize(vec3(aw.x * slope * 0.16, 1.0, aw.y * slope * 0.16)));
          vec3 P = (uInv * vec4(H, 1.0)).xyz, D = (uInv * vec4(rd, 0.0)).xyz;
          float s = -P.z / D.z; vec2 hit = P.xy + D.xy * s, uv = hit / uScr + 0.5;
          if (s > 0.0 && abs(hit.x) < uBody.x * 0.5 && abs(hit.y) < uBody.y * 0.5) {
            vec3 m = all(lessThan(abs(uv - 0.5), vec2(0.5))) ? texture2D(uMap, uv).rgb * 1.6 : vec3(0.10, 0.12, 0.17);
            col = mix(col, m + vec3(0.02, 0.14, 0.34), 0.34 * calm);
          }
          a = 0.97;
        } else {
          col = vec3(0.16, 0.44, 1.0); a = 0.30 * exp(-(d - 0.6) / 2.2); // a soft glow
          // Ripples outside the rim: thin rings spreading out and fading, measured on the pool's own
          // plane so the far side keeps the right perspective (owner, 2026-12-13).
          float gro = length(vec2(length(onPlane(p + vec2(uCell, 0.0))) - r, length(onPlane(p + vec2(0.0, uCell))) - r));
          for (int i = 0; i < 2; i++) {
            float ph = fract(uTime * 0.35 + float(i) * 0.5), at = 1.04 + ph * 0.32;
            float ring = step(abs(r - at) / max(gro, 1e-4), 0.55) * (1.0 - ph) * (1.0 - ph);
            col = mix(col, vec3(0.42, 0.80, 1.0), ring); a = max(a, ring * 0.8);
          }
        }
        gl_FragColor = vec4(col, a * uAmt);
      }`,
  }));
  ring.frustumCulled = false; ring.renderOrder = 1;
  // Pixels lift off the phone where it breaks up; pulled out, they stay low, by its bottom edge.
  const N = 44, seed = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uCell, uTime, uW, uOut, uShift; uniform vec2 uSize, uDir; uniform vec3 uC; varying float vA;
      void main() {
        float life = fract(position.z + uTime * (0.10 + 0.12 * position.y));
        vec2 at = uDir * (position.x - 0.5) * uW * mix(0.96, 1.2, uOut) + vec2(-uDir.y, uDir.x) * uW * 0.09;
        vec3 w = uC + vec3(at.x + sin(uTime * 0.8 + position.z * 30.0) * 5.0, (uC.y < 0.0 ? 1.0 : -1.0) * (6.0 + life * mix(125.0, 60.0, uOut)), at.y);
        vec4 cp = projectionMatrix * viewMatrix * vec4(w, 1.0);
        vec2 px = (floor(((cp.xy / cp.w * 0.5 + 0.5) * uSize + vec2(0.0, uShift)) / uCell) + 0.5) * uCell;
        gl_Position = vec4((px / uSize * 2.0 - 1.0) * cp.w, cp.zw);
        gl_PointSize = uCell; vA = smoothstep(0.0, 0.12, life) * (1.0 - life);
      }`,
    fragmentShader: 'uniform float uAmt; varying float vA; void main() { gl_FragColor = vec4(0.36, 0.66, 1.0, vA * uAmt); }',
  }));
  pts.frustumCulled = false; pts.renderOrder = 3;
  // And a few off the rim of the pool.
  const M = 12, rs = new Float32Array(M * 3); for (let i = 0; i < M * 3; i++) rs[i] = Math.random();
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rs, 3));
  const rim = new THREE.Points(rg, new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uCell, uTime, uShift; uniform vec2 uSize, uR, uDir; uniform vec3 uC; varying float vA;
      void main() {
        float life = fract(position.z + uTime * (0.07 + 0.08 * position.y)), an = position.x * 6.2832;
        vec2 at = uDir * cos(an) * uR.x + vec2(uDir.y, -uDir.x) * sin(an) * uR.y;
        vec4 cp = projectionMatrix * viewMatrix * vec4(uC + vec3(at.x, (uC.y < 0.0 ? 1.0 : -1.0) * (4.0 + life * 70.0), at.y), 1.0);
        vec2 px = (floor(((cp.xy / cp.w * 0.5 + 0.5) * uSize + vec2(0.0, uShift)) / uCell) + 0.5) * uCell;
        gl_Position = vec4((px / uSize * 2.0 - 1.0) * cp.w, cp.zw);
        gl_PointSize = uCell; vA = smoothstep(0.0, 0.15, life) * (1.0 - life) * 0.8;
      }`,
    fragmentShader: 'uniform float uAmt; varying float vA; void main() { gl_FragColor = vec4(0.36, 0.66, 1.0, vA * uAmt); }',
  }));
  rim.frustumCulled = false; rim.renderOrder = 3;
  return { ring, pts, rim, own };
}

/** The first screen's two phones. [sets]: for the iPhone, then the Pixel, a list of [name, image]; each
 *  phone shows its screens in turn (owner, 2026-12-13: the old screen showcase folded in here). */
export function createPhones(hero, sets) {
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

  const images = [0, 1]; // the entrance waits for each phone's first screen, so none arrives blank
  let loaded = 0;
  let ready = false; // the shaders are compiled before the first frame, so the entrance doesn't freeze the page
  let isReady; const whenReady = new Promise((res) => { isReady = res; }); // the page's entrance waits for this
  // Each screen goes to the graphics card as soon as it arrives, one per frame, instead of all on the frame that first shows it.
  const upQ = []; let upRaf = 0;
  const pump = () => { upRaf = 0; if (busy()) { upRaf = requestAnimationFrame(pump); return; } const t = upQ.shift(); if (t) { renderer.initTexture(t); upRaf = requestAnimationFrame(pump); } }; // not while the page glides
  const queueUp = (t) => { if (!t.image) return; upQ.push(t); if (!upRaf) upRaf = requestAnimationFrame(pump); };
  const got = () => { if (++loaded === images.length) compileQuiet(renderer, scene, camera).then(() => { tex.forEach((set) => renderer.initTexture(set[0])); ready = true; isReady(); if (hero.classList.contains('play')) arrive(0); draw(); }); };
  const load = (src, cb) => { const t = new THREE.TextureLoader().load(src, cb, undefined, cb); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const tex = sets.map((set) => set.map(([, src], i) => { const t = load(src, i ? () => { t.ready = true; queueUp(t); } : () => { t.ready = true; got(); }); return t; }));
  const L = phone('ios', tex[0][0]), R = phone('and', tex[1][0]);
  // Lean back in the phone's own frame first, then turn toward the middle: no sideways slant.
  L.rotation.order = R.rotation.order = 'YXZ';
  scene.add(L, R);
  const shared = { uCell: { value: 4 }, uTime: { value: 0 }, uCamZ: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uView: { value: new THREE.Vector2(1, 1) }, uAxis: { value: new THREE.Vector2(0.5, 0.5) } };
  const fx = new Map([L, R].map((g) => {
    const k = KINDS[g === L ? 'ios' : 'and'], scr = g.getObjectByName('screen');
    const e = portal(shared, { map: scr.material.map, scr: new THREE.Vector2(k.sw, k.sh), body: new THREE.Vector2(k.W, k.H) });
    const { uC, uR, uDir, uW } = e.own;
    const u = { uEdge: { value: 0 }, uBand: { value: 1 }, uHole: { value: 0 }, uEat: { value: 0 }, ...shared, uC, uR, uDir, uW };
    melting(g, u); scene.add(e.ring, e.pts, e.rim);
    e.scr = scr;
    return [g, { u, ...e }];
  }));

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, Hh = 0, camZ = 1, place = null, mx = 0, my = 0, last = 0;
  function layout() {
    W = hero.clientWidth; Hh = hero.clientHeight;
    renderer.setSize(W, Hh, false);
    const pr = renderer.getPixelRatio(); shared.uSize.value.set(W * pr, Hh * pr); shared.uView.value.set(W, Hh); shared.uAxis.value.set(W / 2, Hh / 2); shared.uCell.value = 4 * pr;
    camZ = (Hh / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    shared.uCamZ.value = camZ;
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
      const w = p.go ? 6.2 : 7, z = p.go ? 0.82 : 1; // in: a touch of overshoot; out: quick and clean
      for (let i = 0; i < 4; i++) { p.vh += (w * w * (p.go - p.here) - 2 * z * w * p.vh) * dt / 4; p.here += p.vh * dt / 4; }
    }
    const gone = 1 - p.here, sway = reduce ? 0 : Math.sin(t * 0.9 + (side < 0 ? 0 : 2));
    // Pulled out: the whole phone in view, a little forward and a little bigger.
    p.out = mix(p.out, p.want, 1 - Math.exp(-dt * 7));
    const k = p.out * p.out * (3 - 2 * p.out);
    // Out, it rises out of the pool, which stays where it is and only widens (owner, 2026-12-13): its
    // bottom edge stays in the pool and its top stops just under the headline. It comes 40 px forward.
    const FWD = 40, near = camZ / (camZ - FWD), topOut = place.top + 12, pool = p.plane ?? -Hh * 0.4;
    const big = Math.max(0.6, Math.min(1.12, ((Hh / 2 - topOut) / near - pool) / (h * 0.97)));
    // Keep the whole pulled-out phone on screen (its turn adds a little width).
    const wOut = pw * big * near * 1.15, cxS = side < 0 ? Math.max(cx, wOut / 2 + 20) : Math.min(cx, W - wOut / 2 - 20);
    const cxOut = (cxS - W / 2) / near + W / 2, X = mix(cx, cxOut, k), wy = mix(Hh / 2 - cy, pool + h * big * 0.47, k);
    g.scale.setScalar(pw * mix(1, big, k));
    g.position.set(X - W / 2, wy + sway * 6 * (1 - k), k * FWD);
    // At rest: face the camera, then turn ~24 degrees toward the middle and lean back so the screen
    // faces up and out (owner, 2026-12-13). Pulled out: face the visitor, plus their own spin.
    const x = X - W / 2, y = wy, faceY = Math.atan2(-x, camZ - k * FWD), faceX = Math.atan2(y, camZ - k * FWD);
    // Turn: drag sets the speed; let go and it coasts, then settles facing front. It stops at about
    // 45 degrees, so the back never shows (owner, 2026-12-13).
    if (!p.drag) {
      p.ry = Math.max(-TURN, Math.min(TURN, p.ry + p.vy * dt)); p.rx = Math.max(-TILT, Math.min(TILT, p.rx + p.vx * dt)); p.vy *= Math.exp(-dt * 2.2); p.vx *= Math.exp(-dt * 2.2);
      if (Math.abs(p.vy) < 0.4 && Math.abs(p.vx) < 0.4) {
        p.ry = mix(p.ry, 0, 1 - Math.exp(-dt * (p.want ? 1.2 : 4)));
        p.rx = mix(p.rx, 0, 1 - Math.exp(-dt * (p.want ? 1.2 : 4)));
      }
    }
    const restX = faceX - 0.16 + my * 0.05;
    const restY = faceY - side * 0.42 + sway * 0.025 + mx * 0.08;
    g.rotation.set(mix(restX, faceX - 0.06, k) + p.rx, mix(restY, faceY - side * 0.12, k) + p.ry, side * 0.02 * (1 - k));
    // The portal's plane lies as low as it can with its near rim 40 px above the bottom; pulled out, it opens
    // wider. Its centre is where the phone's own middle
    // line (through its width and its thickness) crosses the plane, and it turns with the phone.
    const f = fx.get(g), hw = h * mix(1, big, k), c = f.own.uC.value;
    const R0 = pw * 0.64, R1 = Math.min(pw * big * 0.78, ((side < 0 ? cxS : W - cxS) - 10) / near);
    g.updateMatrixWorld();
    const mid = P1.set(0, 0, 0).applyMatrix4(g.matrixWorld), up = P2.set(0, 1, 0).transformDirection(g.matrixWorld);
    const dir = f.own.uDir.value.set(g.matrixWorld.elements[0], g.matrixWorld.elements[2]).normalize();
    const DEEP = 0.7, reach = mix(R0, R1, k) * Math.hypot(dir.y, DEEP * dir.x); // how far its near rim comes forward
    let y0 = -Hh / 2 * 0.86, zc = 0;
    for (let i = 0; i < 3; i++) { zc = mid.z + up.z * (y0 - mid.y) / up.y; y0 = -(Hh / 2 - 40) * (camZ - zc - reach) / camZ; } // 40 px below the near rim for the outer ripples
    // Leaving, the surface climbs the phone and swallows it, then the pool closes; arriving, the pool
    // opens and the surface sinks to let the phone out. It stops below eye level (the camera's
    // height), where a flat pool would turn edge-on; the last of the phone breaks into blocks there.
    const g01 = Math.min(1, Math.max(0, gone)), ss = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
    const sweep = reduce ? 0 : ss(0, 0.78, g01), open = reduce ? 1 : 1 - ss(0.8, 1, g01);
    p.plane = y0; const restAlong = (y0 - mid.y) / up.y;
    const topAlong = Math.max(restAlong, (Math.min(mid.y + up.y * (hw / 2 + 8), -0.2 * Hh) - mid.y) / up.y);
    const along = mix(restAlong, topAlong, sweep), plane = mid.y + up.y * along;
    c.copy(mid).addScaledVector(up, along);
    p.cut = plane; // the pool's surface height: the phone below it is hidden
    const Ra = mix(R0, R1, k) * open * (2 - open) * (1 - 0.3 * sweep); f.own.uR.value.set(Ra, Ra * DEEP); f.own.uW.value = pw * mix(1, big, k); f.own.uOut.value = k;
    f.own.uAmt.value = open; f.own.uInv.value.copy(f.scr.matrixWorld).invert();
    f.u.uEdge.value = plane; f.u.uBand.value = mix(mix(66, 30, k), 48, sweep); f.u.uHole.value = mix(0.42, 0.34, k);
    f.u.uEat.value = reduce ? 0 : ss(0.5, 0.92, g01);
    g.visible = pw > 0 && p.here > 0.01;
    f.ring.visible = pw > 0 && open > 0.01; f.pts.visible = f.rim.visible = !reduce && f.ring.visible;
  }
  // Screens take turns: each phone moves on every 5 s, the Pixel half a beat after the iPhone. A
  // lifted phone waits; a click on it, or on its dots, moves on at once.
  const CYCLE = 5, SWAP = 0.9;
  [L, R].forEach((g, i) => { const p = st.get(g); p.set = i; p.idx = 0; p.swap = null; p.nextAt = performance.now() / 1000 + 4 + i * 2.5; });
  function show(g, to) {
    const p = st.get(g), t = performance.now() / 1000, T = tex[p.set];
    if (p.swap || to === p.idx || !T[to].ready) { if (!T[to].ready) p.nextAt = t + 1; return; }
    const m = fx.get(g).scr.material, sw = m.userData.swap;
    if (reduce) { m.map = T[to]; p.idx = to; fx.get(g).own.uMap.value = T[to]; draw(); return; }
    sw.uMap2.value = T[to]; sw.uSwap.value = 0; p.swap = { to, t0: t }; p.nextAt = t + SWAP + CYCLE; draw();
  }
  function cycle(t) {
    for (const g of [L, R]) {
      const p = st.get(g), m = fx.get(g).scr.material, sw = m.userData.swap, n = tex[p.set].length;
      if (p.swap) {
        const k = (t - p.swap.t0) / SWAP;
        if (k >= 1) { m.map = tex[p.set][p.swap.to]; fx.get(g).own.uMap.value = m.map; sw.uSwap.value = 0; p.idx = p.swap.to; p.swap = null; }
        else sw.uSwap.value = k;
      } else if (p.want || p.here < 0.99) p.nextAt = Math.max(p.nextAt, t + 3);
      else if (!reduce && n > 1 && t > p.nextAt) show(g, (p.idx + 1) % n);
    }
  }
  // Under a lifted phone: the screen's name and a dot for each screen.
  const tag = [L, R].map((g) => {
    const p = st.get(g), el = document.createElement('div');
    el.className = 'phlabel'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<b></b>' + sets[p.set].map((_, i) => `<i data-i="${i}"></i>`).join('');
    el.addEventListener('click', (e) => { const d = e.target.closest('i'); if (d) show(g, +d.dataset.i); });
    hero.appendChild(el); return el;
  });
  const V = new THREE.Vector3();
  function labels() {
    [L, R].forEach((g, i) => {
      const p = st.get(g), el = tag[i], on = p.out > 0.6 && p.here > 0.99;
      el.classList.toggle('on', on);
      if (!on && !el.dataset.was) return;
      el.dataset.was = on ? '1' : '';
      const idx = p.swap ? p.swap.to : p.idx;
      el.firstChild.textContent = sets[p.set][idx][0];
      [...el.querySelectorAll('i')].forEach((d, j) => d.classList.toggle('on', j === idx));
      V.copy(fx.get(g).own.uC.value).project(camera);
      el.style.left = ((V.x + 1) / 2 * W).toFixed(1) + 'px';
    });
  }
  let raf = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(frame); }
  let drewAt = 0;
  function frame() {
    raf = 0;
    if (!place || !ready) return;
    if (performance.now() - drewAt < FRAME_MS) { raf = requestAnimationFrame(frame); return; } drewAt = performance.now(); // at most ~60 a second
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t; shared.uTime.value = t % 1000;
    pose(L, t, dt); pose(R, t, dt); cycle(t); labels();
    // Drawn only while the first screen shows: off it, a render still woke this full-screen canvas on
    // the graphics card, a 50-90 ms stall at the start of every glide between sections.
    if (scrollY < Hh || !Hh) renderer.render(scene, camera);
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
    // Only the part above the pool counts: what is below its surface isn't drawn.
    for (const h of ray.intersectObjects([L, R], true)) {
      let o = h.object; while (o.parent && o.parent !== scene) o = o.parent;
      if (h.point.y >= fx.get(o).u.uEdge.value) return o;
    }
    return null;
  }
  // A lifted phone stays lifted while the pointer is anywhere on or near it (24 px), so hovering its
  // edge doesn't flip it up and down as it moves under the pointer; it drops 150 ms after the
  // pointer is clearly away.
  const corner = new THREE.Vector3();
  function near(g, e) {
    if (scrollY > innerHeight * 0.5) return false;
    const r = canvas.getBoundingClientRect(), hh = KINDS[g === L ? 'ios' : 'and'].h / 2;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [a, b] of [[-0.5, -hh], [0.5, -hh], [-0.5, hh], [0.5, hh]]) {
      corner.set(a, b, 0).applyMatrix4(g.matrixWorld).project(camera);
      const x = r.left + (corner.x + 1) / 2 * r.width, y = r.top + (1 - corner.y) / 2 * r.height;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return e.clientX > x0 - 24 && e.clientX < x1 + 24 && e.clientY > y0 - 24 && e.clientY < y1 + 24;
  }
  let dropTo = 0;
  function hover(e) {
    if (over && e.target.closest && e.target.closest('.phlabel')) { clearTimeout(dropTo); dropTo = 0; return; }
    const g = hit(e);
    if (g || !over || !near(over, e)) {
      if (g || !over) { clearTimeout(dropTo); dropTo = 0; setOver(g); }
      else if (!dropTo) dropTo = setTimeout(() => { dropTo = 0; setOver(null); }, 150);
    } else { clearTimeout(dropTo); dropTo = 0; }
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
    hover(e);
  });
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const g = hit(e); if (!g) return;
    e.preventDefault(); setOver(g);
    const p = st.get(g); p.drag = true; p.vx = p.vy = 0;
    drag = { g, x: e.clientX, y: e.clientY, t: performance.now() / 1000, x0: e.clientX, y0: e.clientY, t0: performance.now() };
    document.documentElement.style.cursor = 'grabbing';
  });
  addEventListener('pointerup', (e) => {
    if (!drag) return;
    const p = st.get(drag.g); p.drag = false;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5 && performance.now() - drag.t0 < 400) show(drag.g, (p.idx + 1) % tex[p.set].length);
    // A last move older than 0.1 s means the pointer stopped before letting go: no coast.
    if (performance.now() / 1000 - drag.t > 0.1) p.vx = p.vy = 0;
    p.vy = Math.max(-14, Math.min(14, p.vy)); p.vx = Math.max(-6, Math.min(6, p.vx));
    drag = null; hover(e); if (over) document.documentElement.style.cursor = 'grab';
  });
  document.addEventListener('pointerleave', () => { if (!drag) { clearTimeout(dropTo); dropTo = 0; setOver(null); } });
  addEventListener('scroll', () => { const y = scrollY; if (!drag && y > innerHeight * 0.3) setOver(null); if (y < Hh) draw(); }, { passive: true }); // only near the top: it rendered on every scroll anywhere on the page
  document.addEventListener('visibilitychange', draw);
  addEventListener('ora-hero-layout', layout);
  keepWarm(renderer, () => !Hh || scrollY < Hh);
  // They arrive each time the first screen comes back (#hero gets .play) and leave when it loses it.
  let playing = hero.classList.contains('play');
  new MutationObserver(() => {
    const now = hero.classList.contains('play'); if (now === playing) return;
    playing = now; if (now) arrive(0.2); else { setOver(null); leave(); }
    draw();
  }).observe(hero, { attributes: true, attributeFilter: ['class'] });
  // Each phone's outline on screen (client px), following its rounded corners, with how far it is
  // pulled out (hovered): for Orbi's hold on it.
  const QV = new THREE.Vector3();
  const outline = (k) => {
    const hw = 0.5, hh = k.h / 2, r = k.r / k.W, pts = [], arc = (cx, cy, a0) => { for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    arc(hw - r, hh - r, 0); arc(-hw + r, hh - r, Math.PI / 2); arc(-hw + r, -hh + r, Math.PI); arc(hw - r, -hh + r, Math.PI * 1.5);
    return pts;
  };
  const shapes = { ios: outline(KINDS.ios), and: outline(KINDS.and) };
  function quads() {
    const r = canvas.getBoundingClientRect();
    const at = (g, a, b) => { QV.set(a, b, 0).applyMatrix4(g.matrixWorld).project(camera); return [r.left + (QV.x + 1) / 2 * r.width, r.top + (1 - QV.y) / 2 * r.height]; };
    return [L, R].map((g) => {
      const p = st.get(g), kind = g === L ? 'ios' : 'and', k = KINDS[kind];
      if (!g.visible || p.here < 0.3) return null;
      // Held while hovered; a screen change only ripples his eyes (owner, 2026-12-14).
      const sw = p.swap ? Math.sin(Math.PI * Math.min(1, (performance.now() / 1000 - p.swap.t0) / SWAP)) ** 0.5 : 0;
      // Only the part above the pool's surface, so the glow never lights the hidden part below it.
      const m = g.matrixWorld.elements, f = ([a, b]) => m[1] * a + m[5] * b + m[13] - (p.cut ?? -1e9), pts = shapes[kind], vis = [];
      pts.forEach((A, n) => {
        const B = pts[(n + 1) % pts.length], fa = f(A), fb = f(B);
        if (fa >= 0) vis.push(A);
        if ((fa >= 0) !== (fb >= 0)) { const k2 = fa / (fa - fb); vis.push([A[0] + (B[0] - A[0]) * k2, A[1] + (B[1] - A[1]) * k2]); }
      });
      // The threads go to the phone's top and bottom corners on Orbi's side (owner, 2026-12-14): the
      // left phone's right-hand corners, the right phone's left-hand ones (the bottom one at the pool).
      const path = vis.map(([a, b]) => at(g, a, b)), eye = g === L ? 0 : 1, sd = g === L ? 1 : -1;
      const best = (f) => path.reduce((m, q) => (f(q) > f(m) ? q : m), path[0]);
      const to = path.length ? [[...best(([x, y]) => sd * x - y), eye], [...best(([x, y]) => sd * x + y), eye]] : null;
      return { here: p.here, hold: Math.min(1, p.out * 1.4), swap: sw, path, top: at(g, 0, k.h / 2), bot: at(g, 0, -k.h / 2), mid: at(g, 0, k.h * 0.12), eye, to };
    });
  }
  layout();
  return { layout, quads, whenReady };
}

/** The phones in a section beside its text (owner, 2026-12-13: real phones, styled like a product site,
 *  each section its own arrangement). [screens]: [kind, image] for each phone. Layouts:
 *  - 'fan': the two phones fanned out from one point near the bottom, like a hand of cards, floating.
 *  - 'stagger': both standing on a glossy floor, one nearer and one farther back, turned toward the
 *    text, each reflected below in a fade of 4 px blocks.
 *  The phones lean a little toward the pointer; the one under it lifts. Draws only while in view. */
export function createShowcase(stage, { layout, screens, chips = [] }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ph3d-sc'; canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  stage.appendChild(canvas);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio(), 0.02).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-1, 1.4, 1.2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x3d8bff, 0.8); rim.position.set(0, -0.3, -1); scene.add(rim);
  const fov = 30, camera = new THREE.PerspectiveCamera(fov, 1, 10, 20000);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const u = { uFloor: { value: -1e5 }, uFade: { value: 100 }, uCell: { value: 4 } };
  let pending = screens.length; const texs = [];
  const load = (src) => { const t = new THREE.TextureLoader().load(src, () => { pending--; draw(); }, undefined, () => { pending--; }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texs.push(t); return t; };
  // Shaders compile in the background and the screens go to the graphics card one per frame, all before
  // the first frame is drawn, so reaching the section never stalls.
  let ready = false, prepping = false;
  const prep = () => { if (prepping) return; prepping = true; compileQuiet(renderer, scene, camera, true).then(() => {
    const q = texs.filter((t) => t.image); const next = () => { const t = q.shift(); if (t) { renderer.initTexture(t); requestAnimationFrame(next); } else { ready = true; draw(); } }; next(); }); };
  // Each phone hangs from a pivot (its bottom centre). With a floor, a mirrored copy hangs below it.
  const root = new THREE.Group(), mirror = new THREE.Group(), mirrorIn = new THREE.Group(); scene.add(root); mirror.add(mirrorIn);
  // Coming into view, each phone rises out of a pool of light on the floor, as on the first screen,
  // and the pool closes once the whole phone is out; leaving, it opens again and swallows the phone
  // (owner, 2026-12-14). uEdge: the pool's surface; nothing of the phone (or its reflection) shows
  // below it. uGlow: the blue band and bright line above the surface, off once the pool is gone.
  const shared = { uCell: u.uCell, uTime: { value: 0 }, uCamZ: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uView: { value: new THREE.Vector2(1, 1) }, uAxis: { value: new THREE.Vector2() } };
  let items0 = 0;
  const items = screens.map(([kind, src]) => {
    const g = phone(kind, load(src)), pivot = new THREE.Group(), h = KINDS[kind].h;
    g.rotation.order = 'YXZ'; g.position.y = h / 2; pivot.add(g); root.add(pivot);
    const scr = g.getObjectByName('screen'), k0 = KINDS[kind];
    const pool = portal(shared, { map: scr.material.map, scr: new THREE.Vector2(k0.sw, k0.sh), body: new THREE.Vector2(k0.W, k0.H) });
    scene.add(pool.ring, pool.pts, pool.rim);
    // The first phone comes up out of a pool on the floor, the second down out of a portal above it
    // (owner, 2026-12-14). uUp: 1 shows what is above the surface, -1 what is below.
    const mu = { uEdge: { value: -1e5 }, uBand: { value: 48 }, uHole: { value: 0.42 }, uEat: { value: 0 }, uGlow: { value: 0 }, uUp: { value: items0++ ? -1 : 1 }, uTime: shared.uTime };
    g.traverse((o) => { if (!o.isMesh) return; o.material.side = THREE.DoubleSide;
      o.material.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u, mu);
        sh.vertexShader = 'varying float vWY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
        sh.fragmentShader = 'varying float vWY; uniform float uFloor, uFade, uCell;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
          if (vWY < uFloor) { // the reflection: dimmer and bluer with depth, fading out in blocks
            float d = (uFloor - vWY) / uFade, n = fract(sin(dot(floor(gl_FragCoord.xy / uCell), vec2(12.9898, 78.233))) * 43758.5453);
            if (d > n * 0.85 + 0.1) discard;
            gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.42, vec3(0.05, 0.16, 0.45), 0.35 + 0.4 * d);
          }
          {
            vec2 c = floor(gl_FragCoord.xy / uCell);
            float wy = vWY < uFloor ? 2.0 * uFloor - vWY : vWY, up = (wy - uEdge) * uUp; // the reflection melts with its phone
            float n = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
            if (up < 0.0 || n < uEat) discard;
            if (up < uBand && uGlow > 0.0) {
              float d = up / uBand, glow = (1.0 - d) * (1.0 - d) * uGlow;
              float loose = uHole * smoothstep(0.10, 0.42, d) * (1.0 - smoothstep(0.55, 1.0, d)) * uGlow;
              gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.10, 0.36, 1.0), glow * 0.82);
              vec2 cc = c + floor(uTime * 2.5 + n * 7.0) * vec2(13.1, 7.7);
              if (fract(sin(dot(cc, vec2(12.9898, 78.233))) * 43758.5453) < loose) gl_FragColor.rgb = mix(vec3(0.06, 0.20, 0.62), vec3(0.14, 0.42, 1.0), 1.0 - d);
            }
            gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.74, 0.90, 1.0), (1.0 - smoothstep(1.8, 4.2, abs(up - 1.0))) * uGlow);
          }
          gl_FragDepth = vWY < uFloor ? 0.999 + 0.001 * gl_FragCoord.z : gl_FragCoord.z; // reflections behind the portals`);
        sh.fragmentShader = 'uniform float uEdge, uBand, uHole, uEat, uGlow, uUp, uTime;\n' + sh.fragmentShader;
      }; });
    // An invisible stand-in where the phone rests, so the hover doesn't let go as the phone moves.
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(1, h), new THREE.MeshBasicMaterial({ visible: false })); root.add(hit);
    // A slightly bigger one that keeps the hover once it has it, so the edges don't flicker.
    const keep = new THREE.Mesh(new THREE.PlaneGeometry(1.18, h * 1.06), new THREE.MeshBasicMaterial({ visible: false })); root.add(keep);
    return { g, pivot, h, kind, hit, keep, pool, mu, scr, lift: 0, want: 0 };
  });
  if (layout === 'stagger') { mirror.scale.y = -1; scene.add(mirror); for (const it of items) { it.m = it.pivot.clone(); mirrorIn.add(it.m); } }
  // A soft pool of light on the floor under each phone (stagger), or behind the fan.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uA: { value: new THREE.Vector4() }, uB: { value: new THREE.Vector4() }, uCell: u.uCell },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform vec4 uA, uB; uniform float uCell;
      float spot(vec2 p, vec4 s) { vec2 q = (p - s.xy) / s.zw; return exp(-dot(q, q) * 2.2); }
      void main() { vec2 p = (floor(gl_FragCoord.xy / uCell) + 0.5) * uCell;
        float a = spot(p, uA) + spot(p, uB);
        gl_FragColor = vec4(0.10, 0.36, 1.0, min(0.5, a * 0.42)); }`,
  }));
  glow.frustumCulled = false; glow.renderOrder = -1; scene.add(glow);

  let W = 1, Hh = 1, camZ = 1, pw = 0, mx = 0, my = 0, tx = 0, ty = 0, seen = false, last = 0;
  setTimeout(() => keepWarm(renderer, () => seen), 0);
  function layoutNow() {
    W = stage.clientWidth; Hh = stage.clientHeight; if (!W || !Hh) return;
    const big = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--big')) || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio * big, 2.5));
    // The canvas covers the whole section, not just the stage, so a phone swinging out or coming
    // forward is never cut off at an invisible edge (owner, 2026-12-14). The scene still centres on
    // the stage: the camera looks at its middle, and the canvas reaches past it on every side.
    const sec = stage.closest('section') || stage, sr = sec.getBoundingClientRect(), st = stage.getBoundingClientRect();
    pad = { l: Math.max(0, (st.left - sr.left) / big), r: Math.max(0, (sr.right - st.right) / big), t: Math.max(0, (st.top - sr.top) / big), b: Math.max(0, (sr.bottom - st.bottom) / big) };
    CW = W + pad.l + pad.r; CH = Hh + pad.t + pad.b;
    Object.assign(canvas.style, { inset: 'auto', left: -pad.l + 'px', top: -pad.t + 'px', width: CW + 'px', height: CH + 'px' });
    renderer.setSize(CW, CH, false); u.uCell.value = 4 * renderer.getPixelRatio() / big;
    camZ = (Hh / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    camera.aspect = W / Hh; camera.position.set(0, 0, camZ);
    camera.setViewOffset(W, Hh, -pad.l, -pad.t, CW, CH); camera.updateProjectionMatrix();
    const prr = renderer.getPixelRatio(); shared.uSize.value.set(CW * prr, CH * prr); shared.uView.value.set(CW, CH); shared.uAxis.value.set(pad.l + W / 2, pad.b + Hh / 2); shared.uCamZ.value = camZ;
    const hMax = Math.max(...items.map((it) => it.h));
    // Bigger, side by side, so neither covers the other (owner, 2026-12-14).
    pw = layout === 'fan' ? Math.min(W * 0.41, Hh * 0.84 / hMax) : Math.min(W * 0.41, Hh * 0.8 / hMax);
    // Where the callouts may go, in stage px: right of the text column, and clear of the window's edge.
    const copy = sec.querySelector('.copy'), cr = copy && getComputedStyle(copy).display !== 'none' ? copy.getBoundingClientRect() : null;
    chipMin = ((cr && cr.right < st.left + st.width / 2 ? cr.right + 24 : 16) - st.left) / big;
    chipMax = (innerWidth - 56 - st.left) / big;
    chipEls.forEach((c) => { c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; });
    draw();
  }
  let chipMin = 0, chipMax = 1e4, pad = { l: 0, r: 0, t: 0, b: 0 }, CW = 1, CH = 1;
  const mix = (a, b, k) => a + (b - a) * k, P = new THREE.Vector3();
  function pose(t, dt) {
    tx = mix(tx, mx, 1 - Math.exp(-dt * 3)); ty = mix(ty, my, 1 - Math.exp(-dt * 3));
    root.rotation.set(ty * 0.08, tx * 0.16, 0);
    const sway = reduce ? 0 : 1;
    items.forEach((it, i) => {
      it.lift = mix(it.lift, it.want, 1 - Math.exp(-dt * 5));
      const side = i ? 1 : -1, h = it.h * pw, ease = (v) => v * v * (3 - 2 * v), k = ease(it.lift), ko = ease(items[1 - i].lift);
      it.g.scale.setScalar(pw); it.g.position.y = h / 2; it.hit.scale.setScalar(pw); // standing on its pivot
      if (layout === 'fan') {
        // Floating side by side, turned toward each other, drifting gently out of step. The one under
        // the pointer swings round to face you and comes forward; the other eases back a little
        // (owner, 2026-12-14).
        const y0 = -h / 2 + (i ? Hh * 0.03 : -Hh * 0.03);
        it.pivot.position.set(side * pw * 0.62 * (1 - 0.1 * k), y0 + k * 8 + sway * Math.sin(t * 0.75 + i * 2.4) * 5, (i ? -40 : 20) + k * 110 - ko * 60);
        it.pivot.rotation.set(0, 0, sway * Math.sin(t * 0.6 + i * 2) * 0.008 * (1 - k));
        it.g.rotation.set(-0.03 * (1 - k), -side * 0.32 * (1 - k), 0);
        it.hit.position.set(side * pw * 0.62, y0 + h / 2, i ? -40 : 20); it.hit.rotation.set(0, -side * 0.32, 0);
        it.keep.position.copy(it.hit.position); it.keep.rotation.copy(it.hit.rotation); it.keep.scale.setScalar(pw);
      } else {
        // Standing on the glossy floor, both turned toward the point between them, the iPhone nearer.
        // The one under the pointer comes forward (the Pixel further, as it starts further back),
        // slides in toward the middle and turns to face you; the other steps back toward the middle
        // behind it, half hidden, and returns when the pointer leaves (owner, 2026-12-14).
        const floor = Hh / 2 - Hh * 0.075 - hMaxPx();
        // Both swing apart while they pass in depth, so they never cut through each other (owner,
        // 2026-12-14), then settle: the front one a little in, the back one a little in behind it.
        const x = side * pw * 0.64 * (1 + 0.55 * Math.sin(Math.PI * k) + 0.6 * Math.sin(Math.PI * ko) - 0.12 * k - 0.18 * ko);
        // Breathing only ever lifts it off the floor, never into it.
        it.pivot.position.set(x, floor + 2 + k * 10 + sway * (0.5 + 0.5 * Math.sin(t * 0.8 + i * 2.2)) * 5 * (1 - k), (i ? -110 : 50) + k * (i ? 230 : 110) - ko * 170);
        it.pivot.rotation.set(0, 0, 0);
        it.g.rotation.set(0, -side * 0.34 * (1 - 0.85 * k) - side * 0.12 * ko, 0);
        it.hit.position.set(side * pw * 0.64, floor + h / 2, i ? -110 : 50); it.hit.rotation.set(0, -side * 0.34, 0);
        it.keep.position.copy(it.hit.position); it.keep.rotation.copy(it.hit.rotation); it.keep.scale.setScalar(pw);
        u.uFloor.value = floor; u.uFade.value = h * 0.38;
        mirror.position.y = 2 * floor; mirrorIn.rotation.copy(root.rotation);
        it.m.position.copy(it.pivot.position); it.m.rotation.copy(it.pivot.rotation);
        const mg = it.m.children[0]; mg.rotation.copy(it.g.rotation); mg.scale.copy(it.g.scale); mg.position.copy(it.g.position);
      }
    });
    // The pools: arrival a runs 0 (gone) to 1 (whole phone out) to 1.3 (pool closed again).
    const ss = (a0, b0, x) => { const v = Math.min(1, Math.max(0, (x - a0) / (b0 - a0))); return v * v * (3 - 2 * v); };
    items.forEach((it, i) => {
      if (!reduce) it.a = Math.max(0, Math.min(1.3, (it.a ?? 0) + (go ? 1 : -2.4) * dt * (go && t < goAt + i * 0.18 ? 0 : 0.95)));
      else it.a = 1.3;
      const a = it.a, gone = 1 - Math.min(1, a), floorY = u.uFloor.value, h = it.h * pw;
      const sweep = ss(0.08, 0.86, gone), open = (1 - ss(0.88, 1, gone)) * (1 - ss(1.02, 1.3, a));
      it.pivot.updateWorldMatrix(true, true);
      const base = P.set(0, 0, 0).applyMatrix4(it.pivot.matrixWorld), bx = base.x, bz = base.z;
      // The surface climbs the phone, pool and all, but stops below eye level, where a flat pool turns
      // edge-on; what is left above it breaks into blocks.
      const down = it.mu.uUp.value < 0, topY = floorY + h + 12;
      // The surface runs the whole length of the phone (owner, 2026-12-14). Past eye level a flat pool
      // would turn edge-on, so there it keeps the look it has at eye level - 18% and just slides along.
      const edge = down ? mix(topY, floorY - 12, sweep) : mix(floorY, topY, sweep);
      const look = down ? Math.max(edge, 0.18 * Hh) : Math.min(edge, -0.18 * Hh);
      it.mu.uEdge.value = a >= 1.3 ? (down ? 1e5 : -1e5) : edge;
      it.mu.uEat.value = 0; it.mu.uGlow.value = open; it.open = open;
      const own = it.pool.own, e = it.g.matrixWorld.elements;
      own.uC.value.set(bx, look, bz); own.uShift.value = (edge - look) * camZ / (camZ - bz) * renderer.getPixelRatio(); own.uDir.value.set(e[0], e[2]).normalize();
      const R = pw * 0.66 * open * (2 - open) * (1 - 0.3 * sweep); own.uR.value.set(R, R * 0.7); own.uW.value = pw; own.uOut.value = 0; own.uAmt.value = open;
      own.uInv.value.copy(it.scr.matrixWorld).invert(); own.uMap.value = it.scr.material.map;
      it.pool.ring.visible = open > 0.01; it.pool.pts.visible = it.pool.rim.visible = !reduce && open > 0.01;
      it.g.visible = a > 0.02; if (it.m) it.m.visible = a > 0.02;
    });
    const ready = items.every((it) => it.a >= 1);
    chipEls.forEach((c) => c.el.classList.toggle('in', go && ready));
    // The light under (or behind) each phone, in device px.
    const pr = renderer.getPixelRatio();
    items.forEach((it, i) => {
      it.pivot.updateWorldMatrix(true, false);
      P.set(0, layout === 'fan' ? it.h * pw * 0.55 : 0, 0).applyMatrix4(it.pivot.matrixWorld).project(camera);
      const v = (i ? glow.material.uniforms.uB : glow.material.uniforms.uA).value;
      const sx = (P.x + 1) / 2 * CW * pr, sy = (P.y + 1) / 2 * CH * pr;
      // No glow behind the floating pair (owner, 2026-12-14: too strong); pools of light on the floor.
      if (layout === 'fan') v.set(sx, sy, 1e-3, 1e-3); else { const kk = Math.min(1, it.a ?? 1); v.set(sx, sy, pw * 0.75 * pr * kk + 1e-3, pw * 0.12 * pr * kk + 1e-3); }
    });
    // Callouts popping out of the screens: each pinned to a point on its phone (x, y from the
    // screen's middle, in phone widths), set off to one side, bobbing a little on its own.
    chipEls.forEach((c, n) => {
      const it = items[c.on]; it.g.updateWorldMatrix(true, false);
      P.set(c.at[0], c.at[1], 0.02).applyMatrix4(it.g.matrixWorld).project(camera);
      // Straddling the phone's outer edge, kept inside the window.
      // Its inner edge [inset] px over the phone's outer edge, the rest outside.
      const ex = (P.x + 1) / 2 * CW - pad.l;
      let x = c.side < 0 ? ex + c.inset - c.w : ex - c.inset;
      // Never over the text on the left, never hard against the window's right edge (owner, 2026-12-14).
      x = Math.max(chipMin, Math.min(chipMax - c.w, x));
      const y = (1 - P.y) / 2 * CH - pad.t + (reduce ? 0 : Math.sin(t * 0.9 + n * 1.7) * 4);
      // Hovering its phone burns the callout away in blue pixels, from the phone's side outward;
      // letting go builds it back the same way (owner, 2026-12-14).
      const tgt = it.want === 1 && it.lift > 0.05 ? 1 : 0;
      c.b = reduce ? tgt : Math.min(1, Math.max(0, (c.b || 0) + (tgt ? 2.5 : -2.1) * dt));
      // When the other phone is hovered and this one steps back, its callout steps back with it:
      // smaller, dimmer, a touch soft, but still in front of the phones (owner, 2026-12-14).
      const ob = items[1 - c.on] ? items[1 - c.on].lift : 0, back = ob * ob * (3 - 2 * ob);
      c.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateY(-50%) scale(${(1 - 0.2 * back).toFixed(3)})`;
      c.el.style.filter = back > 0.01 ? `brightness(${(1 - 0.45 * back).toFixed(3)}) blur(${(back * 1.1).toFixed(2)}px)` : '';
      burn(c, x, y - c.h / 2, dt);
    });
  }
  // The pixel burn: the callout is masked in 5 px blocks (an SVG of the blocks still standing), and a
  // canvas over it draws the hot edge and the blocks flying off.
  const CELLPX = 5, BPAD = 70, BLUES = ['#0f2f8f', '#1f4fd1', '#2b6cf0', '#3d86ff', '#5aa0ff', '#8ec5ff'];
  function burn(c, x, y, dt) {
    if (!c.n || c.cols !== Math.ceil(c.w / CELLPX) || c.rows !== Math.ceil(c.h / CELLPX)) {
      c.cols = Math.ceil(c.w / CELLPX); c.rows = Math.ceil(c.h / CELLPX); c.n = new Float32Array(c.cols * c.rows); c.was = new Uint8Array(c.cols * c.rows).fill(1); c.bits = [];
      for (let r = 0; r < c.rows; r++) for (let q = 0; q < c.cols; q++) { const toward = c.side < 0 ? q / c.cols : 1 - q / c.cols; c.n[r * c.cols + q] = 0.22 * Math.random() + 0.78 * (1 - toward); }
      c.hsh = Float32Array.from(c.n, () => Math.random());
    }
    if (!c.cv) { c.cv = document.createElement('canvas'); c.cv.className = 'chipburn'; stage.appendChild(c.cv); c.g2 = c.cv.getContext('2d'); }
    const thr = c.b * 1.4 - 0.2;
    if (c.b <= 0 && !c.bits.length) {
      if (c.masked) { c.el.style.maskImage = c.el.style.webkitMaskImage = ''; c.masked = false; c.was.fill(1); }
      if (c.cv.style.display !== 'none') c.cv.style.display = 'none';
      return;
    }
    // The mask: runs of standing blocks, row by row.
    if (c.thr !== thr) {
      c.thr = thr; let d = '';
      for (let r = 0; r < c.rows; r++) {
        let q = 0;
        while (q < c.cols) {
          while (q < c.cols && c.n[r * c.cols + q] <= thr) q++;
          const s0 = q; while (q < c.cols && c.n[r * c.cols + q] > thr) q++;
          if (q > s0) d += `M${s0} ${r}h${q - s0}v1h${s0 - q}z`;
        }
        for (let q2 = 0; q2 < c.cols; q2++) {
          const k = r * c.cols + q2, up = c.n[k] > thr ? 1 : 0;
          if (up !== c.was[k] && c.bits.length < 420 && Math.random() < 0.45) { // a block leaving (or arriving) throws a spark
            // Blocks blow off sideways, away from the phone (owner, 2026-12-14).
            const away = c.side < 0 ? -1 : 1;
            c.bits.push({ x: q2 * CELLPX, y: r * CELLPX, vx: (up ? -away : away) * (70 + Math.random() * 130), vy: (Math.random() - 0.5) * 30, l: 0, L: 0.3 + Math.random() * 0.35, c: BLUES[Math.random() * BLUES.length | 0], s: Math.random() < 0.3 ? 1.5 : 1 });
          }
          c.was[k] = up;
        }
      }
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${c.cols} ${c.rows}' preserveAspectRatio='none' shape-rendering='crispEdges'><path d='${d || 'M0 0'}' fill='#000'/></svg>`;
      const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
      c.el.style.maskImage = c.el.style.webkitMaskImage = url; c.el.style.maskSize = c.el.style.webkitMaskSize = `${c.cols * CELLPX}px ${c.rows * CELLPX}px`;
      c.el.style.maskRepeat = c.el.style.webkitMaskRepeat = 'no-repeat'; c.masked = true;
    }
    // The hot edge and the sparks.
    const dpr2 = Math.min(2, devicePixelRatio || 1), W2 = c.cols * CELLPX + BPAD * 2, H2 = c.rows * CELLPX + BPAD * 2;
    if (c.cv.width !== Math.round(W2 * dpr2)) { c.cv.width = Math.round(W2 * dpr2); c.cv.height = Math.round(H2 * dpr2); c.cv.style.width = W2 + 'px'; c.cv.style.height = H2 + 'px'; }
    c.cv.style.display = ''; c.cv.style.transform = `translate3d(${(x - BPAD).toFixed(1)}px, ${(y - BPAD).toFixed(1)}px, 0)`;
    const g2 = c.g2; g2.setTransform(dpr2, 0, 0, dpr2, 0, 0); g2.clearRect(0, 0, W2, H2);
    // The burn front: a wide band of solid blue blocks in mixed shades, like the phones' melt
    // (owner, 2026-12-14), thick on the standing side and scattering into debris past it.
    if (c.b > 0 && c.b < 1) for (let k = 0; k < c.n.length; k++) {
      const v = c.n[k] - thr, hs = c.hsh[k];
      const on = v > 0 ? v < 0.2 && hs < 1 - v / 0.2 * 0.85 : v > -0.14 && hs < (1 + v / 0.14) * 0.6;
      if (!on) continue;
      g2.fillStyle = BLUES[(hs * 997 | 0) % BLUES.length];
      g2.fillRect(BPAD + (k % c.cols) * CELLPX, BPAD + Math.floor(k / c.cols) * CELLPX, CELLPX, CELLPX);
    }
    c.bits = c.bits.filter((b) => (b.l += dt) < b.L);
    for (const b of c.bits) {
      b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= Math.pow(0.3, dt);
      g2.globalAlpha = 1 - b.l / b.L; g2.fillStyle = b.c;
      g2.fillRect(BPAD + Math.round(b.x), BPAD + Math.round(b.y), CELLPX * b.s, CELLPX * b.s);
    }
    g2.globalAlpha = 1;
  }
  const chipEls = chips.map((c) => {
    const el = document.createElement('div'); el.className = 'chip3d'; el.innerHTML = c.html; stage.appendChild(el);
    return { ...c, inset: c.inset ?? 44, w: 0, el };
  });
  function hMaxPx() { return Math.max(...items.map((it) => it.h)) * pw; }
  let raf = 0, drewAt = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(frame); }
  function frame() {
    raf = 0; if (!pw || pending > 0) return;
    if (!ready) { prep(); return; }
    if (!seen) { last = 0; if (!go) items.forEach((it) => { it.a = 0; }); return; } // off screen: nothing to draw
    if (performance.now() - drewAt < FRAME_MS) { raf = requestAnimationFrame(frame); return; } drewAt = performance.now(); // at most ~60 a second
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t;
    shared.uTime.value = t % 1000;
    pose(t, dt); renderer.render(scene, camera);
    if (seen && !reduce && !document.hidden) draw(); else { last = 0; if (!seen && !go) items.forEach((it) => { it.a = 0; }); }
  }
  // Hover: the phone under the pointer lifts; the pair leans toward the pointer.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  addEventListener('pointermove', (e) => {
    if (!seen || e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect();
    mx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / innerWidth * 2));
    my = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / innerHeight * 2));
    let over = null;
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      const top = document.elementFromPoint(e.clientX, e.clientY);
      if (!(top && top.closest('a,button,#orbi'))) {
        ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
        ray.setFromCamera(ndc, camera);
        // Only the still stand-ins where the phones rest count, never the moving phones: a phone
        // sliding out from under the pointer used to drop the hover, slide back and catch it again,
        // stuttering at its edges (owner, 2026-12-14).
        const held = items.find((it) => it.want === 1);
        if (held && ray.intersectObject(held.keep, false).length) over = held;
        else { const hits = ray.intersectObjects(items.map((it) => it.hit), false); over = hits.length ? items.find((it) => it.hit === hits[0].object) : null; }
      }
    }
    if (!items.every((it) => (it.a ?? 0) >= 1)) over = null;
    items.forEach((it) => { it.want = it === over ? 1 : 0; });
  }, { passive: true });
  // On screen only: with a margin, the stage just above the section on show kept rendering (owner, 2026-12-14: lag).
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) draw(); }, { rootMargin: '-2px 0px' }).observe(stage);
  // In when most of the stage is on screen, out as it scrolls away.
  let go = false, goAt = 0;
  // Coming in, they arrive once most of the stage is in view; the moment it starts to leave, they
  // go back into their portals (owner, 2026-12-14).
  let prevR = 0;
  new IntersectionObserver((es) => { const r = es[es.length - 1].intersectionRatio, up = r > prevR; prevR = r;
    if (up && r >= 0.55 && !go) { go = true; goAt = performance.now() / 1000 + 0.1; draw(); } else if (!up && r < 0.97 && go) { go = false; draw(); } }, { threshold: [0, 0.3, 0.55, 0.8, 0.97, 1] }).observe(stage);
  if (window.ResizeObserver) new ResizeObserver(layoutNow).observe(stage);
  addEventListener('resize', layoutNow);
  document.addEventListener('visibilitychange', draw);
  stage.classList.add('ph3d-on');
  layoutNow();
  const SV = new THREE.Vector3();
  return { layout: layoutNow,
    // How open the portals are, and an outline of each phone's visible part (client px), so Orbi can
    // hold them with his mind while they come out or go in (owner, 2026-12-14).
    portals: () => Math.max(0, ...items.map((it) => (seen ? it.open || 0 : 0))),
    quads() {
      const r = canvas.getBoundingClientRect();
      const P = (x, y) => { SV.set(x, y, 0); return SV; };
      const toScr = (v) => { v.project(camera); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; };
      return items.map((it, i) => {
        const op = it.open || 0; if (op < 0.02 || !it.g.visible) return null;
        const hh = it.h / 2, edge = it.mu.uEdge.value, up = it.mu.uUp.value, path = [];
        for (let j = 0; j < 18; j++) { const a = Math.PI - j * Math.PI * 2 / 18, c = Math.cos(a), s = Math.sin(a);
          const v = P(0.5 * Math.sign(c) * Math.abs(c) ** 0.25, hh * Math.sign(s) * Math.abs(s) ** 0.25).applyMatrix4(it.g.matrixWorld);
          if ((v.y - edge) * up < 0) v.y = edge; // only the part out of the portal
          path.push(toScr(v)); }
        const ys = path.map((p) => p[1]), mid = [path.reduce((a, p) => a + p[0], 0) / 18, ys.reduce((a, b) => a + b, 0) / 18];
        return { here: 1, hold: Math.min(1, op * 1.3), path, top: [mid[0], Math.min(...ys)], bot: [mid[0], Math.max(...ys)], mid, eye: i };
      });
    },
    // Back into the portals now; true if there were phones out to see go.
    leave() { if (!go) return false; go = false; draw(); return items.some((it) => (it.a ?? 0) > 0.5); },
    // Out again when the page says this is the section on screen: leaving and coming straight back
    // before the page has moved gives the observer nothing to report, and the phones stayed in (owner, 2026-12-14).
    enter() { if (go) return; go = true; goAt = performance.now() / 1000 + 0.1; draw(); },
    state: () => ({ go, a: items.map((it) => it.a ?? 0) }) };
}

/** The screen for the themes the site doesn't show (owner, 2026-12-14): limited-time and secret
 *  themes. The words and the ? are sharp, at full quality; behind them, stars streaming out like a
 *  jump to warp and rings pulsing from the ?, drawn in big pixel blocks. Animated: tick(t) redraws it. [v] picks the wording. */
const SECRET_COPY = [
  { pill: 'Limited time', title: 'Seasonal themes', sub: 'Here for a season, then gone.' },
  { pill: 'Secret', title: 'Hidden themes', sub: "Some you'll have to find." },
  { pill: 'Limited & secret', title: 'More to unlock', sub: 'Watch for new drops in the app.' },
];
function secretScreen(v) {
  const w = 462, h = 1004, CELL = 11, sw = Math.ceil(w / CELL), sh = Math.ceil(h / CELL);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), px = document.createElement('canvas'); px.width = sw; px.height = sh;
  const p = px.getContext('2d'), img = p.createImageData(sw, sh), D = img.data;
  const copy = SECRET_COPY[v % SECRET_COPY.length], hue = [[90, 160, 255], [80, 220, 255], [255, 205, 90]][v % 3];
  const stars = Array.from({ length: 60 }, () => [Math.random() * sw | 0, Math.random() * sh | 0, Math.random() * 6.28, Math.random() < 0.2]);
  const warp = Array.from({ length: 70 }, () => ({ d: 2 + Math.random() * 50, a: Math.random() * Math.PI * 2, v: 3 + Math.random() * 5, gold: Math.random() < 0.15, white: Math.random() < 0.3 }));
  const t0 = new THREE.CanvasTexture(c); t0.colorSpace = THREE.SRGBColorSpace; t0.anisotropy = 8;
  const font = (getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif');
  function tick(t) {
    // The pixel layer (owner, 2026-12-14: no aurora): night sky, stars streaming out from behind the ?
    // like a jump to warp, and rings pulsing out from it, all in big blocks.
    const dt = Math.min(0.1, Math.max(0, t - (tick.last ?? t))); tick.last = t;
    const ccx = sw / 2, ccy = sh * 0.36;
    for (let yy = 0; yy < sh; yy++) for (let xx = 0; xx < sw; xx++) {
      const k = (yy * sw + xx) * 4, fy = yy / sh;
      let r = 5 + 7 * (1 - fy), g = 8 + 12 * (1 - fy), b = 24 + 30 * (1 - fy);
      // Rings: one every 1.8 s, stepped bright on a single block width, fading as they grow.
      const d = Math.hypot(xx - ccx, (yy - ccy) * 0.8);
      for (let q = 0; q < 3; q++) {
        const rr = ((t / 1.8 + q / 3) % 1) * 34 + 6, on = Math.abs(d - rr) < 0.55 ? 1 - rr / 40 : 0;
        if (on > 0) { r += hue[0] * on * 0.55; g += hue[1] * on * 0.55; b += hue[2] * on * 0.6; }
      }
      D[k] = r; D[k + 1] = g; D[k + 2] = b; D[k + 3] = 255;
    }
    const put = (xx, yy, col, a) => { xx |= 0; yy |= 0; if (xx < 0 || xx >= sw || yy < 0 || yy >= sh) return; const k = (yy * sw + xx) * 4; D[k] += (col[0] - D[k]) * a; D[k + 1] += (col[1] - D[k + 1]) * a; D[k + 2] += (col[2] - D[k + 2]) * a; };
    for (const st of warp) {
      st.d += dt * st.v * (1.5 + st.d * 0.22);
      if (st.d > 60) { st.d = 2 + Math.random() * 4; st.a = Math.random() * Math.PI * 2; st.v = 3 + Math.random() * 5; }
      const ca = Math.cos(st.a), sa = Math.sin(st.a), len = Math.min(5, st.d * 0.12), br = Math.min(1, st.d / 14);
      const col = st.gold ? [255, 212, 92] : st.white ? [235, 244, 255] : hue;
      for (let q = 0; q <= len; q++) put(ccx + ca * (st.d - q), ccy + sa * (st.d - q) * 1.15, col, br * (1 - q / (len + 1)));
    }
    for (const [sx, sy, ph, gold] of stars) {
      const tw = 0.25 + 0.5 * Math.max(0, Math.sin(t * 2.2 + ph));
      put(sx, sy, gold ? [255, 212, 92] : [120, 160, 255], tw);
    }
    p.putImageData(img, 0, 0);
    x.imageSmoothingEnabled = false; x.drawImage(px, 0, 0, sw * CELL, sh * CELL);
    // The sharp part: a glowing ? in a ring of orbiting blocks, then the words.
    const cx = w / 2, cy = h * 0.36;
    x.imageSmoothingEnabled = true;
    const glow = x.createRadialGradient(cx, cy, 10, cx, cy, 200);
    glow.addColorStop(0, `rgba(${hue.join(',')},0.38)`); glow.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = glow; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) {
      const a = t * 0.7 + i / 22 * Math.PI * 2, rr = 175 + 8 * Math.sin(t * 2 + i);
      const bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr * 0.5, front = Math.sin(a) > 0;
      x.fillStyle = i % 3 ? `rgba(${hue.join(',')},${front ? 0.95 : 0.35})` : `rgba(255,255,255,${front ? 0.95 : 0.3})`;
      const sz = front ? 18 : 11; x.fillRect(Math.round(bx / 4) * 4 - sz / 2, Math.round(by / 4) * 4 - sz / 2, sz, sz);
    }
    x.save(); x.textAlign = 'center'; x.textBaseline = 'middle';
    const qg = x.createLinearGradient(0, cy - 120, 0, cy + 120); qg.addColorStop(0, '#ffffff'); qg.addColorStop(0.45, `rgb(${hue.join(',')})`); qg.addColorStop(1, '#2a6bff');
    x.shadowColor = `rgba(${hue.join(',')},0.9)`; x.shadowBlur = 40 + 10 * Math.sin(t * 2.4);
    x.font = `900 250px ${font}`; x.fillStyle = qg; x.fillText('?', cx, cy + 8 + 4 * Math.sin(t * 1.6));
    x.shadowBlur = 0;
    // The pill
    x.font = `800 23px ${font}`; const label = copy.pill.toUpperCase(), lw = x.measureText(label).width + 40, py = h * 0.6;
    x.fillStyle = `rgba(${hue.join(',')},0.16)`; x.strokeStyle = `rgba(${hue.join(',')},0.8)`; x.lineWidth = 2;
    x.beginPath(); x.roundRect(cx - lw / 2, py - 22, lw, 44, 22); x.fill(); x.stroke();
    x.fillStyle = `rgb(${hue.map((q) => Math.min(255, q + 70)).join(',')})`; x.fillText(label, cx, py + 1);
    x.font = `800 50px ${font}`; x.fillStyle = '#ffffff'; x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 12; x.fillText(copy.title, cx, h * 0.68);
    x.shadowBlur = 0; x.font = `500 27px ${font}`; x.fillStyle = '#b9cdf2'; x.fillText(copy.sub, cx, h * 0.735);
    x.restore();
    t0.needsUpdate = true;
  }
  tick(0);
  return { t: t0, tick };
}

/** The Customize section (owner, 2026-12-13): the same iPhone in each app theme, floating in a shallow
 *  arc, all centered on one line (owner, 2026-12-14), each with its pixel-faded reflection right beneath it. The one in the middle pops out. Drag, the
 *  arrows, the keys or a click on a side phone turn the arc, and it swipes on by itself every few
 *  seconds. At each end a portal stands upright, facing the viewer, a bit bigger than the phones beside it
 *  (owner, 2026-12-14): a phone leaving the arc turns to face front and is eaten away into its middle
 *  in pixels, barely shrinking, while the portal pulls pixels in; the next one comes out of the other
 *  the same way in reverse, pushing pixels out.
 *  [screens]: [name, image], or [name, null, variant] for the limited-time and secret themes. */
export function createLineup(stage, { screens }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'ph3d-sc'; canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return null; }
  stage.appendChild(canvas);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio(), 0.02).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-1, 1.4, 1.2); scene.add(key);
  const rim = new THREE.DirectionalLight(0x3d8bff, 0.8); rim.position.set(0, -0.3, -1); scene.add(rim);
  const fov = 30, camera = new THREE.PerspectiveCamera(fov, 1, 10, 40000);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const u = { uFade: { value: 100 }, uCell: { value: 4 }, uTime: { value: 0 } };
  const h = KINDS.ios.H / KINDS.ios.W, M = screens.length, ROOM = 56; // ROOM: under the floor, for the name and arrows
  let SHOW = 3; // phones each side of the middle one: as many as the width fits
  const tex = screens.map(([, src, v]) => { if (src) return { src, t: null }; const sc = secretScreen(v || 0); return { t: sc.t, tick: sc.tick }; });
  // The screens decode in the background two sections early and go to the graphics card one per
  // frame, so arriving never stalls on 27 images at once (owner, 2026-12-14: it froze at first).
  const queue = [], blank = new THREE.DataTexture(new Uint8Array([4, 4, 6, 255]), 1, 1); blank.needsUpdate = true;
  // A faint glow round each phone in its theme's colour (owner, 2026-12-14): the screen's average
  // colour, brightened so even a dark theme glows. The secret phones glow in their sparks' colour.
  const glowCol = screens.map(([, , v], j) => ({ value: new THREE.Color(tex[j].tick ? [0x5aa0ff, 0x4fdcff, 0xffcc5a][(v || 0) % 3] : 0x3d86ff) }));
  const tint = (j, img) => { try {
    const c = document.createElement('canvas'); c.width = c.height = 12; const g2 = c.getContext('2d', { willReadFrequently: true }); // read on the CPU: no wait on the graphics card g2.drawImage(img, 0, 0, 12, 12);
    const d = g2.getImageData(0, 0, 12, 12).data; let r = 0, g = 0, b = 0, w = 0;
    for (let i = 0; i < d.length; i += 4) { const k = 0.2 + Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); r += d[i] * k; g += d[i + 1] * k; b += d[i + 2] * k; w += k; } // colourful pixels count more
    const col = new THREE.Color(r / w / 255, g / w / 255, b / w / 255), hsl = {}; col.getHSL(hsl);
    glowCol[j].value.setHSL(hsl.h, Math.max(0.55, hsl.s), 0.6);
  } catch (e) { /* keep the blue */ } };
  const want = (j) => { const e = tex[j]; if (!e.t) {
    e.t = new THREE.Texture(); e.t.colorSpace = THREE.SRGBColorSpace; e.t.anisotropy = 8;
    const done = (img) => { e.t.image = img; e.t.userData.j = j; queue.push(e.t); draw(); }; // tinted as it uploads, one per frame
    const plain = () => { const img = new Image(); img.onload = () => done(img); img.src = e.src; };
    // Decoded off the main thread; a bitmap isn't flipped on upload, so the picture is flipped by its UVs.
    if (window.createImageBitmap) fetch(e.src).then((r) => r.blob()).then((b) => createImageBitmap(b)).then((bm) => {
      e.t.flipY = false; e.t.repeat.y = -1; e.t.offset.y = 1; done(bm);
    }).catch(plain); else plain();
  } return e.t; };
  const upload = () => { const t = queue.shift(); if (t) { t.needsUpdate = true; renderer.initTexture(t); tint(t.userData.j, t.image); } };
  const speckGl = 'fract(sin(dot(floor(gl_FragCoord.xy / uCell), vec2(12.9898, 78.233))) * 43758.5453)';
  // The phone itself: in a portal, it's eaten in blocks from its edges inward.
  const real = (mat, sink, mid) => { mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uSink: sink, uMid: mid });
    sh.vertexShader = 'varying vec2 vWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xy;');
    sh.fragmentShader = 'varying vec2 vWP; uniform float uCell, uSink; uniform vec4 uMid;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (uSink > 0.0) { // uMid: the phone's middle and half size
        float n = ${speckGl}, left = mix(1.75, -0.45, uSink) - length((vWP - uMid.xy) / uMid.zw) - n * 0.4;
        if (left < 0.0) discard;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.16, 0.50, 1.0), uSink * 0.45);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.62, 0.90, 1.0), 1.0 - smoothstep(0.0, 0.16, left)); // the lit edge
      }`);
  }; };
  // Its reflection: only below its own floor line, darker and bluer with depth, fading out in blocks.
  const mirrored = (mat, foot) => { mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, { uFloor: foot });
    sh.vertexShader = 'varying float vWY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
    sh.fragmentShader = 'varying float vWY; uniform float uFloor, uFade, uCell;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      if (vWY > uFloor) discard;
      float d = (uFloor - vWY) / uFade, n = ${speckGl};
      if (d > n * 0.85 + 0.1) discard;
      gl_FragColor.rgb = mix(gl_FragColor.rgb * 0.42, vec3(0.05, 0.16, 0.45), 0.35 + 0.4 * d);
      // Behind everything else, in their own order, so a phone's reflection never covers a portal
      // (owner, 2026-12-14).
      gl_FragDepth = 0.999 + 0.001 * gl_FragCoord.z;`);
  }; };
  const own = (g, fn) => g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; fn(o.material); } });
  const root = new THREE.Group(); scene.add(root);
  const mirror = new THREE.Group(), mirrorIn = new THREE.Group(); mirror.scale.y = -1; mirror.add(mirrorIn); scene.add(mirror);
  const items = screens.map((_, j) => {
    const g = phone('ios', blank), pivot = new THREE.Group(), sink = { value: 0 }, mid = { value: new THREE.Vector4(0, 0, 1, 1) }, foot = { value: 0 };
    g.rotation.order = 'YXZ'; pivot.add(g); root.add(pivot); own(g, (m) => real(m, sink, mid));
    const m = pivot.clone(); own(m, (x) => mirrored(x, foot)); mirrorIn.add(m);
    // the glow: a soft rounded-rect halo just behind the phone, added after the reflection was copied so it isn't reflected
    const M2 = 0.32, glow = new THREE.Mesh(new THREE.PlaneGeometry(1 + 2 * M2, h + 2 * M2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCol: glowCol[j], uSink: sink, uH: { value: h }, uM: { value: M2 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform vec3 uCol; uniform float uSink, uH, uM;
        void main() {
          vec2 q = abs(vP) - vec2(0.5, uH * 0.5) + 0.09; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.09; // past the phone's rounded edge
          float a = 0.42 * exp(-max(d, 0.0) / 0.085) * (1.0 - smoothstep(uM * 0.55, uM, d)) * (1.0 - clamp(uSink * 3.0, 0.0, 1.0));
          gl_FragColor = vec4(uCol, a); // additive blending already scales by alpha
        }`,
    }));
    glow.position.z = -0.08; glow.renderOrder = 1; g.add(glow);
    return { g, pivot, m, j, sink, mid, foot, scr: [g, m.children[0]].map((x) => x.getObjectByName('screen')), e: 0 };
  });
  // Around the limited-time and secret phones: pixel sparks leaving the phone's edges and drifting up
  // and away (owner, 2026-12-14). Not reflected.
  const sparkU = { uT: { value: 0 }, uPx: { value: 4 }, uK: { value: 1 } };
  items.forEach((it) => {
    if (!tex[it.j].tick) return;
    const N = 160, pos = new Float32Array(N * 3), seed = new Float32Array(N * 4), hh = h / 2;
    for (let i = 0; i < N; i++) {
      const per = Math.random() * 2 * (1 + 2 * hh), edge = per < 1 ? [per - 0.5, hh] : per < 1 + 2 * hh ? [0.5, hh - (per - 1)] : per < 2 + 2 * hh ? [0.5 - (per - 1 - 2 * hh), -hh] : [-0.5, -hh + (per - 2 - 2 * hh)];
      pos.set([edge[0], edge[1], 0.02], i * 3); seed.set([Math.random(), 0.25 + Math.random() * 0.45, Math.random(), Math.random()], i * 4);
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: { ...sparkU, uSink: it.sink, uV: { value: (screens[it.j][2] || 0) % 3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT, uPx, uSink; attribute vec4 seed; varying float vA; varying float vC;
        void main() {
          float life = fract(seed.x + uT * seed.y * 0.5);
          vec2 out2 = normalize(position.xy * vec2(1.0, 0.45) + 0.0001);
          vec3 p = position + vec3(out2 * life * (0.12 + 0.2 * seed.z) + vec2(sin(uT * 2.0 + seed.w * 20.0) * 0.02, life * 0.35), 0.0);
          vA = (1.0 - life) * smoothstep(0.0, 0.1, life) * (1.0 - clamp(uSink * 4.0, 0.0, 1.0));
          vC = seed.w;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); gl_PointSize = uPx * (seed.z > 0.75 ? 2.0 : 1.0);
        }`,
      fragmentShader: `uniform float uV; varying float vA; varying float vC;
        void main() {
          vec3 a = uV < 0.5 ? vec3(0.35, 0.63, 1.0) : uV < 1.5 ? vec3(0.31, 0.86, 1.0) : vec3(1.0, 0.8, 0.35);
          vec3 col = vC > 0.75 ? vec3(1.0) : vC > 0.45 ? vec3(1.0, 0.83, 0.36) : a;
          gl_FragColor = vec4(col * vA, vA);
        }`,
    }));
    pts.frustumCulled = false; pts.renderOrder = 3; it.g.add(pts);
  });
  let secretAt = 0;

  // The portals: an upright oval at each end, in 4 px blocks like the first screen's pools, with rings
  // falling into its middle; its reflection on the floor; and a burst of pixels as a phone passes.
  const oval = { uAB: { value: new THREE.Vector2(1, 1) }, uPix: { value: 4 }, uTime: u.uTime };
  const portals = [-1, 1].map((side) => {
    const open = { value: 0 }, spin = { value: 0 }; // spin: how far its spiral has turned
    const ab = { value: new THREE.Vector2(1, 1) }; // its half width and height, bigger as a phone passes
    const make = (ref) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...oval, uAB: ab, uOpen: open, uSpin: spin, uRef: { value: ref } },
        vertexShader: 'varying vec2 vP; uniform vec2 uAB; uniform float uPix; void main() { vP = position.xy * (uAB + 13.0 * uPix); gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0); }',
        fragmentShader: `varying vec2 vP; uniform vec2 uAB; uniform float uPix, uTime, uOpen, uSpin, uRef;
          float oval(vec2 p) { vec2 q = abs(p) / uAB; return pow(pow(q.x, 2.4) + pow(q.y, 2.4), 1.0 / 2.4); }
          void main() {
            vec2 c = floor(vP / uPix), p = (c + 0.5) * uPix;
            // d: how many blocks past the rim, measured straight out from it, so the rim and the rings
            // are equally thick all round (before, the oval's stretch made them fat at top and bottom).
            float r = oval(p), e = uPix * 0.5, ang = atan(p.y / uAB.y, p.x / uAB.x);
            float g = length(vec2(oval(p + vec2(e, 0.0)) - oval(p - vec2(e, 0.0)), oval(p + vec2(0.0, e)) - oval(p - vec2(0.0, e)))) / (2.0 * e);
            float d = (r - 1.0) / max(g, 1e-6) / uPix;
            float n = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
            vec3 col; float a;
            if (abs(d) <= 0.8) { col = mix(vec3(0.30, 0.62, 1.0), vec3(0.78, 0.93, 1.0), 0.5 + 0.5 * sin(ang * 2.0 - uTime * 1.5)); a = 1.0; }
            else if (d < 0.0) {
              // Deep in the middle, brighter toward the rim, with arms turning and rings falling in.
              col = mix(vec3(0.02, 0.10, 0.36), vec3(0.10, 0.46, 1.0), smoothstep(0.05, 1.0, r));
              col += vec3(0.08, 0.26, 0.46) * smoothstep(0.3, 1.0, sin(ang * 3.0 - log(r + 0.08) * 5.0 - uTime * 1.6)) * smoothstep(0.0, 0.5, r);
              float ring = fract(-log(r + 0.05) * 0.9 - uTime * 0.35);
              col = mix(col, vec3(0.50, 0.84, 1.0), smoothstep(0.90, 0.97, ring) * 0.45 * r);
              // As a phone passes, the whole face turns into one spiral, spinning hard (owner, 2026-12-14).
              float arm = sin(ang * 3.0 + log(r + 0.04) * 6.0 - uSpin);
              vec3 sp = mix(vec3(0.03, 0.14, 0.48), vec3(0.42, 0.80, 1.0), smoothstep(-0.35, 0.75, arm));
              sp = mix(sp, vec3(0.85, 0.96, 1.0), smoothstep(0.86, 0.98, arm) * 0.8) * smoothstep(0.0, 0.22, r);
              col = mix(col, sp, smoothstep(0.0, 0.45, uOpen));
              col = mix(col, vec3(0.70, 0.90, 1.0), step(0.985, fract(n + uTime * 0.15)) * 0.7);
              a = 0.96;
            } else {
              if (d > 12.0) discard;
              col = vec3(0.16, 0.44, 1.0); a = (0.30 + 0.3 * uOpen) * exp(-d / 2.0); // a short glow
              // Ripples outside (owner, 2026-12-14): one-block rings the rim's shape, leaving it one after
              // another, slowing as they spread and fading out.
              for (int i = 0; i < 3; i++) {
                float ph = fract(uTime * (0.42 + 0.3 * uOpen) + float(i) / 3.0), at = 1.6 + 9.0 * (1.0 - (1.0 - ph) * (1.0 - ph));
                float ring = step(abs(d - at), 0.5) * pow(1.0 - ph, 1.3) * (0.75 + 0.25 * uOpen);
                col = mix(col, vec3(0.52, 0.86, 1.0), ring / max(a + ring, 1e-3)); a = max(a, ring * 0.9);
              }
            }
            if (uRef > 0.5) { // on the floor: dimmer, breaking up with distance from the portal's foot
              float deep = (p.y + uAB.y) / (uAB.y * 0.5);
              if (deep > n * 0.85 + 0.1) discard;
              col *= 0.55; a *= 0.6;
            }
            gl_FragColor = vec4(col, a);
          }`,
      }));
      m.renderOrder = 2; m.frustumCulled = false; root.add(m); return m;
    };
    const gate = make(0), foot = make(1); foot.scale.y = -1;
    // Pixels spiralling into the middle as a phone goes in, or flung out of it as one comes out: the
    // same stream, its phase run forward or back. Each has a short tail of three fading blocks.
    const N = 90, T = 4, seed = new Float32Array(N * T * 3), tail = new Float32Array(N * T);
    for (let i = 0; i < N; i++) { const a = Math.random(), b = Math.random(), c = Math.random();
      for (let j = 0; j < T; j++) { seed.set([a, b, c], (i * T + j) * 3); tail[i * T + j] = j; } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(seed, 3)); geo.setAttribute('tail', new THREE.BufferAttribute(tail, 1));
    const flow = { uPhase: { value: 0 }, uDir: { value: 1 }, uAmt: { value: 0 }, uC: { value: new THREE.Vector3() }, uAB: ab, uPx: { value: 1 } };
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: flow,
      vertexShader: `attribute float tail; uniform float uPhase, uDir, uAmt, uPx; uniform vec2 uAB; uniform vec3 uC; varying float vA; varying vec3 vC;
        void main() {
          vec3 s = position; float k = fract(s.y + uPhase * (0.75 + 0.5 * s.z)) - uDir * tail * 0.022; // 0 far out, 1 in the middle
          float reach = 1.25 + 0.75 * s.z, away = reach * (1.0 - pow(clamp(k, 0.0, 1.0), 1.5)), ang = s.x * 6.2832 + k * 1.9;
          vec3 p = uC + vec3(cos(ang) * uAB.x * away, sin(ang) * uAB.y * away, uAB.x * (0.15 + 0.7 * (1.0 - k)));
          vA = (k < 0.0 || k > 1.0) ? 0.0 : smoothstep(0.0, 0.25, k) * (1.0 - smoothstep(0.88, 1.0, k)) * uAmt * (1.0 - tail * 0.23);
          vC = s.z < 0.14 ? vec3(1.0, 0.83, 0.36) : mix(vec3(0.24, 0.58, 1.0), vec3(0.72, 0.92, 1.0), s.x);
          gl_PointSize = max(2.0, 3.0 + floor(s.z * 3.0) - tail) * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: 'varying float vA; varying vec3 vC; void main() { if (vA <= 0.01) discard; gl_FragColor = vec4(vC, vA); }',
    }));
    pts.frustumCulled = false; pts.renderOrder = 3; root.add(pts);
    return { side, gate, foot, open, spin, ab, pts, flow, dir: 1 };
  });

  // The theme's name under the middle phone, with arrows either side.
  const tag = document.createElement('div'); tag.className = 'lineup-name on'; stage.appendChild(tag);
  const nav = (d, label) => { const b = document.createElement('button'); b.className = 'lineup-arrow ' + (d < 0 ? 'l' : 'r'); b.type = 'button'; b.setAttribute('aria-label', label); b.textContent = d < 0 ? '‹' : '›'; b.addEventListener('click', (e) => { e.stopPropagation(); step(d); }); stage.appendChild(b); return b; };
  const arrows = [nav(-1, 'Previous theme'), nav(1, 'Next theme')];

  let stageW = 0, W = 1, Hh = 1, camZ = 1, pw = 0, mx = 0, my = 0, tx = 0, ty = 0, seen = false, last = 0, over = null, line = 0;
  setTimeout(() => keepWarm(renderer, () => seen), 0);
  let pos = 0, target = 0, vel = 0, drag = null, idleUntil = 0, nextAuto = 0, anim = null;
  // The middle phone gets extra room each side, so two phones swapping places pass beside each other,
  // never through (owner, 2026-12-14).
  const slot = (a) => ({ x: (a * 0.6 + 0.5 * Math.min(a, 1)) * pw, z: -Math.pow(a, 1.2) * pw * 0.4 });
  const level = (z) => line * (camZ - z) / camZ; // the world height that shows on that line, at depth z
  const gate = () => slot(SHOW + 1.4); // the portals: clear of the last phone each side
  function layoutNow() {
    // The canvas spans the whole section, wider than the stage, so the portals' ripples aren't cut
    // off at the stage's sides (owner, 2026-12-14).
    const sec = stage.closest('section') || stage, sr = sec.getBoundingClientRect(), st = stage.getBoundingClientRect();
    canvas.style.left = (sr.left - st.left).toFixed(1) + 'px'; canvas.style.right = 'auto'; canvas.style.width = sr.width + 'px';
    stageW = stage.clientWidth;
    W = sr.width; Hh = stage.clientHeight; if (!W || !Hh) return;
    // ...and reaches a little above the stage too, so the phones' glow isn't cut off at the top
    // (owner, 2026-12-14). The camera's view is shifted by the same amount: the phones don't move.
    const UP = 48; canvas.style.top = -UP + 'px'; canvas.style.height = (Hh + UP) + 'px'; canvas.style.bottom = 'auto';
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, Hh + UP, false);
    u.uCell.value = 4 * renderer.getPixelRatio(); for (const pt of portals) pt.flow.uPx.value = renderer.getPixelRatio();
    camZ = (Hh / 2) / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    camera.aspect = W / Hh; camera.position.set(0, 0, camZ); camera.setViewOffset(W, Hh, 0, -UP, W, Hh + UP); camera.updateProjectionMatrix();
    line = (ROOM - 8) / 2; // line: the height on screen every phone and portal is centered on
    // As tall as the stage allows, the middle one popped out (bigger, nearer) included.
    pw = Math.min(W / 4.6, (Hh - ROOM - 14) / (h * 1.12));
    for (let i = 0; i < 3; i++) pw = Math.min(W / 4.6, (Hh - ROOM - 14) / (h * 1.12 * camZ / (camZ - pw * 0.45)));
    // As many each side as fit with the portal beyond the last one still on screen.
    const fits = (a) => { const { x, z } = slot(a + 1.4), k = camZ / (camZ - z); return (x + pw * 0.66 * 1.16) * k + 54 <= W / 2; }; // the portal and its ripples (12 blocks) on screen
    const most = Math.min(W < 1700 ? 4 : W < 2300 ? 5 : 6, Math.floor((M - 4) / 2)), full = pw;
    SHOW = 1; while (SHOW < most && fits(SHOW + 1)) SHOW++;
    // Up to 16% smaller is worth one more phone each side; if that doesn't gain one, stay full size.
    if (SHOW < most) {
      while (pw > full * 0.84 && !fits(SHOW + 1)) pw -= full * 0.01;
      if (fits(SHOW + 1)) SHOW++; else pw = full;
    }
    stage.dataset.side = SHOW;
    // The portals, centered like the phones, a bit wider and taller than the phones beside them.
    { const { x, z } = gate(), A = pw * 0.66, B = h * pw * 0.585, cy = level(z);
      oval.uPix.value = 4 * (camZ - z) / camZ;
      for (const pt of portals) {
        pt.base = { x: pt.side * x, y: cy, z, A, B };
      } }
    u.uFade.value = h * pw * 0.26;
    arrows[0].style.top = arrows[1].style.top = (Hh - ROOM + 7) + 'px'; tag.style.top = (Hh - ROOM + 13.5) + 'px';
    draw();
  }
  const mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), P = new THREE.Vector3();
  const clamp01 = (k) => Math.min(1, Math.max(0, k));
  const wrap = (s) => ((s % M) + M * 1.5) % M - M / 2;
  const inOut = (k) => 0.5 - Math.cos(Math.PI * k) / 2; // gentle, so there's time to see a phone go in
  // A swipe to [to]: an eased glide that lands the next phone exactly in the middle.
  function swipe(to, dur = 1) { target = to; anim = { from: pos, to, t0: performance.now() / 1000, dur }; vel = 0; draw(); }
  function step(d) { swipe(Math.round(anim ? anim.to : pos) + d); idleUntil = performance.now() / 1000 + 5; }
  function pose(t, dt) {
    tx = mix(tx, mx, 1 - Math.exp(-dt * 3)); ty = mix(ty, my, 1 - Math.exp(-dt * 3));
    if (!reduce && !drag && t > idleUntil && t > nextAuto) { swipe(Math.round(pos) + 1); nextAuto = t + 6; }
    if (drag) anim = null;
    else if (anim) {
      const k = Math.min(1, (t - anim.t0) / anim.dur); pos = anim.from + (anim.to - anim.from) * inOut(k);
      if (k >= 1 || reduce) { pos = anim.to; anim = null; }
    } else {
      const a = (target - pos) * 60 - vel * 14; vel += a * dt; pos += vel * dt;
      if (reduce) { pos = target; vel = 0; }
    }
    // The arc and its portals stay put; each phone turns a little to face the cursor (owner, 2026-12-14).
    const D = pw * 3, cx = tx * W / 2, cyc = -ty * Hh / 2;
    let front = null, best = 9; const open = [0, 0];
    for (const it of items) {
      const s = wrap(it.j - pos), a = Math.abs(s), side = s < 0 ? 0 : 1;
      if (a < best) { best = a; front = it; }
      // Past the last place: over to the portal, turning to face front, then away into its middle.
      const e = clamp01(a - SHOW), show = e < 1; // it.e: where it was last frame, so which way it's going
      it.pivot.visible = it.m.visible = show; if (!show) { it.e = 1; continue; }
      for (const sc of it.scr) { const t2 = want(it.j); if (sc.material.map !== t2) { sc.material.map = t2; sc.material.needsUpdate = true; } }
      const pop = 1 - ease(clamp01(a / 0.75)), glide = ease(clamp01(e / 0.5)), sink = clamp01((e - 0.25) / 0.75);
      it.sink.value = sink; open[side] = Math.max(open[side], Math.sin(Math.PI * clamp01(e)));
      if (e > 0 && Math.abs(e - it.e) > 1e-4) portals[side].dir = e > it.e ? 1 : -1;
      it.e = e;
      const A = slot(SHOW), B = gate(), sl = e > 0 ? { x: mix(A.x, B.x, glide), z: mix(A.z, B.z, glide) } : slot(a);
      const sc = pw * (1 + 0.12 * pop) * (1 - 0.18 * ease(sink)), zf = sl.z + pop * pw * 0.45 + glide * pw * 0.12, cy = level(zf);
      it.g.scale.setScalar(sc); it.g.position.y = h * sc / 2;
      const bob = reduce ? 0 : Math.sin(t * 0.8 + it.j * 1.3) * 3 * (1 - pop) * (1 - e);
      it.pivot.position.set(Math.sign(s) * sl.x, cy + bob - h * sc / 2, zf);
      const px = Math.sign(s) * sl.x, face = 1 - glide;
      // A small turn only (owner, 2026-12-14: less freedom).
      const yaw = (Math.atan((cx - px) / D) - Math.atan(-px / D)) * 0.4 * face, pitch = Math.max(-0.06, Math.min(0.06, -Math.atan((cyc - cy) / D) * 0.3)) * face;
      it.g.rotation.set(-0.04 * pop + pitch, -Math.tanh(s * 0.55) * 0.62 * (1 - glide) + yaw, 0);
      if (sink > 0) { P.set(Math.sign(s) * sl.x, cy + bob, zf); it.mid.value.set(P.x, P.y, sc / 2, h * sc / 2); }
      it.foot.value = cy - h * pw * (1 + 0.12 * pop) / 2 - 5; // its floor line, just under it, steady while it bobs or goes in
      it.m.position.copy(it.pivot.position); it.m.position.y -= 2 * it.foot.value; const mg = it.m.children[0];
      mg.rotation.copy(it.g.rotation); mg.scale.copy(it.g.scale); mg.position.copy(it.g.position);
    }
    portals.forEach((pt, i) => {
      // Each portal breathes slowly up and down; its reflection moves the other way.
      const b = pt.base, up = reduce ? 0 : Math.sin(t * 0.7 + pt.side * 1.7) * 7;
      // Its usual size at rest; it swells about 16% as a phone goes in or comes out (owner, 2026-12-14).
      const grow = 1 + 0.16 * ease(pt.open.value);
      if (b) { pt.ab.value.set(b.A * grow, b.B * grow); pt.gate.position.set(b.x, b.y + up, b.z); pt.foot.position.set(b.x, b.y - 2 * b.B * grow - 6 - up, b.z); pt.flow.uC.value.set(b.x, b.y + up, b.z); }
      const f = pt.flow; pt.open.value = mix(pt.open.value, open[i], 1 - Math.exp(-dt * 10));
      pt.spin.value = (pt.spin.value + dt * (0.6 + 7 * pt.open.value)) % 6283.2;
      f.uAmt.value = mix(f.uAmt.value, Math.min(1, open[i] * 1.6), 1 - Math.exp(-dt * (open[i] > f.uAmt.value ? 14 : 4)));
      f.uDir.value = pt.dir; f.uPhase.value = (f.uPhase.value + pt.dir * dt * 1.5) % 1000;
    });
    if (front) {
      const name = screens[front.j][0]; if (tag.textContent !== name) tag.textContent = name;
      const tl = (stageW / 2).toFixed(1) + "px"; if (tag.style.left !== tl) tag.style.left = tl; // stageW is measured on layout, not every frame
    }
  }
  let raf = 0, drewAt = 0;
  function draw() { if (!raf) raf = requestAnimationFrame(frame); }
  // Shaders compile in the background before the first frame (a plain first render froze the page).
  let ready = false, prepping = false;
  const prep = () => { if (prepping || !pw) return; prepping = true; compileQuiet(renderer, scene, camera, true).then(() => { ready = true; draw(); }); };
  function frame() {
    raf = 0; if (!pw) return;
    if (!ready) { prep(); return; }
    upload();
    if (!seen) { last = 0; return; } // off screen: screens keep uploading on the warm-up timer, nothing is drawn
    if (performance.now() - drewAt < FRAME_MS) { raf = requestAnimationFrame(frame); return; } drewAt = performance.now(); // at most ~60 a second
    const t = performance.now() / 1000, dt = Math.min(0.05, last ? t - last : 0.016); last = t; u.uTime.value = t % 1000;
    sparkU.uT.value = t % 1000; sparkU.uPx.value = 4 * renderer.getPixelRatio();
    // The limited-time and secret screens move, about 30 times a second, only while on show.
    if (!reduce && t - secretAt > 0.033) { secretAt = t; for (const it of items) if (it.pivot.visible && tex[it.j].tick) tex[it.j].tick(t); }
    pose(t, dt); renderer.render(scene, camera);
    if (seen && !document.hidden && (!reduce || drag || anim)) draw(); else last = 0;
  }
  // Drag anywhere on the stage turns the arc; a click on a side phone brings it to the middle.
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const onUi = (e) => { const top = document.elementFromPoint(e.clientX, e.clientY); return !!(top && top.closest('a,button,#orbi,.copy')); };
  function phoneAt(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hh = ray.intersectObjects(items.filter((it) => it.pivot.visible).map((it) => it.pivot), true)[0];
    return hh ? items.find((it) => { let o = hh.object; while (o && o !== it.pivot) o = o.parent; return o === it.pivot; }) : null;
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || onUi(e)) return;
    const hit = phoneAt(e);
    drag = { x: e.clientX, t: performance.now(), x0: e.clientX, j: hit && hit.j }; vel = 0;
    stage.setPointerCapture(e.pointerId); stage.classList.add('dragging'); draw();
  });
  stage.addEventListener('pointermove', (e) => {
    if (drag) {
      const now = performance.now(), d = (e.clientX - drag.x) / (pw * 0.96);
      pos -= d; vel = -d / Math.max(0.008, (now - drag.t) / 1000) * 0.6 + vel * 0.4; drag.x = e.clientX; drag.t = now; draw(); return;
    }
    if (e.pointerType !== 'touch' && !onUi(e)) { const it = phoneAt(e); stage.classList.toggle('pick', !!it && Math.abs(wrap(it.j - pos)) > 0.5); }
  });
  const end = (e) => {
    if (!drag) return;
    const click = Math.abs(e.clientX - drag.x0) < 5, j = drag.j;
    if (performance.now() - drag.t > 100) vel = 0;
    vel = Math.max(-12, Math.min(12, vel));
    if (click && j != null) swipe(Math.round(pos) + Math.round(wrap(j - pos)));
    else { anim = null; target = Math.round(pos + vel * 0.3); }
    drag = null; stage.classList.remove('dragging'); idleUntil = performance.now() / 1000 + 5; draw();
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  addEventListener('pointermove', (e) => {
    if (!seen || e.pointerType === 'touch') return;
    const r = canvas.getBoundingClientRect();
    mx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)));
    my = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 2)));
  }, { passive: true });
  stage.tabIndex = 0; stage.setAttribute('aria-label', 'App themes: use the left and right arrow keys to see more');
  stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); } });
  // Two screens ahead: start decoding, compile every shader (the portals' particles included) and
  // upload the screens one at a time, all before the section is reached.
  let warmed = false;
  function warm() {
    if (!warmed && pw) { warmed = true; prep(); }
    if (!seen && !busy()) upload(); // never mid-glide: an upload holds up that frame
    if (!warmed || queue.length || tex.some((e) => e.t && !e.t.image)) setTimeout(warm, seen ? 40 : 160);
  }
  // Near the top of the page now, so it waits for the first screen to settle before it starts.
  let warmGo = false;
  const startWarm = () => { if (warmGo || warmed) return; warmGo = true; tex.forEach((_, j) => want(j)); warm(); };
  new IntersectionObserver((es) => {
    if (!es[es.length - 1].isIntersecting) return;
    const t = performance.now(); setTimeout(startWarm, Math.max(0, 2500 - t));
  }, { rootMargin: '200% 0px' }).observe(stage);
  new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (seen) { tex.forEach((_, j) => want(j)); nextAuto = Math.max(nextAuto, performance.now() / 1000 + 2); draw(); } }, { rootMargin: '-2px 0px 50px 0px' }).observe(stage);
  if (window.ResizeObserver) new ResizeObserver(layoutNow).observe(stage);
  addEventListener('resize', layoutNow);
  document.addEventListener('visibilitychange', draw);
  stage.classList.add('ph3d-on');
  layoutNow();
  return { layout: layoutNow };
}

// For the still pictures phones get instead of the 3D scenes (rendered by a separate tool).
export { phone, studio, KINDS };
