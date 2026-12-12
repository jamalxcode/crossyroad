// Chicken Cross: rigged animals (hen, rooster, rabbit), hen looks, accessories.
// The game's scripts load in order and share one global scope (see index.html).
"use strict";
// ================= characters: rigged glTF animals by Čestmír Dammer (CC0) =================
// h: normalised height; yaw: turns the model's head (+z) to the game's forward (-z); walk: speed of the walk clip per hop
const CHARS = {
  hen: { file: "models/chicken/chicken.glb", h: 1.35, yaw: Math.PI, head: "Head", walk: 3.2 },
  rooster: { file: "models/animals/rooster.glb", h: 1.6, yaw: Math.PI, walk: 2.6, voice: "squawk", crow: true },
  rabbit: { file: "models/animals/rabbit.glb", h: 0.95, yaw: Math.PI, walk: 2.6, voice: "squeak", hopT: 0.105, thump: true },
};
let mixer = null, curAct = null, acts = {}, curChar = null, crowT = 6;
const charGltf = {}, charInst = {}, charLoading = {};
function loadChar(id) {   // each model is fetched once, the first time it's needed
  if (charGltf[id] || !CHARS[id] || !THREE.GLTFLoader) return Promise.resolve(charGltf[id] || null);
  if (!charLoading[id]) charLoading[id] = new Promise(res => new THREE.GLTFLoader().load(CHARS[id].file,
    g => { charGltf[id] = g; res(g); }, undefined, () => { delete charLoading[id]; res(null); }));   // failed: allow a retry later
  return charLoading[id];
}
function buildChar(id) {
  if (charInst[id]) return charInst[id];
  const g = charGltf[id], C = CHARS[id]; if (!g) return null;
  const s = g.scene;
  s.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    if (o.material.transparent && o.material.map) {   // fur cards: cut-out alpha instead of sorted blending
      o.material.transparent = false; o.material.depthWrite = true; o.material.alphaTest = 0.45; o.material.side = THREE.DoubleSide;
    }
  });
  const norm = new THREE.Group(); norm.add(s);
  norm.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(s);
  s.scale.multiplyScalar(C.h / box.getSize(new THREE.Vector3()).y);
  norm.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(s);
  const c = box.getCenter(new THREE.Vector3());
  s.position.x -= c.x; s.position.z -= c.z; s.position.y -= box.min.y;
  norm.rotation.y = C.yaw;
  const wrap = new THREE.Group(); wrap.add(norm);
  const mats = [];
  s.traverse(o => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    if (/eye/i.test(o.material.name)) o.userData.isEye = true;
    mats.push({ mesh: o, base: o.material.clone(), gray: id === "hen" && o.material.map ? grayMap(o.material.map) : null });
  });
  const mx = new THREE.AnimationMixer(s), a = {};
  for (const clip of g.animations) a[clip.name] = mx.clipAction(clip);
  return (charInst[id] = { id, wrap, mixer: mx, acts: a, mats, acc: null, head: C.head ? s.getObjectByName(C.head) : null });
}
function useChar(id) {   // swap the model inside the player object; false if it isn't loaded yet
  if (curChar === id) return true;
  const inst = buildChar(id); if (!inst) return false;
  if (curChar && charInst[curChar]) chick.remove(charInst[curChar].wrap);
  else for (const ch of [...chick.children]) chick.remove(ch);   // first install: drop the placeholder
  chick.add(inst.wrap);
  if (!chick.userData.wings) { const d = () => new THREE.Object3D(); chick.userData = { wings: [d(), d()], head: d(), legs: [d(), d()] }; }
  chick.userData.body = inst.wrap;
  if (inst.head && !inst.acc) inst.acc = makeAccessories(inst.head);
  if (mixer) mixer.stopAllAction();
  mixer = inst.mixer; acts = inst.acts; henMats = inst.mats; henAcc = inst.acc; curAct = null; curChar = id;
  playAnim("Idle1"); mixer.update(0.01);
  return true;
}
// ================= characters: hen looks (one rigged model) plus the rooster and rabbit =================
const SKINS = [
  { id: "hen", name: "Hen", price: 0, desc: "The original. Brown, brave, mildly anxious." },
  { id: "snow", name: "Snow Hen", price: 50, desc: "Bright white feathers. Leaves a puff of snow on every hop.", gray: true, color: 0xfaf7f0, trail: 0xffffff },
  { id: "party", name: "Party Hen", price: 100, desc: "Never misses a celebration. Hat included.", hat: "party", trail: "confetti" },
  { id: "night", name: "Midnight", price: 200, desc: "Inky black with a blue sheen. Too cool to look at traffic.", gray: true, color: 0x252b3d, rough: 0.55, glasses: true },
  { id: "robo", name: "Robo Hen", price: 350, desc: "Polished chrome. Beeps when it hops, sparks when it lands.", gray: true, color: 0xd4dbe3, metal: 1, rough: 0.22, trail: 0xffa34a, beep: true },
  { id: "rooster", name: "Rooster", price: 400, model: "rooster", desc: "The hen's loud cousin. Crows at sunrise, and at traffic.", perk: "crows the eagle away once per run" },
  { id: "ghost", name: "Ghost Hen", price: 600, desc: "See-through and softly glowing. Still very much squashable.", gray: true, color: 0xaeeaff, ghost: true, trail: 0x7fdcff },
  { id: "rabbit", name: "Rabbit", price: 750, model: "rabbit", desc: "An honorary hen. Built for hopping, still bad at roads.", perk: "quicker hops" },
  { id: "gold", name: "Golden Hen", price: 1000, desc: "Solid gold, with a crown. The richest hen on the road.", gray: true, color: 0xffcd52, metal: 1, rough: 0.2, hat: "crown", trail: 0xffd75e },
];
let owned = ["hen"], skinId = "hen", skin = SKINS[0], henMats = null, henAcc = null;
try { owned = JSON.parse(localStorage.getItem("chickenHens") || '["hen"]'); skinId = localStorage.getItem("chickenSkin") || "hen"; } catch (e) {}
if (!owned.includes(skinId)) skinId = "hen";
function grayMap(tex, mul = 1.7, add = 40) {   // feather texture with the brown taken out, so a tint can recolour it
  const img = tex.image, c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const x = c.getContext("2d"); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const l = Math.min(255, (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) * mul + add); a[i] = a[i + 1] = a[i + 2] = l; }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = tex.flipY; t.encoding = tex.encoding; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
  t.anisotropy = 4; t.repeat.copy(tex.repeat); t.offset.copy(tex.offset); return t;
}
function makeAccessories(headBone) {
  const acc = { party: new THREE.Group(), crown: new THREE.Group(), glasses: new THREE.Group() };
  // party hat: striped cone + pompom
  const pc = document.createElement("canvas"); pc.width = 64; pc.height = 64; const px = pc.getContext("2d");
  for (let i = 0; i < 8; i++) { px.fillStyle = i % 2 ? "#ff4f8b" : "#3ec6ff"; px.fillRect(i * 8, 0, 8, 64); }
  px.fillStyle = "#ffe14d"; for (let i = 0; i < 40; i++) { px.beginPath(); px.arc(Math.random() * 64, Math.random() * 64, 2, 0, 7); px.fill(); }
  const ptex = new THREE.CanvasTexture(pc); ptex.encoding = THREE.sRGBEncoding;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 24, 1, true), STD({ map: ptex, roughness: 0.6, side: THREE.DoubleSide }));
  cone.position.y = 0.18; acc.party.add(cone);
  const pom = new THREE.Mesh(sph(0.05, 12, 8), STD({ color: 0xffe14d, roughness: 0.9 })); pom.position.y = 0.37; acc.party.add(pom);
  acc.party.rotation.z = -0.25;
  // crown: gold band with points and gems
  const gold = STD({ color: 0xffc83d, metalness: 1, roughness: 0.18, emissive: 0x4a3000, emissiveIntensity: 0.4 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.07, 28, 1, true), gold); band.material.side = THREE.DoubleSide; band.position.y = 0.035; acc.crown.add(band);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8), gold);
    sp.position.set(Math.cos(a) * 0.135, 0.11, Math.sin(a) * 0.135); acc.crown.add(sp);
    const gem = new THREE.Mesh(sph(0.022, 8, 6), STD({ color: i % 2 ? 0xe0204a : 0x2a6bff, roughness: 0.1, metalness: 0.3, emissive: i % 2 ? 0x400010 : 0x08204a }));
    gem.position.set(Math.cos(a) * 0.142, 0.035, Math.sin(a) * 0.142); acc.crown.add(gem);
  }
  // sunglasses: two dark lenses and a bridge, worn on the front of the face
  const lensM = STD({ color: 0x0a0a0d, metalness: 0.6, roughness: 0.08 }), frameM = STD({ color: 0x111111, roughness: 0.4 });
  for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.02), lensM); l.position.x = sx * 0.07; acc.glasses.add(l); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.015, 0.015), frameM); br.position.y = 0.02; acc.glasses.add(br);
  for (const sx of [-1, 1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.16), frameM); arm.position.set(sx * 0.125, 0.015, 0.08); acc.glasses.add(arm); }
  // carry each into head-bone space, upright in the rest pose
  chick.updateMatrixWorld(true);
  const bq = headBone.getWorldQuaternion(new THREE.Quaternion()).invert(), bs = headBone.getWorldScale(new THREE.Vector3()).x;
  const hp = headBone.getWorldPosition(new THREE.Vector3());
  const place = (g, off) => {
    const holder = new THREE.Group(); holder.add(g);
    const w = hp.clone().add(new THREE.Vector3(...off));
    holder.position.copy(headBone.worldToLocal(w)); holder.quaternion.copy(bq); holder.scale.setScalar(1 / bs);
    holder.visible = false; headBone.add(holder);
    holder.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    return holder;
  };
  return { party: place(acc.party, HAT_OFF), crown: place(acc.crown, HAT_OFF), glasses: place(acc.glasses, GLASS_OFF) };
}
let HAT_OFF = [0, 0.11, -0.06], GLASS_OFF = [0, 0.04, -0.15];
function setSkin(id) {
  const k = SKINS.find(x => x.id === id) || SKINS[0]; skin = k;
  const model = k.model || "hen";
  if (!useChar(model)) {   // not downloaded yet: fetch it, then show it if it's still the one picked
    loadChar(model).then(g => { if (g && skin === k) { setSkin(k.id); if (state === "title") renderHens(); } });
    useChar("hen");
  }
  if (!henMats) return;
  for (const { mesh, base, gray } of henMats) {
    const m = mesh.material;
    if (mesh.userData.isEye) { m.opacity = k.ghost ? 0.5 : 1; m.transparent = !!k.ghost; continue; }
    m.map = k.gray && gray ? gray : base.map;
    m.color.copy(k.color != null ? LIN(k.color) : base.color);
    m.metalness = k.metal != null ? k.metal : base.metalness;
    m.roughness = k.rough != null ? k.rough : base.roughness;
    m.transparent = !!k.ghost; m.opacity = k.ghost ? 0.5 : 1; m.depthWrite = !k.ghost;
    m.emissive.setHex(k.ghost ? 0x2a8fd0 : k.metal ? 0x1a1206 : 0); m.emissiveIntensity = k.ghost ? 0.7 : 0.3;
    m.envMapIntensity = k.metal ? 1.6 : 1;
    m.needsUpdate = true;
  }
  if (henAcc) { henAcc.party.visible = k.hat === "party"; henAcc.crown.visible = k.hat === "crown"; henAcc.glasses.visible = !!k.glasses; }
  chick.traverse(o => { if (o.isMesh) o.castShadow = !k.ghost || o.parent === chick; });
}
function hopTrail() {
  const t = skin.trail; if (!t) return;
  const pos = chick.position;
  for (let i = 0; i < 6; i++) {
    const col = t === "confetti" ? pick([0xff4f8b, 0x3ec6ff, 0xffe14d, 0x7dff7a]) : t;
    const m = new THREE.Mesh(t === "confetti" ? geo("confetti", () => new THREE.PlaneGeometry(0.08, 0.05)) : sph(0.05, 6, 4),
      new THREE.MeshBasicMaterial({ color: LIN(col), transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(pos.x + rnd(-0.2, 0.2), pos.y + rnd(0.2, 0.6), pos.z + rnd(-0.15, 0.15)); m.rotation.set(rnd(0, 6), rnd(0, 6), 0); scene.add(m);
    fx.push({ m, v: new THREE.Vector3(rnd(-0.6, 0.6), rnd(0.4, 1.4), rnd(-0.6, 0.6)), life: 0.6, max: 0.6, spark: true });
  }
}
function playAnim(name, once = false, scale = 1, fade = 0.15) {
  const a = acts[name]; if (!a) return;
  a.timeScale = scale;
  if (curAct === a) return;
  a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.play();
  if (curAct) curAct.crossFadeTo(a, fade, false);
  curAct = a;
}
function makeVehicle(o) {
  let t = CAR_MODELS[o.kind];
  let stand = false;
  if (!t) {   // stand-in until the real model loads: the closest length, stretched to the hitbox
    const want = o.w * T;
    const alts = [...CARS, ...TRUCKS].filter(n => CAR_MODELS[n]).sort((a, b) => Math.abs(CAR_MODELS[a].len - want) - Math.abs(CAR_MODELS[b].len - want));
    if (alts.length) { t = CAR_MODELS[alts[0]]; stand = true; }
  }
  if (!t) return TRUCKS.includes(o.kind) ? makeTruck(o.w * T, o.color) : makeCar(o.w * T, o.color);
  const m = t.root.clone(true);
  if (stand) m.scale.x *= (o.w * T) / t.len;
  m.userData.wheels = [];
  const col = RECOLOR.has(o.kind) ? LIN(pick(PAINTS)) : null, swapped = new Map();
  m.traverse(n => {
    if (n.name && n.name.startsWith("wheel")) m.userData.wheels.push(n);
    if (col && n.isMesh && /^paint_/.test(n.material.name) && n.material.name !== "paint_6_1") {
      if (!swapped.has(n.material)) { const c = n.material.clone(); c.color.copy(col); swapped.set(n.material, c); }
      n.material = swapped.get(n.material);
    }
  });
  return m;
}
