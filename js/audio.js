// Chicken Cross: synthesised sound effects (Web Audio).
// The game's scripts load in order and share one global scope (see index.html).
"use strict";
// ================= audio (all synthesised: no sound files to download) =================
let actx = null, muted = false, master = null, noiseBuf = null, bed = null, rumble = null;
function ac() {
  if (!actx) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = actx.createDynamicsCompressor(); comp.connect(actx.destination);
    master = actx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(comp);
    noiseBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
    const d = noiseBuf.getChannelData(0); let b0 = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.97 * b0 + 0.03 * w; d[i] = w * 0.5 + b0 * 3; }  // white + a little brown
    const loop = (f, q) => {                                     // continuous filtered noise with its own gain
      const src = actx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const lp = actx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = f; lp.Q.value = q;
      const g = actx.createGain(); g.gain.value = 0; src.connect(lp); lp.connect(g); g.connect(master); src.start();
      return g;
    };
    bed = loop(650, 0.4);       // distant traffic
    rumble = loop(140, 0.8);    // passing train
  }
  if (actx.state === "suspended") actx.resume();
  return actx;
}
function outNode(pan, lp) {
  const g = actx.createGain(); let head = g, tail = g;
  if (lp) { const f = actx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; tail.connect(f); tail = f; }
  if (actx.createStereoPanner && pan) { const pn = actx.createStereoPanner(); pn.pan.value = clamp(pan, -1, 1); tail.connect(pn); tail = pn; }
  tail.connect(master); return head;
}
function env(g, t, vol, attack, hold, d) {
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), t + attack);
  g.gain.setValueAtTime(Math.max(vol, 0.0002), t + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + d);
}
function tone(f, d, { type = "sine", vol = 0.08, slide = 0, pan = 0, attack = 0.004, hold = 0, lp = 0, delay = 0 } = {}) {
  if (muted) return;
  try {
    ac(); const t = actx.currentTime + delay, o = actx.createOscillator(), g = outNode(pan, lp);
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + attack + hold + d);
    env(g, t, vol, attack, hold, d); o.connect(g); o.start(t); o.stop(t + attack + hold + d + 0.05);
  } catch (e) {}
}
function noise(d, { vol = 0.1, f = 1000, f2 = 0, q = 1, type = "bandpass", pan = 0, attack = 0.005, delay = 0 } = {}) {
  if (muted) return;
  try {
    ac(); const t = actx.currentTime + delay, src = actx.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const flt = actx.createBiquadFilter(); flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + attack + d);
    const g = outNode(pan); env(g, t, vol, attack, 0, d);
    src.connect(flt); flt.connect(g); src.start(t, Math.random()); src.stop(t + attack + d + 0.05);
  } catch (e) {}
}
const beep = (f, d, type = "square", vol = 0.05, slide = 0) => tone(f, d, { type, vol, slide });
const sfx = {
  hop(n, dr) { const f = (dr < 0 ? 300 : 420) * Math.pow(2, Math.min(n, 12) / 12);
    tone(f, 0.08, { type: "triangle", vol: 0.09, slide: f * 0.6 }); tone(f * 2, 0.04, { vol: 0.025 }); },
  land(surface) { noise(0.05, { vol: surface === "log" ? 0.08 : 0.06, f: surface === "log" ? 380 : surface === "rail" ? 2600 : 1400, q: 0.9 }); },
  bump() { tone(140, 0.07, { type: "square", vol: 0.04, lp: 900 }); },
  cluck() { tone(720, 0.05, { type: "square", vol: 0.035, slide: -260, lp: 2200 }); tone(620, 0.06, { type: "square", vol: 0.03, slide: -240, lp: 2200, delay: 0.09 }); },
  whoosh(pan, vol) { noise(0.32, { vol: 0.16 * vol, f: 500, f2: 1800, q: 0.6, pan, attack: 0.14 }); },
  honk(pan, vol, truck) { for (const f of truck ? [196, 247] : [370, 466]) tone(f, 0.12, { type: "square", vol: 0.03 * vol, pan, attack: 0.01, hold: 0.22, lp: truck ? 1100 : 1800 }); },
  nearMiss() { noise(0.4, { vol: 0.2, f: 2800, f2: 500, q: 0.5, attack: 0.03 }); tone(988, 0.14, { vol: 0.05, delay: 0.05 }); tone(1319, 0.2, { vol: 0.045, delay: 0.12 }); },
  bell(pan) { tone(1280, 0.3, { vol: 0.045, pan }); tone(1920, 0.18, { vol: 0.015, pan }); },
  trainHorn(vol, pan) { for (const f of [277, 349, 415]) tone(f, 0.5, { type: "sawtooth", vol: 0.035 * vol, pan, attack: 0.08, hold: 0.9, lp: 1500 }); },
  coin(v) { const notes = v > 1 ? [1047, 1319, 1568, 2093] : [1319, 1976];
    notes.forEach((f, i) => tone(f, 0.16, { type: "triangle", vol: 0.07, delay: i * 0.06 })); },
  squash() { tone(120, 0.3, { vol: 0.3, slide: -80 }); noise(0.2, { vol: 0.25, f: 450, q: 0.6 }); },
  splash(big) { noise(big ? 0.8 : 0.22, { vol: big ? 0.35 : 0.07, f: 2200, f2: 260, q: 0.5, type: "lowpass" }); },
  crow(vol = 1) {   // cock-a-doodle-doo
    let d = 0;
    for (const [f, len, sl] of [[520, 0.11, 140], [660, 0.09, 30], [610, 0.11, 50], [780, 0.55, -300]]) {
      tone(f, len, { type: "sawtooth", vol: 0.045 * vol, slide: sl, lp: 2300, attack: 0.02, delay: d });
      tone(f * 1.5, len, { type: "triangle", vol: 0.018 * vol, slide: sl * 1.5, attack: 0.02, delay: d }); d += len + 0.035;
    } },
  squawk() { tone(560, 0.14, { type: "sawtooth", vol: 0.045, slide: -200, lp: 2000 }); tone(470, 0.2, { type: "sawtooth", vol: 0.04, slide: -230, lp: 2000, delay: 0.12 }); },
  squeak() { tone(1500, 0.08, { type: "triangle", vol: 0.05, slide: 500 }); tone(1750, 0.12, { type: "triangle", vol: 0.04, slide: -350, delay: 0.1 }); },
  voice() { const v = CHARS[curChar] && CHARS[curChar].voice; (v ? sfx[v] : sfx.cluck)(); },
  thump() { noise(0.09, { vol: 0.13, f: 240, q: 0.7, type: "lowpass" }); tone(92, 0.09, { vol: 0.09, slide: -30 }); },
  power() { [660, 880, 1175, 1568].forEach((f, i) => tone(f, 0.14, { type: "square", vol: 0.035, lp: 3000, delay: i * 0.05 })); },
  shieldHit() { tone(300, 0.4, { type: "triangle", vol: 0.08, slide: 600 }); noise(0.3, { vol: 0.12, f: 3000, f2: 800, q: 0.6 }); },
  siren(vol, pan) { tone(700, 0.28, { type: "triangle", vol: 0.04 * vol, slide: 260, pan, lp: 2500 }); tone(960, 0.28, { type: "triangle", vol: 0.04 * vol, slide: -260, pan, lp: 2500, delay: 0.3 }); },
  quack(pan) { tone(330, 0.09, { type: "sawtooth", vol: 0.03, slide: -90, lp: 1300, pan }); tone(310, 0.1, { type: "sawtooth", vol: 0.025, slide: -90, lp: 1300, pan, delay: 0.14 }); },
  screech() { tone(1900, 0.55, { type: "sawtooth", vol: 0.05, slide: -1000, lp: 3200 }); tone(2400, 0.4, { type: "sawtooth", vol: 0.025, slide: -1200, lp: 3200, delay: 0.08 }); },
};
function setBed(target, train) {
  if (!actx || !bed) return;
  const t = actx.currentTime;
  bed.gain.setTargetAtTime(muted ? 0 : target, t, 0.3);
  rumble.gain.setTargetAtTime(muted ? 0 : train, t, 0.15);
}
