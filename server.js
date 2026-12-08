const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const db = require('./db');

const PORT = process.env.PORT || 3000;
const STREAK_MIN = 10;                       // minutes seated in a day that count toward a streak
const ROOMS = { library: 18, school: 12, cafe: 14, park: 14 }; // seat counts, keep in sync with public/js/rooms.js
const AVATAR_LIMITS = { skin: 5, hair: 6, hairColor: 6, outfit: 5, outfitColor: 6 };

const app = express();
app.set('trust proxy', true);
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.get('/healthz', (_req, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server);

// ---------- in-memory live state ----------
const seats = Object.fromEntries(Object.entries(ROOMS).map(([r, n]) => [r, new Array(n).fill(null)]));
const players = new Map(); // socket.id -> player

const clientIp = (s) => {
  const xf = s.handshake.headers['x-forwarded-for'];
  return String(xf ? xf.split(',')[0] : s.handshake.address || '').trim();
};
const dayFor = (tz) => new Date(Date.now() + tz * 60000).toISOString().slice(0, 10);
const prevDay = (d) => { const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
const cleanName = (n) => String(n || '').replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
function cleanAvatar(a) {
  const o = {};
  for (const [k, max] of Object.entries(AVATAR_LIMITS)) {
    const v = Number(a && a[k]);
    o[k] = Number.isInteger(v) && v >= 0 && v < max ? v : 0;
  }
  o.glasses = !!(a && a.glasses);
  return o;
}
const publicUser = (u) => ({ name: u.name, avatar: JSON.parse(u.avatar) });

async function stats(userId, tz) {
  const rows = await db.days(userId);
  const days = {};
  let total = 0;
  for (const r of rows) { days[r.day] = Number(r.minutes); total += Number(r.minutes); }
  const ok = (d) => (days[d] || 0) >= STREAK_MIN;
  const today = dayFor(tz);
  let streak = 0;
  for (let d = ok(today) ? today : prevDay(today); ok(d); d = prevDay(d)) streak++;
  let best = 0, run = 0, last = null;
  for (const d of Object.keys(days).sort()) {
    if (!ok(d)) continue;
    run = last && prevDay(d) === last ? run + 1 : 1;
    last = d;
    best = Math.max(best, run);
  }
  return { streak, best: Math.max(best, streak), total, today: days[today] || 0, days, goal: STREAK_MIN };
}

let presenceTimer = null;
function presence() {
  if (presenceTimer) return;
  presenceTimer = setTimeout(() => {
    presenceTimer = null;
    io.emit('presence', snapshotPresence());
  }, 250);
}
function snapshotPresence() {
  const users = new Set();
  const rooms = Object.fromEntries(Object.keys(ROOMS).map((r) => [r, new Set()]));
  for (const p of players.values()) {
    if (!p.userId) continue;
    users.add(p.userId);
    if (p.room) rooms[p.room].add(p.userId);
  }
  return { online: users.size, rooms: Object.fromEntries(Object.entries(rooms).map(([r, s]) => [r, s.size])) };
}

const occupant = (sid, p) => ({ seat: p.seat, sid, name: p.name, avatar: p.avatar, status: p.status });
function occupants(room) {
  return seats[room].map((sid) => (sid && players.get(sid) ? occupant(sid, players.get(sid)) : null)).filter(Boolean);
}

io.on('connection', (socket) => {
  const p = { userId: null, deviceId: null, name: null, avatar: null, room: null, seat: null,
    status: 'idle', ip: clientIp(socket), tz: 0, offer: null };
  players.set(socket.id, p);
  socket.emit('presence', snapshotPresence());

  const bind = async (u) => {
    p.userId = u.id; p.name = u.name; p.avatar = JSON.parse(u.avatar);
    await db.touch(u.id, p.deviceId, p.ip);
    presence();
  };
  const safe = (fn) => async (data, ack) => {
    if (typeof ack !== 'function') ack = () => {};
    try { await fn(data || {}, ack); } catch (e) { console.error(e); ack({ error: 'Something went wrong' }); }
  };

  socket.on('hello', safe(async ({ deviceId, tz }, ack) => {
    p.tz = Math.max(-840, Math.min(840, Number(tz) || 0));
    p.deviceId = typeof deviceId === 'string' && /^[a-z0-9-]{16,40}$/i.test(deviceId) ? deviceId : null;
    const u = p.deviceId && (await db.userByDevice(p.deviceId));
    if (u) { await bind(u); return ack({ user: publicUser(u), stats: await stats(u.id, p.tz) }); }
    const m = p.ip && (await db.userByIp(p.ip));
    if (m) { p.offer = m.id; return ack({ offer: publicUser(m) }); }
    ack({});
  }));

  // "Is this you?" — only works for the account last seen on this same IP
  socket.on('claim', safe(async (_d, ack) => {
    const u = p.offer && (await db.userById(p.offer));
    if (!u || u.ip !== p.ip) return ack({ error: 'Could not find you' });
    await bind(u);
    ack({ user: publicUser(u), stats: await stats(u.id, p.tz) });
  }));

  socket.on('profile', safe(async ({ name, avatar }, ack) => {
    name = cleanName(name);
    if (name.length < 2) return ack({ error: 'Pick a name with at least 2 letters' });
    avatar = cleanAvatar(avatar);
    const u = p.userId
      ? await db.updateUser(p.userId, name, avatar, p.ip)
      : await db.createUser({ deviceId: p.deviceId, ip: p.ip, name, avatar });
    await bind(u);
    if (p.room && p.seat !== null) io.to(p.room).emit('seat', occupant(socket.id, p));
    ack({ user: publicUser(u), stats: await stats(u.id, p.tz) });
  }));

  const freeSeat = () => {
    if (p.room && p.seat !== null) {
      if (seats[p.room][p.seat] === socket.id) seats[p.room][p.seat] = null;
      io.to(p.room).emit('seat', { seat: p.seat, empty: true });
    }
    p.seat = null;
  };
  const leaveRoom = () => {
    freeSeat();
    if (p.room) socket.leave(p.room);
    p.room = null;
  };

  socket.on('room:enter', safe(async ({ room }, ack) => {
    if (!p.userId || !ROOMS[room]) return ack({ error: 'Not allowed' });
    leaveRoom();
    p.room = room;
    socket.join(room);
    presence();
    ack({ sid: socket.id, occupants: occupants(room) });
  }));

  socket.on('seat:take', safe(async ({ seat }, ack) => {
    if (!p.room) return ack({ error: 'Not in a room' });
    const list = seats[p.room];
    seat = Number(seat);
    if (!Number.isInteger(seat) || seat < 0 || seat >= list.length) return ack({ error: 'No such seat' });
    if (list[seat] && list[seat] !== socket.id) return ack({ error: 'Someone just sat there' });
    freeSeat();
    list[seat] = socket.id;
    p.seat = seat;
    io.to(p.room).emit('seat', occupant(socket.id, p));
    ack({ ok: true });
  }));

  socket.on('seat:leave', () => freeSeat());
  socket.on('status', (s) => {
    if (!['focus', 'break', 'idle'].includes(s)) return;
    p.status = s;
    if (p.room && p.seat !== null) io.to(p.room).emit('seat', occupant(socket.id, p));
  });
  socket.on('room:leave', () => { leaveRoom(); presence(); });
  socket.on('stats', safe(async (_d, ack) => { if (p.userId) ack(await stats(p.userId, p.tz)); }));
  socket.on('disconnect', () => { leaveRoom(); players.delete(socket.id); presence(); });
});

// Every minute: anyone sitting in a seat gets a minute of study time.
setInterval(async () => {
  const credited = new Set();
  for (const [sid, p] of players) {
    if (!p.userId || p.seat === null || credited.has(p.userId)) continue;
    credited.add(p.userId);
    try {
      await db.addMinutes(p.userId, dayFor(p.tz), 1);
      io.to(sid).emit('stats', await stats(p.userId, p.tz));
    } catch (e) { console.error(e); }
  }
}, 60_000);

db.init().then(() => {
  server.listen(PORT, () => console.log(`lamplight on http://localhost:${PORT}`));
}).catch((e) => { console.error('DB failed to start', e); process.exit(1); });
