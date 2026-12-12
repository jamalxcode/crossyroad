// Chicken Cross: input, title screen, character shop, music, menus.
// The game's scripts load in order and share one global scope (see index.html).
"use strict";
// ================= input =================
function startGame() {
  if (state === "title") { track(daily ? "run-start/daily" : "run-start"); if (browse) { browse = null; setSkin(skinId); }
    if (CHARS[curChar] && CHARS[curChar].crow) sfx.crow(0.6); $("missions").classList.add("hide"); state = "play"; $("title").classList.add("hide"); $("hud").classList.remove("hide");
    $("hint").classList.remove("hide"); setTimeout(() => $("hint").classList.add("fade"), 6000); }
}
let ready = false;
function hop(dx, dr) {
  if (!ready || paused) return;
  startGame();
  if (state !== "play" || !P.alive) return;
  if (P.hop) { P.q = [dx, dr]; return; }
  const tx = clamp(Math.round(P.x + dx), 0, COLS - 1), tr = P.row + dr;
  P.yawT = dx < 0 ? Math.PI / 2 : dx > 0 ? -Math.PI / 2 : dr < 0 ? Math.PI : 0;
  if (tr < 0) return;
  const target = getRow(tr);
  if (target.type === "grass" && target.trees.includes(tx)) { sfx.bump(); P.land = 0.1; return; }
  if (dr === 0 && tx === Math.round(P.x)) return;
  if (dr !== 0) checkEscape(getRow(P.row), P.x);
  P.fx = P.x; P.fr = P.row; P.tx = tx; P.tr = tr; P.t = 0; P.hop = true; P.walk = 0.35;
  idle = 0;
  if (dr > 0) started = true;
  const now = performance.now() / 1000;
  streak = now - lastHop < 0.45 ? streak + 1 : 0; lastHop = now;
  if (skin.beep) tone(880 + streak * 40, 0.06, { type: "square", vol: 0.03, delay: 0.02 });
  hopTrail();
  sfx.hop(streak, dr);
}
let paused = false;
function setPaused(v) {
  if (v && state !== "play") return;
  paused = v; $("paused").classList.toggle("hide", !v);
  if (actx) { if (v) actx.suspend(); else actx.resume(); }
  last = performance.now();
}
document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); });
function retry() { if (state === "over" && deadT > 0.9) { track(daily ? "run-start/daily" : "run-start"); reset(); state = "play"; $("over").classList.add("hide"); } }
addEventListener("keydown", e => {
  const k = e.key;
  if (paused) { if (k === " " || k === "Enter" || k === "Escape" || k === "p" || k === "P") setPaused(false); e.preventDefault(); return; }
  if ((k === "Escape" || k === "p" || k === "P") && state === "play") { setPaused(true); return; }
  if (k === "m" || k === "M") { toggleMute(); return; }
  if (k === "c" || k === "C") { toggleCam(); return; }
  if (k === "n" || k === "N") { toggleMusic(); return; }
  if (state === "over") { if (k === " " || k === "Enter" || k.startsWith("Arrow")) retry(); return; }
  const m = { ArrowUp: [0, 1], w: [0, 1], W: [0, 1], " ": [0, 1], ArrowDown: [0, -1], s: [0, -1], S: [0, -1],
              ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0] }[k];
  if (m) { e.preventDefault(); hop(m[0], m[1]); }
});
const ICON_ON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M19 5a10 10 0 010 14"/></svg>', ICON_OFF = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>';
function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.9; $("muteBtn").innerHTML = muted ? ICON_OFF : ICON_ON; $("muteBtn").classList.toggle("off", muted); }
// ---- hen picker (title screen) ----
let thumbs = {}, browse = null, freshHens = [];
function makeThumbs(ids = SKINS.map(x => x.id)) {
  ids = ids.filter(i => charGltf[(SKINS.find(x => x.id === i) || {}).model || "hen"]);
  if (!ids.length) return;
  const was = skin.id;
  const S = 160, rt = new THREE.WebGLRenderTarget(S, S); rt.texture.encoding = THREE.sRGBEncoding;
  const ts = new THREE.Scene(); ts.environment = scene.environment;
  ts.add(new THREE.HemisphereLight(0xffffff, 0x667788, 1.6));
  const dl = new THREE.DirectionalLight(0xffffff, 3.2); dl.position.set(2, 4, 3); ts.add(dl);
  const cam2 = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  const parent = chick.parent, pp = chick.position.clone(), pr = chick.rotation.y;
  ts.add(chick); chick.position.set(0, 0, 0); chick.rotation.y = -0.6;

  const buf = new Uint8Array(S * S * 4), c = document.createElement("canvas"); c.width = c.height = S;
  const cx = c.getContext("2d"), id = cx.createImageData(S, S);
  const tm = renderer.toneMapping;
  for (const k of SKINS.filter(x => ids.includes(x.id))) {
    setSkin(k.id);
    if (mixer) { mixer.stopAllAction(); curAct = null; playAnim("Idle1"); mixer.update(0.01); }
    const h = CHARS[k.model || "hen"].h;
    cam2.position.set(0, h * 0.74, 2.55 * h / 1.35); cam2.lookAt(0, h * 0.55, 0);
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(ts, cam2);
    renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
    for (let y = 0; y < S; y++) id.data.set(buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);
    cx.putImageData(id, 0, 0); thumbs[k.id] = c.toDataURL();
  }
  renderer.setRenderTarget(null); renderer.toneMapping = tm;
  parent.add(chick); chick.position.copy(pp); chick.rotation.y = pr; rt.dispose();
  setSkin(was);
}
const coinSvg = n => `<svg class="coinIcon" viewBox="0 0 24 24" width="${n}" height="${n}"><circle cx="12" cy="12" r="10" fill="#ffc83d" stroke="#b07a0a" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#b07a0a" stroke-width="1.6"/></svg>`;
function renderHens() {
  $("hens").classList.remove("hide");
  const noThumb = SKINS.filter(x => !thumbs[x.id] && charGltf[x.model || "hen"]).map(x => x.id);
  if (noThumb.length) makeThumbs(noThumb);
  const b = browse || skinId, k = SKINS.find(x => x.id === b);
  $("henStrip").innerHTML = SKINS.map(x => {
    const own = owned.includes(x.id);
    const tag = x.id === skinId ? "In use" : own ? "Owned" : `${coinSvg(12)}${x.price}`;
    return `<div class="hen glass${x.id === b ? " sel" : ""}${own ? "" : " lock"}${x.id === skinId ? " eq" : ""}${freshHens.includes(x.id) ? " new" : ""}" data-id="${x.id}">${thumbs[x.id] ? `<img src="${thumbs[x.id]}" alt="">` : `<div class="thumbWait">${x.name}</div>`}<div class="tag2">${tag}</div></div>`;
  }).join("");
  $("henName").textContent = k.name;
  const loading = k.model && !charGltf[k.model] ? ` <b style="color:var(--amber)">Loading…</b>` : "";
  $("henDesc").innerHTML = k.desc + (k.perk ? ` <b class="perk">Perk: ${k.perk}.</b>` : "") + loading + (owned.includes(k.id) ? "" : ` <b style="color:var(--amber)">Preview only: unlock it to play.</b>`);
  const a = $("henAct"), own = owned.includes(k.id);
  if (k.id === skinId) { a.className = "on"; a.textContent = "In use"; a.disabled = true; }
  else if (own) { a.className = "use"; a.textContent = "Use this one"; a.disabled = false; }
  else { a.className = "buy"; a.innerHTML = wallet >= k.price ? `Unlock ${coinSvg(14)} ${k.price}` : `${coinSvg(14)} ${k.price - wallet} more`; a.disabled = wallet < k.price; }
  updateTitleBest();
}
function henAction() {
  if (state !== "title") return;
  const k = SKINS.find(x => x.id === (browse || skinId));
  if (!owned.includes(k.id)) {
    if (wallet < k.price) return;
    owned.push(k.id);   // save the hen first, then charge, so a failure can never take coins without giving the hen
    try { localStorage.setItem("chickenHens", JSON.stringify(owned)); } catch (e) {}
    addCoins(-k.price);
    sfx.coin(5); const p = chick.position.clone(); p.y += 0.8; sparkle(p, 5); track(`hen/${k.id}`);
  }
  skinId = k.id; browse = null; freshHens = freshHens.filter(x => x !== k.id);
  try { localStorage.setItem("chickenSkin", skinId); } catch (e) {}
  setSkin(skinId); renderHens();
}
function nextUnlock() { return SKINS.filter(x => !owned.includes(x.id)).sort((a, b) => a.price - b.price)[0]; }
function updateTitleBest() {
  $("titleBest").innerHTML = (best ? `Best <b>${best}</b>` : "") + `<span style="margin-left:${best ? 18 : 0}px">${coinSvg(18)}<b>${wallet}</b></span>`;
}
$("henStrip").addEventListener("pointerup", e => {
  const el = e.target.closest(".hen"); if (!el || state !== "title") return;
  const id = el.dataset.id;
  if (owned.includes(id)) { browse = null; skinId = id; try { localStorage.setItem("chickenSkin", id); } catch (e) {} setSkin(id); }
  else { browse = id; setSkin(id); }
  renderHens();
});
for (const id of ["hens"]) { $(id).addEventListener("pointerdown", e => e.stopPropagation()); $(id).addEventListener("pointerup", e => e.stopPropagation()); }
$("henAct").addEventListener("pointerup", e => { e.stopPropagation(); henAction(); });
function toTitle() {
  if (state !== "over" || deadT < 0.9) return;
  daily = false; reset(); state = "title"; camera.position.set(0, 2.2, 3.5); camX = 0; updateDailyBtn();
  $("over").classList.add("hide"); $("hud").classList.add("hide"); $("title").classList.remove("hide"); $("missions").classList.remove("hide");
  renderHens();
}
const SONGS = [   // root (MIDI), chord shapes (semitones), arpeggio order, tempo, voice
  { root: 60, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], arp: [0, 1, 2, 1, 0, 2, 1, 2], bpm: 108, wave: "triangle", hat: true },
  { root: 57, prog: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], arp: [0, 2, 1, 2, 0, 1, 2, 1], bpm: 96, wave: "triangle", hat: true },
  { root: 62, prog: [[0, 4, 7, 11], [2, 6, 9, 14], [4, 7, 11, 14], [2, 6, 9, 13]], arp: [0, 2, 3, -1, 1, 3, -1, 2], bpm: 84, wave: "sine", hi: 12 },
  { root: 53, prog: [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [8, 12, 15, 19]], arp: [0, -1, 2, 1, -1, 3, 2, -1], bpm: 80, wave: "square", lp: 1400, hat: true },
];
let musicOn = true, mNext = 0, mStep = 0, mLevel = 0;
try { musicOn = localStorage.getItem("chickenMusic") !== "0"; } catch (e) {}
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function toggleMusic() {
  musicOn = !musicOn; try { localStorage.setItem("chickenMusic", musicOn ? "1" : "0"); } catch (e) {}
  $("musicBtn").classList.toggle("off", !musicOn);
}
function music(dt) {
  if (!actx || muted || paused) return;
  const want = musicOn && state === "play" ? 1 : 0;
  mLevel += (want - mLevel) * (1 - Math.exp(-dt * 3));
  if (mLevel < 0.02) { mNext = 0; return; }
  const song = SONGS[zoneIdx(P.row)], step = 60 / song.bpm / 2, now = actx.currentTime;
  if (mNext < now) mNext = now + 0.05;
  while (mNext < now + 0.5) {
    const d = mNext - now, ch = song.prog[Math.floor(mStep / 8) % song.prog.length], a = song.arp[mStep % 8], v = 0.022 * mLevel;
    if (a >= 0) tone(midi(song.root + 12 + (song.hi || 0) + ch[a % ch.length]), step * 0.9, { type: song.wave, vol: v, delay: d, lp: song.lp || 0, attack: 0.01 });
    if (mStep % 4 === 0) tone(midi(song.root - 12 + ch[0]), step * 3.6, { type: "sine", vol: v * 1.6, delay: d, attack: 0.02 });
    if (song.hat && mStep % 2 === 1) noise(0.04, { vol: v * 0.5, f: 8000, type: "highpass", delay: d });
    mNext += step; mStep++;
  }
}
function toggleCam() { camMode = (camMode + 1) % 2; try { localStorage.setItem("chickenCam", camMode); } catch (e) {} }
$("musicBtn").classList.toggle("off", !musicOn);
for (const [id, fn] of [["muteBtn", toggleMute], ["camBtn", toggleCam], ["startMsg", () => hop(0, 1)], ["retry", retry], ["toHens", toTitle], ["share", () => shareScore()], ["dailyBtn", startDaily], ["musicBtn", toggleMusic], ["resume", () => setPaused(false)]]) {
  const el = $(id);
  el.addEventListener("pointerdown", e => e.stopPropagation());
  el.addEventListener("pointerup", e => { e.stopPropagation(); fn(); });
}
let sx = 0, sy = 0, down = false, pid = null;
addEventListener("pointerdown", e => { if (down) return; down = true; pid = e.pointerId; sx = e.clientX; sy = e.clientY; });
addEventListener("pointercancel", e => { if (e.pointerId === pid) down = false; });
addEventListener("pointerup", e => {
  if (!down || e.pointerId !== pid) return; down = false;
  if (paused) return setPaused(false);
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (state === "over") return retry();
  if (Math.hypot(dx, dy) < 24) return hop(0, 1);
  if (Math.abs(dx) > Math.abs(dy)) hop(dx > 0 ? 1 : -1, 0); else hop(0, dy < 0 ? 1 : -1);
});
addEventListener("touchmove", e => { if (!e.target.closest("#henStrip")) e.preventDefault(); }, { passive: false });
