// Runs one room: draws it at 320x180, scales it up by a whole number so
// pixels stay square, moves the NPCs and handles seat clicks.
import { GW, GH, rects, bust, lap, npcSprite } from './pixel.js';
import { Weather, drawPuddles } from './weather.js';
import { rooms } from './rooms.js';

export function createScene({ screen, canvas, tagLayer, roomKey, onSeat, onLightning }) {
  const room = rooms()[roomKey];
  canvas.width = GW; canvas.height = GH;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;

  const weather = new Weather({ regions: room.regions, outdoor: !!room.outdoor, ground: room.ground, onLightning });
  const occ = new Map();   // seat -> { o, me, el, blinkAt }
  let scale = 1, hover = -1, raf = 0, last = 0, t0 = performance.now();

  // ---------- sizing ----------
  function fit() {
    const box = screen.parentElement;
    scale = Math.max(1, Math.floor(Math.min(box.clientWidth / GW, box.clientHeight / GH)));
    screen.style.width = GW * scale + 'px';
    screen.style.height = GH * scale + 'px';
    for (const [i, s] of occ) placeTag(i, s.el);
  }
  window.addEventListener('resize', fit);

  // ---------- name tags (HTML so text stays readable) ----------
  function placeTag(i, el) {
    const s = room.seats[i];
    const headTop = room.seatKind === 'bench' ? s.top - 19 : s.top - 18;
    el.style.left = s.x * scale + 'px';
    el.style.top = (headTop - 1) * scale + 'px';
  }
  function setOccupant(i, o, me) {
    const prev = occ.get(i);
    if (prev) prev.el.remove();
    occ.delete(i);
    if (!o) return;
    const el = document.createElement('div');
    el.className = 'tag' + (me ? ' me' : '');
    el.innerHTML = `<i class="dot ${o.status}"></i><span></span>`;
    el.querySelector('span').textContent = o.name;
    tagLayer.appendChild(el);
    occ.set(i, { o, me, el, blinkAt: performance.now() / 1000 + 1 + Math.random() * 4 });
    placeTag(i, el);
  }
  function clearOccupants() { for (const [i] of occ) setOccupant(i, null); }

  // ---------- input ----------
  function seatAt(ev) {
    const rect = canvas.getBoundingClientRect();
    const px = Math.floor(((ev.clientX - rect.left) / rect.width) * GW);
    const py = Math.floor(((ev.clientY - rect.top) / rect.height) * GH);
    for (let i = room.seats.length - 1; i >= 0; i--) {
      const s = room.seats[i];
      if (Math.abs(px - s.x) <= 7 && py >= s.top - 20 && py <= s.top + 2) return i;
    }
    return -1;
  }
  const onMove = (ev) => {
    const i = seatAt(ev);
    hover = i >= 0 && !occ.has(i) ? i : -1;
    canvas.style.cursor = hover >= 0 ? 'pointer' : 'default';
  };
  const onClick = (ev) => { const i = seatAt(ev); if (i >= 0 && !occ.has(i)) onSeat(i); };
  const onLeave = () => { hover = -1; };
  canvas.addEventListener('mousemove', onMove);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mouseleave', onLeave);

  // ---------- NPCs ----------
  const npcs = room.npcs.map((d) => ({ d, x: d.path[0][0], y: d.path[0][1], idx: 0, wait: 1, dir: 1, walk: 0, action: null, blinkAt: 2 }));
  function updateNpcs(dt, t) {
    for (const s of npcs) {
      if (s.wait > 0) { s.wait -= dt; continue; }
      const nxt = s.d.path[(s.idx + 1) % s.d.path.length];
      const dx = nxt[0] - s.x, dy = nxt[1] - s.y, dist = Math.hypot(dx, dy);
      s.action = null;
      if (dist < 0.5) {
        s.idx = (s.idx + 1) % s.d.path.length;
        s.wait = nxt[2] || 1;
        s.action = nxt[3] || null;
        s.x = nxt[0]; s.y = nxt[1];
        continue;
      }
      const v = Math.min(dist, s.d.speed * dt);
      s.x += (dx / dist) * v; s.y += (dy / dist) * v;
      s.walk += v;
      if (Math.abs(dx) > 0.1) s.dir = dx > 0 ? 1 : -1;
    }
  }
  function drawNpcs(layerKey, t) {
    for (const s of npcs) {
      if (s.d.layer !== layerKey) continue;
      let frame;
      if (s.wait <= 0) frame = 'walk' + (Math.floor(s.walk / 3) % 4);
      else if (s.action === 'pour') frame = Math.floor(t / 0.6) % 2 ? 'pour' : 'idle';
      else if (s.action === 'write') frame = 'write';
      else frame = (t % 4) < 0.15 ? 'blink' : 'idle';
      const spr = npcSprite(s.d.n, frame);
      const cx = Math.round(s.x), top = Math.round(s.y) - 28;
      if (frame.startsWith('walk') && s.dir < 0) {
        g.save(); g.translate(cx, 0); g.scale(-1, 1); g.drawImage(spr, -6, top); g.restore();
      } else g.drawImage(spr, cx - 6, top);
    }
  }

  // ---------- frame ----------
  function draw(now) {
    raf = requestAnimationFrame(draw);
    if (now - last < 33) return;            // ~30 fps is plenty for pixel art
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    const sec = now / 1000;
    weather.update(dt);
    updateNpcs(dt, t);

    if (room.bg) g.drawImage(room.bg, 0, 0);
    room.sky(g, weather.skyMode(), t);
    if (!room.outdoor) weather.draw(g, room.rainColor);
    g.drawImage(room.frame, 0, 0);
    if (room.outdoor) {
      if (weather.type === 'snow') g.drawImage(room.snow, 0, 0);
      if (weather.type === 'rain' || weather.type === 'storm') drawPuddles(g, room.puddles, t);
    }
    if (room.anim) room.anim(g, t);
    drawNpcs(-1, t);
    drawNpcs('mid', t);
    if (room.mid) room.mid(g, t);
    if (room.counter) g.drawImage(room.counter, 0, 0);

    for (let ri = 0; ri < room.rows; ri++) {
      g.drawImage(room.back[ri], 0, 0);
      for (const [i, s] of occ) {
        const seat = room.seats[i];
        if (seat.row !== ri) continue;
        if (sec > s.blinkAt + 0.15) s.blinkAt = sec + 2 + Math.random() * 5;
        const blink = sec > s.blinkAt;
        const y = room.seatKind === 'bench' ? seat.top - 19 : seat.top - 18;
        g.drawImage(bust(s.o.avatar, blink), seat.x - 8, y);
      }
      g.drawImage(room.front[ri], 0, 0);
      if (room.seatKind === 'bench') {
        for (const [i, s] of occ) { const seat = room.seats[i]; if (seat.row === ri) g.drawImage(lap(s.o.avatar), seat.x - 8, seat.top); }
      }
      if (room.rowAnim) room.rowAnim(g, ri, t);
      if (hover >= 0 && room.seats[hover].row === ri) {
        const s = room.seats[hover], bob = Math.floor(t * 3) % 2;
        rects(g, s.x - 3, s.top - 25 + bob, [[0, 0, 7, 1, 'ink'], [0, 1, 7, 1, 'ink'], [1, 2, 5, 1, 'ink'], [2, 3, 3, 1, 'ink'], [3, 4, 1, 1, 'ink'], [1, 1, 5, 1, 'wh'], [2, 2, 3, 1, 'wh'], [3, 3, 1, 1, 'wh']]);
      }
      drawNpcs(ri, t);
    }
    if (room.fg) g.drawImage(room.fg, 0, 0);
    if (room.outdoor) weather.draw(g, room.rainColor);
  }

  fit();
  raf = requestAnimationFrame(draw);

  return {
    room,
    setOccupant,
    clearOccupants,
    setWeather: (w) => weather.setType(w),
    get weather() { return weather.type; },
    fit,
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
      canvas.removeEventListener('mousemove', onMove);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('mouseleave', onLeave);
      clearOccupants();
    },
  };
}

// static thumbnail for the lobby cards (drawn at 1x, shown at 1x)
export function drawThumb(canvas, key) {
  const room = rooms()[key];
  canvas.width = GW; canvas.height = GH;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (room.bg) g.drawImage(room.bg, 0, 0);
  room.sky(g, key === 'cafe' ? 'rain' : 'clear', 0);
  g.drawImage(room.frame, 0, 0);
  if (room.anim) room.anim(g, 1);
  if (room.mid) room.mid(g, 1);
  if (room.counter) g.drawImage(room.counter, 0, 0);
  for (let ri = 0; ri < room.rows; ri++) { g.drawImage(room.back[ri], 0, 0); g.drawImage(room.front[ri], 0, 0); }
  if (room.fg) g.drawImage(room.fg, 0, 0);
}
