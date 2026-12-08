// Weather: clear / rain / storm / snow.
// "live" weather is picked from the clock, so everyone in the same room sees the same sky.
import { P, R, line } from './pixel.js';

export const WEATHERS = ['clear', 'rain', 'storm', 'snow'];
const SLOT = 20 * 60 * 1000; // changes every 20 minutes

function hash(s) {
  let h = 2166136261;
  for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function liveWeather(room, t = Date.now()) {
  const r = (hash(room + ':' + Math.floor(t / SLOT)) % 1000) / 1000;
  return r < 0.4 ? 'clear' : r < 0.72 ? 'rain' : r < 0.86 ? 'storm' : 'snow';
}
export const nextChangeIn = (t = Date.now()) => SLOT - (t % SLOT);

export class Weather {
  // regions: [{x,y,w,h}] where particles live. ground: y range where outdoor drops land.
  constructor({ regions, outdoor = false, ground = null, onLightning }) {
    this.regions = regions;
    this.outdoor = outdoor;
    this.ground = ground;
    this.onLightning = onLightning;
    this.type = 'clear';
    this.drops = [];
    this.splashes = [];
    this.flakes = [];
    this.flash = 0;          // frames of lightning left
    this.bolt = null;
    this.nextBolt = 6 + Math.random() * 10;
  }

  setType(t) {
    if (t === this.type) return;
    this.type = t;
    this.drops = []; this.flakes = []; this.splashes = [];
    const area = this.regions.reduce((s, r) => s + r.w * r.h, 0);
    if (t === 'rain' || t === 'storm') {
      const n = Math.round(area / (t === 'storm' ? 70 : 130));
      for (let i = 0; i < n; i++) this.drops.push(this.newDrop(true));
    }
    if (t === 'snow') {
      const n = Math.round(area / 160);
      for (let i = 0; i < n; i++) this.flakes.push(this.newFlake(true));
    }
  }

  pickRegion() {
    // weight by area so big windows get more drops
    const total = this.regions.reduce((s, r) => s + r.w * r.h, 0);
    let k = Math.random() * total;
    for (const r of this.regions) { k -= r.w * r.h; if (k <= 0) return r; }
    return this.regions[0];
  }
  newDrop(anywhere) {
    const r = this.pickRegion();
    const floor = this.outdoor && this.ground ? this.ground[0] + Math.random() * (this.ground[1] - this.ground[0]) : r.y + r.h;
    return {
      r, x: r.x + Math.random() * (r.w + 20), y: anywhere ? r.y + Math.random() * r.h : r.y - Math.random() * 20,
      v: (this.type === 'storm' ? 190 : 140) + Math.random() * 50, len: 2 + ((Math.random() * 3) | 0), floor,
    };
  }
  newFlake(anywhere) {
    const r = this.pickRegion();
    return {
      r, x: r.x + Math.random() * r.w, y: anywhere ? r.y + Math.random() * r.h : r.y - 2,
      v: 10 + Math.random() * 14, phase: Math.random() * 6.28, big: Math.random() < 0.18,
    };
  }

  update(dt) {
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.y += d.v * dt; d.x -= d.v * dt * 0.5;
      if (d.y >= d.floor) {
        if (Math.random() < (this.outdoor ? 0.7 : 0.35)) this.splashes.push({ x: Math.round(d.x), y: Math.round(d.floor) - 1, t: 0 });
        this.drops[i] = this.newDrop(false);
      }
    }
    for (const s of this.splashes) s.t += dt;
    this.splashes = this.splashes.filter((s) => s.t < 0.16);
    for (let i = 0; i < this.flakes.length; i++) {
      const f = this.flakes[i];
      f.y += f.v * dt; f.phase += dt * 1.6;
      if (f.y > f.r.y + f.r.h) this.flakes[i] = this.newFlake(false);
    }
    if (this.type === 'storm') {
      this.nextBolt -= dt;
      if (this.nextBolt <= 0) {
        this.flash = 5;
        this.bolt = this.makeBolt();
        this.nextBolt = 8 + Math.random() * 18;
        if (this.onLightning) this.onLightning();
      }
    }
  }

  makeBolt() {
    const r = this.regions[0];
    let x = r.x + 6 + Math.random() * (r.w - 12), y = r.y;
    const pts = [[x, y]];
    const bottom = r.y + (this.outdoor ? 44 : r.h * 0.8);
    while (y < bottom) { y += 3 + Math.random() * 4; x += Math.random() < 0.5 ? -2 - Math.random() * 3 : 2 + Math.random() * 3; pts.push([Math.round(x), Math.round(y)]); }
    return pts;
  }

  // sky tint the room should use for its windows / sky this frame
  skyMode() {
    if (this.flash > 0 && (this.flash === 5 || this.flash === 3)) return 'flash';
    return this.type;
  }

  draw(g, rainColor = 'b4') {
    const clip = !this.outdoor;
    if (clip) {
      g.save();
      g.beginPath();
      for (const r of this.regions) g.rect(r.x, r.y, r.w, r.h);
      g.clip();
    }
    if (this.flash > 0 && this.bolt && (this.flash === 5 || this.flash === 3)) {
      for (let i = 1; i < this.bolt.length; i++) line(g, 'wh', this.bolt[i - 1][0], this.bolt[i - 1][1], this.bolt[i][0], this.bolt[i][1]);
    }
    g.fillStyle = P[rainColor];
    for (const d of this.drops) {
      const x = Math.round(d.x), y = Math.round(d.y);
      // staircase streak: 1 across for every 2 down
      for (let k = 0; k < d.len; k++) g.fillRect(x + (k >> 1), y - k, 1, 1);
    }
    for (const s of this.splashes) {
      const o = s.t < 0.08 ? 1 : 2;
      g.fillRect(s.x - o, s.y - (o - 1), 1, 1);
      g.fillRect(s.x + o, s.y - (o - 1), 1, 1);
    }
    g.fillStyle = P.wh;
    for (const f of this.flakes) {
      const x = Math.round(f.x + Math.sin(f.phase) * 1.5), y = Math.round(f.y);
      g.fillRect(x, y, 1, 1);
      if (f.big) { g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1); }
    }
    if (clip) g.restore();
    if (this.flash > 0) this.flash--;
  }
}

// puddles for outdoor rain: little ripples that come and go
export function drawPuddles(g, puddles, t) {
  for (const p of puddles) {
    R(g, 'b2', p.x - p.w / 2 + 1, p.y, p.w - 2, 1);
    R(g, 'b2', p.x - p.w / 2, p.y + 1, p.w, 1);
    R(g, 'b2', p.x - p.w / 2 + 1, p.y + 2, p.w - 2, 1);
    R(g, 'b3', p.x - p.w / 2 + 2, p.y + 1, 2, 1);
    const ph = (t * 1.3 + p.seed) % 1;
    const rw = 1 + Math.floor(ph * (p.w / 2 - 1));
    if (ph < 0.85) {
      R(g, 'b4', p.x + p.off - rw, p.y + 1, 1, 1);
      R(g, 'b4', p.x + p.off + rw, p.y + 1, 1, 1);
    }
  }
}
