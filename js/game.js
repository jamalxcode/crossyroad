// Chicken Cross: tips, coins, missions, collisions, update loop, camera, startup.
// The game's scripts load in order and share one global scope (see index.html).
"use strict";
// ================= game logic =================
let tipsSeen = {};
try { tipsSeen = JSON.parse(localStorage.getItem("chickenTips") || "{}"); } catch (e) {}
let tipT = 0;
const TIPS = {
  road: "Cars won't stop. Leave a lane <b>just before</b> one arrives for a <b>close call</b> bonus.",
  river: "You can't swim. Hop onto the <b>logs</b>, and don't ride one off the edge.",
  rail: "Red lights flashing? A <b>train</b> is coming. Dodge it for <b>+3</b>.",
  eagle: "Keep moving! Stall too long and the <b>eagle</b> comes for you.",
  power: "Grab glowing <b>orbs</b>: a <b>magnet</b>, a <b>shield</b> or <b>slow-mo</b>.",
  chase: "Hear a <b>siren</b>? A police car is coming fast. Let it pass.",
  coin: "Grab <b>coins</b>. The risky spots on roads and tracks hold the big <b>5-coin</b> pieces.",
};
function tip(key) {
  if (tipsSeen[key] || state !== "play") return;
  tipsSeen[key] = 1; try { localStorage.setItem("chickenTips", JSON.stringify(tipsSeen)); } catch (e) {}
  const el = $("tip"); el.innerHTML = TIPS[key]; el.classList.add("show"); tipT = 4.5;
}
function addCoins(n) {
  wallet = Math.max(0, wallet + n);
  try { localStorage.setItem("chickenCoins", wallet); } catch (e) {}
  $("coinN").textContent = wallet;
  if (state === "title") updateTitleBest();
}
// anonymous game events for the shared GoatCounter dashboard (counts only, nothing personal; skipped on localhost)
function track(name) {
  try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: location.host + "/event/" + name, title: name, event: true }); } catch (e) {}
}
const rowBucket = r => r < 10 ? "0-9" : r < 25 ? "10-24" : r < 50 ? "25-49" : r < 100 ? "50-99" : r < 150 ? "100-149" : r < 200 ? "150-199" : "200+";
async function shareScore() {
  const text = `I scored ${score} in Chicken Cross${daily ? " (daily run)" : ""}. Can you beat it?`, url = "https://chicken.sala.company/";
  track("share");
  try {
    if (navigator.share) {
      try { await navigator.share({ title: "Chicken Cross", text, url }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }   // otherwise fall back to copying
    }
    await navigator.clipboard.writeText(text + " " + url); $("share").textContent = "Copied!";
  } catch (e) { $("share").textContent = "Copy failed"; }
  setTimeout(() => $("share").textContent = "Share", 1800);
}
addEventListener("appinstalled", () => track("installed"));
// keep coins and hens in step when the game is open in two tabs
addEventListener("storage", e => {
  if (e.key === "chickenCoins") { wallet = +e.newValue || 0; $("coinN").textContent = wallet; if (state === "title") renderHens(); }
  if (e.key === "chickenHens") { try { owned = JSON.parse(e.newValue || '["hen"]'); } catch (err) {} if (state === "title") renderHens(); }
});
let lastCoinSfx = 0;
function collect(row, k) {
  k.got = true;
  const pos = k.m.getWorldPosition(new THREE.Vector3()); row.g.remove(k.m);
  runCoins += k.v; addCoins(k.v);
  mprog("coins", k.v, true); mprog("coinsRun", runCoins); if (k.v > 1) mprog("big", 1, true);
  const el = $("wallet"); el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
  const nowS = performance.now(); if (k.v > 1 || nowS - lastCoinSfx > 70) { lastCoinSfx = nowS; sfx.coin(k.v); }
  sparkle(pos, k.v);
  if (k.v > 1) popup("+5 COINS");
}
// ================= missions: three at a time, each pays coins, the next one of a kind is harder =================
const MTYPES = {
  score:    { run: 1, text: n => `Score ${n} in one run`, ns: [15, 25, 40, 60, 80, 100, 130, 170, 220], pay: [10, 15, 25, 35, 50, 70, 90, 120, 160] },
  coinsRun: { run: 1, text: n => `Collect ${n} coins in one run`, ns: [3, 6, 10, 15, 20, 30, 40], pay: [10, 15, 25, 35, 50, 75, 100] },
  coins:    { text: n => `Collect ${n} coins`, ns: [15, 40, 80, 150, 300, 600], pay: [10, 20, 35, 60, 100, 160] },
  close:    { text: n => `Get ${n} close calls`, ns: [3, 8, 15, 30, 50, 80, 120], pay: [10, 20, 30, 50, 75, 100, 140] },
  trains:   { text: n => `Dodge ${n} train${n > 1 ? "s" : ""}`, ns: [1, 3, 6, 10, 20, 35], pay: [10, 20, 35, 55, 90, 140] },
  logs:     { text: n => `Hop onto ${n} logs`, ns: [10, 30, 60, 120, 250, 500], pay: [10, 20, 35, 60, 100, 160] },
  big:      { text: n => `Grab ${n} big 5-coin piece${n > 1 ? "s" : ""}`, ns: [1, 3, 6, 10, 20], pay: [15, 30, 50, 80, 130] },
  power:    { text: n => `Grab ${n} power-up${n > 1 ? "s" : ""}`, ns: [1, 3, 6, 12, 25], pay: [10, 20, 35, 60, 100] },
  zone:     { run: 1, text: n => `Reach ${ZONES[n % ZONES.length].name}${n >= ZONES.length ? " again" : ""}`, ns: [1, 2, 3, 4], pay: [20, 50, 100, 160] },
};
let missions = [], mSteps = {};
try { missions = JSON.parse(localStorage.getItem("chickenMissions") || "[]"); mSteps = JSON.parse(localStorage.getItem("chickenMSteps") || "{}"); } catch (e) {}
missions = missions.filter(m => MTYPES[m.type]);
function saveMissions() { try { localStorage.setItem("chickenMissions", JSON.stringify(missions)); localStorage.setItem("chickenMSteps", JSON.stringify(mSteps)); } catch (e) {} }
function newMission() {
  const used = missions.map(m => m.type);
  const open = Object.keys(MTYPES).filter(t => !used.includes(t) && (mSteps[t] || 0) < MTYPES[t].ns.length);
  if (!open.length) return null;
  // early on, prefer the easy kinds
  const t = pick(open.filter(t => (mSteps[t] || 0) <= Math.min(...open.map(o => mSteps[o] || 0)) + 1));
  const k = mSteps[t] || 0;
  return { type: t, n: MTYPES[t].ns[k], pay: MTYPES[t].pay[k], prog: 0, done: false };
}
function refillMissions() {   // between runs: finished missions make way for the next ones
  missions = missions.filter(m => !m.done);
  for (const m of missions) if (MTYPES[m.type].run) m.prog = 0;
  while (missions.length < 3) { const m = newMission(); if (!m) break; missions.push(m); }
  saveMissions();
}
const mdoneQ = []; let mdoneT = 0;
function mprog(type, v, add) {
  for (const m of missions) {
    if (m.type !== type || m.done) continue;
    m.prog = add ? m.prog + v : Math.max(m.prog, v);
    if (m.prog >= m.n) {
      m.prog = m.n; m.done = true; mSteps[type] = (mSteps[type] || 0) + 1;
      addCoins(m.pay); mdoneQ.push(m); track(`mission/${type}-${m.n}`);
    }
  }
  saveMissions();
}
function updateMissionToast(dt) {
  if (mdoneT > 0) { mdoneT -= dt; if (mdoneT <= 0) $("mdone").classList.remove("show"); return; }
  const m = mdoneQ.shift(); if (!m) return;
  $("mdone").innerHTML = `<span class="ck">✓</span>${MTYPES[m.type].text(m.n)}<span class="mr">+${m.pay} ${coinSvg(14)}</span>`;
  $("mdone").classList.add("show"); mdoneT = 2.8;
  [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, { type: "triangle", vol: 0.06, delay: i * 0.07 }));
}
function missionHTML(title) {
  return `<div class="mh"><span>${title}</span></div>` + (missions.map(m => {
    const pct = Math.min(100, m.prog / m.n * 100);
    const prog = MTYPES[m.type].run && !m.done ? "best this run: " + m.prog : `${m.prog} / ${m.n}`;
    return `<div class="ms${m.done ? " done" : ""}"><div class="mt"><span>${m.done ? "✓ " : ""}${MTYPES[m.type].text(m.n)}</span><span class="mr">+${m.pay} ${coinSvg(12)}</span></div>` +
      `<div class="mb"><i style="width:${pct}%"></i></div>${m.type === "zone" || m.done ? "" : `<div class="mp">${MTYPES[m.type].run ? `In one run` : `${m.prog} / ${m.n}`}</div>`}</div>`;
  }).join("") || `<div class="mt">Every mission done. Legend.</div>`);
}
function showMissions() { $("missions").innerHTML = missionHTML("Missions"); }
function setScore() {
  score = maxRow + bonus; mprog("score", score); const el = $("score"); el.textContent = score;
  el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
}
function popup(text) {
  const el = document.createElement("div"); el.className = "pop"; el.textContent = text;
  document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
}
function award(text, pts) { mprog(text === "CLOSE CALL" ? "close" : "trains", 1, true); bonus += pts; setScore(); popup(`${text} +${pts}`); slowmo = 0.22; sfx.nearMiss(); }
// hitboxes: hen occupies [x+0.24, x+0.76]; vehicles lose 7.5% at each end so a clipped bumper isn't a death
const HEN_L = 0.24, HEN_R = 0.76;
const carSpan = o => { const i = Math.min(0.28, o.w * 0.075); return [o.x + i, o.x + o.w - i]; };
// "close call": leaving a lane just before something arrives
function checkEscape(row, x) {
  if (!row || !P.alive) return;
  const a = x + HEN_L, b = x + HEN_R;
  if (row.type === "road") {
    for (const o of row.objs) {
      const [lo, hi] = carSpan(o);
      const gap = row.dir > 0 ? a - hi : lo - b;                              // distance of an approaching car's nose
      if (gap > -0.05 && gap < 0.55) { award("CLOSE CALL", 1); return; }
    }
  } else if (row.type === "rail") {
    const tr = row.train; if (tr.state !== "pass") return;
    const gap = row.dir > 0 ? a - (tr.x + tr.w) : tr.x - b;
    if (gap > -0.05 && gap < 3) award("TRAIN DODGE", 3);
  }
}
function spawnParts(pos, color, n, size, up) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(bx(size, size * 0.4, size * 1.4), STD({ color, roughness: 0.8, transparent: true }));
    m.position.copy(pos); m.castShadow = true; scene.add(m);
    parts.push({ m, v: new THREE.Vector3(rnd(-3, 3), rnd(up * 0.5, up), rnd(-3, 3)), spin: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), life: rnd(1, 1.8) });
  }
}
function shielded() {   // a shield absorbs one hit, then gives a moment to get clear
  if (shieldT > 0) { shieldT = Math.max(shieldT, 0.3); return true; }   // safe until clear of the vehicle
  if (powers.shield > 0) { powers.shield = 0; shieldT = 1.3; sfx.shieldHit(); popup("SHIELD SAVED YOU"); shake = 0.2; return true; }
  return false;
}
function eagleStrike() {   // the rooster's crow sends the eagle away once per run
  if (CHARS[curChar] && CHARS[curChar].crow && !P.crowed) {
    P.crowed = true; P.crowT = 1.4; idle = 0; eagleWarned = false;
    cam = Math.min(cam, (P.hop ? P.tr : P.row) - 2.4);
    sfx.crow(1); popup("COCK-A-DOODLE-DOO!"); shake = 0.15; track("perk/crow");
    return;
  }
  die("eagle");
}
function die(c) {
  if (!P.alive) return;
  P.alive = false; cause = c; state = "over"; deadT = 0; shake = 0.35;
  track(`death/${c}`); track(`run-rows/${rowBucket(maxRow)}`);
  if (daily) dailyResult(); else dailyMsg = "";
  if (score > best) { best = score; try { localStorage.setItem("chickenBest3d", best); } catch (e) {} }
  const pos = chick.position.clone(); pos.y += 0.6;
  if (c === "drown") { spawnParts(pos, 0xbfe4ff, 22, 0.12, 6); sfx.splash(true); }
  else if (c === "eagle") { spawnParts(pos, 0xffffff, 10, 0.14, 4); sfx.screech(); sfx.voice(); }
  else { spawnParts(pos, 0xffffff, 18, 0.14, 5); spawnParts(pos, 0xd42a20, 4, 0.1, 4); sfx.squash(); sfx.voice(); }
  $("deathTint").style.opacity = 1;
}
const fx = [];
const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: LIN(0xffb627), transparent: true, opacity: 0.6, depthWrite: false }));
ring.renderOrder = 2; scene.add(ring);
const eagleTex = canvasTex((g, s) => {                       // soft bird silhouette for the eagle's shadow
  g.clearRect(0, 0, s, s); g.filter = "blur(6px)"; g.fillStyle = "#000"; g.beginPath();
  g.moveTo(s * 0.5, s * 0.36); g.quadraticCurveTo(s * 0.3, s * 0.28, s * 0.04, s * 0.42); g.quadraticCurveTo(s * 0.3, s * 0.44, s * 0.42, s * 0.56);
  g.lineTo(s * 0.44, s * 0.78); g.lineTo(s * 0.5, s * 0.72); g.lineTo(s * 0.56, s * 0.78); g.lineTo(s * 0.58, s * 0.56);
  g.quadraticCurveTo(s * 0.7, s * 0.44, s * 0.96, s * 0.42); g.quadraticCurveTo(s * 0.7, s * 0.28, s * 0.5, s * 0.36); g.fill();
}, 1, 1, 256);
const eagle = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: eagleTex, transparent: true, opacity: 0, depthWrite: false }));
eagle.renderOrder = 3; scene.add(eagle);
let eagleWarned = false;
const DUST = { grass: 0xb9c48a, road: 0xb8b2a6, rail: 0xa89c88 };
function dust(pos, surface) {
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(sph(0.1, 8, 6), new THREE.MeshLambertMaterial({ color: LIN(DUST[surface] || 0xbbbbbb), transparent: true, opacity: 0.55, depthWrite: false }));
    const a = (i / 7) * Math.PI * 2 + rnd(-0.3, 0.3);
    m.position.set(pos.x + Math.cos(a) * 0.2, 0.08, pos.z + Math.sin(a) * 0.2); scene.add(m);
    fx.push({ m, v: new THREE.Vector3(Math.cos(a) * rnd(0.9, 1.6), rnd(0.2, 0.6), Math.sin(a) * rnd(0.9, 1.6)), life: 0.45, max: 0.45 });
  }
}
function sparkle(pos, v) {
  for (let i = 0; i < (v > 1 ? 16 : 9); i++) {
    const m = new THREE.Mesh(sph(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: LIN(0xffe17a), transparent: true, opacity: 1, depthWrite: false }));
    m.position.copy(pos); scene.add(m);
    const a = Math.random() * Math.PI * 2;
    fx.push({ m, v: new THREE.Vector3(Math.cos(a) * rnd(1, 2.6), rnd(1.5, 4), Math.sin(a) * rnd(1, 2.6)), life: 0.55, max: 0.55, spark: true });
  }
}
function updateFx(dt) {
  for (const p of fx) {
    p.life -= dt; const k = 1 - p.life / p.max;
    p.m.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 4);
    if (p.spark) { p.v.y -= 9 * dt; p.m.scale.setScalar(1 - k * 0.7); p.m.material.opacity = 1 - k; continue; }
    p.m.scale.setScalar(1 + k * 2.2); p.m.material.opacity = 0.55 * (1 - k);
  }
  for (let i = fx.length - 1; i >= 0; i--) if (fx[i].life <= 0) { scene.remove(fx[i].m); fx[i].m.material.dispose(); fx.splice(i, 1); }
}
function logUnder(row) {
  const c = P.x + 0.5;
  for (const o of row.objs) if (c > o.x - 0.05 && c < o.x + o.w + 0.05) return o;
  return null;
}
const baseY = (row) => row.type === "river" ? 0.38 : 0;

let trainNear = 0;
// per-car audio: whoosh as it passes the hen, honk if it is bearing down on her lane
function carSounds(row, r, o) {
  const dr = Math.abs(r - P.row); if (dr > 1) return;
  const rel = (o.x + o.w / 2) - (P.x + 0.5);
  if (o.rel !== undefined && Math.sign(rel) !== Math.sign(o.rel) && Math.abs(rel) < o.w) sfx.whoosh(clamp(-row.dir * 0.4, -1, 1), dr === 0 ? 1 : 0.45);
  o.rel = rel;
  if (dr === 0 && !P.hop) {
    const front = Math.abs(rel) - o.w / 2, coming = rel * row.dir < 0;
    if (coming && front > 0.6 && front < 2.6 && !o.honked && honkCd <= 0) {
      o.honked = true; honkCd = 0.8; sfx.honk(clamp(rel * 0.15, -1, 1), 1, TRUCKS.includes(o.kind));
    }
  }
  if (rel * row.dir > o.w) o.honked = false;
}
function updateWorld(dt, time) {
  honkCd -= dt; trainNear = 0;
  const lo = Math.max(lowRow, Math.floor(cam) - 2), hi = Math.floor(cam) + AHEAD;
  for (let r = lo; r <= hi; r++) {
    const row = getRow(r);
    for (const o of row.objs) {
      o.x += row.dir * row.speed * dt;
      if (row.dir > 0 && o.x >= -M + row.L) o.x -= row.L;
      if (row.dir < 0 && o.x < -M) o.x += row.L;
      o.m.position.x = tileX(o.x + o.w / 2);
      if (o.m.userData.wheels) for (const w of o.m.userData.wheels) w.rotation.x += row.speed * T * dt / 0.12;
      if (row.type === "river") {
        o.dip = Math.max(0, (o.dip || 0) - dt * 0.5);
        o.m.position.y = -0.04 + Math.sin(time * 2 + o.phase) * 0.03 - Math.sin(Math.min(o.dip / 0.12, 1) * Math.PI) * 0.08;
        o.m.rotation.x = Math.sin(time * 1.3 + o.phase) * 0.03;
      }
      if (row.type === "road" && state === "play" && P.alive) carSounds(row, r, o);
    }
    if (row.power && row.power.m && !row.power.got) {
      row.power.m.position.y = 0.8 + Math.sin(time * 2.5 + r) * 0.1; row.power.m.rotation.y = time * 1.5;
      row.power.m.children[0].scale.setScalar(1 + Math.sin(time * 5) * 0.05);
    }
    if (row.sirenMats) {
      const ph = Math.floor(time * 7) % 2;
      row.sirenMats[0].emissiveIntensity = ph ? 4 : 0.1; row.sirenMats[1].emissiveIntensity = ph ? 0.1 : 4;
      if (state === "play" && P.alive && Math.abs(r - P.row) <= 3) {
        row.sirenCd = (row.sirenCd || 0) - dt;
        const o = row.objs[0], rel = o ? (o.x + o.w / 2) - (P.x + 0.5) : 99;
        if (row.sirenCd <= 0 && Math.abs(rel) < 16) { row.sirenCd = 0.62; sfx.siren(1 - Math.abs(r - P.row) / 4, clamp(rel * 0.08, -1, 1)); }
      }
    }
    if (row.ducks) {
      const D = row.ducks; D.x += D.dir * D.speed * dt;
      if (D.x > COLS + M) D.x = -M; if (D.x < -M) D.x = COLS + M;
      D.g.position.x = tileX(D.x);
      D.list.forEach((d, i) => { d.position.y = -0.02 + Math.sin(time * 3 + i) * 0.025; d.rotation.z = Math.sin(time * 2 + i) * 0.04; });
      if (state === "play" && Math.abs(r - P.row) <= 2 && (D.quackCd -= dt) < 0) { D.quackCd = rnd(2.5, 5); sfx.quack(clamp((D.x - P.x) * 0.1, -1, 1)); }
    }
    for (const k of row.coins) {
      if (!k.m || k.got || k.fly != null) continue;
      k.m.rotation.y = time * 3 + r;
      if (k.log) { k.m.position.x = tileX(k.log.x + k.off); k.m.position.y = k.log.m.position.y + 0.85; }
      else k.m.position.y = 0.65 + Math.sin(time * 3 + r) * 0.08;
    }
    const tr = row.train;
    if (tr) {
      tr.timer -= dt;
      if (tr.state === "wait" && tr.timer <= 0) {
        tr.state = "warn"; tr.timer = 2.0;
        if (state === "play" && Math.abs(r - P.row) < 7) sfx.trainHorn(0.55 * (1 - Math.abs(r - P.row) / 7), -row.dir * 0.8);   // distant horn
      }
      else if (tr.state === "warn" && tr.timer <= 0) {
        tr.state = "pass"; tr.x = row.dir > 0 ? -tr.w - 12 : COLS + 12;
        if (state === "play" && Math.abs(r - P.row) < 8) sfx.trainHorn(1 - Math.abs(r - P.row) / 8, -row.dir * 0.5);
      } else if (tr.state === "pass") {
        tr.x += row.dir * tr.speed * dt;
        if (tr.x > COLS + 14 || tr.x < -tr.w - 14) { tr.state = "wait"; tr.timer = 2 + row.trng() * 3; }
      }
      tr.m.visible = tr.state === "pass";
      tr.m.position.x = tileX(tr.x + tr.w / 2);
      const on = tr.state === "warn" || tr.state === "pass";
      const blink = Math.floor(time * 6) % 2;
      row.lampMat.emissiveIntensity = on ? (blink ? 3 : 0.1) : 0;
      if (tr.state === "warn" && state === "play" && Math.abs(r - P.row) < 6 && blink !== tr._b) { tr._b = blink; if (blink) sfx.bell(0); }
      if (tr.state === "pass" && state === "play") trainNear = Math.max(trainNear, 1 - Math.abs(r - P.row) / 5);
    }
  }
  // recycle rows far behind
  while (lowRow < Math.floor(cam) - 6) { const row = rows[lowRow]; freeRow(row); rows[lowRow] = { type: row ? row.type : "grass", r: lowRow, objs: [], coins: [], trees: [] }; lowRow++; }
  waterTex.offset.x = (time * 0.03) % 1;
  if (state === "play") {
    let roads = 0; for (let r = P.row - 3; r <= P.row + 3; r++) if (rows[r] && rows[r].type === "road") roads++;
    setBed(0.012 + roads * 0.012, trainNear * 0.35);
  } else setBed(0, 0);
}

function update(dt, time) {
  getRow(Math.floor(cam) + AHEAD);
  const worldK = state === "play" && powers.slow > 0 ? 0.45 : 1;
  if (state !== "title") updateWorld(dt * worldK, time); else updateWorld(dt * 0.6, time);
  const U = chick.userData;
  if (state === "play" && P.alive) {
    if (P.hop) {
      P.t += dt / ((CHARS[curChar] && CHARS[curChar].hopT) || 0.13);
      if (P.t >= 1) {
        P.t = 1; P.hop = false; P.x = P.tx; P.row = P.tr;
        if (P.row > maxRow) { maxRow = P.row; setScore(); }
        const row = getRow(P.row);
        P.land = 0.14; kick = 1;
        if (row.type === "river") {
          const lg = logUnder(row);
          if (!lg) die("drown"); else { lg.dip = 0.12; mprog("logs", 1, true); sfx.land("log"); sfx.splash(false); }
        } else { sfx.land(row.type); dust(chick.position, row.type); }
        if (CHARS[curChar] && CHARS[curChar].thump) sfx.thump();
        if (P.q && P.alive) { const q = P.q; P.q = null; hop(q[0], q[1]); }
      }
    }
    if (P.alive) {
      const vr = P.hop ? Math.round(lerp(P.fr, P.tr, P.t)) : P.row;
      const vx = P.hop ? lerp(P.fx, P.tx, P.t) : P.x;
      const row = getRow(vr);
      for (const k of row.coins) {
        if (k.got || k.fly != null) continue;
        const kx = k.log ? k.log.x + k.off - 0.5 : k.c;
        if (Math.abs(kx - vx) < 0.55) collect(row, k);
      }
      if (row.power && !row.power.got && Math.abs(row.power.c - vx) < 0.55) grabPower(row);
      if (getRow(P.row + 1).power) tip("power");
      { const nx = getRow(P.row + 2); if (nx.golden && !nx.goldSeen) { nx.goldSeen = true; popup("GOLDEN ROW"); } }
      if (getRow(P.row + 1).chase || getRow(P.row + 2).chase) tip("chase");
      powers.magnet = Math.max(0, powers.magnet - dt); powers.slow = Math.max(0, powers.slow - dt); shieldT = Math.max(0, shieldT - dt);
      if (powers.magnet > 0) for (let rr = Math.max(lowRow, vr - 1); rr <= vr + 2; rr++) {
        for (const k of getRow(rr).coins) {
          if (k.got || k.fly != null || !k.m) continue;
          const kx = k.log ? k.log.x + k.off - 0.5 : k.c;
          if (Math.abs(kx - vx) < 2.6) k.fly = 0;
        }
      }
      if (row.coins.length && !row.coins[0].got) tip("coin");
      else if (getRow(P.row + 1).coins.some(k => !k.got)) tip("coin");
      if (row.type === "river" && !P.hop) {
        const lg = logUnder(row);
        if (!lg) die("drown");
        else { P.x += row.dir * row.speed * dt * worldK; if (P.x < -0.6 || P.x > COLS - 0.4) die("drown"); }
      } else if (row.type === "road") {
        const a = vx + HEN_L, b = vx + HEN_R;
        for (const o of row.objs) {
          const [lo, hi] = carSpan(o);
          if (a < hi && b > lo) { if (!shielded()) { die("squash"); break; } continue; }
          const behind = row.dir > 0 ? lo - b : a - hi;                        // car that just went past
          if (!P.hop && behind > 0 && behind < 0.4 && !o.nm) { o.nm = true; award("CLOSE CALL", 1); }
          if (behind > 2) o.nm = false;
        }
      } else if (row.type === "rail" && row.train.state === "pass") {
        const tr = row.train;
        if (vx + HEN_L < tr.x + tr.w - 0.3 && vx + HEN_R > tr.x + 0.3 && !shielded()) die("train");
      }
      idle += dt;
      const ahead = getRow(P.row + 1).type;
      if (TIPS[ahead]) tip(ahead);
      if (idle > 5 && started) tip("eagle");
      if (idle > 10 && started) eagleStrike();
    }
    const auto = started ? 0.2 + Math.min(score * 0.003, 0.4) : 0;
    const prow = P.hop ? lerp(P.fr, P.tr, P.t) : P.row;
    cam = Math.max(cam + auto * dt, cam + (prow - 2.4 - cam) * Math.min(1, dt * 5));
    if (prow < cam + 0.9 && P.alive) eagleStrike();
  }
  if (tipT > 0 && (tipT -= dt) <= 0) $("tip").classList.remove("show");
  if (state === "over") {
    deadT += dt;
    if (deadT > 0.9 && $("over").classList.contains("hide")) {
      $("over").classList.remove("hide");
      $("wasted").textContent = { squash: "Wasted", train: "Wasted", drown: "Drowned", eagle: "Snatched" }[cause] || "Wasted";
      $("cause").textContent = { squash: "Flattened by traffic", train: "Lost a fight with a freight train", drown: "Swept away by the river", eagle: "Too slow: an eagle swooped in" }[cause] || "";
      const nb = score >= best && score > 0;
      $("overInfo").innerHTML = `<div class="stat glass"><div class="lbl">Score</div><b>${score}</b></div>` +
        `<div class="stat glass${nb ? " newbest" : ""}"><div class="lbl">${nb ? "New best" : "Best"}</div><b>${best}</b></div>` +
        `<div class="stat glass coins"><div class="lbl">Coins</div><b>+${runCoins}</b></div>`;
      const nx = nextUnlock();
      $("nextHen").innerHTML = !nx ? "Every character unlocked. Legend." :
        wallet >= nx.price ? `You can unlock <b>${nx.name}</b> now! Tap <b>Characters</b>.` :
        `<b>${nx.price - wallet}</b> more coins to unlock <b>${nx.name}</b>`;
      $("overMissions").innerHTML = missionHTML("Missions");
      $("dailyInfo").innerHTML = dailyMsg;
      freshHens = SKINS.filter(x => !owned.includes(x.id) && wallet >= x.price && walletAtStart < x.price).map(x => x.id);
    }
  }
  $("best").textContent = "BEST " + Math.max(best, score);

  // ---- chicken pose ----
  const prow = P.hop ? lerp(P.fr, P.tr, P.t) : P.row;
  const vx = P.hop ? lerp(P.fx, P.tx, P.t) : P.x;
  const fromRow = getRow(P.fr), toRow = getRow(P.hop ? P.tr : P.row);
  let by = P.hop ? lerp(baseY(fromRow), baseY(toRow), P.t) : baseY(toRow);
  if (!P.hop && toRow.type === "river") { const lg = logUnder(toRow); if (lg) by = lg.m.position.y + 0.42; }
  const hopY = P.hop ? Math.sin(P.t * Math.PI) * 0.75 : 0;
  let dyaw = ((P.yawT - P.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  P.yaw += dyaw * Math.min(1, dt * 18);
  chick.rotation.y = P.yaw;
  chick.position.set(tileX(vx + 0.5), by + hopY, -prow * T);
  const st = P.hop ? Math.sin(P.t * Math.PI) : 0;
  P.land = Math.max(0, (P.land || 0) - dt);
  const ls = P.land > 0 ? Math.sin((1 - P.land / 0.14) * Math.PI) : 0;              // landing squash
  U.body.scale.set(1 - st * 0.1 + ls * 0.14, 1 + st * 0.18 - ls * 0.24 + Math.sin(time * 3) * 0.012, 1 - st * 0.1 + ls * 0.14);
  U.wings[0].rotation.z = -st * 0.9; U.wings[1].rotation.z = st * 0.9;
  U.legs.forEach((l, i) => l.rotation.x = P.hop ? Math.sin(P.t * Math.PI * 2 + i * Math.PI) * 0.6 : 0);
  U.head.rotation.y = P.hop ? 0 : Math.sin(time * 0.9) * 0.35 * (Math.sin(time * 0.37) > 0.3 ? 1 : 0);
  U.head.rotation.x = Math.max(0, Math.sin(time * 1.7)) * 0.15;
  if (mixer) {
    P.walk = Math.max(0, (P.walk || 0) - dt);
    if (!P.alive) playAnim("Dying", true, 1.6, 0.1);
    else if (P.walk > 0) playAnim("Walk", false, CHARS[curChar] ? CHARS[curChar].walk : 3.2, 0.08);
    else if (acts.Crow && state === "title" && (crowT -= dt) < 0) {
      if (curAct !== acts.Crow && actx && actx.state === "running") sfx.crow(0.5);
      playAnim("Crow", true, 1, 0.3); if (crowT < -2.9) crowT = 7 + Math.random() * 6;
    }
    else if (state === "play" && P.crowT > 0) playAnim("Crow", true, 1.3, 0.1);
    else if (state === "play" && idle > 2.5) playAnim("Eating", false, 1, 0.3);
    else playAnim("Idle1", false, 1, 0.25);
    mixer.update(dt);
  }
  if (!P.alive) {
    if (cause === "squash" || cause === "train") { chick.scale.set(1.35, 0.12, 1.35); chick.position.y = 0.02; }
    else if (cause === "drown") { chick.position.y = by - Math.min(deadT * 2, 1.5); }
    else if (cause === "eagle") { chick.position.y = by + deadT * deadT * 14; chick.rotation.z = Math.sin(deadT * 20) * 0.3; }
  }
  // magnet: coins fly to the hen
  if (state === "play" || state === "over") for (let rr = Math.max(lowRow, Math.round(prow) - 2); rr <= Math.round(prow) + 3; rr++) {
    const row2 = rows[rr]; if (!row2 || !row2.g) continue;
    for (const k of row2.coins) {
      if (k.got || k.fly == null) continue;
      if (!P.alive) { row2.g.remove(k.m); k.got = true; continue; }   // run over: the flying coins vanish
      k.fly += dt;
      const tgt = chick.position.clone().sub(row2.g.position); tgt.y += 0.6;
      k.m.position.lerp(tgt, Math.min(1, dt * 9)); k.m.rotation.y += dt * 12;
      if (k.m.position.distanceTo(tgt) < 0.45 || k.fly > 0.7) collect(row2, k);
    }
  }
  bubble.visible = state === "play" && P.alive && (powers.shield > 0 || shieldT > 0) && (shieldT <= 0 || Math.floor(time * 12) % 2 === 0);
  if (bubble.visible) { bubble.position.copy(chick.position); bubble.position.y += 0.6; bubble.scale.setScalar(1 + Math.sin(time * 4) * 0.03); }
  if (P.crowT > 0) P.crowT -= dt;
  updatePowerHud();
  // marker ring under the hen (overhead view only), danger cues
  ring.visible = P.alive && state === "play" && camMode === 0;
  ring.position.set(chick.position.x, (P.hop ? lerp(baseY(fromRow), baseY(toRow), P.t) : by) + 0.03, chick.position.z);
  ring.scale.setScalar(1 + Math.sin(time * 4) * 0.05);
  let danger = 0, edge = 0;
  if (state === "play" && P.alive && started) {
    danger = Math.max(clamp((idle - 7) / 3, 0, 1), clamp((cam + 2.1 - prow) / 1.2, 0, 1));
    if (toRow.type === "river" && !P.hop) edge = P.x < 1 ? -clamp((1 - P.x) / 1.6, 0, 1) : P.x > COLS - 2 ? clamp((P.x - (COLS - 2)) / 1.6, 0, 1) : 0;
  }
  if (danger > 0.05 && !eagleWarned) { eagleWarned = true; sfx.screech(); }
  if (danger === 0) eagleWarned = false;
  const pulse = 0.6 + 0.4 * Math.sin(time * 10);
  $("danger").style.opacity = (danger * pulse).toFixed(2);
  $("edgeL").style.opacity = (Math.max(0, -edge) * pulse).toFixed(2);
  $("edgeR").style.opacity = (Math.max(0, edge) * pulse).toFixed(2);
  const eag = !P.alive && cause === "eagle" ? 1 : danger;           // eagle's shadow circles in, tighter as danger rises
  eagle.material.opacity = eag * 0.45;
  if (eag > 0) {
    const rad = (1 - eag) * 7 + 0.3, ang = time * (1.5 + eag * 2);
    eagle.position.set(chick.position.x + Math.cos(ang) * rad, 0.06, chick.position.z + Math.sin(ang) * rad);
    eagle.rotation.y = -ang; eagle.scale.setScalar(1.6 - eag * 0.6);
  }
  // particles
  for (const p of parts) {
    p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt);
    if (p.m.position.y < 0.05) { p.m.position.y = 0.05; p.v.set(p.v.x * 0.5, 0, p.v.z * 0.5); }
    p.m.rotation.x += p.spin.x * dt; p.m.rotation.y += p.spin.y * dt;
    p.life -= dt; p.m.material.opacity = clamp(p.life * 2, 0, 1);
  }
  parts = parts.filter(p => { if (p.life <= 0) { scene.remove(p.m); p.m.material.dispose(); return false; } return true; });

  // ---- camera (third-person chase) ----
  const px = chick.position.x;
  camX += (px - camX) * Math.min(1, dt * 4);
  const camZ = -cam * T;
  const tilt = state === "title" ? 0 : 0;
  // mode 0: high, angled view that shows the whole width of the lanes; mode 1: low chase cam
  const portrait = camera.aspect < 1;
  const tPos = new THREE.Vector3(), lookAt = new THREE.Vector3();
  if (camMode === 0) {
    tPos.set(camX * 0.35 + 2.4, portrait ? 15 : 12.5, camZ + (portrait ? 7.5 : 7.5));
    lookAt.set(camX * 0.35 + 0.8, 0, camZ - (portrait ? 9.5 : 8.5));
  } else {
    tPos.set(camX * 0.9, 3.5, camZ + 1.0);
    lookAt.set(camX, 0.6, camZ - 7.5);
  }
  const wantFov = state === "title" || camMode === 1 ? (portrait ? 82 : 66) : (portrait ? 64 : 50);
  if (Math.abs(camera.fov - wantFov) > 0.05) { camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix(); }
  scene.fog.near = camMode === 0 && state !== "title" ? 30 : 22; scene.fog.far = camMode === 0 && state !== "title" ? 95 : 60;
  if (state === "title") { tPos.set(Math.sin(time * 0.25) * 4, 2.2 + Math.sin(time * 0.4) * 0.3, 3.5); lookAt.set(0, 0.8, -0.5); }
  camera.position.lerp(tPos, Math.min(1, dt * (state === "title" ? 1.5 : 6)));
  kick = Math.max(0, kick - dt * 7); camera.position.y -= Math.sin(kick * Math.PI) * 0.07;
  if (shake > 0) { shake -= dt; camera.position.x += rnd(-1, 1) * shake * 0.6; camera.position.y += rnd(-1, 1) * shake * 0.6; }
  camera.lookAt(lookAt);
  if (window.__camOverride) { const o = window.__camOverride; camera.position.set(...o.pos); camera.lookAt(...o.look); }
  sky.position.copy(camera.position);
  sun.target.position.set(px, 0, -prow * T - 6);
  sun.position.copy(sun.target.position).add(SUN_OFF);
  updateAtmos(dt, state === "title" ? 0 : Math.round(cam) + 4, false, state === "play" ? P.row : 0);
}

let camX = 0;
const meadowTall = [];
// hide trees that stand between the camera and the hen
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _ab = new THREE.Vector3();
function clearView() {
  _a.copy(camera.position); _b.copy(chick.position); _b.y += 0.6; _ab.subVectors(_b, _a);
  const len2 = _ab.lengthSq();
  const test = (p, ox, oz) => {
    _p.set(p.position.x + ox, 2.2, p.position.z + oz);
    const t = clamp(_p.clone().sub(_a).dot(_ab) / len2, 0, 1);
    const d = _p.distanceTo(_a.clone().addScaledVector(_ab, t));
    p.visible = !(t > 0.05 && t < 0.97 && d < 2.6 && state !== "title");
  };
  for (const p of meadowTall) test(p, 0, 0);
  for (let r = lowRow; r <= Math.floor(cam) + 6; r++) {
    const row = rows[r]; if (row && row.tall) for (const p of row.tall) test(p, 0, row.g.position.z);
  }
}
// static meadow behind the start line
function buildMeadow() {
  const g = new THREE.Group(); scene.add(g);
  add(g, new THREE.BoxGeometry(GW, 1, 30), mat.bank, 0, -0.502, T / 2 + 15, false);
  const top = new THREE.PlaneGeometry(GW, 30, 1, 1).rotateX(-Math.PI / 2);
  const p = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / TEX_SIZE.grass, (p.getZ(i) + T / 2 + 15) / TEX_SIZE.grass);
  add(g, top, mat.grassA, 0, 0, T / 2 + 15, false);
  for (let i = 0; i < (MOBILE ? 24 : 55); i++) {
    const x = rnd(-40, 40), z = rnd(T, 30);
    if (Math.abs(x) < 4 && z < 9) continue;
    const pr = makeProp(Math.random() < 0.55 ? "tree" : pick(["shrub", "fern", "rock"]));
    if (pr) { pr.position.set(x, 0, z); g.add(pr); meadowTall.push(pr); }
  }
}
updateTitleBest();
let last = performance.now();
let frameEma = 1 / 60, perfT = 0;
let loopOff = false;   // tests stop the render loop and step the game themselves (__game.tick, which then skips drawing)
function frame(now) {
  if (loopOff) return;
  const raw = Math.min((now - last) / 1000, 0.05); last = now;
  // adaptive resolution: if we can't hold ~45 fps for two seconds, render fewer pixels
  frameEma += (raw - frameEma) * 0.05; perfT += raw;
  if (perfT > 2) { perfT = 0; if (frameEma > 1 / 45 && pixelRatio > 0.75) { pixelRatio = Math.max(0.75, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); } }
  if (slowmo > 0) slowmo -= raw;
  const dt = paused ? 0 : raw * (slowmo > 0 ? 0.4 : 1);
  update(dt, now / 1000);
  clearView();
  updateFx(raw);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
loadModels().then(() => {
  if (charGltf.hen) { setSkin(skinId); makeThumbs(); }
  buildMeadow();
  reset(); ready = true;
  const b = $("startMsg"); b.disabled = false; b.textContent = "Play"; b.classList.add("pulse");
  $("dailyBtn").disabled = false; updateDailyBtn();
  $("loadbar").classList.add("hide");
  if (charGltf.hen) renderHens();
  $("missions").classList.remove("hide");
  requestAnimationFrame(frame);
  // after the traffic, fetch the other animals so their shop pictures appear
  setTimeout(() => lateCars().then(() => Promise.all(Object.keys(CHARS).map(loadChar))).then(() => { if (state === "title") renderHens(); }), 1500);
});
addEventListener("visibilitychange", () => { if (!document.hidden && ready && state === "title") updateDailyBtn(); });
window.__game = { get state() { return state; }, get score() { return score; }, get paused() { return paused; }, hop, setCam: m => camMode = m, chick, camera, THREE, get rows() { return rows; },
  // test hook: advance the simulation by `sec` seconds at 60 fps (rAF is throttled in background tabs)
  tick(sec) { let t = performance.now() / 1000; for (let i = 0; i < sec * 60; i++) { t += 1 / 60; update(1 / 60, t); updateFx(1 / 60); } if (!loopOff) { clearView(); renderer.render(scene, camera); } },
  stopLoop: () => { loopOff = true; }, resume: () => setPaused(false), get P() { return P; }, get wallet() { return wallet; }, set wallet(v) { wallet = v; }, setSkin, renderHens, henAction, toTitle, get skin() { return skin.id; }, offs: () => [HAT_OFF, GLASS_OFF], get cam() { return cam; }, set cam(v) { cam = v; }, ZONES, getRow: r => getRow(r), set idle(v) { idle = v; }, get missions() { return missions; }, mprog, get powers() { return powers; }, grabPower, eagleStrike, get curChar() { return curChar; } };
