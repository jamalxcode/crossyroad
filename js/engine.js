// Chicken Cross: constants, helpers, renderer, scene, procedural textures, materials.
// The game's scripts load in order and share one global scope (see index.html).
"use strict";
const COLS = 9, T = 2, M = 10, AHEAD = 24;
// R is the random source for course generation: Math.random normally, the day's seed during a daily run
let R = Math.random;
const rnd = (a, b) => a + R() * (b - a);
const pick = a => a[Math.floor(R() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const $ = id => document.getElementById(id);

// ================= renderer / scene =================
// phones / small screens get a lighter renderer; everyone gets adaptive resolution (see frame())
const MOBILE = matchMedia("(pointer: coarse)").matches || Math.min(innerWidth, innerHeight) < 600;
const renderer = new THREE.WebGLRenderer({ antialias: !MOBILE, powerPreference: "high-performance" });
let pixelRatio = Math.min(devicePixelRatio || 1, MOBILE ? 1.5 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = MOBILE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.physicallyCorrectLights = false;
document.body.prepend(renderer.domElement);
const LIN = hex => new THREE.Color(hex).convertSRGBToLinear();

const scene = new THREE.Scene();
const HORIZON = 0xc3cfd9;
scene.fog = new THREE.Fog(LIN(HORIZON), 22, 60);
scene.background = LIN(HORIZON);
const camera = new THREE.PerspectiveCamera(68, 1, 0.1, 800);

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 82 : 66;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

// sky: photographed HDRI (Poly Haven) as background + image-based lighting, loaded in loadModels()
const sky = new THREE.Object3D();

const hemi = new THREE.HemisphereLight(LIN(0xc4d8ff), LIN(0x5b5040), 0.35);
scene.add(hemi);
const sun = new THREE.DirectionalLight(LIN(0xfff1dc), 1.9);
sun.castShadow = true;
sun.shadow.mapSize.set(MOBILE ? 1024 : 2048, MOBILE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 100 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const SUN_OFF = new THREE.Vector3(-20, 30, -22);

// ================= procedural textures =================
function canvasTex(draw, rx, ry, size = 256) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.encoding = THREE.sRGBEncoding;
  return t;
}
// photo PBR ground textures (Poly Haven, CC0)
const texLoader = new THREE.TextureLoader();
function pbr(name, extra = {}) {
  const ld = (f, srgb) => {
    const t = texLoader.load(`textures/${name}_${f}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.encoding = THREE.sRGBEncoding;
    return t;
  };
  return new THREE.MeshStandardMaterial(Object.assign({ map: ld("diff", true), normalMap: ld("nor"), roughnessMap: ld("rough"), roughness: 1 }, extra));
}
function speckle(g, s, base, n, lo, hi, sz = 2) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    const v = rnd(lo, hi);
    g.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v)})`;
    g.fillRect(Math.random() * s, Math.random() * s, rnd(1, sz), rnd(1, sz));
  }
}
const GW = 110; // ground strip width (world units)
const grassTex = canvasTex((g, s) => {
  speckle(g, s, "#4c8f2f", 2500, -0.18, 0.12, 3);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * s, y = Math.random() * s, l = rnd(3, 8);
    g.strokeStyle = pick(["#5fa83a", "#3e7a26", "#6db544", "#4a8a2c"]); g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd(-2, 2), y - l); g.stroke();
  }
}, GW / 2, 1);
const asphaltTex = canvasTex((g, s) => {
  speckle(g, s, "#3a3c40", 5000, -0.25, 0.18, 2);
  g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1;
  for (let i = 0; i < 4; i++) { g.beginPath(); let x = Math.random() * s, y = Math.random() * s; g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += rnd(-20, 20); y += rnd(-20, 20); g.lineTo(x, y); } g.stroke(); }
  g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(0, s * 0.42, s, s * 0.16); // tyre wear
}, GW / 2, 1);
const gravelTex = canvasTex((g, s) => {
  speckle(g, s, "#7a7064", 6000, -0.3, 0.25, 3);
  for (const x of [14, 142]) {
    g.fillStyle = "#4a3523"; g.fillRect(x, 24, 40, s - 48);
    g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + 34, 24, 6, s - 48);
  }
}, GW / 2, 1);
const waterTex = canvasTex((g, s) => {
  const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, "#2a7fbf"); gr.addColorStop(1, "#22689f");
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 140; i++) {
    g.strokeStyle = `rgba(255,255,255,${rnd(0.05, 0.25)})`; g.lineWidth = rnd(1, 2.5);
    const x = Math.random() * s, y = Math.random() * s, l = rnd(10, 40);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 3, x + l, y); g.stroke();
  }
}, GW / 4, 1);
const barkTex = canvasTex((g, s) => {
  speckle(g, s, "#6b4626", 1500, -0.3, 0.15, 3);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = pick(["#4a2f18", "#7d5530", "#3b2512"]); g.lineWidth = rnd(1, 3);
    const x = Math.random() * s; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + rnd(-6, 6), s); g.stroke();
  }
}, 2, 1);
const dashTex = canvasTex((g, s) => { g.clearRect(0, 0, s, s); g.fillStyle = "#f2efe6"; g.fillRect(0, 0, s / 2, s); }, GW / 4, 1, 64);

// ================= materials & geometry cache =================
const STD = (o) => {   // author colours in sRGB hex, convert to the linear working space
  if (typeof o.color === "number") o.color = LIN(o.color);
  if (typeof o.emissive === "number") o.emissive = LIN(o.emissive);
  return new THREE.MeshStandardMaterial(o);
};
const mat = {
  grassA: pbr("grass", { color: LIN(0x9cc46e) }),     // photo grass is pale/dry: tint it lush
  grassB: pbr("grass", { color: LIN(0x92bb66) }),
  road: pbr("asphalt"),
  rail: pbr("gravel"),
  water: STD({ map: waterTex, color: 0x6f8f9c, roughness: 0.05, metalness: 0.1, envMapIntensity: 1.3 }),
  bank: STD({ color: 0x4a3f2e, roughness: 1 }),
  sleeper: STD({ map: barkTex, color: 0x8a7560, roughness: 0.95 }),
  dash: STD({ map: dashTex, transparent: true, roughness: 0.6, depthWrite: false }),
  steel: STD({ color: 0xb9bec6, metalness: 0.9, roughness: 0.3 }),
  bark: STD({ map: barkTex, roughness: 0.95 }),
  logEnd: STD({ color: 0xc89a62, roughness: 0.9 }),
  trunk: STD({ color: 0x5a3b22, roughness: 1 }),
  leaves: [0x2f7a2c, 0x3b8a33, 0x2a6b28, 0x47973a].map(c => STD({ color: c, roughness: 0.9, flatShading: true })),
  glass: STD({ color: 0x111a22, roughness: 0.08, metalness: 0.85 }),
  tyre: STD({ color: 0x141414, roughness: 0.9 }),
  hub: STD({ color: 0xc4c8cf, metalness: 0.85, roughness: 0.25 }),
  black: STD({ color: 0x1c1c1c, roughness: 0.6 }),
  head: STD({ color: 0xfff6d8, emissive: 0xffeeb0, emissiveIntensity: 1.3 }),
  tail: STD({ color: 0x8a0f0f, emissive: 0xff2a1a, emissiveIntensity: 0.9 }),
  feather: STD({ color: 0xf7f5ef, roughness: 0.85 }),
  featherShade: STD({ color: 0xe6e1d6, roughness: 0.9 }),
  red: STD({ color: 0xd42a20, roughness: 0.55 }),
  orange: STD({ color: 0xf29a1a, roughness: 0.5 }),
  eye: STD({ color: 0x080808, roughness: 0.1, metalness: 0.3 }),
  pole: STD({ color: 0xdddddd, metalness: 0.4, roughness: 0.5 }),
};
const paintCache = {};
const paint = c => paintCache[c] || (paintCache[c] = STD({ color: c, metalness: 0.12, roughness: 0.3 }));
const geoCache = {};
const geo = (key, make) => geoCache[key] || (geoCache[key] = make());
const bx = (w, h, d) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
const sph = (r, ws = 16, hs = 12) => geo(`s${r}|${ws}`, () => new THREE.SphereGeometry(r, ws, hs));
const groundGeo = new THREE.BoxGeometry(GW, 1, T);
// ground strip with world-space UVs so photo textures tile seamlessly across rows
const TEX_SIZE = { grass: 5, road: 6, rail: 3.5 };
function stripGeo(r, kind) {
  const g = new THREE.PlaneGeometry(GW, T, 1, 1).rotateX(-Math.PI / 2);
  const p = g.attributes.position, uv = g.attributes.uv, s = TEX_SIZE[kind];
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / s, (-r * T + p.getZ(i)) / s);
  return g;
}
const dashGeo = new THREE.PlaneGeometry(GW, 0.14).rotateX(-Math.PI / 2);

function add(g, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; g.add(m); return m;
}
function wheel(g, x, z, r = 0.3) {
  add(g, geo("w" + r, () => new THREE.CylinderGeometry(r, r, 0.24, 18).rotateX(Math.PI / 2)), mat.tyre, x, r, z);
  add(g, geo("h" + r, () => new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.26, 12).rotateX(Math.PI / 2)), mat.hub, x, r, z, false);
}
