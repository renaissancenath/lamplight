// Procedural sound engine: every sound is synthesized with Web Audio. No audio files.
let ctx, master, musicIn, reverb, sfxVerb, outside, bufs = {};
const buses = {};
export const levels = { music: 0.5, crowd: 0.2, pages: 0.4, typing: 0.2, utensils: 0, rain: 0.5, thunder: 0.6, wind: 0.4, nature: 0.35 };
const WEATHER_KEYS = ['rain', 'thunder', 'wind', 'nature'];
let mode = 'lofi', room = 'library', sky = 'clear', timer = null;
let step = 0, nextNote = 0;
const next = { page: 0, type: 0, clink: 0, chat: 0, drop: 0, crackle: 0, gust: 0, nature: 0 };

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const curve = (v) => v * v;

export function unlock() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  build();
}
export const isOn = () => !!ctx;

function makeNoise(kind, secs = 4) {
  const len = ctx.sampleRate * secs;
  const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') d[i] = w;
    else if (kind === 'pink') {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    } else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else if (kind === 'crackle') d[i] = Math.random() < 0.0006 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.012;
  }
  return b;
}
function impulse(secs, decay) {
  const len = ctx.sampleRate * secs, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return b;
}

function build() {
  master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3;
  master.connect(comp).connect(ctx.destination);
  ['white', 'pink', 'brown', 'crackle'].forEach((k) => (bufs[k] = makeNoise(k)));

  reverb = ctx.createConvolver(); reverb.buffer = impulse(3.4, 2.6);
  const wet = ctx.createGain(); wet.gain.value = 0.4; reverb.connect(wet).connect(master);
  sfxVerb = ctx.createConvolver(); sfxVerb.buffer = impulse(1.2, 3);
  const sw = ctx.createGain(); sw.gain.value = 0.25; sfxVerb.connect(sw).connect(master);

  // weather sounds go through one filter: muffled indoors, open in the park
  outside = ctx.createBiquadFilter(); outside.type = 'lowpass'; outside.frequency.value = 1400;
  outside.connect(master);
  for (const k of Object.keys(levels)) {
    const g = ctx.createGain(); g.gain.value = 0; g.connect(WEATHER_KEYS.includes(k) ? outside : master); buses[k] = g;
  }
  // music: voices -> warm lowpass -> music bus (+ reverb send after the bus)
  musicIn = ctx.createGain();
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
  musicIn.connect(lp).connect(buses.music);
  const send = ctx.createGain(); send.gain.value = 0.55; buses.music.connect(send).connect(reverb);
  ['pages', 'utensils', 'typing'].forEach((k) => { const s = ctx.createGain(); s.gain.value = 0.5; buses[k].connect(s).connect(sfxVerb); });

  beds();
  applyLevels();
  const t = ctx.currentTime;
  Object.keys(next).forEach((k) => (next[k] = t + rand(0.5, 3)));
  nextNote = t + 0.2;
  timer = setInterval(tick, 25);
}

function loop(buf, out, rate = 1) {
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
  s.connect(out); s.start(0, Math.random() * buf.duration); return s;
}
let crowdMod, vinyl, windMod, windBand;
function beds() {
  // crowd bed: low murmur
  crowdMod = ctx.createGain(); crowdMod.gain.value = 0.6; crowdMod.connect(buses.crowd);
  const b1 = ctx.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 380; b1.Q.value = 0.7;
  const b2 = ctx.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 950; b2.Q.value = 1.4;
  const g2 = ctx.createGain(); g2.gain.value = 0.35;
  loop(bufs.brown, b1); b1.connect(crowdMod);
  loop(bufs.pink, b2); b2.connect(g2).connect(crowdMod);
  // rain bed
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 400;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
  const rg = ctx.createGain(); rg.gain.value = 0.55;
  loop(bufs.pink, hp); hp.connect(lp).connect(rg).connect(buses.rain);
  // wind: slow moving band of brown noise
  windBand = ctx.createBiquadFilter(); windBand.type = 'bandpass'; windBand.frequency.value = 450; windBand.Q.value = 0.6;
  windMod = ctx.createGain(); windMod.gain.value = 0.6;
  loop(bufs.brown, windBand); windBand.connect(windMod).connect(buses.wind);
  // vinyl crackle (lo-fi only)
  vinyl = ctx.createGain(); vinyl.gain.value = 0;
  const vh = ctx.createBiquadFilter(); vh.type = 'highpass'; vh.frequency.value = 900;
  loop(bufs.crackle, vh, 0.8); vh.connect(vinyl).connect(buses.music);
}

export function setLevel(k, v) { levels[k] = v; applyLevels(); }
export function setMode(m) { mode = m; step = 0; if (ctx) nextNote = ctx.currentTime + 0.1; applyLevels(); }
export function setRoom(r) { room = r; applyLevels(); }
export function setWeather(w) { sky = w; applyLevels(); }
const isOutdoor = () => room === 'park';
const isNight = () => room === 'library' || room === 'cafe';
export const getMode = () => mode;
function applyLevels() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const k of Object.keys(levels)) {
    let v = curve(levels[k]);
    if (k === 'music' && mode === 'off') v = 0;
    if (k === 'utensils' && room !== 'cafe') v = 0;
    if (k === 'rain') v *= sky === 'rain' ? 1 : sky === 'storm' ? 1.5 : 0;
    if (k === 'wind') v *= sky === 'snow' ? 1 : sky === 'storm' ? 0.7 : 0;
    if (k === 'nature') v *= sky === 'clear' ? 1 : 0;
    if (k === 'crowd' && isOutdoor()) v *= 0.5;
    buses[k].gain.setTargetAtTime(v * (k === 'crowd' ? 1.4 : 1), t, 0.4);
  }
  outside.frequency.setTargetAtTime(isOutdoor() ? 15000 : 1400, t, 0.2);
  vinyl.gain.setTargetAtTime(mode === 'lofi' ? 0.5 : 0, t, 0.3);
}
export function suspend() { if (ctx) ctx.suspend(); }
export function resume() { if (ctx) ctx.resume(); }

// ---------- tiny building blocks ----------
function env(g, t, a, peak, d, sustain = 0.0001) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
}
function noiseHit(t, out, { buf = 'white', type = 'bandpass', f = 2000, q = 1, peak = 0.3, a = 0.005, d = 0.05, pan = 0, f2 }) {
  const s = ctx.createBufferSource(); s.buffer = bufs[buf];
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const g = ctx.createGain(); env(g, t, a, peak, d);
  const p = ctx.createStereoPanner(); p.pan.value = pan;
  s.connect(fl).connect(g).connect(p).connect(out);
  s.start(t, Math.random() * 3, a + d + 0.05);
}
function tone(t, out, f, type, peak, a, d, pan = 0) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = f;
  const g = ctx.createGain(); env(g, t, a, peak, d);
  if (pan) { const p = ctx.createStereoPanner(); p.pan.value = pan; o.connect(g).connect(p).connect(out); }
  else o.connect(g).connect(out);
  o.start(t); o.stop(t + a + d + 0.05);
}

// ---------- instruments ----------
function ep(t, m, dur, vel) { // soft electric piano
  const f = mtof(m), g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vel, t + 0.012);
  g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.45);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.7);
  const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
  const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2.002;
  const g2 = ctx.createGain(); g2.gain.value = 0.07;
  o1.connect(g); o2.connect(g2).connect(g); g.connect(musicIn);
  o1.start(t); o2.start(t); o1.stop(t + dur + 0.8); o2.stop(t + dur + 0.8);
}
function piano(t, m, vel) {
  const f = mtof(m), k = Math.max(0.35, 1 - (m - 48) / 60);
  [[1, 1, 3.2], [2, 0.42, 1.8], [3, 0.16, 1], [4.01, 0.08, 0.5]].forEach(([h, a, d]) => {
    tone(t, musicIn, f * h, 'sine', vel * a, 0.006, d * k);
  });
}
function pad(t, notes, dur) {
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 760; lp.Q.value = 0.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 2.6);
  g.gain.setValueAtTime(0.05, t + dur - 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 3);
  lp.connect(g).connect(musicIn);
  notes.forEach((m) => [-7, 7].forEach((cents) => {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = cents;
    const og = ctx.createGain(); og.gain.value = 0.18; o.connect(og).connect(lp);
    o.start(t); o.stop(t + dur + 3.2);
  }));
}
function bell(t, m, vel = 0.05) { tone(t, musicIn, mtof(m), 'sine', vel, 0.01, 4); tone(t, musicIn, mtof(m) * 2.4, 'sine', vel * 0.3, 0.01, 2); }
function kick(t, v) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  env(g, t, 0.004, v, 0.34); o.connect(g).connect(musicIn); o.start(t); o.stop(t + 0.4);
}
const snare = (t, v) => { noiseHit(t, musicIn, { f: 1900, q: 0.8, peak: v, d: 0.17 }); tone(t, musicIn, 190, 'triangle', v * 0.4, 0.002, 0.08); };
const hat = (t, v) => noiseHit(t, musicIn, { type: 'highpass', f: 7500, peak: v, d: 0.04 });

// ---------- music ----------
const LOFI = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]];
const LOFI_MEL = [72, 74, 76, 79, 81, 84];
const PIANO = [[50, 57, 62, 66, 69], [47, 54, 59, 62, 66], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64]];
const PIANO_MEL = [66, 69, 71, 74, 76, 78, 81, 83];
const AMB = [[48, 55, 60, 64, 67], [45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 62]];
const AMB_BELL = [72, 76, 79, 83, 84, 88];
const BPM = { lofi: 74, piano: 64, ambient: 30 };

function playStep(st, t, s16) {
  const pos = st % 16, bar = Math.floor(st / 16) % 4;
  if (mode === 'lofi') {
    const c = LOFI[bar];
    if (pos === 0) { c.forEach((m) => ep(t + rand(0, 0.02), m, s16 * 7, 0.07)); ep(t, c[0] - 24, s16 * 6, 0.16); }
    if (pos === 7 && Math.random() < 0.7) c.slice(1).forEach((m) => ep(t, m + 12, s16 * 3, 0.035));
    if (pos === 10) ep(t, c[0] - 24 + (Math.random() < 0.5 ? 7 : 0), s16 * 4, 0.13);
    if (pos === 0 || pos === 10 || (pos === 3 && Math.random() < 0.25)) kick(t, 0.5);
    if (pos === 4 || pos === 12) snare(t, 0.12);
    if (pos % 2 === 0) hat(t, pos % 4 === 0 ? 0.045 : 0.025);
    if (pos % 2 === 0 && Math.random() < 0.13) ep(t, pick(LOFI_MEL), s16 * 3, 0.05);
  } else if (mode === 'piano') {
    const c = PIANO[bar];
    if (pos === 0) { piano(t, c[0] - 12, 0.16); piano(t + 0.03, c[1], 0.09); piano(t + 0.06, c[2], 0.08); }
    if (pos === 8 && Math.random() < 0.6) piano(t, c[3], 0.07);
    if (pos % 2 === 0 && pos !== 0 && Math.random() < 0.38) piano(t, pick(Math.random() < 0.5 ? PIANO_MEL : c.slice(2).map((m) => m + 12)), rand(0.04, 0.1));
  } else if (mode === 'ambient') {
    if (pos === 0) pad(t, AMB[bar], s16 * 16);
    if (Math.random() < 0.07) bell(t, pick(AMB_BELL), rand(0.02, 0.05));
  }
}

// ---------- room sounds ----------
function pageTurn(t) {
  const pan = rand(-0.8, 0.8);
  noiseHit(t, buses.pages, { buf: 'pink', f: 2800, f2: 900, q: 0.9, peak: 0.55, a: 0.04, d: 0.28, pan });
  if (Math.random() < 0.6) noiseHit(t + rand(0.15, 0.3), buses.pages, { buf: 'pink', f: 3400, f2: 1600, q: 1, peak: 0.25, a: 0.02, d: 0.12, pan });
}
function typingBurst(t) {
  const n = Math.floor(rand(6, 30)), pan = rand(-0.7, 0.7);
  let tt = t;
  for (let i = 0; i < n; i++) {
    const space = Math.random() < 0.15;
    noiseHit(tt, buses.typing, { f: space ? 900 : rand(2200, 3800), q: space ? 1.5 : 3, peak: rand(0.15, 0.32), d: space ? 0.06 : 0.025, pan });
    tone(tt, buses.typing, space ? 120 : 190, 'sine', 0.05, 0.002, 0.03, pan);
    tt += rand(0.07, 0.18);
  }
  return tt;
}
function clink(t, base, v, pan) {
  [[1, 1, 0.55], [2.76, 0.5, 0.35], [5.4, 0.25, 0.2], [8.9, 0.1, 0.12]].forEach(([r, a, d]) => tone(t, buses.utensils, base * r, 'sine', v * a, 0.002, d, pan));
}
function utensil(t) {
  const pan = rand(-0.9, 0.9), r = Math.random();
  if (r < 0.4) clink(t, rand(1800, 3000), 0.06, pan);
  else if (r < 0.65) for (let i = 0; i < Math.floor(rand(4, 8)); i++) clink(t + i * rand(0.1, 0.14), rand(3000, 3400), 0.025, pan);
  else if (r < 0.88) { clink(t, rand(900, 1300), 0.07, pan); noiseHit(t, buses.utensils, { f: 1500, q: 1, peak: 0.12, d: 0.04, pan }); }
  else noiseHit(t, buses.utensils, { type: 'highpass', f: 3500, peak: 0.08, a: 0.8, d: 2.2, pan }); // steam wand
}
function chatter(t) {
  const s = ctx.createBufferSource(); s.buffer = bufs.pink;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rand(260, 900); f.Q.value = 4;
  f.frequency.linearRampToValueAtTime(f.frequency.value * rand(0.8, 1.25), t + 0.4);
  const g = ctx.createGain(), dur = rand(0.25, 0.9);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.08);
  g.gain.setValueAtTime(0.3, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.2);
  const p = ctx.createStereoPanner(); p.pan.value = rand(-0.9, 0.9);
  s.connect(f).connect(g).connect(p).connect(buses.crowd);
  s.start(t, Math.random() * 3, dur + 0.3);
}
const droplet = (t) => noiseHit(t, buses.rain, { f: rand(2500, 6000), q: 6, peak: rand(0.05, 0.18), d: 0.012, pan: rand(-1, 1) });

// called by the scene when lightning flashes; sound arrives a bit later
export function thunder() {
  if (!ctx || levels.thunder <= 0) return;
  const near = Math.random() < 0.35;
  const t = ctx.currentTime + (near ? rand(0.1, 0.5) : rand(0.8, 2.6));
  const s = ctx.createBufferSource(); s.buffer = bufs.brown;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.setValueAtTime(near ? 900 : 420, t); lp.frequency.exponentialRampToValueAtTime(90, t + 4);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(near ? 1.6 : 0.9, t + 0.08);
  let k = t + 0.3;
  while (k < t + 3.5) { g.gain.setTargetAtTime(rand(0.25, 1) * (near ? 1.3 : 0.8), k, 0.15); k += rand(0.2, 0.6); }
  g.gain.setTargetAtTime(0.0001, t + 3.6, 0.6);
  s.connect(lp).connect(g).connect(buses.thunder);
  s.start(t, Math.random() * 2, 6);
  if (near) noiseHit(t, buses.thunder, { type: 'highpass', f: 1200, peak: 0.6, a: 0.003, d: 0.25 });
}
function bird(t) {
  const pan = rand(-0.8, 0.8), base = rand(2600, 3800), n = Math.floor(rand(2, 5));
  for (let i = 0; i < n; i++) {
    const tt = t + i * rand(0.09, 0.16);
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(base, tt); o.frequency.exponentialRampToValueAtTime(base * rand(1.2, 1.5), tt + 0.06);
    const g = ctx.createGain(); env(g, tt, 0.01, 0.06, 0.07);
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    o.connect(g).connect(p).connect(buses.nature); o.start(tt); o.stop(tt + 0.1);
  }
}
function crickets(t) {
  const pan = rand(-0.9, 0.9), f = rand(4200, 4800);
  for (let i = 0; i < 3; i++) tone(t + i * 0.05, buses.nature, f, 'sine', 0.035, 0.005, 0.03, pan);
}

export function chime() {
  if (!ctx) return;
  const t = ctx.currentTime + 0.05;
  [76, 81, 88].forEach((m, i) => { tone(t + i * 0.18, master, mtof(m), 'sine', 0.12, 0.01, 2.2); tone(t + i * 0.18, master, mtof(m) * 3, 'sine', 0.02, 0.01, 0.8); });
}

function tick() {
  const now = ctx.currentTime, ahead = now + 0.2;
  // music
  if (mode !== 'off') {
    const s16 = 60 / BPM[mode] / 4;
    if (nextNote < now) nextNote = now + 0.05;
    while (nextNote < ahead) {
      playStep(step, nextNote, s16);
      const swing = mode === 'lofi' ? (step % 2 === 0 ? 1.16 : 0.84) : 1;
      nextNote += s16 * swing; step++;
    }
  }
  const busy = { library: 0.6, school: 1, cafe: 1.7 }[room] || 1;
  if (next.page < ahead) { if (levels.pages > 0) pageTurn(next.page); next.page += rand(3, 11); }
  if (next.type < ahead) { const end = levels.typing > 0 ? typingBurst(next.type) : next.type; next.type = end + rand(1.5, 7); }
  if (next.clink < ahead) { if (levels.utensils > 0 && room === 'cafe') utensil(next.clink); next.clink += rand(1.2, 5); }
  if (next.chat < ahead) { if (levels.crowd > 0) chatter(next.chat); next.chat += rand(0.15, 0.7) / busy; }
  if (next.drop < ahead) { if (levels.rain > 0 && (sky === 'rain' || sky === 'storm')) droplet(next.drop); next.drop += sky === 'storm' ? rand(0.01, 0.05) : rand(0.02, 0.1); }
  if (next.crackle < ahead) { crowdMod.gain.setTargetAtTime(rand(0.4, 0.85), now, 0.6); next.crackle += 0.7; }
  if (next.gust < ahead) { windMod.gain.setTargetAtTime(rand(0.25, 1), now, 1.2); windBand.frequency.setTargetAtTime(rand(280, 750), now, 1.5); next.gust += rand(1.5, 4); }
  if (next.nature < ahead) {
    if (levels.nature > 0 && sky === 'clear') isNight() ? crickets(next.nature) : bird(next.nature);
    next.nature += isNight() ? rand(0.6, 1.4) : rand(1.5, 6);
  }
  // keep timers from drifting far behind if the tab was asleep
  for (const k of Object.keys(next)) if (next[k] < now - 1) next[k] = now + rand(0.2, 2);
}
