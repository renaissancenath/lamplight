import { P, SKINS, HAIR_COLORS, CLOTH, HAIR, OUTFIT, randomAvatar, paintBust } from './pixel.js';
import { ROOM_KEYS, ROOM_INFO } from './rooms.js';
import { createScene, drawThumb } from './scene.js';
import { liveWeather, nextChangeIn } from './weather.js';
import * as audio from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, fallback) { try { const v = localStorage.getItem('ll.' + k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem('ll.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

function deviceId() {
  let id = store.get('device');
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID()
      : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => ((Math.random() * 16) | (c === 'x' ? 0 : 8)).toString(16));
    store.set('device', id);
  }
  return id;
}

const state = {
  user: null,
  stats: null,
  draft: store.get('draft') || randomAvatar(),
  room: null,
  scene: null,
  sid: null,
  seat: null,
  occ: new Map(),
  presence: { online: 0, rooms: {} },
};

const socket = io({ transports: ['websocket', 'polling'] });
const emit = (ev, data) => new Promise((res) => socket.emit(ev, data, res));

/* ============================== lobby ============================== */

function renderPreview() {
  paintBust($('#preview'), state.draft);
  store.set('draft', state.draft);
}

function renderOptions() {
  const rows = [
    ['Skin', 'skin', SKINS.map((c) => P[c[0]]), 'swatch'],
    ['Hair', 'hair', HAIR, 'chip'],
    ['Hair colour', 'hairColor', HAIR_COLORS.map((c) => P[c[0]]), 'swatch'],
    ['Outfit', 'outfit', OUTFIT, 'chip'],
    ['Colour', 'outfitColor', CLOTH.map((c) => P[c[0]]), 'swatch'],
  ];
  let html = rows.map(([label, key, list, kind]) => `
    <div class="opt-row"><span>${label}</span><div class="choices">
      ${list.map((v, i) => kind === 'swatch'
        ? `<button class="swatch ${state.draft[key] === i ? 'on' : ''}" style="--c:${v}" data-k="${key}" data-v="${i}" aria-label="${label} ${i + 1}"></button>`
        : `<button class="chip ${state.draft[key] === i ? 'on' : ''}" data-k="${key}" data-v="${i}">${v}</button>`).join('')}
    </div></div>`).join('');
  html += `<div class="opt-row"><span>Extras</span><div class="choices">
      <button class="chip ${state.draft.glasses ? 'on' : ''}" data-k="glasses">Glasses</button>
      <button class="chip" data-k="shuffle">Shuffle</button></div></div>`;
  $('#opts').innerHTML = html;
}

$('#opts').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const k = b.dataset.k;
  if (k === 'glasses') state.draft.glasses = !state.draft.glasses;
  else if (k === 'shuffle') state.draft = randomAvatar();
  else state.draft[k] = Number(b.dataset.v);
  renderOptions();
  renderPreview();
});

function renderRoomCards() {
  $('#roomCards').innerHTML = ROOM_KEYS.map((key) => `
    <button class="room-card" data-room="${key}">
      <canvas class="thumb" data-thumb="${key}"></canvas>
      <div class="meta">
        <div class="row"><h2>${ROOM_INFO[key].title}</h2><span class="count"><i class="pulse"></i><b data-count="${key}">0</b></span></div>
        <p>${ROOM_INFO[key].blurb}</p>
        <p class="wx" data-wx="${key}"></p>
      </div>
    </button>`).join('');
  $$('[data-thumb]').forEach((c) => drawThumb(c, c.dataset.thumb));
  updateLobbyWeather();
}
function updateLobbyWeather() {
  for (const key of ROOM_KEYS) {
    const el = $(`[data-wx="${key}"]`);
    if (el) el.textContent = 'Outside: ' + liveWeather(key);
  }
}

$('#roomCards').addEventListener('click', (e) => {
  const card = e.target.closest('.room-card');
  if (card) join(card.dataset.room);
});

function showGreeting(html) {
  const g = $('#greet');
  g.innerHTML = html;
  g.classList.toggle('hidden', !html);
}
function welcomeBack() {
  const s = state.stats;
  const streak = s && s.streak ? ` · ${s.streak} day streak` : '';
  showGreeting(`<span class="grow">Welcome back, <b>${esc(state.user.name)}</b>${streak}</span>`);
}
function applyUser(res) {
  state.user = res.user;
  state.stats = res.stats;
  state.draft = { ...res.user.avatar };
  $('#nameInput').value = res.user.name;
  renderOptions();
  renderPreview();
  renderMeChip();
  renderStats();
}

async function hello() {
  const res = await emit('hello', { deviceId: deviceId(), tz: -new Date().getTimezoneOffset() });
  if (res.user) {
    applyUser(res);
    welcomeBack();
  } else if (res.offer && !state.user) {
    // same network as someone we know, so ask instead of assuming
    showGreeting(`<span class="grow">Is this you, <b>${esc(res.offer.name)}</b>?</span>
      <button class="chip on" id="claimYes">Yes</button><button class="chip" id="claimNo">No</button>`);
    $('#claimYes').onclick = async () => {
      const r = await emit('claim');
      if (r.user) { applyUser(r); welcomeBack(); } else showGreeting('');
    };
    $('#claimNo').onclick = () => showGreeting('');
  }
  // reconnected while sitting somewhere
  if (state.user && state.room) {
    await enterRoomSocket(state.room);
    if (state.seat !== null) takeSeat(state.seat, true);
  }
}
socket.on('connect', hello);

socket.on('presence', (p) => {
  state.presence = p;
  $('#onlineCount').textContent = p.online;
  $('#onlineCount2').textContent = p.online;
  for (const [room, n] of Object.entries(p.rooms)) {
    const el = $(`[data-count="${room}"]`);
    if (el) el.textContent = n;
  }
  if (state.room) $('#hereCount').textContent = p.rooms[state.room] || 0;
});

socket.on('stats', (s) => {
  const before = state.stats ? state.stats.streak : 0;
  state.stats = s;
  renderMeChip();
  renderStats();
  if (s.streak > before && state.room) toast(`Streak: ${s.streak} day${s.streak > 1 ? 's' : ''}!`);
});

/* ============================== room ============================== */

async function join(room) {
  audio.unlock(); // must happen inside the click
  const name = $('#nameInput').value.trim();
  if (name.length < 2) {
    $('#lobbyError').textContent = 'Type your name first.';
    $('#nameInput').focus();
    return;
  }
  $('#lobbyError').textContent = '';
  const res = await emit('profile', { name, avatar: state.draft });
  if (res.error) { $('#lobbyError').textContent = res.error; return; }
  applyUser(res);
  welcomeBack();

  state.room = room;
  state.seat = null;
  $('#lobby').classList.add('hidden');
  $('#room').classList.remove('hidden');
  $('#standBtn').classList.add('hidden');
  $('#roomTitle').textContent = ROOM_INFO[room].title;

  state.scene = createScene({
    screen: $('#screen'), canvas: $('#scene'), tagLayer: $('#tags'), roomKey: room,
    onSeat: (i) => takeSeat(i),
    onLightning: () => audio.thunder(),
  });

  audio.resume();
  loadSound(room);
  applyWeather();
  await enterRoomSocket(room);
  toast('Click an empty seat to sit down');
}

async function enterRoomSocket(room) {
  const res = await emit('room:enter', { room });
  if (res.error || !state.scene) return;
  state.sid = res.sid;
  state.scene.clearOccupants();
  state.occ.clear();
  for (const o of res.occupants) { state.occ.set(o.seat, o); state.scene.setOccupant(o.seat, o, o.sid === state.sid); }
  $('#hereCount').textContent = state.presence.rooms[room] || 0;
}

socket.on('seat', (o) => {
  if (!state.scene) return;
  // same person changing seats: clear the old one
  for (const [i, other] of state.occ) {
    if (!o.empty && other.sid === o.sid && i !== o.seat) { state.occ.delete(i); state.scene.setOccupant(i, null); }
  }
  if (o.empty) { state.occ.delete(o.seat); state.scene.setOccupant(o.seat, null); }
  else { state.occ.set(o.seat, o); state.scene.setOccupant(o.seat, o, o.sid === state.sid); }
});

async function takeSeat(i, quiet = false) {
  const res = await emit('seat:take', { seat: i });
  if (res.error) { if (!quiet) toast(res.error); return; }
  const first = state.seat === null;
  state.seat = i;
  $('#standBtn').classList.remove('hidden');
  socket.emit('status', timerStatus());
  if (first && !quiet) toast('Seated. Time here counts for your streak');
}

$('#standBtn').onclick = () => {
  socket.emit('seat:leave');
  state.seat = null;
  $('#standBtn').classList.add('hidden');
};

$('#backBtn').onclick = () => {
  socket.emit('room:leave');
  if (state.scene) state.scene.destroy();
  state.scene = null; state.room = null; state.seat = null; state.occ.clear();
  audio.suspend();
  closePanel();
  $('#room').classList.add('hidden');
  $('#lobby').classList.remove('hidden');
  updateLobbyWeather();
};

function renderMeChip() {
  if (!state.user) return;
  const s = state.stats || { streak: 0 };
  $('#meChip').innerHTML = `<canvas class="face"></canvas><span class="name">${esc(state.user.name)}</span>
    <span class="flame" title="Day streak">${flameIcon()}${s.streak}</span>`;
  paintBust($('#meChip .face'), state.user.avatar);
}
// 7x8 pixel flame, drawn with rects so it matches the rest
const flameIcon = () => `<svg viewBox="0 0 7 8" shape-rendering="crispEdges"><path fill="${P.r2}" d="M3 0h1v1h1v1h1v1h1v4H6v1H1V7H0V3h1V2h1V1h1z"/><path fill="${P.y2}" d="M3 4h1v1h1v2H2V5h1z"/></svg>`;

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ============================== panel ============================== */

let openPanel = null;
$('#dock').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-panel]');
  if (!b) return;
  if (openPanel === b.dataset.panel) return closePanel();
  openPanel = b.dataset.panel;
  $$('#dock button[data-panel]').forEach((x) => x.classList.toggle('on', x === b));
  $$('#panel section').forEach((s) => s.classList.toggle('on', s.dataset.section === openPanel));
  $('#panel').classList.add('open');
  if (openPanel === 'calendar') socket.emit('stats', null, (s) => { if (s) { state.stats = s; renderStats(); } });
  renderTimer();
});
$('#panelClose').onclick = closePanel;
function closePanel() {
  openPanel = null;
  $('#panel').classList.remove('open');
  $$('#dock button').forEach((x) => x.classList.remove('on'));
  renderTimer();
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

/* ------------------------------ timer ------------------------------ */

const PRESETS = [[25, 5, 15], [50, 10, 20], [90, 20, 30]];
const T = { mode: 'focus', preset: store.get('preset', 0), running: false, endAt: 0, left: 0 };
const durations = () => { const [f, s, l] = PRESETS[T.preset]; return { focus: f * 60, short: s * 60, long: l * 60 }; };
const todayKey = () => new Date().toLocaleDateString('en-CA');
const sessionsToday = () => (store.get('sessions', {})[todayKey()] || 0);
T.left = durations().focus;

const timerStatus = () => (!T.running ? 'idle' : T.mode === 'focus' ? 'focus' : 'break');

function setMode(m) {
  T.mode = m;
  T.running = false;
  T.left = durations()[m];
  socket.emit('status', 'idle');
  renderTimer();
}

function renderTimer() {
  const total = durations()[T.mode];
  const mm = String(Math.floor(T.left / 60)).padStart(2, '0');
  const ss = String(Math.floor(T.left % 60)).padStart(2, '0');
  $('#timeLeft').textContent = `${mm}:${ss}`;
  // chunky progress bar: 20 blocks
  const filled = Math.round((1 - T.left / total) * 20);
  $('#timerBar').innerHTML = Array.from({ length: 20 }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('');
  $('#timerBar').classList.toggle('break', T.mode !== 'focus');
  $('#timerStart').textContent = T.running ? 'Pause' : (T.left < total ? 'Resume' : 'Start');
  $('#timerLabel').textContent = T.running ? (T.mode === 'focus' ? 'heads down' : 'stretch, drink water') : 'ready when you are';
  $$('#timerModes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === T.mode));
  $('#presets').innerHTML = PRESETS.map(([f, s], i) => `<button class="chip ${i === T.preset ? 'on' : ''}" data-p="${i}">${f}/${s}</button>`).join('');
  const n = sessionsToday();
  $('#sessionDots').innerHTML = Array.from({ length: Math.max(4, n) }, (_, i) => `<i class="${i < n ? 'done' : ''}"></i>`).join('');

  const mini = $('#miniTimer');
  mini.classList.toggle('hidden', !T.running || openPanel === 'timer');
  mini.innerHTML = `${T.mode === 'focus' ? 'Focus' : 'Break'} <b>${mm}:${ss}</b>`;
  document.title = T.running ? `${mm}:${ss} · lamplight` : 'lamplight · study together';
}

$('#timerStart').onclick = () => {
  if (T.running) { T.running = false; T.left = Math.max(0, (T.endAt - Date.now()) / 1000); }
  else { audio.unlock(); T.running = true; T.endAt = Date.now() + T.left * 1000; }
  socket.emit('status', timerStatus());
  renderTimer();
};
$('#timerReset').onclick = () => setMode(T.mode);
$('#timerSkip').onclick = () => finish(true);
$('#timerModes').onclick = (e) => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); };
$('#presets').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  T.preset = Number(b.dataset.p);
  store.set('preset', T.preset);
  setMode(T.mode);
};
$('#miniTimer').onclick = () => $('#dock button[data-panel="timer"]').click();

function finish(skipped) {
  const wasFocus = T.mode === 'focus';
  if (!skipped) audio.chime();
  if (wasFocus && !skipped) {
    const all = store.get('sessions', {});
    all[todayKey()] = (all[todayKey()] || 0) + 1;
    store.set('sessions', all);
    toast('Session done. Take a real break');
  }
  const n = sessionsToday();
  setMode(wasFocus ? (n > 0 && n % 4 === 0 ? 'long' : 'short') : 'focus');
}

setInterval(() => {
  if (!T.running) return;
  T.left = Math.max(0, (T.endAt - Date.now()) / 1000);
  if (T.left <= 0) finish(false);
  renderTimer();
}, 250);

/* ------------------------------ weather ------------------------------ */

const weatherChoice = () => store.get('weather.' + state.room, 'live');
const currentWeather = () => (weatherChoice() === 'live' ? liveWeather(state.room) : weatherChoice());

function applyWeather() {
  if (!state.scene) return;
  const w = currentWeather();
  state.scene.setWeather(w);
  audio.setWeather(w);
  renderSounds();
}
// live weather can change while you sit there
setInterval(() => { if (state.room && weatherChoice() === 'live' && state.scene && state.scene.weather !== currentWeather()) applyWeather(); }, 15000);
setInterval(updateLobbyWeather, 60000);

/* ------------------------------ sounds ------------------------------ */

const ICONS = { // tiny pixel icons, 8x8, crispEdges
  music: 'M2 1h5v5H6V3H3v4H0V5h2z',
  crowd: 'M1 1h2v2H1zM5 1h2v2H5zM0 4h4v3H0zM4 4h4v3H4z',
  pages: 'M0 1h3v1h1v5H3V6H0zM5 1h3v5H5v1H4V2h1z',
  typing: 'M0 2h8v5H0zM1 3h1v1H1zM3 3h1v1H3zM5 3h1v1H5zM2 5h4v1H2z',
  utensils: 'M1 0h1v3h1V0h1v4H3v4H2V4H1zM6 0h1v8H6V5H5V1h1z',
  rain: 'M2 1h4v1h1v2H1V2h1zM1 5h1v1H1zM4 5h1v1H4zM2 7h1v1H2zM5 7h1v1H5z',
  thunder: 'M3 0h3L5 3h2L3 8l1-4H2z',
  wind: 'M0 2h5V1h1v2H0zM0 4h7v1h1v1H7V5H0zM0 7h4v1H0z',
  nature: 'M3 1h2v1h1v2H5v1H3V4H2V2h1zM3 5h1v3H3z',
};
const SLIDERS = [
  ['music', 'Music'],
  ['crowd', 'People around'],
  ['pages', 'Page turns'],
  ['typing', 'Typing'],
  ['utensils', 'Cups & cutlery', (r) => r === 'cafe'],
  ['rain', 'Rain', (r, w) => w === 'rain' || w === 'storm'],
  ['thunder', 'Thunder', (r, w) => w === 'storm'],
  ['wind', 'Wind', (r, w) => w === 'snow' || w === 'storm'],
  ['nature', null, (r, w) => w === 'clear'],
];
const DEFAULTS = {
  library: { music: 0.45, crowd: 0.18, pages: 0.5, typing: 0.2 },
  school: { music: 0.45, crowd: 0.35, pages: 0.35, typing: 0.35 },
  cafe: { music: 0.45, crowd: 0.55, pages: 0.15, typing: 0.3, utensils: 0.5 },
  park: { music: 0.4, crowd: 0.3, pages: 0.3, typing: 0.15 },
};
const WEATHER_DEFAULTS = { rain: 0.55, thunder: 0.6, wind: 0.45, nature: 0.4 };

function loadSound(room) {
  audio.setRoom(room);
  const saved = { ...WEATHER_DEFAULTS, ...DEFAULTS[room], ...store.get('sound.' + room, {}) };
  for (const [k, v] of Object.entries(saved)) audio.setLevel(k, v);
  audio.setMode(store.get('music', 'lofi'));
}

function renderSounds() {
  if (!state.room) return;
  const mode = audio.getMode();
  const w = currentWeather();
  $$('#musicModes button').forEach((b) => b.classList.toggle('on', b.dataset.music === mode));
  const choice = weatherChoice();
  $$('#weatherModes button').forEach((b) => b.classList.toggle('on', b.dataset.weather === choice));
  const mins = Math.ceil(nextChangeIn() / 60000);
  $('#weatherNote').textContent = choice === 'live'
    ? `Same sky for everyone in this room. Now: ${w}, changes in ${mins} min`
    : `Only you see this. Now: ${w}`;
  const night = state.room === 'library' || state.room === 'cafe';
  $('#sliders').innerHTML = SLIDERS.filter(([, , show]) => !show || show(state.room, w)).map(([k, label]) => {
    const name = label || (night ? 'Crickets' : 'Birds');
    const v = Math.round(audio.levels[k] * 100);
    return `<div class="slider-row ${['rain', 'thunder', 'wind', 'nature'].includes(k) ? 'wx' : ''}">
      <svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path d="${ICONS[k]}"/></svg>
      <div><label for="s-${k}">${name}</label><input type="range" id="s-${k}" data-k="${k}" min="0" max="100" step="5" value="${v}"></div>
      <output>${v}</output></div>`;
  }).join('');
}

$('#sliders').addEventListener('input', (e) => {
  const k = e.target.dataset.k;
  if (!k) return;
  const v = e.target.value / 100;
  audio.setLevel(k, v);
  e.target.closest('.slider-row').querySelector('output').textContent = e.target.value;
  const saved = store.get('sound.' + state.room, {});
  saved[k] = v;
  store.set('sound.' + state.room, saved);
});
$('#musicModes').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  audio.unlock();
  audio.setMode(b.dataset.music);
  store.set('music', b.dataset.music);
  renderSounds();
};
$('#weatherModes').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  store.set('weather.' + state.room, b.dataset.weather);
  applyWeather();
};

/* ------------------------------ streak + calendar ------------------------------ */

const cal = { y: new Date().getFullYear(), m: new Date().getMonth() };

function renderStats() {
  const s = state.stats;
  if (!s) return;
  const blocks = 10, filled = Math.min(blocks, Math.round((s.today / s.goal) * blocks));
  const hours = (s.total / 60).toFixed(s.total < 600 ? 1 : 0);
  $('#statsBox').innerHTML = `
    <div class="stat big">${flameIcon()}<div><b>${s.streak} day${s.streak === 1 ? '' : 's'}</b><span>current streak</span></div></div>
    <div class="stat"><b>${s.best}</b><span>best streak</span></div>
    <div class="stat"><b>${hours}h</b><span>total</span></div>
    <div class="stat wide"><span>Today ${s.today}/${s.goal} min</span><div class="blocks">${Array.from({ length: blocks }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('')}</div></div>`;
  $('#streakRule').textContent = `Sit in any room for ${s.goal}+ minutes a day to keep it going.`;
  renderCalendar();
}

function renderCalendar() {
  const days = (state.stats && state.stats.days) || {};
  const first = new Date(cal.y, cal.m, 1);
  const count = new Date(cal.y, cal.m + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // weeks start on Monday
  $('#calMonth').textContent = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  let html = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<div class="dow">${d}</div>`).join('');
  html += '<div class="d empty"></div>'.repeat(lead);
  const today = todayKey();
  for (let d = 1; d <= count; d++) {
    const key = `${cal.y}-${String(cal.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const mins = days[key] || 0;
    const lvl = mins >= 120 ? 3 : mins >= 45 ? 2 : mins >= 10 ? 1 : 0;
    html += `<div class="d ${lvl ? 'l' + lvl : ''} ${key === today ? 'today' : ''}" title="${mins} min">${d}</div>`;
  }
  $('#cal').innerHTML = html;
}
$('#calPrev').onclick = () => { cal.m--; if (cal.m < 0) { cal.m = 11; cal.y--; } renderCalendar(); };
$('#calNext').onclick = () => { cal.m++; if (cal.m > 11) { cal.m = 0; cal.y++; } renderCalendar(); };

/* ------------------------------ tasks ------------------------------ */

let tasks = store.get('tasks', []);
function renderTasks() {
  store.set('tasks', tasks);
  $('#taskList').innerHTML = tasks.length
    ? tasks.map((t, i) => `<li class="${t.done ? 'done' : ''}" data-i="${i}"><button class="box" aria-label="toggle"></button><span>${esc(t.text)}</span><button class="del" aria-label="delete">x</button></li>`).join('')
    : '<li class="empty-note">Nothing yet. What are you working on?</li>';
}
$('#taskForm').onsubmit = (e) => {
  e.preventDefault();
  const text = $('#taskInput').value.trim();
  if (!text) return;
  tasks.push({ text, done: false });
  $('#taskInput').value = '';
  renderTasks();
};
$('#taskList').onclick = (e) => {
  const li = e.target.closest('li[data-i]');
  if (!li) return;
  const i = Number(li.dataset.i);
  if (e.target.closest('.del')) tasks.splice(i, 1);
  else tasks[i].done = !tasks[i].done;
  renderTasks();
};
$('#clearDone').onclick = () => { tasks = tasks.filter((t) => !t.done); renderTasks(); };

/* ------------------------------ boot ------------------------------ */

renderOptions();
renderPreview();
renderRoomCards();
renderTimer();
renderTasks();
