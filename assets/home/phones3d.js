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
  screen.position.z = zf + 0.02; screen.name = 'screen'; body.add(screen);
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
uniform float uCell, uTime, uCamZ, uW; uniform vec2 uSize, uView, uR, uDir; uniform vec3 uC;
vec2 onPlane(vec2 px) { // device px -> place in the portal: x along the phone's width, y behind it, rim at 1
  vec2 e = (px / uSize - 0.5) * uView;
  float t = uC.y / min(e.y, -1.0);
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
function melting(g, u) {
  g.traverse((o) => {
    if (!o.isMesh || o.material.userData.melt) return;
    o.material.userData.melt = true;
    o.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying float vWY;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = 'varying float vWY; uniform float uEdge, uBand, uHole, uEat;\n' + ON_PLANE + sh.fragmentShader.replace('#include <dithering_fragment>', MELT);
    };
  });
}
/** The portal itself. Every 4 px block looks along its own line of sight to the portal's plane, so the
 *  portal has true perspective. The camera is above the plane, so whatever part of the phone is still
 *  standing is always in front of it: the portal simply draws behind. */
function portal(shared, look) {
  const own = { uC: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector2() }, uDir: { value: new THREE.Vector2(1, 0) }, uW: { value: 1 }, uAmt: { value: 0 }, uOut: { value: 0 }, uMap: { value: look.map }, uInv: { value: new THREE.Matrix4() }, uScr: { value: look.scr }, uBody: { value: look.body } };
  const uni = { ...shared, ...own };
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.99999, 1.0); }',
    fragmentShader: ON_PLANE + /* glsl */`
      uniform float uAmt; uniform sampler2D uMap; uniform mat4 uInv; uniform vec2 uScr, uBody;
      void main() {
        // Nothing near the horizon: the plane is only drawn around the portal.
        if (uR.x < 1.0 || (gl_FragCoord.y / uSize.y - 0.5) * uView.y > uC.y * 0.5) discard;
        vec2 c = floor(gl_FragCoord.xy / uCell), p = (c + 0.5) * uCell, q = onPlane(p);
        float r = length(q), ang = atan(q.y, q.x), d = fromRim(p, r), n = speck(c);
        vec3 col; float a;
        if (abs(d) <= 0.6) { col = mix(vec3(0.26, 0.56, 1.0), vec3(0.72, 0.89, 1.0), 0.5 + 0.5 * sin(ang * 2.0 - uTime * 1.2)); a = 1.0; }
        else if (d < 0.0) {
          // The pool: lit around the phone, with whole rings, the same shape as the rim, spreading out
          // from the middle to the rim (owner, 2026-12-13: one round ripple, not separate arcs).
          vec2 b = max(abs(q * uR) - vec2(0.45, 0.02) * uW, 0.0);
          float away = max(length(b) - 0.04 * uW, 0.0) / uW, calm = 1.0 - smoothstep(0.93, 1.0, r);
          float ph = r * 17.0 - uTime * 2.0, damp = (0.55 + 0.45 * (1.0 - r)) * calm;
          float wave = sin(ph) * damp, slope = cos(ph) * damp;
          // A bright electric blue with a cyan cast, so it never sinks into the city's navy shadows.
          col = mix(vec3(0.03, 0.20, 0.52), vec3(0.16, 0.60, 1.0), exp(-away * 9.0) * 0.75);
          col += vec3(0.06, 0.26, 0.50) * smoothstep(0.2, 0.9, wave) * 0.55;
          // Ripples: three crisp one-block rings, the shape of the rim, spreading out to it and fading.
          float gr = length(vec2(length(onPlane(p + vec2(uCell, 0.0))) - r, length(onPlane(p + vec2(0.0, uCell))) - r));
          for (int i = 0; i < 3; i++) {
            float rr = 0.2 + 0.8 * fract(uTime * 0.2 + float(i) / 3.0);
            float ring = step(abs(r - rr) / max(gr, 1e-4), 0.55) * smoothstep(0.2, 0.35, rr) * (1.0 - smoothstep(0.82, 0.97, rr));
            col = mix(col, vec3(0.50, 0.86, 1.0), ring * 0.75);
          }
          // A faint reflection of the phone, bent by the ripples: follow the view ray off the surface
          // to the phone's front.
          vec2 e = (p / uSize - 0.5) * uView;
          float t = uC.y / min(e.y, -1.0);
          vec3 H = vec3(t * e.x, uC.y, uCamZ * (1.0 - t)), dv = normalize(vec3(e.x, e.y, -uCamZ));
          vec2 qw = q.x * uDir + q.y * vec2(uDir.y, -uDir.x), aw = qw / max(length(qw), 1e-3);
          vec3 rd = reflect(dv, normalize(vec3(aw.x * slope * 0.16, 1.0, aw.y * slope * 0.16)));
          vec3 P = (uInv * vec4(H, 1.0)).xyz, D = (uInv * vec4(rd, 0.0)).xyz;
          float s = -P.z / D.z; vec2 hit = P.xy + D.xy * s, uv = hit / uScr + 0.5;
          if (s > 0.0 && abs(hit.x) < uBody.x * 0.5 && abs(hit.y) < uBody.y * 0.5) {
            vec3 m = all(lessThan(abs(uv - 0.5), vec2(0.5))) ? texture2D(uMap, uv).rgb * 1.6 : vec3(0.10, 0.12, 0.17);
            col = mix(col, m + vec3(0.02, 0.14, 0.34), 0.34 * calm);
          }
          // Now and then a crest catches the light.
          col = mix(col, vec3(0.55, 0.80, 1.0), step(n, smoothstep(0.88, 1.0, wave) * 0.22 * (0.6 + 0.4 * sin(uTime * 3.0 + n * 50.0))));
          a = 0.97;
        } else {
          col = vec3(0.16, 0.44, 1.0); a = 0.30 * exp(-(d - 0.6) / 2.2); // a soft glow
          // Ripples outside the rim: thin rings spreading out and fading. The pool sits high enough that
          // their front stays on screen, so each one reads as a whole ring (owner, 2026-12-13).
          for (int i = 0; i < 2; i++) {
            float ph = fract(uTime * 0.4 + float(i) * 0.5), at = 0.8 + ph * 7.0;
            float ring = step(abs(d - at), 0.55) * (1.0 - ph) * (1.0 - ph);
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
    vertexShader: `uniform float uCell, uTime, uW, uOut; uniform vec2 uSize, uDir; uniform vec3 uC; varying float vA;
      void main() {
        float life = fract(position.z + uTime * (0.10 + 0.12 * position.y));
        vec2 at = uDir * (position.x - 0.5) * uW * mix(0.96, 1.2, uOut) + vec2(-uDir.y, uDir.x) * uW * 0.09;
        vec3 w = uC + vec3(at.x + sin(uTime * 0.8 + position.z * 30.0) * 5.0, 6.0 + life * mix(125.0, 60.0, uOut), at.y);
        vec4 cp = projectionMatrix * viewMatrix * vec4(w, 1.0);
        vec2 px = (floor((cp.xy / cp.w * 0.5 + 0.5) * uSize / uCell) + 0.5) * uCell;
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
    vertexShader: `uniform float uCell, uTime; uniform vec2 uSize, uR, uDir; uniform vec3 uC; varying float vA;
      void main() {
        float life = fract(position.z + uTime * (0.07 + 0.08 * position.y)), an = position.x * 6.2832;
        vec2 at = uDir * cos(an) * uR.x + vec2(uDir.y, -uDir.x) * sin(an) * uR.y;
        vec4 cp = projectionMatrix * viewMatrix * vec4(uC + vec3(at.x, 4.0 + life * 70.0, at.y), 1.0);
        vec2 px = (floor((cp.xy / cp.w * 0.5 + 0.5) * uSize / uCell) + 0.5) * uCell;
        gl_Position = vec4((px / uSize * 2.0 - 1.0) * cp.w, cp.zw);
        gl_PointSize = uCell; vA = smoothstep(0.0, 0.15, life) * (1.0 - life) * 0.8;
      }`,
    fragmentShader: 'uniform float uAmt; varying float vA; void main() { gl_FragColor = vec4(0.36, 0.66, 1.0, vA * uAmt); }',
  }));
  rim.frustumCulled = false; rim.renderOrder = 3;
  return { ring, pts, rim, own };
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
  const shared = { uCell: { value: 4 }, uTime: { value: 0 }, uCamZ: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uView: { value: new THREE.Vector2(1, 1) } };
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
    const pr = renderer.getPixelRatio(); shared.uSize.value.set(W * pr, Hh * pr); shared.uView.value.set(W, Hh); shared.uCell.value = 4 * pr;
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
    const Ra = mix(R0, R1, k) * open * (2 - open) * (1 - 0.3 * sweep); f.own.uR.value.set(Ra, Ra * DEEP); f.own.uW.value = pw * mix(1, big, k); f.own.uOut.value = k;
    f.own.uAmt.value = open; f.own.uInv.value.copy(f.scr.matrixWorld).invert();
    f.u.uEdge.value = plane; f.u.uBand.value = mix(mix(66, 30, k), 48, sweep); f.u.uHole.value = mix(0.42, 0.34, k);
    f.u.uEat.value = reduce ? 0 : ss(0.5, 0.92, g01);
    g.visible = pw > 0 && p.here > 0.01;
    f.ring.visible = pw > 0 && open > 0.01; f.pts.visible = f.rim.visible = !reduce && f.ring.visible;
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
    drag = { g, x: e.clientX, y: e.clientY, t: performance.now() / 1000 };
    document.documentElement.style.cursor = 'grabbing';
  });
  addEventListener('pointerup', (e) => {
    if (!drag) return;
    const p = st.get(drag.g); p.drag = false;
    // A last move older than 0.1 s means the pointer stopped before letting go: no coast.
    if (performance.now() / 1000 - drag.t > 0.1) p.vx = p.vy = 0;
    p.vy = Math.max(-14, Math.min(14, p.vy)); p.vx = Math.max(-6, Math.min(6, p.vx));
    drag = null; hover(e); if (over) document.documentElement.style.cursor = 'grab';
  });
  document.addEventListener('pointerleave', () => { if (!drag) { clearTimeout(dropTo); dropTo = 0; setOver(null); } });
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
