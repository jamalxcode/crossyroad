// Chicken Cross: course generation (daily seed), rows, power-ups, ducks, reset.
// The game's scripts load in order and share one global scope (see index.html).
"use strict";
// ================= world =================
const CAR_COLORS = [0xc0392b, 0x2a6fdb, 0xe6b422, 0x6c3fa0, 0xd9731a, 0xeeeeee, 0x1f9d7a, 0x222428, 0x8a8f96];
let rows, lastType, run, score, best = 0, state = "title", cam, P, started, idle, deadT, cause, parts, shake, camMode = 0;
let wallet = 0, runCoins = 0, walletAtStart = 0;
try { wallet = +localStorage.getItem("chickenCoins") || 0; } catch (e) {}
let maxRow = 0, bonus = 0, slowmo = 0, kick = 0, streak = 0, lastHop = 0, plan = [], prevHaz = null, prevGrassFree = null, honkCd = 0;
try { camMode = +localStorage.getItem("chickenCam") || 0; } catch (e) {}
let lowRow = 0;
try { best = +localStorage.getItem("chickenBest3d") || 0; } catch (e) {}
const chick = makeChicken(); chick.traverse(o => { if (o.isMesh) o.castShadow = true; });
scene.add(chick);

const tileX = tx => (tx - COLS / 2) * T; // tile coordinate -> world x

// Rows come in designed chunks: a hazard group (1-5 lanes of road, 1-3 of river, or 1-2 tracks) then usually some
// grass to breathe. Difficulty ramps with distance. Grass obstacles always leave a way through.
const difficulty = r => clamp((r - 4) / 160, 0, 1);
function planChunk(r) {
  const d = difficulty(r), x = R();
  let kind = x < 0.46 ? "road" : x < 0.74 ? "river" : "rail";
  if (kind === prevHaz && R() < 0.6) kind = kind === "road" ? "river" : "road";
  const n = kind === "road" ? 1 + Math.floor(R() * (2 + d * 3.2))
          : kind === "river" ? 1 + Math.floor(R() * (1.7 + d * 1.6))
          : (R() < 0.2 + d * 0.35 ? 2 : 1);
  for (let i = 0; i < n; i++) plan.push(kind);
  prevHaz = kind;
  const rest = R() < 0.9 - d * 0.5 ? (R() < 0.35 - d * 0.25 ? 2 : 1) : 0;
  for (let i = 0; i < rest; i++) plan.push("grass");
}
function genRow(r) {
  let type = "grass";
  if (r >= 4) { if (!plan.length) planChunk(r); type = plan.shift(); }
  const d = difficulty(r);
  run = type === lastType ? run + 1 : 1; lastType = type;
  const row = { type, r, objs: [], trees: [] };
  if (type === "grass") {
    const blocked = new Set();
    if (r >= 2) {
      const n = Math.floor(rnd(0, (r < 8 ? 2.5 : 2.5 + d * 2.5) + 1));
      for (let i = 0; i < n; i++) {
        const c = Math.floor(rnd(0, COLS));
        if (r < 4 && c >= 3 && c <= 5) continue;
        blocked.add(c);
      }
      // keep >= 3 open columns, and >= 2 shared with the grass row below so you can never be walled in
      while (COLS - blocked.size < 3) blocked.delete([...blocked][0]);
      if (prevGrassFree) {
        const shared = () => [...prevGrassFree].filter(c => !blocked.has(c)).length;
        while (shared() < 2) blocked.delete([...blocked].find(c => prevGrassFree.has(c)));
      }
    }
    row.trees = [...blocked];
    prevGrassFree = new Set([...Array(COLS).keys()].filter(c => !blocked.has(c)));
  } else {
    if (type !== "rail") prevGrassFree = null;
  }
  if (type === "road" || type === "river") {
    const prev = rows[r - 1];
    row.dir = R() < 0.5 ? 1 : -1;
    if (prev && prev.type === type) row.dir = -prev.dir;                     // alternate neighbouring lanes
    row.speed = type === "road" ? rnd(1.4, 2.6) + d * 2.0 : rnd(0.9, 1.6) + d * 0.7;
    if (type === "road" && prev && prev.type === "road" && Math.abs(prev.speed - row.speed) < 0.4) row.speed += 0.6;
    // police chase: one fast police car with lights and siren
    row.chase = type === "road" && r >= 18 && R() < 0.09;
    if (row.chase) row.speed = rnd(5.2, 6.6) + d * 1.4;
    let cur = -M + rnd(0, 3);
    while (cur < COLS + M) {
      let w, kind, color;
      if (row.chase) { kind = "black-and-white-police-car"; w = CAR_LEN[kind] * UNITS_PER_M / T; color = 0xffffff; }
      else if (type === "road") {
        const big = R() < 0.14 + d * 0.14;
        // choose from the full list and size from the real-length table, so a course never depends on
        // which models have finished loading (the daily run must be identical for everyone)
        kind = pick(big ? TRUCKS : CARS);
        w = (CAR_LEN[kind] || TRUCK_LEN[kind]) * UNITS_PER_M / T; color = pick(CAR_COLORS);
      } else { kind = "log"; w = pick(d < 0.5 ? [2, 2.5, 3] : [1.5, 2, 2.5]); }
      row.objs.push({ x: cur, w, kind, color });
      if (row.chase) { cur = COLS + M + rnd(2, 8); break; }   // one police car per lane
      cur += w + (row.chase ? rnd(20, 26) : type === "road" ? rnd(3.2 - d * 0.7, 6.5 - d * 1.4) : rnd(1.0, 2.0 + d * 0.8));
    }
    row.L = cur + M;
  } else if (type === "rail") {
    row.dir = R() < 0.5 ? 1 : -1;
    const t0 = rnd(1.5, 4.5 - d * 1.5);
    row.train = { x: -99, w: 14, state: "wait", timer: t0, t0, speed: 28 };
    row.trng = mulberry32(Math.floor(R() * 4294967296));
  }
  // coins: a few on grass, more (and the 5-coin ones) on roads and tracks, some riding on logs
  row.coins = [];
  if (r >= 3) {
    const x = R();
    if (type === "grass" && x < 0.22) {
      const free = [...Array(COLS).keys()].filter(c => !row.trees.includes(c));
      if (free.length) row.coins.push({ c: pick(free), v: 1 });
    } else if (type === "road" && x < 0.32) row.coins.push({ c: Math.floor(rnd(0, COLS)), v: R() < 0.12 ? 5 : 1 });
    else if (type === "rail" && x < 0.3) row.coins.push({ c: Math.floor(rnd(0, COLS)), v: R() < 0.25 ? 5 : 1 });
    else if (type === "river" && x < 0.35) { const o = pick(row.objs); row.coins.push({ log: o, off: rnd(0.4, o.w - 0.4), v: 1 }); }
  }
  // golden row: a coin in every open spot of a grass row; otherwise sometimes a power-up orb
  if (type === "grass" && r >= 8) {
    const free = [...Array(COLS).keys()].filter(c => !row.trees.includes(c));
    if (r >= 12 && R() < 0.045) { row.golden = true; row.coins = free.map(c => ({ c, v: 1 })); }
    else if (R() < 0.2) {
      const open = free.filter(c => !row.coins.some(k => k.c === c));
      if (open.length) row.power = { c: pick(open), kind: pick(["magnet", "shield", "slow"]) };
    }
  }
  const seedR = R; R = Math.random;   // building meshes is cosmetic: keep it off the daily seed
  try { buildRow(row); } finally { R = seedR; }
  return row;
}

function freeRow(row) {   // only row-owned data: models, props and cached materials are shared and stay
  if (!row || !row.g) return;
  scene.remove(row.g);
  if (row.strip) row.strip.geometry.dispose();
  if (row.lampMat) row.lampMat.dispose();
  if (row.inst && row.inst.dispose) row.inst.dispose();
  if (row.sirenMats) row.sirenMats.forEach(m => m.dispose());
  row.g = null; row.objs = []; row.coins = []; row.tall = null;
}
function buildRow(row) {
  const g = new THREE.Group(); g.position.z = -row.r * T; row.g = g; scene.add(g);
  const t = row.type;
  const z = curZone = ZONES[zoneIdx(row.r)];
  if (t === "river") add(g, groundGeo, zoneWater(z), 0, -0.78, 0, false);
  else {
    add(g, groundGeo, mat.bank, 0, -0.502, 0, false);                       // soil block (visible at river banks)
    const kind = t === "grass" ? "grass" : t === "road" ? "road" : "rail";
    row.strip = add(g, stripGeo(row.r, kind), t === "grass" ? zoneGrass(z, row.r % 2) : t === "road" ? mat.road : mat.rail, 0, 0, 0, false);
  }
  if (t === "road" && rows[row.r - 1] && rows[row.r - 1].type === "road") {
    const d = add(g, dashGeo, mat.dash, 0, 0.012, T / 2, false); d.renderOrder = 1;
  }
  if (t === "road" && R() < 0.55) {                               // street lamps just off the playfield
    for (const c of [-1.1, COLS + 0.1]) if (R() < 0.7) {
      const l = makeProp("lamp"); if (!l) break;
      l.position.set(tileX(c + 0.5), 0, T / 2 - 0.15); l.rotation.y = c < 0 ? -Math.PI / 2 : Math.PI / 2; g.add(l);
      if (z.lamps) lampGlow(l);
    }
  }
  if (t === "grass") {
    const prevRoad = rows[row.r - 1] && rows[row.r - 1].type === "road";
    for (const c of row.trees) {                                              // in-play obstacles
      const p = makeProp(pick(["shrub", "shrub", "rock", "stump"])) || makeTree(1);
      p.position.set(tileX(c + 0.5) + rnd(-0.1, 0.1), 0, rnd(-0.15, 0.15)); g.add(p);
    }
    for (let c = -M; c < COLS + M; c++) {                                    // roadside scenery
      if (c >= 0 && c < COLS) continue;
      const edge = c === -1 || c === COLS, far = c < -3 || c > COLS + 2, x = tileX(c + 0.5) + rnd(-0.5, 0.5);
      const roll = R();
      let kind = null;
      if (roll < (edge ? 0.3 : far ? 0.22 : 0.12) * (MOBILE ? 0.45 : 1)) kind = "tree";
      else if (roll < 0.45) kind = pick(["shrub", "fern", "fern", "rock"]);
      if (edge && prevRoad && R() < 0.25) kind = "hydrant";
      if (!kind) continue;
      const p = makeProp(kind); if (!p) continue;
      p.position.set(x, 0, rnd(-0.6, 0.6)); g.add(p);
      if (kind === "tree") (row.tall || (row.tall = [])).push(p);
    }
  } else if (t === "rail") {
    for (const z of [-0.48, 0.48]) add(g, bx(GW, 0.14, 0.12), mat.steel, 0, 0.13, z);
    const sl = new THREE.InstancedMesh(bx(0.34, 0.1, 1.55), mat.sleeper, Math.floor(GW / 0.95));
    const mtx = new THREE.Matrix4();
    for (let i = 0; i < sl.count; i++) { mtx.makeTranslation(-GW / 2 + i * 0.95 + rnd(-0.03, 0.03), 0.05, 0); sl.setMatrixAt(i, mtx); }
    sl.receiveShadow = true; sl.castShadow = true; g.add(sl); row.inst = sl;
    row.lampMat = STD({ color: 0x330000, emissive: 0xff1a0a, emissiveIntensity: 0 });
    for (const c of [-0.8, COLS + 0.8]) {
      const x = tileX(c);
      add(g, geo("pole", () => new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8)), mat.pole, x, 1.2, 0.85);
      add(g, bx(0.9, 0.18, 0.06), mat.pole, x, 2.15, 0.85).rotation.z = 0.6;
      add(g, bx(0.9, 0.18, 0.06), mat.pole, x, 2.15, 0.85).rotation.z = -0.6;
      for (const s of [-0.25, 0.25]) add(g, sph(0.12), row.lampMat, x + s, 1.65, 0.8, false);
      add(g, bx(0.7, 0.22, 0.08), mat.black, x, 1.65, 0.88);
    }
    row.train.m = makeTrain(); row.train.m.visible = false;
    row.train.m.rotation.y = row.dir > 0 ? 0 : Math.PI; g.add(row.train.m);
  } else if (t === "river") {
    // muddy bank lips toward neighbours
    add(g, bx(GW, 0.5, 0.12), mat.bank, 0, -0.32, T / 2 - 0.06, false);
    add(g, bx(GW, 0.5, 0.12), mat.bank, 0, -0.32, -T / 2 + 0.06, false);
  }
  for (const o of row.objs) {
    o.m = t === "road" ? makeVehicle(o) : makeLog(o.w * T - 0.15);
    if (t === "road") o.m.rotation.y = row.dir > 0 ? 0 : Math.PI;
    o.m.position.z = t === "road" ? (row.dir > 0 ? 0.1 : -0.1) : 0;
    o.phase = R() * 6;
    g.add(o.m);
    if (z.lamps && t === "road") headlights(o);
  }
  if (row.power) { row.power.m = makePower(row.power.kind); row.power.m.position.set(tileX(row.power.c + 0.5), 0.8, 0); g.add(row.power.m); }
  if (row.chase) {
    row.sirenMats = [STD({ color: 0x400000, emissive: 0xff1020, emissiveIntensity: 0 }), STD({ color: 0x000a40, emissive: 0x1a50ff, emissiveIntensity: 0 })];
    for (const o of row.objs) {
      const top = new THREE.Box3().setFromObject(o.m).max.y;
      for (const [i, sz] of [[0, -0.22], [1, 0.22]]) add(o.m, bx(0.32, 0.1, 0.22), row.sirenMats[i], 0, top + 0.05, sz, false);
    }
  }
  if (t === "river" && row.r >= 6 && R() < 0.3) row.ducks = makeDucks(row);
  for (const k of row.coins) {
    k.m = new THREE.Mesh(coinGeo, coinMat); k.m.castShadow = true;
    if (k.v > 1) k.m.scale.setScalar(1.45);
    k.m.position.set(k.log ? 0 : tileX(k.c + 0.5), 0.65, 0); g.add(k.m);
  }
}
// lathed coin: raised rim, recessed field, raised centre boss (catches highlights as it spins)
const coinGeo = (() => {
  const prof = [[0, 0.035], [0.12, 0.035], [0.14, 0.022], [0.235, 0.022], [0.25, 0.05], [0.3, 0.05], [0.32, 0.03]];
  const pts = [...prof, ...prof.slice().reverse().map(([r, y]) => [r, -y])].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(pts, 36).rotateX(Math.PI / 2); g.computeVertexNormals(); return g;
})();
const coinMat = STD({ color: 0xffcf4a, metalness: 1, roughness: 0.16, emissive: 0x7a4e00, emissiveIntensity: 0.45, envMapIntensity: 1.6 });
// ---- power-ups: glowing orbs with an icon ----
const POWERS = {
  magnet: { name: "MAGNET", col: 0xff4d5e, t: 10, tip: "pulls in nearby coins" },
  shield: { name: "SHIELD", col: 0x3fa9ff, t: 0, tip: "saves you from one car or train" },
  slow: { name: "SLOW-MO", col: 0x6dffa0, t: 6, tip: "slows all traffic" },
};
function powerIcon(kind) {   // drawn once per kind, used in the world and in the HUD
  if (POWERS[kind].img) return POWERS[kind].img;
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.lineCap = "round"; g.lineJoin = "round";
  if (kind === "magnet") {
    g.lineWidth = 26; g.strokeStyle = "#ff3b4f"; g.beginPath(); g.arc(64, 56, 32, 0, Math.PI); g.stroke();
    g.beginPath(); g.moveTo(32, 56); g.lineTo(32, 30); g.moveTo(96, 56); g.lineTo(96, 30); g.stroke();
    g.strokeStyle = "#f2f2f2"; g.lineCap = "butt"; g.beginPath(); g.moveTo(32, 32); g.lineTo(32, 14); g.moveTo(96, 32); g.lineTo(96, 14); g.stroke();
  } else if (kind === "shield") {
    g.fillStyle = "#3fa9ff"; g.strokeStyle = "#fff"; g.lineWidth = 9;
    g.beginPath(); g.moveTo(64, 12); g.lineTo(108, 28); g.quadraticCurveTo(106, 88, 64, 116); g.quadraticCurveTo(22, 88, 20, 28); g.closePath(); g.fill(); g.stroke();
  } else {
    g.fillStyle = "#fff"; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.fill();
    g.strokeStyle = "#1a9a55"; g.lineWidth = 10; g.stroke();
    g.lineWidth = 9; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 32); g.moveTo(64, 64); g.lineTo(86, 74); g.stroke();
  }
  return (POWERS[kind].img = c);
}
function makePower(kind) {
  const P0 = POWERS[kind], grp = new THREE.Group();
  if (!P0.orbMat) {
    P0.orbMat = new THREE.MeshStandardMaterial({ color: LIN(P0.col), emissive: LIN(P0.col), emissiveIntensity: 0.6, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false });
    const tex = new THREE.CanvasTexture(powerIcon(kind)); tex.encoding = THREE.sRGBEncoding;
    P0.iconMat = new THREE.SpriteMaterial({ map: tex, depthWrite: false });
  }
  const orb = new THREE.Mesh(sph(0.36, 24, 16), P0.orbMat); orb.renderOrder = 2; grp.add(orb);
  const ic = new THREE.Sprite(P0.iconMat); ic.scale.setScalar(0.5); ic.renderOrder = 3; grp.add(ic);
  return grp;
}
let powers = { magnet: 0, slow: 0, shield: 0 }, shieldT = 0, powerHud = "";
function grabPower(row) {
  const pw = row.power; pw.got = true;
  const pos = pw.m.getWorldPosition(new THREE.Vector3()); row.g.remove(pw.m);
  if (pw.kind === "shield") powers.shield = 1; else powers[pw.kind] = POWERS[pw.kind].t;
  sfx.power(); sparkle(pos, 5); popup(POWERS[pw.kind].name); mprog("power", 1, true); track(`power/${pw.kind}`);
}
function updatePowerHud() {
  const parts = [];
  if (powers.magnet > 0) parts.push(["magnet", Math.ceil(powers.magnet)]);
  if (powers.slow > 0) parts.push(["slow", Math.ceil(powers.slow)]);
  if (powers.shield > 0 || shieldT > 0) parts.push(["shield", ""]);
  const key = state === "play" ? parts.map(p => p.join(":")).join(",") : "";
  if (key === powerHud) return;
  const kinds = k => k.split(",").map(x => x.split(":")[0]).join(",");
  if (key && kinds(key) === kinds(powerHud)) {   // same chips: just update the countdowns
    const els = $("powers").querySelectorAll(".pw b"); parts.forEach(([, n], i) => { if (els[i]) els[i].textContent = n; });
  } else {
    const url = k => POWERS[k].url || (POWERS[k].url = powerIcon(k).toDataURL());
    $("powers").innerHTML = key ? parts.map(([k, n]) => `<span class="pw"><img src="${url(k)}" alt="${POWERS[k].name}"><b>${n}</b></span>`).join("") : "";
  }
  powerHud = key;
}
// shield bubble that follows the hen
const bubble = new THREE.Mesh(sph(0.95, 28, 18), new THREE.MeshStandardMaterial({ color: LIN(0x3fa9ff), emissive: LIN(0x1a6fd0), emissiveIntensity: 0.5, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
bubble.renderOrder = 2; bubble.visible = false; scene.add(bubble);
// ---- duck family on some rivers (cosmetic) ----
const DUCK_MATS = { body: STD({ color: 0x7a5a3a, roughness: 0.8 }), head: STD({ color: 0x2f6b3a, roughness: 0.5 }),
  chick: STD({ color: 0xf2d24a, roughness: 0.85 }), beak: STD({ color: 0xf08a1a, roughness: 0.6 }) };   // shared by every family
function makeDucks(row) {
  const grp = new THREE.Group(), { body, head, chick: chickM, beak } = DUCK_MATS;
  const duck = (s, bm, hm) => {
    const d = new THREE.Group();
    const b = new THREE.Mesh(sph(0.3, 14, 10), bm); b.scale.set(1.4, 0.75, 0.95); b.castShadow = true; d.add(b);
    const h = new THREE.Mesh(sph(0.15, 12, 8), hm); h.position.set(0.32, 0.26, 0); d.add(h);
    const k = new THREE.Mesh(bx(0.14, 0.04, 0.09), beak); k.position.set(0.48, 0.23, 0); d.add(k);
    const tail = new THREE.Mesh(sph(0.1, 8, 6), bm); tail.position.set(-0.4, 0.1, 0); tail.scale.set(1.2, 0.6, 0.8); d.add(tail);
    d.scale.setScalar(s); return d;
  };
  const dir = -row.dir, list = [duck(1, body, head), duck(0.5, chickM, chickM), duck(0.5, chickM, chickM), duck(0.5, chickM, chickM)];
  list.forEach((d, i) => { d.position.x = -dir * (i === 0 ? 0 : 0.55 + i * 0.5); d.rotation.y = dir > 0 ? 0 : Math.PI; grp.add(d); });
  grp.position.set(0, 0.0, (Math.random() < 0.5 ? -1 : 1) * T * 0.36); row.g.add(grp);
  return { g: grp, list, x: rnd(-2, COLS + 2), dir, speed: rnd(0.35, 0.6), quackCd: rnd(1, 4) };
}
function getRow(r) {
  r = Math.max(0, r | 0);
  while (rows.length <= r + AHEAD) rows.push(daily ? seeded(() => genRow(rows.length)) : genRow(rows.length));
  return rows[r];
}
// ---- daily run: everyone gets the same course each (UTC) day ----
const DAY0 = Date.UTC(2026, 11, 1);
const dayNum = () => Math.floor((Date.now() - DAY0) / 864e5) + 1;
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let daily = false, dailyRng = null, dailyDay = 0, dailyMsg = "";
let dailyData = { day: 0, best: 0, streak: 0, last: 0 };
try { Object.assign(dailyData, JSON.parse(localStorage.getItem("chickenDaily") || "{}")); } catch (e) {}
// level generation draws from the day's seed; everything else (effects, timers) stays truly random
function seeded(fn) { R = dailyRng; try { return fn(); } finally { R = Math.random; } }
function updateDailyBtn() {
  const d = dayNum(), b = $("dailyBtn"), played = dailyData.last === d;
  const streak = dailyData.last >= d - 1 ? dailyData.streak : 0;
  b.innerHTML = `Daily #${d}<small>${played ? `best today ${dailyData.day === d ? dailyData.best : 0}` : streak ? `${streak}-day streak` : `+${10} coins`}</small>`;
}
function startDaily() {
  if (!ready || state !== "title") return;
  updateDailyBtn();
  daily = true; reset(); hop(0, 1);
}
function dailyResult() {   // called once per daily run, when it ends
  try { Object.assign(dailyData, JSON.parse(localStorage.getItem("chickenDaily") || "{}")); } catch (e) {}
  const d = dailyDay; dailyMsg = "";
  if (dailyData.day !== d) { dailyData.day = d; dailyData.best = 0; }
  const nb = score > dailyData.best; dailyData.best = Math.max(dailyData.best, score);
  let pay = 0;
  if (dailyData.last !== d) {
    dailyData.streak = dailyData.last === d - 1 ? dailyData.streak + 1 : 1; dailyData.last = d;
    pay = 10 * Math.min(dailyData.streak, 5); addCoins(pay);
  }
  try { localStorage.setItem("chickenDaily", JSON.stringify(dailyData)); } catch (e) {}
  dailyMsg = `Daily #${d}: ${nb ? "new best today" : "best today"} <b>${dailyData.best}</b>` +
    (pay ? ` · ${dailyData.streak}-day streak <b>+${pay} coins</b>` : ` · come back tomorrow to grow your <b>${dailyData.streak}-day</b> streak`);
}

function reset() {
  if (daily) { dailyDay = dayNum(); dailyRng = mulberry32(dailyDay * 9973 + 7); }
  if (rows) for (const row of rows) freeRow(row);
  for (const p of parts || []) { scene.remove(p.m); if (p.m.material && p.m.material.dispose) p.m.material.dispose(); }
  for (const p of fx) { scene.remove(p.m); p.m.material.dispose(); } fx.length = 0;
  rows = []; lastType = null; run = 0; score = 0; started = false; idle = 0; deadT = 0; lowRow = 0;
  runCoins = 0; walletAtStart = wallet; $("coinN").textContent = wallet;
  refillMissions(); showMissions(); mdoneQ.length = 0; mdoneT = 0; $("mdone").classList.remove("show");
  maxRow = 0; bonus = 0; slowmo = 0; kick = 0; streak = 0; plan = []; prevHaz = null; prevGrassFree = null;
  cause = ""; parts = []; shake = 0; cam = -2.4;
  powers = { magnet: 0, slow: 0, shield: 0 }; shieldT = 0; bubble.visible = false;
  curZone = ZONES[0]; zoneShown = 0; zoneBannerT = 0; $("zone").classList.remove("show"); updateAtmos(0, 0, true);
  getRow(0);
  P = { x: 4, row: 0, fx: 4, fr: 0, tx: 4, tr: 0, t: 1, hop: false, q: null, alive: true, yaw: 0, yawT: 0, y: 0 };
  chick.scale.set(1, 1, 1); chick.visible = true; chick.rotation.z = 0; eagleWarned = false;
  if (mixer) { mixer.stopAllAction(); curAct = null; playAnim("Idle1"); }
  camX = 0;
  $("score").textContent = "0";
  $("deathTint").style.opacity = 0;
}
