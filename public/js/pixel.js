// Everything visual is drawn on a 320x180 grid with this palette and nothing else.
// No gradients, no alpha, no smoothing. Light is done with dithering.
export const GW = 320, GH = 180;

export const P = {
  ink: '#1a1420', deep: '#2b2231',
  w0: '#3d2a26', w1: '#5c3d2e', w2: '#7f553b', w3: '#a8764e', w4: '#cc9a68',
  c0: '#e3cfa8', c1: '#f3e6c8', wh: '#fbf6ea',
  g0: '#1d3a2e', g1: '#2b573c', g2: '#45844b', g3: '#74b15c', g4: '#a9d36c',
  b0: '#161f38', b1: '#233257', b2: '#38568a', b3: '#6489c4', b4: '#a6c6ea',
  r0: '#5a1d24', r1: '#8c2e35', r2: '#c2533d', r3: '#e8875a',
  y0: '#9c6a2b', y1: '#d6a243', y2: '#f0cf6a', y3: '#fff1ad',
  k0: '#36353f', k1: '#585866', k2: '#8b8b98', k3: '#c2c2ca',
  p0: '#46304f', p1: '#7b4b6b', p2: '#e0899a',
  s0: '#f6d2b6', s0d: '#dba98a', s1: '#e2ac82', s1d: '#c08861', s2: '#c18659', s2d: '#9a603c',
  s3: '#905b3a', s3d: '#6b3f28', s4: '#5f3b29', s4d: '#44291c',
};

// avatar options (index -> palette pair [base, shadow])
export const SKINS = [['s0', 's0d'], ['s1', 's1d'], ['s2', 's2d'], ['s3', 's3d'], ['s4', 's4d']];
export const HAIR_COLORS = [['deep', 'ink'], ['w1', 'w0'], ['w3', 'w2'], ['y2', 'y1'], ['r2', 'r1'], ['k3', 'k2']];
export const CLOTH = [['r2', 'r1'], ['g2', 'g1'], ['b2', 'b1'], ['y1', 'y0'], ['c1', 'c0'], ['k1', 'k0']];
export const HAIR = ['Short', 'Bob', 'Long', 'Bun', 'Curly', 'Buzz'];
export const OUTFIT = ['Hoodie', 'Sweater', 'Shirt', 'Cardigan', 'Turtle'];

export const randomAvatar = () => ({
  skin: rnd(5), hair: rnd(6), hairColor: rnd(6), outfit: rnd(5), outfitColor: rnd(6), glasses: Math.random() < 0.3,
});
const rnd = (n) => Math.floor(Math.random() * n);

// ---------- drawing primitives ----------
export function R(g, c, x, y, w = 1, h = 1) {
  g.fillStyle = P[c];
  g.fillRect(x | 0, y | 0, w, h);
}
// rects given as [x, y, w, h, colorKey]
export function rects(g, ox, oy, list, map = {}) {
  for (const [x, y, w, h, c] of list) R(g, map[c] || c, ox + x, oy + y, w, h);
}
// checkerboard dither: every other pixel
export function dither(g, c, x, y, w, h, phase = 0) {
  g.fillStyle = P[c];
  for (let j = 0; j < h; j++) for (let i = (j + phase) & 1; i < w; i += 2) g.fillRect(x + i, y + j, 1, 1);
}
// sparse dither: one pixel in four
export function dither25(g, c, x, y, w, h) {
  g.fillStyle = P[c];
  for (let j = 0; j < h; j += 2) for (let i = (j & 2) ? 1 : 0; i < w; i += 2) g.fillRect(x + i, y + j, 1, 1);
}
// pixel circle / ellipse fill, no anti-aliasing
export function disc(g, c, cx, cy, rx, ry = rx) {
  g.fillStyle = P[c];
  for (let y = -ry; y <= ry; y++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5)))));
    g.fillRect(cx - half, cy + y, half * 2 + 1, 1);
  }
}
// Bresenham line
export function line(g, c, x0, y0, x1, y1) {
  g.fillStyle = P[c];
  x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    g.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// ---------- 3x5 font ----------
const FONT = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', '.': '000000000000010', ':': '000010000010000', '-': '000000111000000', "'": '010010000000000',
  '!': '010010010000010', ',': '000000000010100', '/': '001001010100100', ' ': '000000000000000',
};
export function text(g, c, str, x, y) {
  g.fillStyle = P[c];
  let cx = x;
  for (const ch of String(str).toUpperCase()) {
    const glyph = FONT[ch] || FONT[' '];
    for (let i = 0; i < 15; i++) if (glyph[i] === '1') g.fillRect(cx + (i % 3), y + ((i / 3) | 0), 1, 1);
    cx += 4;
  }
}
export const textWidth = (s) => String(s).length * 4 - 1;

// ---------- offscreen helpers ----------
export function layer(w = GW, h = GH) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}
const cache = new Map();
export function cached(key, w, h, draw) {
  let c = cache.get(key);
  if (!c) {
    const [cv, g] = layer(w, h);
    draw(g);
    cache.set(key, cv);
    c = cv;
  }
  return c;
}

// ---------- heads + hair (10x10 head, origin top-left of face) ----------
function head(g, ox, oy, skin, skinD, { blink = false, side = false } = {}) {
  const rows = [[2, 6], [1, 8], [0, 10], [0, 10], [0, 10], [0, 10], [0, 10], [0, 10], [1, 8], [2, 6]];
  rows.forEach(([x, w], y) => R(g, skin, ox + x, oy + y, w, 1));
  R(g, skinD, ox + 9, oy + 2, 1, 6);
  R(g, skinD, ox + 2, oy + 9, 6, 1);
  R(g, skinD, ox + 8, oy + 8, 1, 1);
  if (side) {
    if (blink) R(g, 'ink', ox + 7, oy + 6); else R(g, 'ink', ox + 7, oy + 5, 1, 2);
    R(g, 'p2', ox + 6, oy + 7);
    R(g, 'r1', ox + 8, oy + 8);
    return;
  }
  if (blink) { R(g, 'ink', ox + 2, oy + 6); R(g, 'ink', ox + 7, oy + 6); }
  else { R(g, 'ink', ox + 2, oy + 5, 1, 2); R(g, 'ink', ox + 7, oy + 5, 1, 2); }
  R(g, 'p2', ox + 1, oy + 7); R(g, 'p2', ox + 8, oy + 7);
  R(g, 'r1', ox + 4, oy + 8, 2, 1);
}

const HAIR_FRONT = [
  // short: swept fringe
  [[1, -1, 8, 1, 'b'], [0, 0, 10, 2, 'b'], [0, 2, 3, 1, 'b'], [6, 2, 4, 1, 'b'], [0, 3, 1, 2, 'b'], [9, 3, 1, 2, 'd'], [8, 0, 2, 2, 'd']],
  // bob: straight bangs, ends at the jaw
  [[1, -1, 8, 1, 'b'], [0, 0, 10, 4, 'b'], [-1, 1, 1, 8, 'b'], [10, 1, 1, 8, 'd'], [0, 4, 1, 5, 'b'], [9, 4, 1, 5, 'd'], [8, 0, 2, 4, 'd']],
  // long: middle part, falls past shoulders
  [[1, -1, 8, 1, 'b'], [0, 0, 10, 2, 'b'], [0, 2, 4, 1, 'b'], [6, 2, 4, 1, 'b'], [-1, 1, 2, 16, 'b'], [9, 1, 2, 16, 'b'], [10, 2, 1, 15, 'd'], [4, 0, 1, 2, 'd']],
  // bun
  [[1, 0, 8, 1, 'b'], [0, 1, 10, 2, 'b'], [0, 3, 1, 1, 'b'], [9, 3, 1, 1, 'd'], [3, -4, 4, 1, 'b'], [2, -3, 6, 2, 'b'], [3, -1, 4, 1, 'b'], [6, -3, 2, 2, 'd']],
  // curly
  [[0, -2, 2, 1, 'b'], [4, -2, 2, 1, 'b'], [8, -2, 2, 1, 'b'], [-1, -1, 12, 1, 'b'], [-1, 0, 12, 2, 'b'], [-1, 2, 2, 1, 'b'],
    [3, 2, 1, 1, 'b'], [6, 2, 1, 1, 'b'], [9, 2, 2, 1, 'b'], [-2, 3, 2, 3, 'b'], [10, 3, 2, 3, 'd'], [-1, 6, 1, 2, 'b'], [10, 6, 1, 2, 'd'], [9, -1, 2, 3, 'd']],
  // buzz
  [[1, 0, 8, 1, 'd'], [0, 1, 10, 1, 'b'], [0, 2, 1, 1, 'b'], [9, 2, 1, 1, 'd']],
];
const HAIR_SIDE = {
  base: [[1, -1, 7, 1, 'b'], [0, 0, 9, 2, 'b'], [0, 2, 5, 3, 'b'], [0, 5, 3, 2, 'b'], [7, 2, 2, 1, 'b']],
  2: [[-1, 1, 3, 15, 'b'], [0, 7, 3, 8, 'd']],
  3: [[-2, 0, 3, 3, 'b'], [-2, 2, 2, 1, 'd']],
  4: [[-1, -1, 3, 9, 'b'], [2, -2, 2, 1, 'b'], [6, -2, 2, 1, 'b']],
};

function hair(g, ox, oy, style, c) {
  rects(g, ox, oy, HAIR_FRONT[style] || HAIR_FRONT[0], { b: c[0], d: c[1] });
}
// glasses: pale lenses with the eye on top and a thin frame above, reads better than dark rings at this size
function glasses(g, ox, oy, blink = false) {
  rects(g, ox, oy, [[1, 5, 3, 2, 'b4'], [6, 5, 3, 2, 'b4'], [1, 4, 3, 1, 'k0'], [6, 4, 3, 1, 'k0'], [4, 5, 2, 1, 'k0']]);
  if (blink) { R(g, 'ink', ox + 2, oy + 6); R(g, 'ink', ox + 7, oy + 6); }
  else { R(g, 'ink', ox + 2, oy + 5, 1, 2); R(g, 'ink', ox + 7, oy + 5, 1, 2); }
}

// ---------- seated bust: 16 x 20 ----------
// rows 18-19 sit behind the table top
export function bust(a, blink = false) {
  const key = `bust:${a.skin}${a.hair}${a.hairColor}${a.outfit}${a.outfitColor}${+a.glasses}${+blink}`;
  return cached(key, 16, 20, (g) => {
    const [sk, sd] = SKINS[a.skin] || SKINS[0];
    const [c, cd] = CLOTH[a.outfitColor] || CLOTH[0];
    const light = a.outfitColor === 4 ? 'k2' : 'wh';
    R(g, sd, 7, 12, 2, 1);
    R(g, c, 3, 13, 10, 1);
    R(g, c, 1, 14, 14, 6);
    R(g, cd, 1, 14, 2, 6); R(g, cd, 13, 14, 2, 6);
    R(g, cd, 3, 19, 10, 1);
    switch (a.outfit) {
      case 0: rects(g, 0, 0, [[4, 13, 8, 1, cd], [6, 14, 1, 3, light], [9, 14, 1, 3, light]]); break;
      case 1: rects(g, 0, 0, [[5, 13, 6, 1, cd], [4, 18, 8, 1, cd]]); break;
      case 2: rects(g, 0, 0, [[5, 13, 2, 1, light], [9, 13, 2, 1, light], [6, 14, 1, 1, light], [9, 14, 1, 1, light], [7, 16, 1, 1, cd], [7, 18, 1, 1, cd]]); break;
      case 3: rects(g, 0, 0, [[6, 13, 4, 1, light], [7, 14, 2, 3, light], [6, 14, 1, 6, cd], [9, 14, 1, 6, cd], [8, 18, 1, 1, cd]]); break;
      case 4: rects(g, 0, 0, [[5, 11, 6, 3, c], [5, 12, 6, 1, cd]]); break;
    }
    head(g, 3, 2, sk, sd, { blink });
    if (a.outfit === 4) rects(g, 0, 0, [[5, 12, 6, 2, c], [5, 13, 6, 1, cd]]);
    hair(g, 3, 2, a.hair, HAIR_COLORS[a.hairColor] || HAIR_COLORS[0]);
    if (a.glasses) glasses(g, 3, 2, blink);
  });
}

// legs for sitting on a bench (park). 16 x 10, drawn with top at the seat line
export function lap(a) {
  const key = `lap:${a.skin}${a.outfitColor}`;
  return cached(key, 16, 10, (g) => {
    const [sk] = SKINS[a.skin] || SKINS[0];
    const bottom = a.outfitColor === 5 ? 'b1' : 'k0';
    R(g, bottom, 2, 0, 12, 3);
    R(g, 'ink', 2, 2, 12, 1);
    R(g, sk, 4, 3, 3, 4); R(g, sk, 9, 3, 3, 4);
    R(g, 'wh', 4, 5, 3, 2); R(g, 'wh', 9, 5, 3, 2);
    R(g, 'w0', 3, 7, 4, 2); R(g, 'w0', 9, 7, 4, 2);
  });
}

// ---------- standing NPC: 12 x 28 ----------
// frame: 'idle' | 'walk0'..'walk3' | 'write' | 'pour' | 'blink'
export function npcSprite(n, frame) {
  return cached(`npc:${n.id}:${frame}`, 14, 28, (g) => {
    const [sk, sd] = n.skin;
    const [t, td] = n.top;
    const [bt, btd] = n.bottom;
    const hc = n.hair;
    if (frame.startsWith('walk')) {
      const f = Number(frame[4]);
      // legs
      if (f === 0 || f === 2) { R(g, bt, 5, 19, 3, 7); R(g, 'ink', 5, 26, 4, 2); }
      else {
        const fr = f === 1 ? bt : btd, bk = f === 1 ? btd : bt;
        rects(g, 0, 0, [[3, 19, 3, 4, bk], [2, 23, 3, 3, bk], [1, 26, 3, 2, 'ink'], [7, 19, 3, 4, fr], [8, 23, 3, 3, fr], [8, 26, 4, 2, 'ink']]);
      }
      R(g, t, 3, 10, 7, 9);
      if (n.apron) R(g, n.apron, 4, 13, 6, 6);
      head(g, 1, 0, sk, sd, { side: true });
      rects(g, 1, 0, HAIR_SIDE.base, { b: hc[0], d: hc[1] });
      if (HAIR_SIDE[n.hairStyle]) rects(g, 1, 0, HAIR_SIDE[n.hairStyle], { b: hc[0], d: hc[1] });
      // arm swings opposite to the front leg
      const ax = f === 1 ? 7 : f === 3 ? 4 : 5;
      R(g, td, ax, 11, 2, 6); R(g, sk, ax, 17, 2, 1);
      if (n.item === 'books') rects(g, 0, 0, [[8, 13, 5, 1, 'y1'], [8, 14, 5, 1, 'r2'], [8, 15, 5, 2, 'b2']]);
      if (n.item === 'tray') rects(g, 0, 0, [[8, 9, 6, 1, 'k3'], [9, 7, 2, 2, 'wh'], [12, 7, 1, 2, 'c0']]);
      return;
    }
    // front facing
    R(g, bt, 3, 19, 3, 7); R(g, btd, 6, 19, 3, 7);
    R(g, 'ink', 3, 26, 3, 2); R(g, 'ink', 6, 26, 3, 2);
    R(g, t, 2, 10, 8, 1); R(g, t, 1, 11, 10, 8);
    if (n.apron) R(g, n.apron, 3, 13, 6, 6);
    if (frame === 'write') {
      R(g, td, 0, 11, 1, 7); R(g, sk, 0, 18);
      R(g, td, 11, 4, 1, 8); R(g, sk, 11, 3); R(g, 'wh', 12, 2);
    } else if (frame === 'pour') {
      R(g, td, 0, 11, 1, 4); R(g, td, 11, 11, 1, 4);
      R(g, sk, 2, 14, 2, 1); R(g, sk, 8, 14, 2, 1); R(g, 'wh', 5, 13, 2, 2);
    } else {
      R(g, td, 0, 11, 1, 7); R(g, td, 11, 11, 1, 7); R(g, sk, 0, 18); R(g, sk, 11, 18);
    }
    if (n.item === 'books' && frame !== 'write') rects(g, 0, 0, [[2, 13, 8, 1, 'y1'], [2, 14, 8, 1, 'r2'], [2, 15, 8, 2, 'b2']]);
    head(g, 1, 0, sk, sd, { blink: frame === 'blink' });
    hair(g, 1, 0, n.hairStyle, hc);
    if (n.glasses) glasses(g, 1, 0, frame === 'blink');
  });
}

// small preview for the lobby / chip: bust drawn into a canvas element, scaled with CSS
export function paintBust(canvas, a, blink = false) {
  canvas.width = 16; canvas.height = 20;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, 16, 20);
  g.drawImage(bust(a, blink), 0, 0);
}
