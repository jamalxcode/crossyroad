// Chicken Cross: procedural fallbacks, vehicle and scenery models, zones and weather.
// The game's scripts load in order and share one global scope (see index.html).
"use strict";
// ================= models =================
function makeCar(len, color) {
  const g = new THREE.Group(), p = paint(color);
  add(g, bx(len, 0.46, 1.12), p, 0, 0.55, 0);                         // body
  add(g, bx(len * 0.98, 0.12, 1.14), mat.black, 0, 0.36, 0);          // sill
  add(g, bx(len * 0.5, 0.42, 1.0), mat.glass, -len * 0.05, 0.98, 0);  // greenhouse
  add(g, bx(len * 0.47, 0.06, 1.02), p, -len * 0.05, 1.2, 0);         // roof
  add(g, bx(0.1, 0.18, 1.14), mat.black, len / 2, 0.42, 0);           // bumpers
  add(g, bx(0.1, 0.18, 1.14), mat.black, -len / 2, 0.42, 0);
  for (const z of [-0.36, 0.36]) {
    add(g, bx(0.06, 0.12, 0.24), mat.head, len / 2 + 0.01, 0.62, z, false);
    add(g, bx(0.06, 0.1, 0.26), mat.tail, -len / 2 - 0.01, 0.64, z, false);
  }
  for (const x of [-len * 0.31, len * 0.31]) for (const z of [-0.5, 0.5]) wheel(g, x, z);
  return g;
}
function makeTruck(len, color) {
  const g = new THREE.Group(), cab = 1.5, trailer = len - cab - 0.15;
  const tx = -len / 2 + trailer / 2;
  add(g, bx(trailer, 1.55, 1.3), paint(pick([0xe9e9e6, 0xd6d9de, 0xc8b89a])), tx, 1.35, 0);
  add(g, bx(trailer, 0.12, 1.2), mat.black, tx, 0.52, 0);
  const cx = len / 2 - cab / 2, p = paint(color);
  add(g, bx(cab, 0.8, 1.26), p, cx, 0.82, 0);
  add(g, bx(cab * 0.7, 0.62, 1.22), p, cx - 0.2, 1.52, 0);
  add(g, bx(0.06, 0.45, 1.1), mat.glass, len / 2 - 0.42, 1.5, 0, false);
  add(g, bx(0.12, 0.22, 1.28), mat.black, len / 2, 0.48, 0);
  for (const z of [-0.4, 0.4]) {
    add(g, bx(0.06, 0.14, 0.22), mat.head, len / 2 + 0.06, 0.75, z, false);
    add(g, bx(0.06, 0.12, 0.22), mat.tail, -len / 2 - 0.01, 0.75, z, false);
  }
  for (const x of [len / 2 - 0.55, -len / 2 + 0.6, -len / 2 + 1.35]) for (const z of [-0.55, 0.55]) wheel(g, x, z, 0.36);
  return g;
}
function makeLog(len) {
  const g = new THREE.Group();
  if (RAIL.log) {                                    // scanned trunk (Poly Haven), stretched to the log's length
    const m = RAIL.log.clone(true), inner = new THREE.Group();
    m.scale.set(len / RAIL.logSize.x, 0.86 / RAIL.logSize.y, 0.86 / RAIL.logSize.z);
    inner.add(m); inner.rotation.x = rnd(0, 6.28); if (R() < 0.5) inner.rotation.y = Math.PI;
    g.add(inner); return g;
  }
  add(g, geo("log" + len, () => new THREE.CylinderGeometry(0.4, 0.42, len, 18, 1, true).rotateZ(Math.PI / 2)), mat.bark);
  const cap = geo("cap", () => new THREE.CircleGeometry(0.4, 18).rotateY(Math.PI / 2));
  const c1 = add(g, cap, mat.logEnd, len / 2, 0, 0, false);
  const c2 = add(g, cap, mat.logEnd, -len / 2, 0, 0, false); c2.rotation.y = Math.PI;
  return g;
}
function makeTree(s) {
  const g = new THREE.Group();
  add(g, geo("trunk", () => new THREE.CylinderGeometry(0.11, 0.17, 1.2, 8)), mat.trunk, 0, 0.6, 0);
  const ico = r => geo("ico" + r, () => new THREE.IcosahedronGeometry(r, 1));
  add(g, ico(0.78), pick(mat.leaves), 0, 1.55, 0);
  add(g, ico(0.6), pick(mat.leaves), 0.25, 2.15, 0.1);
  add(g, ico(0.52), pick(mat.leaves), -0.3, 1.95, -0.2);
  add(g, ico(0.45), pick(mat.leaves), 0.05, 2.55, -0.1);
  g.scale.setScalar(s); g.rotation.y = rnd(0, 6.28);
  return g;
}
function makeTrain() {
  const g = new THREE.Group(), L = 28;
  if (RAIL.train) {                                  // Blender-built diesel loco + 3 container flatcars, front at +x
    const m = RAIL.train.clone(true); m.scale.setScalar(L / RAIL.trainSize.x); m.position.y = 0.12;
    g.add(m); return g;
  }
  // locomotive at +x end
  const lx = L / 2 - 3.6;
  add(g, bx(7.2, 2.1, 1.75), paint(0xb3262d), lx, 1.55, 0);
  add(g, bx(7.2, 0.35, 1.8), mat.black, lx, 0.45, 0);
  add(g, bx(0.08, 0.7, 1.5), mat.glass, L / 2 + 0.01, 2.0, 0, false);
  add(g, bx(6.6, 0.25, 1.55), paint(0x8f1d22), lx - 0.2, 2.72, 0);
  add(g, bx(0.08, 0.3, 0.3), mat.head, L / 2 + 0.02, 1.0, 0, false);
  add(g, bx(7.2, 0.18, 1.78), paint(0xf0c330), lx, 1.25, 0);
  for (let i = 0; i < 3; i++) {
    const wx = L / 2 - 7.4 - 3.5 - i * 6.9;
    add(g, bx(6.6, 2.3, 1.75), paint(0x8a9099), wx, 1.65, 0);
    add(g, bx(6.0, 0.5, 1.78), mat.glass, wx, 2.0, 0, false);
    add(g, bx(6.6, 0.3, 1.6), mat.black, wx, 0.4, 0);
  }
  for (let x = -L / 2 + 1; x < L / 2; x += 2.3) for (const z of [-0.55, 0.55]) wheel(g, x, z, 0.3);
  return g;
}
function makeChicken() {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  const torso = add(body, sph(0.4, 24, 18), mat.feather, 0, 0.58, 0.02); torso.scale.set(1, 0.92, 1.18);
  const chest = add(body, sph(0.3, 20, 14), mat.feather, 0, 0.66, -0.26);
  for (const [x, y, z, r] of [[0, 0.85, 0.42, 0.5], [0.09, 0.8, 0.45, 0.35], [-0.09, 0.8, 0.45, -0.35]]) {
    const t = add(body, sph(0.16, 12, 10), mat.featherShade, x, y, z); t.scale.set(0.5, 1.2, 0.6); t.rotation.set(-0.5, 0, r * 0.5);
  }
  const wings = [];
  for (const s of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(0.34 * s, 0.7, 0.02); body.add(piv);
    const w = add(piv, sph(0.3, 16, 12), mat.featherShade, 0.02 * s, -0.12, 0.05); w.scale.set(0.3, 0.7, 1.05);
    wings.push(piv);
  }
  const head = new THREE.Group(); head.position.set(0, 1.04, -0.32); body.add(head);
  add(head, sph(0.22, 20, 16), mat.feather);
  const beak = add(head, geo("beak", () => new THREE.ConeGeometry(0.075, 0.2, 10).rotateX(-Math.PI / 2)), mat.orange, 0, -0.02, -0.27);
  add(head, sph(0.055, 10, 8), mat.red, 0, -0.13, -0.2).scale.set(0.8, 1.5, 0.8);       // wattle
  for (const [y, z, r] of [[0.22, -0.08, 0.07], [0.25, 0.02, 0.08], [0.21, 0.11, 0.065]]) add(head, sph(r, 10, 8), mat.red, 0, y, z);
  for (const s of [-1, 1]) add(head, sph(0.04, 10, 8), mat.eye, 0.16 * s, 0.04, -0.14);
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(0.14 * s, 0.26, 0); body.add(leg);
    add(leg, geo("legc", () => new THREE.CylinderGeometry(0.03, 0.035, 0.26, 6)), mat.orange, 0, -0.13, 0);
    for (const a of [-0.5, 0, 0.5]) {
      const toe = add(leg, bx(0.04, 0.03, 0.16), mat.orange, Math.sin(a) * 0.06, -0.25, -Math.cos(a) * 0.07);
      toe.rotation.y = a;
    }
    legs.push(leg);
  }
  root.userData = { body, wings, head, legs };
  return root;
}

// ================= glTF vehicle models (Mint, CC0; decimated in Blender) =================
// real-world length in metres; the game scales every model by the same metres->units factor
const CAR_LEN = { "black-sedan-car": 4.9, "red-sedan-car": 4.8, "blue-sedan-car": 4.7, "navy-blue-sedan-car": 4.9,
  "blue-hatchback-car": 4.1, "white-city-car": 2.9, "silver-city-car": 2.9, "white-suv": 4.9, "gray-crossover-suv": 4.5,
  "minivan": 5.1, "blue-pickup-truck": 5.6, "yellow-taxi-cab": 4.7, "black-and-white-police-car": 5.4, "white-ambulance": 6.4 };
const TRUCK_LEN = { "white-box-truck": 7.6, "red-fire-truck": 9.5, "white-garbage-truck": 8.6 };
const CARS = Object.keys(CAR_LEN), TRUCKS = Object.keys(TRUCK_LEN);
const UNITS_PER_M = 0.62;
const CAR_MODELS = {};
const FIRST_CARS = ["red-sedan-car", "white-suv", "yellow-taxi-cab", "blue-hatchback-car", "silver-city-car", "white-box-truck"];
let lateCars = () => Promise.resolve();
const readyKinds = list => { const r = list.filter(n => CAR_MODELS[n]); return r.length ? r : list; };
const RAIL = {};                                     // river log + train glTFs (models/rail/)
const RECOLOR = new Set();                           // models carry baked paint
const PAINTS = [];
function prepVehicle(s) {
  s.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  const root = new THREE.Group(); root.add(s);
  s.rotation.y = Math.PI / 2;                 // model length runs along z -> turn it to x (front to +x)
  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(s), size = box.getSize(new THREE.Vector3());
  s.scale.setScalar((CAR_LEN[s.userData.kind] || TRUCK_LEN[s.userData.kind] || 4.6) * UNITS_PER_M / size.x);   // true-to-life length
  root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(s);
  const c = box.getCenter(new THREE.Vector3());
  s.position.set(-c.x, -box.min.y, -c.z);
  root.updateMatrixWorld(true);
  return { root, len: new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).x };
}
function loadModels() {
  if (!THREE.GLTFLoader) return Promise.resolve();
  const L = new THREE.GLTFLoader();
  // a few vehicles before Play; the rest stream in afterwards and join the traffic as they arrive
  const loadCar = n => new Promise(res =>
    L.load(`models/cars/${n}.glb`, g => { g.scene.userData.kind = n; CAR_MODELS[n] = prepVehicle(g.scene); res(); }, undefined, () => res()));
  lateCars = () => ["black-and-white-police-car", ...CARS, ...TRUCKS].filter((n, i, a) => !FIRST_CARS.includes(n) && a.indexOf(n) === i).reduce((p, n) => p.then(() => loadCar(n)), Promise.resolve());
  const pending = [...FIRST_CARS.map(loadCar),
    loadChar("hen"),
    ...(() => { const m = (SKINS.find(x => x.id === skinId) || {}).model; return m ? [loadChar(m)] : []; })(),   // a saved rooster/rabbit is ready before Play
    ...["log", "train"].map(k => new Promise(res => L.load(`models/rail/${k}.glb`, g => {
      const s = g.scene; s.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      RAIL[k] = s; RAIL[k + "Size"] = new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3()); res();
    }, undefined, () => res()))),
    ...Object.entries(SCENERY_FILES).map(([k, f]) => new Promise(res =>
      L.load(`models/scenery/${f}.glb`, g => { PROPS[k] = prepProp(g.scene); res(); }, undefined, () => res())))];
  // sky: tone-mapped photo for the background, HDR for lighting and reflections
  pending.push(new Promise(res => texLoader.load("hdri/sky_2k.jpg", t => {
    t.mapping = THREE.EquirectangularReflectionMapping; t.encoding = THREE.sRGBEncoding; scene.background = t; res();
  }, undefined, () => res())));
  if (THREE.RGBELoader) pending.push(new Promise(res => new THREE.RGBELoader().setDataType(THREE.UnsignedByteType)
    .load("hdri/sky_1k.hdr", t => {
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); res();
    }, undefined, () => res())));
  let done = 0;
  return Promise.all(pending.map(p => p.then(() => { $("loadbar").firstChild.style.width = (++done / pending.length * 100) + "%"; })));
}

// ================= scenery props (Poly Haven, optimised in Blender) =================
const SCENERY_FILES = { tree: "island_tree_02", shrub: "shrub_02", fern: "fern_02", rock: "rock_moss_set_01",
                        stump: "tree_stump_01", lamp: "street_lamp_02", hydrant: "fire_hydrant" };
const PROP_SCALE = { tree: [1.35, 1.8], shrub: [1.0, 1.25], fern: [1.4, 1.9], rock: [0.5, 0.62], stump: [0.95, 1.15], lamp: [1.9, 1.9], hydrant: [1.3, 1.3] };
const PROPS = {};
function prepProp(s) {
  s.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    const m = o.material;
    if (m.map && (m.transparent || m.alphaTest > 0 || /leav|fern|shrub/i.test(m.name))) {
      m.transparent = false; m.alphaTest = 0.4; m.side = THREE.DoubleSide; m.depthWrite = true;
    }
  });
  // each top-level node is one whole variant (a multi-material mesh loads as a group of primitives)
  return [...s.children].map(o => { const g = new THREE.Group(); const c = o.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); g.add(c); return g; });
}
function makeProp(kind) {
  const list = PROPS[kind];
  if (!list || !list.length) return kind === "tree" ? makeTree(rnd(1.0, 1.6)) : null;
  const p = pick(list).clone();
  const [a, b] = PROP_SCALE[kind];
  p.scale.setScalar(rnd(a, b)); p.rotation.y = rnd(0, Math.PI * 2);
  return curZone.leaf ? zoneTint(p, curZone) : p;
}

// ================= zones: the scenery changes every 50 rows =================
const ZONE_LEN = 50;
const ZONES = [
  { name: "Green Meadows", water: 0x6f8f9c, fog: 0xc3cfd9, sun: [0xfff1dc, 1.9], hemi: [0xc4d8ff, 0x5b5040, 0.35], exp: 1.0 },
  { name: "Autumn Woods", grass: 0xc79a4e, leaf: [0xff7a1f, 0xe0461c, 0xffb22e, 0xb8401a], water: 0x5f7a74, fog: 0xd6bf9c,
    sun: [0xffc98a, 1.9], hemi: [0xffd9b0, 0x5b4030, 0.4], exp: 1.0, fx: "leaves" },
  { name: "Frozen North", grass: 0xffffff, leaf: [0xf2f7fb, 0xdfe9f2], snow: true, water: 0x9cc8d8, fog: 0xdde6ee,
    sun: [0xe6f0ff, 1.55], hemi: [0xdbe8ff, 0x8a9aaa, 0.6], exp: 1.0, fx: "snow" },
  { name: "Dusk City", grass: 0x6f8a52, leaf: [0x2f4a30, 0x3a5236], water: 0x3a4a6a, fog: 0x3b3552,
    sun: [0xff8a5a, 1.0], hemi: [0x8a7ab0, 0x2a2232, 0.5], exp: 0.72, fx: "fireflies", lamps: true },
];
const zoneIdx = r => Math.floor(Math.max(0, r) / ZONE_LEN) % ZONES.length;
let curZone = ZONES[0];
const zoneMats = new Map();
function zmat(key, make) { if (!zoneMats.has(key)) zoneMats.set(key, make()); return zoneMats.get(key); }
function whenImg(tex, cb, n = 0) { const i = tex.image; if (i && (i.width || i.naturalWidth) && (i.complete !== false)) cb(); else if (n < 200) setTimeout(() => whenImg(tex, cb, n + 1), 150); }
function zoneGrass(z, odd) {
  if (!z.grass) return odd ? mat.grassA : mat.grassB;
  return zmat("grass" + z.name + odd, () => {
    const base = mat.grassA, m = base.clone();
    m.color = LIN(z.grass).multiplyScalar(odd ? 1 : 0.94);
    if (z.snow) { m.roughness = 0.85; m.normalScale = new THREE.Vector2(0.5, 0.5); }
    whenImg(base.map, () => { m.map = zmat("grayGrass" + !!z.snow, () => { const t = grayMap(base.map, z.snow ? 2.2 : 1.7, z.snow ? 90 : 40); t.repeat.copy(base.map.repeat); return t; }); m.needsUpdate = true; });
    return m;
  });
}
function zoneWater(z) { return z.water === 0x6f8f9c ? mat.water : zmat("water" + z.name, () => { const m = mat.water.clone(); m.color = LIN(z.water); if (z.snow) m.roughness = 0.25; return m; }); }
function zoneTint(p, z) {   // recolour foliage (alpha-tested leaf cards) for this zone
  p.traverse(o => {
    if (!o.isMesh || !(o.material.alphaTest > 0)) return;
    const orig = o.material, col = z.leaf[Math.abs(o.id) % z.leaf.length];
    o.material = zmat(orig.uuid + z.name + col, () => {
      const m = orig.clone(); m.color = LIN(col);
      if (orig.map) m.map = zmat("gray" + orig.uuid, () => grayMap(orig.map, 1.5, 30));
      return m;
    });
  });
  return p;
}
const glowTex = canvasTex((g, s) => {
  g.clearRect(0, 0, s, s); const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, s, s);
}, 1, 1, 64);
const glowMat = c => zmat("glow" + c, () => new THREE.MeshBasicMaterial({ map: glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
const spriteMat = c => zmat("spr" + c, () => new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function lampGlow(lamp) {      // a lit bulb and a pool of light on the ground
  lamp.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(lamp), h = box.max.y - lamp.position.y;
  const b = new THREE.Sprite(spriteMat(0xffc477)); b.scale.setScalar(1.3);
  const bulb = new THREE.Vector3(0.0, h * 0.93, 0); b.position.copy(bulb); lamp.add(b);
  b.scale.divideScalar(lamp.scale.x); b.position.divideScalar(lamp.scale.x);
  const pool = new THREE.Mesh(poolGeo, glowMat(0x8a5a22)); pool.scale.set(4.2, 1, 4.2); pool.position.set(0, 0.03, 0);
  pool.scale.divideScalar(lamp.scale.x); pool.position.divideScalar(lamp.scale.x); lamp.add(pool);
}
function headlights(o) {
  const m = o.m, box = new THREE.Box3().setFromObject(m), L = (box.max.x - box.min.x) / 2, W = (box.max.z - box.min.z) / 2;
  for (const sz of [-1, 1]) { const sp = new THREE.Sprite(spriteMat(0xfff2c8)); sp.scale.setScalar(0.85); sp.position.set(L - 0.05, 0.42, sz * W * 0.62); m.add(sp); }
  const beam = new THREE.Mesh(poolGeo, glowMat(0x9a8e70)); beam.scale.set(3.6, 1, 2.1); beam.position.set(L + 1.4, 0.04, 0); m.add(beam);
  const tl = new THREE.Sprite(spriteMat(0xff2a1a)); tl.scale.setScalar(0.4); tl.position.set(-L + 0.05, 0.5, W * 0.6); m.add(tl);
  const tr = tl.clone(); tr.position.z = -W * 0.6; m.add(tr);
}
// weather: one particle cloud that follows the hen (snow, falling leaves, fireflies)
const WX_N = MOBILE ? 260 : 650, WX_BOX = [34, 12, 30];
const wxGeo = new THREE.BufferGeometry();
const wxPos = new Float32Array(WX_N * 3), wxCol = new Float32Array(WX_N * 3), wxSeed = new Float32Array(WX_N);
for (let i = 0; i < WX_N; i++) { wxPos[i * 3] = rnd(-.5, .5) * WX_BOX[0]; wxPos[i * 3 + 1] = rnd(0, WX_BOX[1]); wxPos[i * 3 + 2] = rnd(-.5, .5) * WX_BOX[2]; wxSeed[i] = Math.random() * 100; }
wxGeo.setAttribute("position", new THREE.BufferAttribute(wxPos, 3)); wxGeo.setAttribute("color", new THREE.BufferAttribute(wxCol, 3));
const wxMat = new THREE.PointsMaterial({ map: glowTex, size: 0.16, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
const wx = new THREE.Points(wxGeo, wxMat); wx.frustumCulled = false; scene.add(wx);
let wxKind = null, wxT = 0, wxBase = 0;
function setWx(kind) {
  wxKind = kind; if (!kind) return;
  const pal = { snow: [0xffffff, 0xeaf3ff], leaves: [0xff7a1f, 0xe0461c, 0xffb22e, 0x9a3a14], fireflies: [0xd8ff6a, 0xfff07a] }[kind];
  const c = new THREE.Color();
  for (let i = 0; i < WX_N; i++) { c.set(pick(pal)); if (kind !== "fireflies") c.multiplyScalar(kind === "snow" ? 0.9 : 0.75); wxCol.set([c.r, c.g, c.b], i * 3); }
  wxGeo.attributes.color.needsUpdate = true;
  wxMat.size = kind === "leaves" ? 0.26 : kind === "snow" ? 0.15 : 0.18;
  wxMat.blending = kind === "fireflies" ? THREE.AdditiveBlending : THREE.NormalBlending; wxMat.needsUpdate = true;
}
const edgeTex = canvasTex((g, s) => {
  g.clearRect(0, 0, s, s); const r = g.createLinearGradient(0, 0, s, 0);
  r.addColorStop(0, "rgba(255,214,120,.35)"); r.addColorStop(0.012, "rgba(255,214,120,.35)"); r.addColorStop(0.02, "rgba(0,0,0,.30)"); r.addColorStop(0.15, "rgba(0,0,0,.42)"); r.addColorStop(1, "rgba(0,0,0,.5)");
  g.fillStyle = r; g.fillRect(0, 0, s, s);
}, 1, 1, 64);
const edges = [1, -1].map(side => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(40, 260).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: edgeTex, transparent: true, depthWrite: false }));
  if (side < 0) m.rotation.y = Math.PI;
  m.renderOrder = 2; scene.add(m); m.userData.side = side; return m;
});
const atm = { fog: new THREE.Color(), sunC: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color() };
let zoneShown = 0, zoneBannerT = 0;
function updateAtmos(dt, row, snap, henRow = 0) {
  const z = ZONES[zoneIdx(row)], k = snap ? 1 : Math.min(1, dt * 0.6);
  atm.fog.lerp(LIN(z.fog), k); scene.fog.color.copy(atm.fog);
  sun.color.lerp(LIN(z.sun[0]), k); sun.intensity += (z.sun[1] - sun.intensity) * k;
  hemi.color.lerp(LIN(z.hemi[0]), k); hemi.groundColor.lerp(LIN(z.hemi[1]), k); hemi.intensity += (z.hemi[2] - hemi.intensity) * k;
  renderer.toneMappingExposure += (z.exp - renderer.toneMappingExposure) * k;
  // weather fades out, swaps kind, fades back in
  const want = z.fx || null;
  if (want !== wxKind) { wxBase = wxMat.opacity = Math.max(0, wxMat.opacity - dt * 1.2); if (wxMat.opacity <= 0 || snap) { setWx(want); wxBase = wxMat.opacity = 0; } }
  else if (wxKind) wxBase = Math.min(wxKind === "fireflies" ? 1 : 0.9, wxBase + dt * 0.5);
  if (want === wxKind) wxMat.opacity = wxBase * (wxKind === "fireflies" ? 0.75 + Math.sin(wxT * 5) * 0.25 : 1);
  wx.visible = !!wxKind && wxMat.opacity > 0.01;
  if (wx.visible) {
    wxT += dt; wx.position.set(camX, 0, chick.position.z - 6);
    for (let i = 0; i < WX_N; i++) {
      const j = i * 3, sd = wxSeed[i];
      if (wxKind === "snow") { wxPos[j + 1] -= dt * (1 + (sd % 1) * 0.8); wxPos[j] += Math.sin(wxT * 0.8 + sd) * dt * 0.4; }
      else if (wxKind === "leaves") { wxPos[j + 1] -= dt * (0.6 + (sd % 1) * 0.5); wxPos[j] += (Math.sin(wxT * 1.6 + sd) * 1.2 + 0.4) * dt; wxPos[j + 2] += Math.cos(wxT * 1.1 + sd) * dt * 0.5; }
      else { wxPos[j] += Math.sin(wxT * 0.7 + sd) * dt * 0.5; wxPos[j + 1] = 0.4 + (sd % 3) + Math.sin(wxT * 0.9 + sd * 2) * 0.5; wxPos[j + 2] += Math.cos(wxT * 0.6 + sd) * dt * 0.5; }
      if (wxPos[j + 1] < 0) wxPos[j + 1] += WX_BOX[1];
      for (const [a, B] of [[0, WX_BOX[0]], [2, WX_BOX[2]]]) { if (wxPos[j + a] > B / 2) wxPos[j + a] -= B; else if (wxPos[j + a] < -B / 2) wxPos[j + a] += B; }
    }
    wxGeo.attributes.position.needsUpdate = true;
  }
  // banner when the hen first enters a new zone
  const zi = Math.floor(Math.max(0, henRow) / ZONE_LEN);
  if (state === "play" && zi > zoneShown) {
    zoneShown = zi; zoneBannerT = 3; mprog("zone", zi); track(`zone/${zi + 1}`); const z = ZONES[zi % ZONES.length];
    const el = $("zone"); el.querySelector(".k").textContent = `Zone ${zi + 1} · Row ${zi * ZONE_LEN}`; el.querySelector(".n").textContent = z.name; el.classList.add("show");
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: "triangle", vol: 0.05, delay: i * 0.09 }));
  }
  updateMissionToast(dt); music(dt);
  for (const m of edges) { m.visible = state !== "title"; m.position.set(m.userData.side > 0 ? tileX(COLS) + 20 : tileX(0) - 20, 0.035, camera.position.z - 60); }
  if (zoneBannerT > 0) { zoneBannerT -= dt; if (zoneBannerT <= 0) $("zone").classList.remove("show"); }
}
