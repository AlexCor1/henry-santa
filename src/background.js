// Pixel art backdrop, built once at 1/3 resolution and scaled up 3x so its pixels
// match the chunky sprites. Layers: sky (+sun), drifting clouds, land (mountains, hills, trees, ground).

export const BG_SCALE = 3;

// Small seeded random so the landscape is the same every time.
function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function layer(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const put = (x, y, col) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    img.data.set([...(typeof col === 'string' ? hex(col) : col), 255], (y * w + x) * 4);
  };
  return { c, g, img, put, done: () => g.putImageData(img, 0, 0) };
}

// One theme per area (see AREAS in game.js). Colours are plain hex; shapes are picked by name.
export const THEMES = {
  meadow: {
    sky: ['#4aa3d8', '#5fb4e2', '#78c4ea', '#93d3f0', '#b2e2f5', '#cfeef8'], sun: ['#fff6c8', '#ffe58a'],
    far: 'mountains', farCol: ['#93b6d4', '#a7c6df', '#eef6fb'],
    mid: 'hills', midCol: ['#8fcf7c', '#76bb69', '#64a95c'],
    deco: 'round', decoCol: ['#4f9a4a', '#3d7f3f', '#5a3d2b'],
    ground: ['#86c96a', '#6eb25a', '#55964a', '#4a8740'], specks: ['#ffffff', '#ffd23f', '#f08a8a', '#9aa0a8'],
    cloud: ['#ffffff', '#d6eef8'],
  },
  autumn: {
    sky: ['#5a9fd0', '#74b2da', '#92c4e2', '#b2d6ea', '#d6e6ea', '#f2e2c8'], sun: ['#fff0c0', '#ffcf70'],
    far: 'mountains', farCol: ['#8f9cbc', '#a2aecb', '#d8dcea'],
    mid: 'hills', midCol: ['#e0a850', '#cf8c3a', '#b9762f'],
    deco: 'round', decoCol: ['#f0a030', '#d9572a', '#5a3d2b'], decoAlt: ['#f2c040', '#e08a20'],
    ground: ['#d4a24c', '#bf8c3e', '#a97a38', '#94682e'], specks: ['#e0572a', '#f2c040', '#c94a2a', '#8a5a30'],
    cloud: ['#fffaf0', '#ecdcc8'], particles: 'leaves',
  },
  snow: {
    sky: ['#7fa8d0', '#94b8da', '#aac8e4', '#c0d8ec', '#d6e6f2', '#eaf2f8'], sun: ['#ffffff', '#e8f0ff'],
    far: 'mountains', farCol: ['#b4c4d8', '#c8d6e6', '#ffffff'], farTall: 1.5,
    mid: 'hills', midCol: ['#ffffff', '#eef4fa', '#dce6f0'],
    deco: 'pine', decoCol: ['#2f6a52', '#245744', '#ffffff'],
    ground: ['#ffffff', '#eef4fa', '#dfe9f3', '#c8d6e6'], specks: ['#b4c4d8', '#8fb0d0', '#ffffff', '#a0b4c8'],
    cloud: ['#ffffff', '#dfe8f2'], particles: 'snow',
  },
  desert: {
    sky: ['#e8945a', '#eea668', '#f2b878', '#f5c98a', '#f7d8a0', '#f9e6bc'], sun: ['#fff4d0', '#ffd27a'], sunBig: true,
    far: 'mesas', farCol: ['#b8583a', '#cc6c44', '#e08858'],
    mid: 'dunes', midCol: ['#f0c27a', '#e4ae66', '#d49c58'],
    deco: 'cactus', decoCol: ['#4f9a4a', '#3d7f3f', '#6fb860'],
    ground: ['#eac283', '#deb070', '#cf9e60', '#c08e52'], specks: ['#a87a48', '#f6dca8', '#8a6440', '#b08860'],
    cloud: ['#fff6e8', '#f6dcc0'],
  },
  city: {
    sky: ['#0b0e28', '#121838', '#1a2148', '#232b58', '#2e3666', '#3c4274'], sun: ['#f4f0d8', '#d8d2b0'], moon: true, stars: true,
    far: 'buildings', farCol: ['#1a1f42', '#232a52', '#ffd86a'],
    mid: 'buildings2', midCol: ['#2a2f58', '#343a68', '#ff5fb8', '#5ff0ff'],
    deco: 'none',
    ground: ['#4a4e60', '#3a3d4c', '#30333f', '#ffd23f'], specks: ['#5a5e70', '#262833', '#5a5e70', '#262833'], road: true,
    cloud: ['#3a4070', '#2c3260'], particles: 'neon',
  },
  volcano: {
    sky: ['#2a0e14', '#441417', '#621e18', '#84301a', '#a8461e', '#d06a28'], sun: ['#ffb060', '#e06020'], sunBig: true,
    far: 'mountains', farCol: ['#3a2426', '#4a2e2e', '#ff7a20'], farTall: 1.4, lava: true,
    mid: 'hills', midCol: ['#5a3a32', '#4a302a', '#3e2824'],
    deco: 'rocks', decoCol: ['#2e2224', '#463436', '#ff7a20'],
    ground: ['#4a3430', '#3c2a28', '#33231f', '#ff7a20'], specks: ['#ff9a30', '#ffcf50', '#2a1c1a', '#6a4a40'], cracks: true,
    cloud: ['#5a3a3a', '#402828'], particles: 'embers',
  },
};

export function buildBackground(W, H, themeId = 'meadow') {
  const T = THEMES[themeId] ?? THEMES.meadow;
  const w = Math.ceil(W / BG_SCALE), h = Math.ceil(H / BG_SCALE);
  const groundY = h - Math.round(68 / BG_SCALE);
  const r = rng(7 + themeId.length * 13);

  // --- sky: solid bands with a dithered seam, plus sun or moon and stars ---
  const sky = layer(w, h);
  const skyCols = T.sky;
  for (let y = 0; y < h; y++) {
    const t = Math.min(0.999, y / (groundY - 6)) * (skyCols.length - 1);
    const i = Math.floor(t), f = t - i;
    const next = skyCols[Math.min(i + 1, skyCols.length - 1)];
    for (let x = 0; x < w; x++) sky.put(x, y, f < 0.7 ? skyCols[i] : f > 0.85 ? next : (x + y) % 2 ? next : skyCols[i]);
  }
  if (T.stars) for (let i = 0; i < 40; i++) sky.put(Math.floor(r() * w), Math.floor(r() * groundY * 0.7), i % 5 ? '#c8d0ff' : '#ffffff');
  const sx = Math.round(w * 0.78), sy = Math.round(h * 0.24), rad = T.sunBig ? 8.5 : 6.5;
  for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) {
    const d = Math.hypot(x, y);
    if (T.moon && Math.hypot(x - 3, y - 2) <= rad - 1.5) continue; // crescent bite
    if (d <= rad) sky.put(sx + x, sy + y, d > rad - 1 ? T.sun[1] : T.sun[0]);
    else if (!T.moon && d <= rad + 1.5 && (x + y + 64) % 2 === 0) sky.put(sx + x, sy + y, T.sun[0]);
  }
  sky.done();

  const land = layer(w, h);
  // --- far layer ---
  const [f0, f1, f2] = T.farCol;
  if (T.far === 'mountains') {
    const tall = T.farTall ?? 1;
    for (let x = 0; x < w; x++) {
      const top = Math.round(groundY - 26 * tall + 7 * tall * Math.sin(x * 0.07) + 4 * Math.sin(x * 0.19 + 1.3));
      const peak = Math.sin(x * 0.07) > 0.55;
      for (let y = top; y < groundY; y++) land.put(x, y, y < top + 2 && peak ? f2 : (x + y) % 2 && y < top + 4 ? f1 : f0);
      if (T.lava && peak && Math.sin(x * 0.07) > 0.9) for (let y = top; y < top + 10 + (x % 3); y++) land.put(x, y, f2);
    }
  } else if (T.far === 'mesas') {
    let x = 0;
    while (x < w) {
      const mw = 14 + Math.floor(r() * 18), top = groundY - 16 - Math.floor(r() * 12), gap = 4 + Math.floor(r() * 10);
      for (let xx = x; xx < x + mw && xx < w; xx++) {
        const edge = xx - x < 2 || x + mw - xx <= 2;
        for (let y = top + (edge ? 3 : 0); y < groundY; y++) land.put(xx, y, y < top + 2 + (edge ? 3 : 0) ? f2 : (y - top) % 5 === 0 ? f1 : f0);
      }
      x += mw + gap;
    }
  } else if (T.far === 'buildings') {
    let x = 0;
    while (x < w) {
      const bw = 6 + Math.floor(r() * 8), top = groundY - 18 - Math.floor(r() * 20);
      for (let xx = x; xx < x + bw && xx < w; xx++) for (let y = top; y < groundY; y++) {
        const win = (xx - x) % 3 === 1 && (y - top) % 3 === 1 && xx < x + bw - 1 && r() < 0.35;
        land.put(xx, y, win ? f2 : f0);
      }
      x += bw + 1;
    }
  }
  // --- mid layer ---
  const [m0, m1, m2, m3] = T.midCol;
  if (T.mid === 'hills' || T.mid === 'dunes') {
    const dune = T.mid === 'dunes';
    for (let x = 0; x < w; x++) {
      const top = Math.round(groundY - 13 + (dune ? 5 : 4) * Math.sin(x * (dune ? 0.06 : 0.045) + 2) + 2.5 * Math.sin(x * 0.13));
      for (let y = top; y < groundY; y++) land.put(x, y, y === top ? m0 : y < top + 3 ? m1 : m2);
    }
  } else if (T.mid === 'buildings2') {
    let x = 0;
    while (x < w) {
      const bw = 9 + Math.floor(r() * 9), top = groundY - 8 - Math.floor(r() * 14);
      const neon = r() < 0.5 ? m2 : m3;
      for (let xx = x; xx < x + bw && xx < w; xx++) for (let y = top; y < groundY; y++) {
        const win = (xx - x) % 3 === 1 && (y - top) % 4 === 2 && xx < x + bw - 1;
        land.put(xx, y, y === top ? neon : win ? (r() < 0.5 ? neon : '#141830') : (xx - x) % 2 ? m0 : m1);
      }
      x += bw + 2 + Math.floor(r() * 4);
    }
  }
  // --- decorations on the horizon ---
  const [d0, d1, d2] = T.decoCol ?? [];
  for (let x = 2; T.deco !== 'none' && x < w; x += 7 + Math.floor(r() * 9)) {
    const base = Math.round(groundY - 4 + r() * 3);
    if (T.deco === 'round') {
      const rr = 3 + Math.floor(r() * 2.5), alt = T.decoAlt && r() < 0.5;
      const [c0, c1] = alt ? T.decoAlt : [d0, d1];
      for (let y = base - 1; y <= base + 3; y++) land.put(x, y, d2);
      for (let y = -rr; y <= rr; y++) for (let dx = -rr; dx <= rr; dx++)
        if (dx * dx + y * y <= rr * rr + 1) land.put(x + dx, base - rr + y, dx < 0 && y < 0 && dx + y > -rr ? c0 : c1);
    } else if (T.deco === 'pine') {
      const ph = 7 + Math.floor(r() * 5);
      for (let y = 0; y < ph; y++) {
        const half = Math.floor((y + 1) / 2) + (y % 3 === 2 ? 1 : 0);
        for (let dx = -half; dx <= half; dx++) land.put(x + dx, base - ph + y + 2, y % 3 === 0 && Math.abs(dx) < half ? d2 : dx < 0 ? d0 : d1);
      }
      land.put(x, base + 2, '#5a3d2b'); land.put(x, base + 3, '#5a3d2b');
    } else if (T.deco === 'cactus') {
      if (r() < 0.45) continue;
      const ch = 6 + Math.floor(r() * 4);
      for (let y = 0; y < ch; y++) { land.put(x, base + 3 - y, d1); land.put(x + 1, base + 3 - y, d0); }
      for (let y = 0; y < 3; y++) { land.put(x - 2, base - 1 - y, d1); land.put(x + 3, base - 2 - y, d0); }
      land.put(x - 1, base, d1); land.put(x + 2, base - 1, d0);
    } else if (T.deco === 'rocks') {
      const rw = 2 + Math.floor(r() * 3);
      for (let y = -rw; y <= 0; y++) for (let dx = -rw; dx <= rw; dx++)
        if (dx * dx + y * y * 2 <= rw * rw + 1) land.put(x + dx, base + 3 + y, dx < 0 ? d1 : d0);
      if (r() < 0.4) land.put(x, base + 3 - rw, d2);
    }
  }
  // --- ground ---
  const [g0, g1, g2, g3] = T.ground;
  for (let y = groundY; y < h; y++) for (let x = 0; x < w; x++) {
    let col = y === groundY ? g0 : y === groundY + 1 ? g1 : g2;
    if (y > groundY + 1 && (x * 7 + y * 13) % 29 === 0) col = g3;
    if (T.road && y === groundY + Math.floor((h - groundY) / 2) && x % 8 < 4) col = g3;
    if (T.road && (y === groundY + 1)) col = '#8a8ea0';
    land.put(x, y, col);
  }
  if (T.cracks) for (let i = 0; i < 9; i++) {
    let x = Math.floor(r() * w), y = groundY + 2 + Math.floor(r() * (h - groundY - 4));
    for (let k = 0; k < 6; k++) { land.put(x, y, k % 2 ? '#ffb040' : g3); x += 1; y += r() < 0.5 ? 0 : r() < 0.5 ? 1 : -1; }
  }
  if (!T.road) for (let x = 0; x < w; x += 2 + Math.floor(r() * 3)) land.put(x, groundY - 1, g0); // tufts
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(r() * w), y = groundY + 3 + Math.floor(r() * (h - groundY - 4));
    land.put(x, y, T.specks[i % 4]);
  }
  land.done();

  // --- one reusable cloud ---
  const cloud = layer(24, 9);
  const blobs = [[6, 5, 4], [12, 4, 5], [18, 5, 4]];
  for (let y = 0; y < 9; y++) for (let x = 0; x < 24; x++) {
    const inside = blobs.some(([cx, cy, rr]) => (x - cx) ** 2 + (y - cy) ** 2 <= rr * rr) && y <= 7;
    if (inside) cloud.put(x, y, y >= 6 ? T.cloud[1] : T.cloud[0]);
  }
  cloud.done();

  return { sky: sky.c, land: land.c, cloud: cloud.c, w, h, particles: T.particles };
}

const CLOUDS = [{ x: 10, y: 8, s: 2.2 }, { x: 60, y: 16, s: 1.4 }, { x: 95, y: 6, s: 3 }, { x: 140, y: 22, s: 1.8 }];

/** Draw the backdrop into a canvas that is W x H real pixels. */
export function drawBackground(ctx, bg, W, H, time) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bg.sky, 0, 0, bg.w * BG_SCALE, bg.h * BG_SCALE);
  const span = bg.w + 30;
  for (const c of CLOUDS) {
    const x = (((c.x + time * c.s) % span) + span) % span - 26;
    ctx.drawImage(bg.cloud, Math.round(x) * BG_SCALE, c.y * BG_SCALE, bg.cloud.width * BG_SCALE, bg.cloud.height * BG_SCALE);
  }
  ctx.drawImage(bg.land, 0, 0, bg.w * BG_SCALE, bg.h * BG_SCALE);
}
