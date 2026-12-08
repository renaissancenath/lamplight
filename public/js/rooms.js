// The four rooms. Each one builds its static layers once, and draws the
// moving bits (sky, clock, cat, steam...) every frame.
import { P, R, rects, dither, dither25, disc, line, text, textWidth, layer, bust, npcSprite } from './pixel.js';

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const BOOKS = ['r1', 'r2', 'b2', 'b1', 'g1', 'g2', 'y1', 'c0', 'p1', 'w3', 'k1'];

// ---------- shared props ----------
function bookshelf(g, x, y, w, h, seed) {
  const r = rng(seed);
  R(g, 'w0', x, y, w, h);
  R(g, 'deep', x + 3, y + 3, w - 6, h - 5);
  const rows = 4, rh = Math.floor((h - 5) / rows);
  for (let i = 0; i < rows; i++) {
    const bottom = y + 3 + (i + 1) * rh - 2;
    let bx = x + 4;
    while (bx < x + w - 6) {
      const roll = r();
      if (roll < 0.06) { bx += 3 + Math.floor(r() * 5); continue; }
      if (roll < 0.1 && bx < x + w - 14) { // a couple of books lying flat
        R(g, BOOKS[Math.floor(r() * BOOKS.length)], bx, bottom - 2, 8, 2);
        R(g, BOOKS[Math.floor(r() * BOOKS.length)], bx + 1, bottom - 4, 7, 2);
        bx += 9; continue;
      }
      const bw = 2 + Math.floor(r() * 3), bh = 6 + Math.floor(r() * 4);
      const c = BOOKS[Math.floor(r() * BOOKS.length)];
      R(g, c, bx, bottom - bh, bw, bh);
      if (bw > 2 && r() < 0.5) R(g, c === 'y1' || c === 'c0' ? 'w2' : 'y1', bx, bottom - bh + 2, bw, 1);
      bx += bw + (r() < 0.2 ? 1 : 0);
    }
    R(g, 'w2', x + 2, bottom, w - 4, 2);
    R(g, 'w3', x + 2, bottom, w - 4, 1);
  }
  R(g, 'w1', x, y, w, 1);
}

function pendant(g, x, len, shade, light) {
  R(g, 'ink', x, 0, 1, len);
  rects(g, x, len, [[-2, 0, 5, 1, shade], [-3, 1, 7, 1, shade], [-4, 2, 9, 1, shade], [-3, 3, 7, 1, light]]);
}

// chair seen from the front: rounded top rail, two side posts, three slats
function chairBack(g, x, top, c, hi, dk) {
  rects(g, x - 7, top - 16, [[1, 0, 12, 1, hi], [0, 1, 14, 3, c], [0, 3, 14, 1, dk], [0, 4, 2, 12, c], [12, 4, 2, 12, c], [1, 4, 1, 12, dk], [13, 4, 1, 12, dk],
    [4, 4, 2, 10, c], [8, 4, 2, 10, c], [5, 4, 1, 10, dk], [9, 4, 1, 10, dk], [2, 9, 10, 2, c], [2, 10, 10, 1, dk]]);
}

function mug(g, x, y, c = 'wh') { R(g, c, x, y - 3, 3, 3); R(g, c, x + 3, y - 2); }

function steam(g, x, y, t, seed = 0) {
  const f = Math.floor(t * 3 + seed) % 3;
  const pts = [[[0, 0], [1, -2], [0, -4]], [[1, -1], [0, -3], [1, -5]], [[0, -2], [1, -4]]][f];
  for (const [dx, dy] of pts) R(g, 'k3', x + dx, y + dy);
}

function plant(g, x, y, seed) {
  const r = rng(seed);
  rects(g, x, y, [[1, 24, 14, 2, 'r1'], [2, 26, 12, 12, 'r2'], [2, 26, 2, 12, 'r3'], [2, 37, 12, 1, 'r1']]);
  for (let i = 0; i < 9; i++) {
    const lx = x + 2 + Math.floor(r() * 12), ly = y + 4 + Math.floor(r() * 18);
    line(g, 'g1', x + 8, y + 24, lx, ly + 3);
    rects(g, lx - 2, ly, [[1, 0, 3, 1, 'g3'], [0, 1, 5, 1, 'g2'], [1, 2, 3, 1, 'g1']]);
  }
}

// ======================================================================
//  LIBRARY  (night)
// ======================================================================
function library() {
  const [bg, b] = layer();
  R(b, 'g0', 0, 0, 320, 64);
  R(b, 'w0', 0, 0, 320, 2);
  R(b, 'w1', 0, 50, 320, 14); R(b, 'w2', 0, 50, 320, 1); R(b, 'w0', 0, 63, 320, 1);
  for (let x = 8; x < 320; x += 20) R(b, 'w0', x, 53, 1, 9);
  // floor planks
  R(b, 'w1', 0, 64, 320, 116);
  for (let y = 64, row = 0; y < 180; y += 6, row++) {
    R(b, 'w0', 0, y, 320, 1);
    for (let x = (row * 13) % 40; x < 320; x += 40) R(b, 'w0', x, y + 1, 1, 5);
  }
  // rug
  R(b, 'r1', 44, 70, 232, 110);
  rects(b, 0, 0, [[47, 73, 226, 1, 'y0'], [47, 73, 1, 107, 'y0'], [272, 73, 1, 107, 'y0']]);
  for (let x = 45; x < 276; x += 2) R(b, 'c0', x, 69);
  dither25(b, 'r0', 50, 76, 220, 104);
  bookshelf(b, 4, 4, 100, 60, 11);
  bookshelf(b, 216, 4, 100, 60, 29);
  // reading nook armchair (back half)
  rects(b, 0, 0, [[10, 66, 22, 3, 'r2'], [9, 69, 24, 12, 'r1'], [10, 66, 22, 1, 'r3']]);

  // window frame, drawn above the sky
  const [fr, f] = layer();
  const ARCH = [[140, 40], [135, 50], [131, 58], [129, 62], [127, 66], [126, 68]]; // [x, w] for y = 6..11
  for (let i = 0; i < ARCH.length; i++) {
    const [ax, aw] = ARCH[i];
    R(f, 'g0', 124, 6 + i, ax - 124, 1);
    R(f, 'g0', ax + aw, 6 + i, 196 - ax - aw, 1);
    R(f, 'w1', ax - 2, 6 + i, 2, 1); R(f, 'w1', ax + aw, 6 + i, 2, 1);
  }
  R(f, 'w1', 138, 4, 44, 2);
  R(f, 'w1', 122, 12, 2, 46); R(f, 'w1', 196, 12, 2, 46);
  R(f, 'w1', 159, 4, 2, 54); R(f, 'w1', 124, 30, 72, 2);
  R(f, 'w2', 118, 58, 84, 3); R(f, 'w3', 118, 58, 84, 1);
  pendant(f, 60, 12, 'g1', 'y3');
  pendant(f, 260, 12, 'g1', 'y3');

  // rows of tables
  const tops = [98, 128, 158];
  const seats = [];
  const back = [], front = [];
  tops.forEach((top, ri) => {
    const [bc, bk] = layer(), [fc, fr2] = layer();
    for (const tx of [40, 180]) {
      const xs = [tx + 16, tx + 50, tx + 84];
      for (const x of xs) {
        seats.push({ x, top, row: ri });
        chairBack(bk, x, top, 'w2', 'w3', 'w1');
      }
      // table
      rects(fr2, tx, top, [[0, 0, 100, 3, 'w3'], [0, 0, 100, 1, 'w4'], [1, 3, 98, 4, 'w1'], [1, 6, 98, 1, 'w0'], [3, 7, 2, 6, 'w0'], [95, 7, 2, 6, 'w0']]);
      // banker lamp between the first two seats
      const lx = tx + 33;
      rects(fr2, lx, top, [[-2, -1, 5, 1, 'y0'], [0, -4, 1, 3, 'y0'], [-3, -6, 7, 2, 'g2'], [-3, -6, 7, 1, 'g3'], [-2, -4, 5, 1, 'y3']]);
      mug(fr2, tx + 92, top);
      rects(fr2, tx + 2, top, [[0, -2, 8, 2, 'b2'], [1, -4, 7, 2, 'r2'], [0, -5, 6, 1, 'c0']]);
    }
    back.push(bc); front.push(fc);
  });

  const [fgc, fg] = layer();
  plant(fg, 300, 140, 4);

  const reader = { skin: 3, hair: 4, hairColor: 0, outfit: 1, outfitColor: 3, glasses: true };
  const stars = Array.from({ length: 26 }, (_, i) => { const r = rng(100 + i); return [124 + Math.floor(r() * 72), 6 + Math.floor(r() * 30), r()]; });

  return {
    key: 'library', name: 'Library', seats, rows: tops.length, bg, frame: fr, back, front, fg: fgc,
    seatKind: 'table', rainColor: 'b3',
    regions: [{ x: 124, y: 6, w: 72, h: 52 }],
    sky(g, mode, t) {
      const c = mode === 'flash' ? 'k3' : mode === 'clear' ? 'b0' : mode === 'snow' ? 'b1' : 'k0';
      R(g, c, 124, 6, 72, 52);
      if (mode === 'clear') {
        for (const [x, y, ph] of stars) if (Math.sin(t * 2 + ph * 20) > -0.6) R(g, ph > 0.8 ? 'y3' : 'c1', x, y);
        disc(g, 'c1', 180, 16, 4); disc(g, 'b0', 182, 15, 3);
      } else if (mode !== 'flash') {
        dither25(g, mode === 'snow' ? 'b2' : 'k1', 124, 6, 72, 14);
      }
      // hills outside
      rects(g, 124, 46, [[0, 4, 72, 8, 'deep'], [10, 2, 30, 2, 'deep'], [44, 1, 22, 3, 'deep']]);
      if (mode === 'snow') rects(g, 124, 46, [[10, 2, 30, 1, 'k3'], [44, 1, 22, 1, 'k3'], [0, 4, 10, 1, 'k3'], [66, 4, 6, 1, 'k3']]);
    },
    npcs: [{
      layer: -1, speed: 22,
      n: { id: 'librarian', skin: ['s1', 's1d'], top: ['b2', 'b1'], bottom: ['k0', 'ink'], hair: ['k3', 'k2'], hairStyle: 3, glasses: true, item: 'books' },
      path: [[48, 77, 2.8, 'write'], [140, 77, 1], [262, 77, 3, 'write'], [190, 77, 1.4]],
    }],
    mid(g, t) {
      // reader in the armchair, turns a page now and then
      g.drawImage(bust(reader, Math.floor(t * 10) % 47 === 0), 13, 63);
      rects(g, 0, 0, [[6, 74, 6, 14, 'r0'], [30, 74, 6, 14, 'r0'], [6, 74, 6, 1, 'r1'], [30, 74, 6, 1, 'r1'], [12, 80, 18, 8, 'r2'], [8, 88, 2, 2, 'w0'], [32, 88, 2, 2, 'w0']]);
      rects(g, 0, 0, [[15, 74, 12, 6, 'r1'], [16, 75, 5, 4, 'c1'], [21, 75, 5, 4, 'c1'], [21, 75, 1, 4, 'c0']]);
      const ph = (t % 6) / 6;
      if (ph > 0.9) R(g, 'wh', 21 - Math.floor((ph - 0.9) * 50), 74, 1, 5);
      R(g, 's3', 14, 77, 2, 2); R(g, 's3', 26, 77, 2, 2);
    },
  };
}

// ======================================================================
//  SCHOOL  (golden hour)
// ======================================================================
function school() {
  const [bg, b] = layer();
  R(b, 'c0', 0, 0, 320, 47);
  R(b, 'c1', 0, 0, 320, 4);
  rects(b, 0, 0, [[40, 1, 60, 2, 'wh'], [220, 1, 60, 2, 'wh'], [39, 3, 62, 1, 'k3'], [219, 3, 62, 1, 'k3']]);
  R(b, 'g2', 0, 48, 320, 14); R(b, 'g3', 0, 48, 320, 1); R(b, 'g1', 0, 61, 320, 1);
  R(b, 'w3', 0, 46, 320, 2); R(b, 'w1', 0, 62, 320, 2);
  // chalkboard
  rects(b, 0, 0, [[94, 6, 132, 38, 'w1'], [96, 8, 128, 33, 'g1'], [94, 43, 132, 2, 'w2'], [110, 42, 4, 1, 'wh'], [118, 42, 3, 1, 'y3']]);
  text(b, 'c1', 'study hall', 100, 11);
  const motto = 'one page at a time';
  text(b, 'c1', motto, 160 - Math.floor(textWidth(motto) / 2), 25);
  for (let x = 124; x < 197; x += 3) R(b, 'c1', x, 32, 2, 1);
  // clock face (hands are animated)
  disc(b, 'ink', 30, 18, 9); disc(b, 'wh', 30, 18, 8);
  rects(b, 30, 18, [[0, -7, 1, 2, 'ink'], [0, 6, 1, 2, 'ink'], [-7, 0, 2, 1, 'ink'], [6, 0, 2, 1, 'ink']]);
  // corkboard
  rects(b, 0, 0, [[8, 28, 50, 18, 'w1'], [10, 30, 46, 14, 'w3']]);
  dither25(b, 'w2', 10, 30, 46, 14);
  rects(b, 0, 0, [[12, 31, 9, 8, 'wh'], [24, 31, 8, 11, 'y2'], [35, 32, 10, 7, 'b4'], [47, 31, 7, 9, 'p2'], [14, 41, 8, 2, 'c1']]);
  rects(b, 0, 0, [[16, 31, 1, 1, 'r2'], [28, 31, 1, 1, 'b2'], [40, 32, 1, 1, 'r2'], [50, 31, 1, 1, 'g2']]);
  for (const [x, y] of [[13, 33], [13, 35], [25, 34], [25, 36], [36, 34], [36, 36]]) R(b, 'k2', x, y, 5, 1);
  // floor
  R(b, 'k3', 0, 64, 320, 116);
  for (let y = 64; y < 180; y += 12) R(b, 'k2', 0, y, 320, 1);
  for (let x = 6; x < 320; x += 12) R(b, 'k2', x, 64, 1, 116);

  const [fr, f] = layer();
  rects(f, 0, 0, [[244, 4, 70, 2, 'wh'], [244, 4, 2, 42, 'wh'], [312, 4, 2, 42, 'wh'], [278, 4, 2, 42, 'wh'], [246, 24, 66, 2, 'wh'], [242, 44, 74, 3, 'wh'], [242, 46, 74, 1, 'k2']]);
  rects(f, 0, 0, [[298, 39, 7, 5, 'r2'], [298, 39, 7, 1, 'r1'], [300, 31, 3, 8, 'g2'], [298, 34, 2, 1, 'g2'], [297, 32, 1, 2, 'g2'], [303, 33, 2, 1, 'g2'], [305, 31, 1, 2, 'g2'], [300, 31, 1, 8, 'g3']]);

  const tops = [100, 130, 160];
  const seats = [], back = [], front = [];
  tops.forEach((top, ri) => {
    const [bc, bk] = layer(), [fc, fk] = layer();
    [64, 128, 192, 256].forEach((x, i) => {
      seats.push({ x, top, row: ri });
      chairBack(bk, x, top, 'b2', 'b3', 'b1');
      rects(fk, x - 12, top, [[0, 0, 24, 2, 'w3'], [0, 0, 24, 1, 'w4'], [1, 2, 22, 5, 'k1'], [1, 6, 22, 1, 'k0'], [2, 7, 1, 6, 'k0'], [21, 7, 1, 6, 'k0']]);
      if ((i + ri) % 3 === 0) rects(fk, x + 4, top, [[0, -2, 7, 2, 'r2'], [1, -3, 5, 1, 'c1']]);
      if ((i + ri) % 3 === 1) rects(fk, x - 11, top, [[0, -4, 3, 4, 'b1'], [0, -6, 1, 2, 'y1'], [2, -7, 1, 3, 'r2']]);
    });
    back.push(bc); front.push(fc);
  });

  return {
    key: 'school', name: 'School', seats, rows: tops.length, bg, frame: fr, back, front, fg: null,
    seatKind: 'table', rainColor: 'b2',
    regions: [{ x: 246, y: 6, w: 66, h: 38 }],
    sky(g, mode, t) {
      const x = 246, y = 6;
      if (mode === 'flash') { R(g, 'wh', x, y, 66, 38); }
      else if (mode === 'clear') {
        R(g, 'p1', x, y, 66, 10); R(g, 'r3', x, y + 10, 66, 10); R(g, 'y2', x, y + 20, 66, 18);
        dither(g, 'r3', x, y + 9, 66, 1); dither(g, 'y2', x, y + 19, 66, 1);
        disc(g, 'y3', 266, 34, 6);
        // a bird crossing now and then
        const bx = Math.floor(((t * 9) % 140) - 30) + x;
        if (bx > x && bx < x + 62) rects(g, bx, y + 8, [[0, 0, 1, 1, 'p0'], [1, 1, 1, 1, 'p0'], [2, 0, 1, 1, 'p0'], [3, 1, 1, 1, 'p0'], [4, 0, 1, 1, 'p0']]);
      } else {
        const top = mode === 'snow' ? 'k3' : mode === 'storm' ? 'k1' : 'k2';
        R(g, top, x, y, 66, 38);
        dither25(g, mode === 'storm' ? 'k0' : 'k1', x, y, 66, 12);
      }
      rects(g, x, y, [[0, 30, 66, 8, 'p0'], [8, 27, 20, 3, 'p0'], [36, 28, 18, 2, 'p0']]);
      if (mode === 'snow') rects(g, x, y, [[8, 27, 20, 1, 'wh'], [36, 28, 18, 1, 'wh'], [0, 30, 8, 1, 'wh'], [54, 30, 12, 1, 'wh']]);
    },
    anim(g) {
      const d = new Date();
      const ang = (v) => (v - 0.25) * Math.PI * 2;
      const h = ang(((d.getHours() % 12) + d.getMinutes() / 60) / 12), m = ang(d.getMinutes() / 60), s = ang(d.getSeconds() / 60);
      line(g, 'r2', 30, 18, 30 + Math.round(Math.cos(s) * 6), 18 + Math.round(Math.sin(s) * 6));
      line(g, 'ink', 30, 18, 30 + Math.round(Math.cos(m) * 6), 18 + Math.round(Math.sin(m) * 6));
      line(g, 'ink', 30, 18, 30 + Math.round(Math.cos(h) * 4), 18 + Math.round(Math.sin(h) * 4));
      const date = d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }).replace(',', '');
      text(g, 'c1', date, 220 - textWidth(date), 11);
    },
    npcs: [{
      layer: -1, speed: 18,
      n: { id: 'teacher', skin: ['s2', 's2d'], top: ['g2', 'g1'], bottom: ['k0', 'ink'], hair: ['deep', 'ink'], hairStyle: 0, glasses: true },
      path: [[118, 72, 3.4, 'write'], [160, 72, 1.6], [200, 72, 3, 'write'], [236, 72, 2], [160, 72, 1]],
    }],
  };
}

// ======================================================================
//  CAFE  (evening)
// ======================================================================
function cafe() {
  const [bg, b] = layer();
  R(b, 'c0', 0, 0, 320, 34);
  R(b, 'w1', 0, 34, 320, 2);
  R(b, 'r1', 0, 36, 320, 34);
  for (let y = 36, i = 0; y < 70; y += 4, i++) {
    R(b, 'r0', 0, y, 320, 1);
    for (let x = (i % 2) * 4; x < 320; x += 8) R(b, 'r0', x, y + 1, 1, 3);
  }
  const rb = rng(7);
  for (let i = 0; i < 60; i++) { const x = Math.floor(rb() * 40) * 8 + 1, y = 37 + Math.floor(rb() * 8) * 4; R(b, 'r2', x + (((y - 37) / 4) % 2) * 4, y, 3, 1); }
  R(b, 'w1', 0, 70, 320, 110);
  for (let y = 70, row = 0; y < 180; y += 6, row++) {
    R(b, 'w0', 0, y, 320, 1);
    for (let x = (row * 17) % 48; x < 320; x += 48) R(b, 'w0', x, y + 1, 1, 4);
  }
  // menu board
  rects(b, 0, 0, [[8, 3, 92, 33, 'w1'], [10, 5, 88, 29, 'deep']]);
  text(b, 'y2', 'menu', 54 - 7, 8);
  R(b, 'k0', 14, 14, 80, 1);
  const menu = [['espresso', '2.5'], ['latte', '3.5'], ['masala chai', '3.0']];
  menu.forEach(([item, price], i) => { text(b, 'c1', item, 13, 16 + i * 6); text(b, 'c1', price, 95 - textWidth(price), 16 + i * 6); });
  // jar shelf
  rects(b, 0, 0, [[106, 22, 46, 2, 'w2'], [108, 15, 5, 7, 'y1'], [108, 14, 5, 1, 'k2'], [116, 13, 6, 9, 'w3'], [116, 12, 6, 1, 'k2'], [125, 16, 5, 6, 'g2'], [125, 15, 5, 1, 'k2'], [133, 14, 6, 8, 'c1'], [133, 13, 6, 1, 'k2'], [142, 17, 6, 5, 'r2']]);

  const [fr, f] = layer();
  rects(f, 0, 0, [[170, 4, 144, 2, 'w0'], [170, 4, 2, 42, 'w0'], [312, 4, 2, 42, 'w0'], [240, 4, 2, 42, 'w0'], [168, 44, 148, 3, 'w1'], [168, 44, 148, 1, 'w2']]);
  pendant(f, 120, 18, 'g1', 'y3');
  pendant(f, 206, 26, 'r2', 'y3');
  pendant(f, 276, 26, 'r2', 'y3');

  // counter (drawn after the barista so it hides her legs)
  const [cc, c] = layer();
  rects(c, 0, 0, [[4, 52, 142, 2, 'w3'], [4, 52, 142, 1, 'w4'], [6, 54, 138, 16, 'w1'], [6, 69, 138, 1, 'w0']]);
  for (let i = 0; i < 4; i++) rects(c, 10 + i * 34, 57, [[0, 0, 28, 1, 'w0'], [0, 9, 28, 1, 'w0'], [0, 0, 1, 10, 'w0'], [27, 0, 1, 10, 'w0']]);
  // espresso machine, front view: warmer rail, gauge, two spouts pouring into cups on the drip tray
  rects(c, 0, 0, [[14, 37, 22, 2, 'k2'], [14, 39, 22, 13, 'k3'], [14, 39, 1, 13, 'wh'], [24, 41, 2, 2, 'wh'], [25, 42, 1, 1, 'r2'], [17, 45, 4, 2, 'k0'], [28, 45, 4, 2, 'k0'], [18, 47, 1, 1, 'w1'], [30, 47, 1, 1, 'w1'], [17, 48, 4, 2, 'wh'], [28, 48, 4, 2, 'wh'], [15, 50, 20, 2, 'k1'], [36, 41, 1, 7, 'k1'], [35, 47, 2, 1, 'k1']]);
  rects(c, 0, 0, [[42, 47, 4, 5, 'wh'], [43, 43, 4, 4, 'wh'], [42, 46, 4, 1, 'k3']]); // stacked cups
  rects(c, 0, 0, [[58, 42, 44, 1, 'k3'], [58, 42, 1, 10, 'k3'], [101, 42, 1, 10, 'k3'], [59, 48, 42, 1, 'k2'], [62, 45, 7, 3, 'y1'], [72, 45, 7, 3, 'w3'], [82, 45, 6, 3, 'r2'], [91, 45, 7, 3, 'c0'], [64, 49, 8, 3, 'y0'], [76, 49, 8, 3, 'p2'], [88, 49, 8, 3, 'y1']]);
  rects(c, 0, 0, [[116, 44, 18, 8, 'k0'], [118, 40, 14, 5, 'k1'], [119, 41, 12, 3, 'g3']]);

  const tables = [[104, [78, 160, 242]], [134, [119, 201]], [164, [60, 260]]];
  const seats = [], back = [], front = [];
  tables.forEach(([top, xs], ri) => {
    const [bc, bk] = layer(), [fc, fk] = layer();
    for (const cx of xs) {
      for (const x of [cx - 9, cx + 9]) {
        seats.push({ x, top, row: ri });
        chairBack(bk, x, top, 'k0', 'k1', 'ink');
      }
      rects(fk, cx, top, [[-12, -1, 25, 1, 'w3'], [-14, 0, 29, 1, 'w3'], [-14, 1, 29, 1, 'w2'], [-12, 2, 25, 1, 'w1'], [-1, 3, 3, 9, 'ink'], [-5, 12, 11, 1, 'ink']]);
      rects(fk, cx, top, [[-3, 0, 6, 1, 'c0'], [-2, -3, 4, 3, 'wh'], [2, -2, 1, 1, 'wh']]);
    }
    back.push(bc); front.push(fc);
  });

  const [fgc, fg] = layer();
  plant(fg, 2, 140, 9);

  const town = rng(3);
  const buildings = [[172, 18, 20], [194, 10, 24], [220, 22, 18], [242, 12, 26], [270, 20, 16], [288, 14, 24]];
  const lit = [];
  for (const [bx, by, bw] of buildings) for (let y = by + 3; y < 40; y += 5) for (let x = bx + 2; x < bx + bw - 2; x += 5) if (town() < 0.45) lit.push([x, y, town()]);

  return {
    key: 'cafe', name: 'Café', seats, rows: tables.length, bg, frame: fr, mid: null, counter: cc, back, front, fg: fgc,
    seatKind: 'table', rainColor: 'b3',
    regions: [{ x: 172, y: 6, w: 140, h: 38 }],
    sky(g, mode, t) {
      R(g, mode === 'flash' ? 'k3' : mode === 'clear' ? 'b0' : mode === 'snow' ? 'b1' : 'k0', 172, 6, 140, 38);
      if (mode === 'clear') for (let i = 0; i < 14; i++) R(g, 'c1', 175 + ((i * 37) % 134), 8 + ((i * 11) % 9));
      for (const [bx, by, bw] of buildings) R(g, 'b1', bx, by, bw, 44 - by);
      for (const [x, y, ph] of lit) if (Math.sin(t * 0.05 + ph * 40) > -0.85) R(g, 'y2', x, y, 2, 2);
      R(g, 'b0', 172, 40, 140, 4);
      rects(g, 0, 0, [[196, 26, 1, 16, 'ink'], [194, 25, 5, 1, 'ink'], [195, 26, 3, 1, 'y3'], [286, 26, 1, 16, 'ink'], [284, 25, 5, 1, 'ink'], [285, 26, 3, 1, 'y3']]);
      if (mode === 'snow') for (const [bx, by, bw] of buildings) R(g, 'wh', bx, by, bw, 1);
    },
    anim(g, t) {
      // neon sign, flickers once in a while
      const on = !(Math.floor(t * 8) % 61 === 0);
      if (on) {
        rects(g, 0, 0, [[178, 9, 23, 1, 'r3'], [178, 17, 23, 1, 'r3'], [178, 9, 1, 9, 'r3'], [200, 9, 1, 9, 'r3']]);
        text(g, 'y3', 'open', 182, 11);
      }
      // cat on the sill: breathing + tail
      const breath = Math.floor(t / 1.6) % 2;
      rects(g, 0, 0, [[290, 40 + breath, 11, 4 - breath, 'ink'], [291, 39 + breath, 9, 1, 'ink'], [286, 39, 5, 5, 'ink'], [286, 38, 1, 1, 'ink'], [290, 38, 1, 1, 'ink'], [287, 41, 1, 1, 'y1']]);
      const tail = Math.floor(t / 0.5) % 6 === 0;
      if (tail) rects(g, 0, 0, [[301, 41, 1, 1, 'ink'], [302, 40, 1, 1, 'ink'], [303, 39, 1, 1, 'ink']]);
      else rects(g, 0, 0, [[301, 43, 3, 1, 'ink'], [304, 42, 1, 1, 'ink']]);
      steam(g, 36, 39, t);
    },
    rowAnim(g, ri, t) { for (const cx of tables[ri][1]) steam(g, cx - 1, tables[ri][0] - 5, t, cx); },
    npcs: [
      { layer: 'mid', speed: 20, n: { id: 'barista', skin: ['s3', 's3d'], top: ['k0', 'ink'], bottom: ['k0', 'ink'], hair: ['deep', 'ink'], hairStyle: 3, apron: 'r2' },
        path: [[24, 61, 3.2, 'pour'], [70, 61, 1.2], [126, 61, 2.6], [90, 61, 1]] },
      { layer: 0, speed: 26, n: { id: 'waiter', skin: ['s0', 's0d'], top: ['c1', 'c0'], bottom: ['b2', 'b1'], hair: ['r2', 'r1'], hairStyle: 0, apron: 'k0', item: 'tray' },
        path: [[24, 121, 2], [160, 121, 2.4], [300, 121, 1.8], [200, 121, 1.4]] },
    ],
  };
}

// ======================================================================
//  PARK  (afternoon, outdoors: weather falls on everything)
// ======================================================================
function park() {
  const [fr, f] = layer(); // whole ground scene sits above the sky
  const r = rng(5);
  // tree line
  for (let x = -6; x < 330; x += 11) {
    const h = 6 + Math.floor(r() * 6);
    disc(f, 'g0', x, 38 - h, 9, 7);
  }
  for (let x = 0; x < 330; x += 13) disc(f, 'g1', x + 4, 36 - Math.floor(r() * 4), 7, 5);
  R(f, 'g0', 0, 36, 320, 10);
  dither(f, 'g1', 0, 36, 320, 4);
  // grass
  R(f, 'g2', 0, 46, 320, 134);
  R(f, 'g1', 0, 46, 320, 1);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(r() * 318), y = 48 + Math.floor(r() * 130);
    rects(f, x, y, [[0, 1, 1, 1, 'g1'], [1, 0, 1, 1, 'g1'], [2, 1, 1, 1, 'g1']]);
  }
  for (let i = 0; i < 90; i++) R(f, 'g3', Math.floor(r() * 320), 48 + Math.floor(r() * 130));
  // path
  R(f, 'w4', 0, 96, 320, 8); R(f, 'w3', 0, 96, 320, 1); R(f, 'w3', 0, 103, 320, 1);
  dither25(f, 'c0', 0, 97, 320, 6);
  for (let x = 2; x < 320; x += 7) R(f, 'w3', x, 98 + (x % 3) * 2);
  // flowers
  for (let i = 0; i < 40; i++) {
    const x = Math.floor(r() * 318), y = 50 + Math.floor(r() * 126);
    if (y > 92 && y < 106) continue;
    R(f, ['r3', 'y2', 'wh', 'p2'][i % 4], x, y);
  }
  // lamp posts
  for (const x of [18, 300]) rects(f, x, 66, [[0, 0, 2, 32, 'ink'], [-2, -4, 6, 4, 'k0'], [-1, -1, 4, 1, 'y3'], [-1, 30, 4, 2, 'k0']]);

  const benches = [[86, [70, 160, 250]], [128, [110, 210]], [166, [60, 260]]];
  const seats = [], back = [], front = [];
  benches.forEach(([s, xs], ri) => {
    const [bc, bk] = layer(), [fc, fk] = layer();
    for (const cx of xs) {
      for (const x of [cx - 9, cx + 9]) seats.push({ x, top: s, row: ri });
      dither(f, 'g1', cx - 20, s + 10, 41, 2); // shadow lives on the ground layer so snow covers it
      rects(bk, cx - 20, s - 14, [[0, 0, 2, 14, 'w1'], [39, 0, 2, 14, 'w1'], [0, 0, 41, 3, 'w2'], [0, 0, 41, 1, 'w3'], [0, 2, 41, 1, 'w1'], [0, 5, 41, 3, 'w2'], [0, 5, 41, 1, 'w3'], [0, 7, 41, 1, 'w1']]);
      rects(fk, cx - 21, s, [[0, 0, 43, 2, 'w3'], [0, 0, 43, 1, 'w4'], [0, 2, 43, 1, 'w1'], [2, 3, 2, 8, 'w0'], [39, 3, 2, 8, 'w0']]);
    }
    back.push(bc); front.push(fc);
  });

  // trees framing the corners
  const [fgc, fg] = layer();
  rects(fg, 0, 0, [[4, 30, 6, 90, 'w1'], [4, 30, 2, 90, 'w2'], [2, 118, 10, 2, 'w0']]);
  disc(fg, 'g0', 8, 18, 22, 18); disc(fg, 'g1', 6, 14, 18, 14); disc(fg, 'g2', 2, 10, 12, 9);
  rects(fg, 310, 20, [[0, 0, 6, 100, 'w1'], [0, 0, 2, 100, 'w2'], [-2, 98, 10, 2, 'w0']]);
  disc(fg, 'g0', 318, 10, 24, 18); disc(fg, 'g1', 320, 6, 18, 14); disc(fg, 'g2', 316, 2, 10, 8);

  // snow blanket, only drawn when it snows: white ground, a few grass patches, slushy path
  const [snc, sn] = layer();
  const rs = rng(77);
  R(sn, 'wh', 0, 44, 320, 136);
  R(sn, 'c1', 0, 44, 320, 2);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rs() * 310), y = 52 + Math.floor(rs() * 120);
    if (y > 90 && y < 108) continue;
    const w = 4 + Math.floor(rs() * 8);
    rects(sn, x, y, [[1, 0, w, 1, 'g2'], [0, 1, w + 2, 1, 'g2'], [1, 2, w, 1, 'g1']]);
  }
  for (let i = 0; i < 120; i++) R(sn, 'k3', Math.floor(rs() * 320), 48 + Math.floor(rs() * 130));
  R(sn, 'c0', 0, 96, 320, 8); R(sn, 'k3', 0, 96, 320, 1); R(sn, 'k3', 0, 103, 320, 1);
  for (let x = 3; x < 320; x += 9) R(sn, 'wh', x, 98 + (x % 4), 3, 1);
  for (const x of [18, 300]) rects(sn, x, 66, [[0, 0, 2, 32, 'ink'], [-2, -4, 6, 4, 'k0'], [-2, -5, 6, 1, 'wh'], [-1, -1, 4, 1, 'y3'], [-1, 30, 4, 2, 'k0']]);
  rects(sn, 0, 0, [[4, 44, 6, 76, 'w1'], [4, 44, 2, 76, 'w2'], [310, 44, 6, 76, 'w1'], [310, 44, 2, 76, 'w2']]);
  benches.forEach(([s, xs]) => xs.forEach((cx) => { R(sn, 'k3', cx - 20, s + 10, 41, 2); R(sn, 'wh', cx - 20, s - 15, 41, 1); }));

  const clouds = [[20, 8, 16], [110, 14, 22], [210, 6, 18], [280, 16, 14]];
  const puddles = [{ x: 48, y: 98, w: 12, off: 1, seed: 0.1 }, { x: 140, y: 99, w: 16, off: -2, seed: 0.5 }, { x: 236, y: 97, w: 10, off: 0, seed: 0.8 }];

  return {
    key: 'park', name: 'Park', seats, rows: benches.length, bg: null, frame: fr, back, front, fg: fgc, snow: snc,
    seatKind: 'bench', outdoor: true, rainColor: 'b4', puddles,
    regions: [{ x: 0, y: 0, w: 320, h: 180 }], ground: [46, 178],
    sky(g, mode, t) {
      const base = { clear: 'b3', rain: 'k2', storm: 'k1', snow: 'k3', flash: 'wh' }[mode];
      R(g, base, 0, 0, 320, 40);
      if (mode === 'clear') { dither(g, 'b4', 0, 24, 320, 2); R(g, 'b4', 0, 26, 320, 14); disc(g, 'y3', 40, 10, 5); }
      const cloud = { clear: 'wh', rain: 'k1', storm: 'k0', snow: 'wh', flash: 'k3' }[mode];
      for (const [cx, cy, w] of clouds) {
        const x = Math.round(((cx + t * 2) % 360) - 20);
        disc(g, cloud, x, cy, Math.floor(w / 2), 3);
        disc(g, cloud, x + Math.floor(w / 3), cy - 2, Math.floor(w / 4), 3);
      }
    },
    anim(g, t) {
      // a pigeon pecking by the path
      const peck = Math.floor(t * 3) % 5 === 0;
      rects(g, 0, 0, [[184, 109, 4, 2, 'k2'], [183, 110, 1, 1, 'k1'], [188, peck ? 110 : 108, 2, 2, 'k1'], [190, peck ? 111 : 109, 1, 1, 'y1'], [185, 111, 1, 1, 'r3'], [187, 111, 1, 1, 'r3']]);
    },
    npcs: [{
      layer: 0, speed: 44,
      n: { id: 'jogger', skin: ['s2', 's2d'], top: ['r2', 'r1'], bottom: ['k0', 'ink'], hair: ['deep', 'ink'], hairStyle: 3 },
      path: [[-16, 103, 3], [336, 103, 5]],
    }],
  };
}

export const ROOM_KEYS = ['library', 'school', 'cafe', 'park'];
export const ROOM_INFO = {
  library: { title: 'Library', blurb: 'Lamplit rows of old books. Very quiet.' },
  school: { title: 'School', blurb: 'Late afternoon class, clock ticking.' },
  cafe: { title: 'Café', blurb: 'Cups clinking, city lights outside.' },
  park: { title: 'Park', blurb: 'Benches on the grass, open sky.' },
};
let built = null;
export function rooms() {
  if (!built) built = { library: library(), school: school(), cafe: cafe(), park: park() };
  return built;
}
export { npcSprite };
