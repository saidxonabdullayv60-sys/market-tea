// ─────────────────────────────────────────────────────────────
//  NAFIS — 3D sahna (Three.js)
//  Stol ustidagi choynak va piyolalar olib tashlanadi, yangi piyola tepadan tushib qo‘nadi.
//  Butun kirish animatsiyasi vaqtning sof funksiyasi: applySeq(t).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {LAND, CUP, SEQ, PRESETS, PRESETS_M, ORDER} from './config.js';

const S = 0.01;                                  // 1 sm = 0.01 m
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, d) => clamp((t - a) / d);
const sstep = x => x * x * (3 - 2 * x);
const rad = d => d * Math.PI / 180;
const lerp = (a, b, k) => a + (b - a) * k;
const E = {
  io3: x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  io2: x => (x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2),
  o3: x => 1 - Math.pow(1 - x, 3),
};
const Y = new THREE.Vector3(0, 1, 0);
let seed = 7;                                    // har doim bir xil "tasodif"
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ── yuklash ─────────────────────────────────────────────────
function b64ToBuf(b64) {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('Fayl topilmadi: ' + src));
    document.head.appendChild(s);
  });
}
const gltfLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function loadGLB(id, base) {
  if (!(window.__M && window.__M[id])) await loadScript(`${base}js/models/${id}.js`);
  const buf = b64ToBuf(window.__M[id]);
  window.__M[id] = null;
  return new Promise((res, rej) => gltfLoader.parse(buf, '', res, rej));
}

// ── protsedura teksturalar ──────────────────────────────────
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const softDot = () => canvasTex(64, 64, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
});
const teaTex = () => canvasTex(256, 256, (g, w, h) => {
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  r.addColorStop(0, '#55260a'); r.addColorStop(.6, '#6d3410'); r.addColorStop(.9, '#a2651f'); r.addColorStop(1, '#6f3d12');
  g.fillStyle = r; g.fillRect(0, 0, w, h);
});

// ── shaderlar ───────────────────────────────────────────────
const SPARK_VS = /* glsl */`
attribute vec3 aVel; attribute vec4 aData;       // x=tug‘ilish, y=umr, z=o‘lcham, w=urug‘
uniform float uT; uniform float uPx;
varying float vA; varying float vS;
void main(){
  float age = uT - aData.x, k = age / aData.y;
  if (age < 0.0 || k > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vS = 0.0; return; }
  float drag = (1.0 - exp(-1.8 * age)) / 1.8;
  vec3 p = position + aVel * drag;
  p.x += sin(age * 2.1 + aData.w * 6.28) * 0.004;
  p.z += cos(age * 1.7 + aData.w * 6.28) * 0.004;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  vA = smoothstep(0.0, 0.14, k) * (1.0 - smoothstep(0.45, 1.0, k)) * (0.65 + 0.35 * sin(age * 9.0 + aData.w * 40.0));
  vS = aData.w;
  gl_PointSize = aData.z * uPx / -mv.z;
}`;
const SPARK_FS = /* glsl */`
uniform vec3 uColor; varying float vA; varying float vS;
void main(){
  vec2 c = gl_PointCoord - 0.5; float r = length(c) * 2.0;
  float core = pow(max(0.0, 1.0 - r), 2.2);
  float star = max(0.0, 1.0 - abs(c.x) * 16.0) * max(0.0, 1.0 - abs(c.y) * 2.2) + max(0.0, 1.0 - abs(c.y) * 16.0) * max(0.0, 1.0 - abs(c.x) * 2.2);
  float a = (core + star * 0.55 * step(0.55, vS)) * vA;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor, a);
}`;
const RING_FS = /* glsl */`
uniform float uAge; varying vec2 vUv;
void main(){
  if (uAge < 0.0) discard;
  float r = length(vUv - 0.5) * 2.0;                       // 0 … 1  (1 = 22 sm)
  float rr = 0.16 + 0.84 * (1.0 - exp(-uAge * 1.9));
  float ring = exp(-pow((r - rr) / 0.035, 2.0)) * (1.0 - smoothstep(0.0, 1.5, uAge));
  float glow = exp(-r * 7.0) * exp(-uAge * 2.6) * 0.55;
  float a = (ring * 0.62 + glow) * step(r, 1.0);
  if (a < 0.003) discard;
  gl_FragColor = vec4(vec3(1.0, 0.82, 0.5) * a, a);
}`;
const STEAM_FS = /* glsl */`
uniform float uTime; uniform float uAlpha; varying vec2 vUv;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.02 + vec2(3.1, 1.7); a *= 0.5; } return s; }
void main(){
  vec2 uv = vUv; float t = uTime;
  vec2 q = vec2(uv.x * 2.3 + 0.35 * sin(uv.y * 5.0 + t * 0.7), uv.y * 2.4 - t * 0.34);
  float n = fbm(q + 1.7 * fbm(q * 1.25 + vec2(0.0, -t * 0.2)));
  float w = mix(0.17, 0.5, uv.y);
  float cx = abs(uv.x - 0.5 + 0.07 * sin(uv.y * 6.5 + t * 0.85));
  float side = 1.0 - smoothstep(w * 0.3, w, cx);
  float vert = smoothstep(0.0, 0.12, uv.y) * (1.0 - smoothstep(0.4, 1.0, uv.y));
  float a = smoothstep(0.30, 0.78, n) * side * vert * uAlpha;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vec3(1.0, 0.95, 0.88), min(1.0, a * 0.78));
}`;
const QUAD_VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ─────────────────────────────────────────────────────────────
export async function createScene({canvas, base = '', onProgress = () => {}}) {
  const coarse = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  let pixelRatio = Math.min(devicePixelRatio || 1, coarse ? 1.6 : 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const BG = 0x0a0807;
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, 0.34);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.04, 30);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // sahna: stol modeli santimetrda, shuning uchun stage = 0.01
  const stage = new THREE.Group(); stage.scale.setScalar(S); scene.add(stage);

  // ── yorug‘lik ──
  const KEY_I = 3.4, RIM_I = 1.5, HEMI_I = 0.55, ENV_I = 0.32;
  const key = new THREE.SpotLight(0xffe0b4, KEY_I, 0, 0.44, 0.9, 2);
  key.position.set(-14 * S, 176 * S, 62 * S);
  key.target.position.set(13 * S, 78 * S, -1 * S);
  key.castShadow = true;
  key.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  key.shadow.camera.near = 0.35; key.shadow.camera.far = 2.4;
  key.shadow.bias = -0.00035; key.shadow.normalBias = 0.0016; key.shadow.radius = coarse ? 2.5 : 3.5;
  scene.add(key, key.target);
  const rim = new THREE.SpotLight(0x9fd4c2, RIM_I, 0, 0.5, 1, 2);
  rim.position.set(78 * S, 118 * S, -70 * S); rim.target.position.set(10 * S, 80 * S, 0);
  scene.add(rim, rim.target);
  const hemi = new THREE.HemisphereLight(0x4a3a2c, 0x0d0a08, HEMI_I); scene.add(hemi);

  // pol — qorong‘ida deyarli ko‘rinmaydi, lekin stol oyoqlari yerga "tegib" turadi
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({color: 0x17110d, roughness: .92}));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // ── modellar ──
  onProgress(0.05);
  const tableGltf = await loadGLB('table', base); onProgress(0.4);
  const cupGltf = await loadGLB('cup', base); onProgress(0.62);
  const table = tableGltf.scene; stage.add(table);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const seenTex = new Set();
  table.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.map && !seenTex.has(m.map)) { m.map.anisotropy = aniso; seenTex.add(m.map); }
    const glass = m.transparent;                  // "boli" = shisha
    o.castShadow = !glass; o.receiveShadow = true;
  });
  table.updateMatrixWorld(true);
  const named = n => table.getObjectByName(n);

  // kigiz (mat): tayyor soyalar o‘chiriladi, o‘rniga toza material — soyani real vaqtda tushiramiz
  const feltMat = new THREE.MeshStandardMaterial({color: 0x454a45, roughness: 1, metalness: 0});
  named('x_mat').traverse(o => { if (o.isMesh) { o.material = feltMat; o.castShadow = false; o.receiveShadow = true; } });

  // juda yorqin krem laganni biroz jimlatamiz (e'tibor piyolada bo‘lsin)
  const byNode = idx => { for (const [o, a] of tableGltf.parser.associations) if (a && a.nodes === idx && o.isObject3D) return o; return null; };
  const tint = (idx, k) => { const g = byNode(idx); if (g) g.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(k); } }); };
  tint(127, 0.42);

  // olib tashlanadigan buyumlar
  function prep(name) {
    const g = named(name);
    const fade = {value: 1};
    const dep = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking});
    dep.onBeforeCompile = sh => {                // soya ham silliq so‘nadi (nuqtali "dither")
      sh.uniforms.uFade = fade;
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform float uFade;\nvoid main() {')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > uFade) discard;');
    };
    const mats = [];
    g.traverse(o => {
      if (!o.isMesh) return;
      o.material = o.material.clone(); o.material.transparent = true; o.material.depthWrite = true;
      o.customDepthMaterial = dep; mats.push(o.material);
    });
    return {g, p0: g.position.clone(), q0: g.quaternion.clone(), s0: g.scale.clone(), mats, fade};
  }
  const teapot = prep('x_teapot'), lid = prep('x_teapot_lid'), cupA = prep('x_cup_a'), cupB = prep('x_cup_b');

  // ── yangi piyola ──
  const cupModel = cupGltf.scene;
  let cupMesh = null;
  cupModel.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const m = o.material;
    if (m.map) m.map.anisotropy = aniso;
    o.material = new THREE.MeshPhysicalMaterial({
      map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, aoMap: m.aoMap,
      roughness: m.roughness ?? 0.4, metalness: m.metalness ?? 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.25,
    });
    if (m.normalScale) o.material.normalScale.copy(m.normalScale);
    if (new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y > 20) cupMesh = o;
  });
  cupModel.updateMatrixWorld(true);
  const cbox = new THREE.Box3().setFromObject(cupModel);
  // choy yuzasi: ichki devorgacha masofa raycast bilan o‘lchanadi (model hali o‘lchamsiz holatda)
  const topY = cbox.max.y, levelY = topY - CUP.fill;
  let innerR = 27;
  if (cupMesh) {
    const side = cupMesh.material.side; cupMesh.material.side = THREE.DoubleSide;
    const hit = new THREE.Raycaster(new THREE.Vector3(0, levelY, 0), new THREE.Vector3(1, 0, 0), 0, 60).intersectObject(cupMesh, false)[0];
    cupMesh.material.side = side;
    if (hit) innerR = hit.distance - 0.25;
  }
  const cupRoot = new THREE.Group(); stage.add(cupRoot);
  const cupInner = new THREE.Group(); cupInner.scale.setScalar(CUP.scale); cupRoot.add(cupInner);
  cupInner.position.y = -cbox.min.y * CUP.scale;
  cupInner.add(cupModel);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(innerR, 72), new THREE.MeshPhysicalMaterial({
    map: teaTex(), roughness: 0.045, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6,
    emissive: 0x2b1204, emissiveIntensity: 0.55,
  }));
  tea.rotation.x = -Math.PI / 2; tea.position.y = levelY; cupInner.add(tea);
  cupRoot.visible = false;
  const steamY = (levelY - cbox.min.y) * CUP.scale + 0.3;
  console.info('[nafis] choy radiusi', innerR.toFixed(2), 'sath', levelY.toFixed(2));

  // ── bug‘ (shader bilan chizilgan, kameraga qarab turadi) ──
  const steamU = {uTime: {value: 0}, uAlpha: {value: 0}};
  const steam = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 24, 1, 1), new THREE.ShaderMaterial({
    uniforms: steamU, vertexShader: QUAD_VS, fragmentShader: STEAM_FS, transparent: true, depthWrite: false, fog: false,
  }));
  steam.position.set(0, steamY + 12, 0); steam.renderOrder = 10; steam.frustumCulled = false;
  cupRoot.add(steam);

  // ── qo‘nish to‘lqini (kigizda kengayuvchi yorug‘ halqa) ──
  const ringU = {uAge: {value: -1}};
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.ShaderMaterial({
    uniforms: ringU, vertexShader: QUAD_VS, fragmentShader: RING_FS, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4,
  }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(LAND.x, LAND.y + 0.08, LAND.z); ring.renderOrder = 9; stage.add(ring);

  // ── uchqunlar: olib tashlashda ko‘tariluvchi oltin chang, qo‘nishda yengil chang ──
  const sparkU = {uT: {value: 0}, uPx: {value: 1000}, uColor: {value: new THREE.Color(1.0, 0.8, 0.46)}};
  const sp = {pos: [], vel: [], dat: []};
  const burst = (c, rx, ry, n, t0, t1, riseFn, up = 0.07) => {
    for (let i = 0; i < n; i++) {
      const b = t0 + rnd() * (t1 - t0), a = rnd() * 6.283, rr = Math.sqrt(rnd());
      const off = riseFn ? riseFn(b) : 0;
      sp.pos.push((c.x + Math.cos(a) * rr * rx) * S, (c.y + (rnd() - .35) * ry + off) * S, (c.z + Math.sin(a) * rr * rx) * S);
      sp.vel.push((rnd() - .5) * .05, up * (0.5 + rnd()), (rnd() - .5) * .05);
      sp.dat.push(b, 1.3 + rnd() * 1.5, (0.0022 + rnd() * 0.004) * (rnd() < .12 ? 2.2 : 1), rnd());
    }
  };
  const T0 = SEQ.teapot, C0 = SEQ.cups;
  const bodyLift = b => 26 * E.io3(seg(b, T0.at + .35, T0.body));
  burst(teapot.p0, 5, 6, 90, T0.at + .3, T0.at + .35 + T0.body * .85, bodyLift);
  burst(lid.p0, 3.2, 2, 34, T0.at, T0.at + T0.lid * .9, b => 11 * E.io3(seg(b, T0.at, T0.lid)));
  burst(cupA.p0, 4, 3, 46, C0.at + .1, C0.at + C0.dur * .9, b => 20 * E.io3(seg(b, C0.at, C0.dur)));
  burst(cupB.p0, 4, 3, 46, C0.at + C0.gap + .1, C0.at + C0.gap + C0.dur * .9, b => 20 * E.io3(seg(b, C0.at + C0.gap, C0.dur)));
  // qo‘nish: kigiz bo‘ylab tarqaluvchi mayda changlar + yuqoriga uchqunlar
  for (let i = 0; i < 70; i++) {
    const a = rnd() * 6.283, sr = 4.2 + rnd() * 2.2;
    sp.pos.push((LAND.x + Math.cos(a) * sr) * S, (LAND.y + .4) * S, (LAND.z + Math.sin(a) * sr) * S);
    const v = .05 + rnd() * .07; sp.vel.push(Math.cos(a) * v, .004 + rnd() * .012, Math.sin(a) * v);
    sp.dat.push(SEQ.land - 0.02 + rnd() * .12, 1.0 + rnd() * 1.0, 0.006 + rnd() * .007, rnd() * .5);
  }
  burst({x: LAND.x, y: LAND.y + 6, z: LAND.z}, 6, 6, 38, SEQ.land, SEQ.land + .7, null, .09);
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(sp.pos, 3));
  sg.setAttribute('aVel', new THREE.Float32BufferAttribute(sp.vel, 3));
  sg.setAttribute('aData', new THREE.Float32BufferAttribute(sp.dat, 4));
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: sparkU, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, fog: false,
  }));
  sparks.frustumCulled = false; sparks.renderOrder = 11; scene.add(sparks);

  // ── havodagi chang zarralari (yorug‘lik ustunida) ──
  const DUST = coarse ? 50 : 110, dpos = new Float32Array(DUST * 3), dcol = new Float32Array(DUST * 3), dph = new Float32Array(DUST * 4);
  for (let i = 0; i < DUST; i++) {
    dph.set([rnd() * 6.28, rnd() * 6.28, .3 + rnd() * .7, .6 + rnd() * 1.2], i * 4);
    dpos.set([(rnd() - .3) * 0.75, (80 + rnd() * 70) * S, (rnd() - .5) * 0.5], i * 3);
    const b = .25 + .75 * rnd(); dcol.set([b, b * .86, b * .62], i * 3);
  }
  const dgeo = new THREE.BufferGeometry();
  dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  dgeo.setAttribute('color', new THREE.BufferAttribute(dcol, 3));
  const dust = new THREE.Points(dgeo, new THREE.PointsMaterial({
    size: 0.0065, map: softDot(), vertexColors: true, transparent: true, opacity: .75, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false,
  }));
  dust.frustumCulled = false; dust.renderOrder = 8; scene.add(dust);

  // ── vaqt chizig‘i ──────────────────────────────────────────
  const qTmp = new THREE.Quaternion();
  function move(o, u, {dy = 0, dx = 0, dz = 0, yaw = 0, sc = 0}) {
    o.g.position.set(o.p0.x + dx * u, o.p0.y + dy * u, o.p0.z + dz * u);
    o.g.quaternion.copy(qTmp.setFromAxisAngle(Y, rad(yaw) * u)).multiply(o.q0);
    o.g.scale.copy(o.s0).multiplyScalar(1 - sc * u);
  }
  function setFade(o, f) {
    o.fade.value = f;
    for (const m of o.mats) m.opacity = f;
    o.g.visible = f > 0.002;
  }
  function applySeq(t) {
    const lightUp = sstep(seg(t, 0, SEQ.fadeIn + .7));
    const tl = t - SEQ.land, pulse = tl > 0 ? Math.exp(-tl * 2.2) : 0;
    key.intensity = KEY_I * (.14 + .86 * lightUp) * (1 + .5 * pulse);
    rim.intensity = RIM_I * (.1 + .9 * lightUp) * (1 + .6 * pulse);
    hemi.intensity = HEMI_I * (.25 + .75 * lightUp);
    scene.environmentIntensity = ENV_I * (.2 + .8 * lightUp);

    // 1-animatsiya: qopqoq, so‘ng choynak ko‘tarilib so‘nadi
    const ul = seg(t, T0.at, T0.lid), ub = seg(t, T0.at + .35, T0.body);
    move(lid, E.io3(ul), {dy: 11, dx: 3.4, dz: -1.5, yaw: -80, sc: .1});
    setFade(lid, 1 - sstep(seg(ul, .32, .68)));
    move(teapot, E.io3(ub), {dy: 26, dx: -1.5, dz: 1.2, yaw: 65, sc: .09});
    setFade(teapot, 1 - sstep(seg(ub, .3, .7)));
    // 2-animatsiya: ikkita piyola birin-ketin
    const ua = seg(t, C0.at, C0.dur), uc = seg(t, C0.at + C0.gap, C0.dur);
    move(cupA, E.io3(ua), {dy: 20, dx: 1.2, dz: 1.5, yaw: -70, sc: .1});
    setFade(cupA, 1 - sstep(seg(ua, .3, .7)));
    move(cupB, E.io3(uc), {dy: 20, dx: 1.2, dz: -1.5, yaw: 70, sc: .1});
    setFade(cupB, 1 - sstep(seg(uc, .3, .7)));

    // yangi piyola: tepadan sekin tushadi, aylanib, tobora sekinlashib qo‘nadi
    const D = SEQ.drop, u = seg(t, D.at, D.dur), e = E.o3(u), left = 1 - e;
    cupRoot.visible = t >= D.at - 0.02;
    let bounce = 0, rock = 0;
    if (tl > 0) { bounce = .22 * Math.exp(-tl * 7) * Math.abs(Math.sin(tl * 19)); rock = rad(1.7) * Math.exp(-tl * 4.6) * Math.sin(tl * 31); }
    cupRoot.position.set(LAND.x, LAND.y + D.from * left + bounce, LAND.z);
    cupRoot.rotation.set(.2 * left * left, rad(CUP.yaw) + spin.cur + rad(-190) * left * left, -.14 * left * left + rock, 'YXZ');

    steamU.uAlpha.value = sstep(seg(t, SEQ.land + .25, 2.4));
    ringU.uAge.value = tl;
    sparkU.uT.value = t;
  }

  // ── kamera ──────────────────────────────────────────────────
  const presets = () => (matchMedia('(max-aspect-ratio: 1/1)').matches ? PRESETS_M : PRESETS);
  const poseAt = p => {
    const P = presets(), n = ORDER.length;
    const i = clamp(Math.floor(p), 0, n - 1), f = i >= n - 1 ? 0 : p - i;
    const a = P[ORDER[i]], b = P[ORDER[Math.min(i + 1, n - 1)]], w = sstep(clamp((f - .5) / .5));
    const mix = k => lerp(a[k], b[k], w);
    return {t: [0, 1, 2].map(j => lerp(a.t[j], b.t[j], w)), d: mix('d'), az: mix('az') + (f - .5) * 6, el: mix('el'), fov: mix('fov'), sx: mix('sx'), sy: mix('sy')};
  };
  const mixPose = (a, b, w) => ({t: a.t.map((v, j) => lerp(v, b.t[j], w)), d: lerp(a.d, b.d, w), az: lerp(a.az, b.az, w), el: lerp(a.el, b.el, w), fov: lerp(a.fov, b.fov, w), sx: lerp(a.sx, b.sx, w), sy: lerp(a.sy, b.sy, w)});
  const st = {seq: 0, playing: false, progress: 0, px: 0, py: 0, cur: null, time: 0, w: 1, h: 1, inCup: false};
  const spin = {cur: 0, vel: 0, auto: false, hold: false};
  function targetPose() {
    let pose = poseAt(st.progress);
    const w = 1 - E.io3(seg(st.seq, 0, SEQ.camEnd));
    if (w > 0) pose = mixPose(pose, presets().intro, w);
    // choyni piyola bilan birga kuzatish: tushish paytida nishon sal pastga siljiydi
    const D = SEQ.drop, fall = seg(st.seq, D.at, D.dur);
    if (fall > 0 && fall < 1 && st.progress < .5) pose.t[1] += (1 - E.o3(fall)) * 7 * (1 - seg(st.seq, D.at + D.dur, .01));
    return pose;
  }
  const _t = new THREE.Vector3();
  function applyPose(p) {
    const asp = st.w / st.h, portrait = asp < 1;
    const scl = portrait ? 1 : 1 + Math.max(0, 1.5 - asp) * .25;     // tor ekranda sal uzoqroq
    const az = rad(p.az + st.px * 3.2), el = rad(clamp(p.el - st.py * 1.6, 4, 80)), d = p.d * S * scl;
    _t.set(p.t[0] * S, p.t[1] * S, p.t[2] * S);
    camera.position.set(_t.x + d * Math.sin(az) * Math.cos(el), _t.y + d * Math.sin(el), _t.z + d * Math.cos(az) * Math.cos(el));
    camera.fov = p.fov; camera.aspect = asp; camera.up.set(0, 1, 0); camera.lookAt(_t);
    camera.setViewOffset(st.w, st.h, -p.sx * st.w, p.sy * st.h, st.w, st.h);   // sx>0: kadr o‘ngga, sy<0: kadr pastga
    camera.updateProjectionMatrix();
    sparkU.uPx.value = renderer.domElement.height / (2 * Math.tan(rad(p.fov) / 2));
  }

  // ── asosiy sikl ─────────────────────────────────────────────
  let last = performance.now(), frozen = false, slow = 0, frames = 0, raf = 0;
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
    if (w === st.w && h === st.h && renderer.getPixelRatio() === pixelRatio) return;
    st.w = w; st.h = h; renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
  }
  const _s = new THREE.Vector3();
  function draw(dt, snap) {
    resize();
    if (st.playing) st.seq = Math.min(st.seq + dt, SEQ.end + 30);
    applySeq(st.seq);
    // piyolani aylantirish (sudrash + sekin avto-aylanish)
    if (st.seq > SEQ.land) {
      if (spin.auto && !spin.hold) spin.vel += (.2 - spin.vel) * Math.min(1, dt * 1.5); else spin.vel *= Math.exp(-dt * 2.2);
      spin.cur += spin.vel * dt;
      if (!spin.auto && !spin.hold && Math.abs(spin.vel) < .1) { const home = Math.round(spin.cur / 6.2832) * 6.2832; spin.cur += (home - spin.cur) * Math.min(1, dt * 1.4); }
    }
    st.time += dt;
    const tgt = targetPose();
    if (!st.cur || snap) st.cur = JSON.parse(JSON.stringify(tgt));
    else {
      const k = 1 - Math.exp(-dt * 3.4), c = st.cur;
      c.t = c.t.map((v, j) => lerp(v, tgt.t[j], k)); for (const key of ['d', 'az', 'el', 'fov', 'sx', 'sy']) c[key] = lerp(c[key], tgt[key], k);
    }
    const c = st.cur, idle = snap ? 0 : st.time;
    applyPose({...c, az: c.az + Math.sin(idle * .17) * 1.6, el: c.el + Math.sin(idle * .13 + 1) * .5});
    // bug‘ kameraga qaraydi
    steam.getWorldPosition(_s); steam.rotation.y = Math.atan2(camera.position.x - _s.x, camera.position.z - _s.z) - cupRoot.rotation.y;
    steamU.uTime.value = st.time;
    // chang
    const a = dust.geometry.attributes.position.array;
    for (let i = 0; i < DUST; i++) {
      const p0 = dph[i * 4], p1 = dph[i * 4 + 1], sp0 = dph[i * 4 + 2], up = dph[i * 4 + 3];
      a[i * 3] += Math.sin(st.time * .3 * sp0 + p0) * .00006 * 60 * dt;
      a[i * 3 + 1] += (0.004 * up) * dt + Math.cos(st.time * .4 + p1) * .00004 * 60 * dt;
      a[i * 3 + 2] += Math.cos(st.time * .27 * sp0 + p1) * .00006 * 60 * dt;
      if (a[i * 3 + 1] > 1.62) a[i * 3 + 1] = 0.8;
    }
    dust.geometry.attributes.position.needsUpdate = true;
    dust.material.opacity = .75 * sstep(seg(st.seq, .5, 2));
    renderer.render(scene, camera);
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (frozen) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    draw(dt, false);
    // sust qurilmalarda o‘z-o‘zidan sifatni pasaytiradi
    if (++frames > 40 && st.seq > .5) {
      slow = slow * .95 + (dt > .034 ? .05 : 0);
      if (slow > .6 && pixelRatio > 1) { pixelRatio = Math.max(1, pixelRatio * .75); slow = 0; }
    }
  }

  // birinchi kadrlar: barcha dasturlarni oldindan kompilyatsiya qilamiz (animatsiya paytida "qotish" bo‘lmasin)
  onProgress(0.7);
  resize(); applyPose(poseAt(0));
  applySeq(SEQ.land + .6); renderer.render(scene, camera);
  onProgress(0.88);
  applySeq(0); draw(0, true);
  onProgress(1);
  raf = requestAnimationFrame(t => { last = t; loop(t); });

  // ── tashqi API ──
  return {
    renderer, camera, THREE, info: () => renderer.info.render,
    get seq() { return st.seq; },
    play(from = 0) { st.seq = from; st.playing = true; },
    pause() { st.playing = false; },
    setSeq(t) { st.seq = t; },
    setProgress(p) { st.progress = p; },
    setPointer(x, y) { st.px += (x - st.px) * .08; st.py += (y - st.py) * .08; },
    spinBy(rad_) { spin.cur += rad_; spin.vel = 0; },
    spinFling(v) { spin.vel = v; },
    spinAuto(on) { spin.auto = on; },
    spinHold(b) { spin.hold = b; },
    // test uchun: kadrni aniq vaqtga qo‘yib, bir marta chizadi
    seek(t, p = st.progress) { frozen = true; st.playing = false; st.seq = t; st.progress = p; draw(0, true); },
    unfreeze() { frozen = false; last = performance.now(); },
    destroy() { cancelAnimationFrame(raf); renderer.dispose(); },
  };
}
