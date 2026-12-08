// PixelLab boar (boar try 2), recoloured in code for every tier, the boss crown and the Golden Boar.
// The source image faces right, so it is mirrored to face Henry. Returns null until the image has loaded.
const img = Object.assign(new Image(), { src: '/assets/boar/boar.png' });
const ready = img.decode().then(() => true, () => false);
export const boarReady = ready;

// The 14-colour palette of the source image, sorted into groups we can recolour.
const FUR = ['151,94,97', '108,42,72', '100,37,67', '86,26,55', '65,8,40'];
const MANE = ['55,41,72', '41,29,56', '32,20,44'];
const FUR_BASE = [151, 94, 97], MANE_BASE = [55, 41, 72];
const PAD = 5; // empty rows on top for the boss crown

const lum = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
const mixc = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function recolour([r, g, b], tint) {
  const key = `${r},${g},${b}`;
  if (FUR.includes(key)) {
    const f = lum([r, g, b]) / lum(FUR_BASE);
    const c = tint.body.map(v => v * f);
    return (f < 0.9 ? mixc(c, tint.mane, 0.25) : c).map(clamp);
  }
  if (MANE.includes(key)) {
    const f = lum([r, g, b]) / lum(MANE_BASE);
    return tint.mane.map(v => clamp(v * f));
  }
  return null; // outline, eye, tusks and snout keep their colours
}

const CROWN = [
  'g...g...g',
  'gg.gRg.gg',
  'gGggggggg',
  'ggGgggGgg',
  'ggggggggg',
];

function drawCrown(g, cx, cy) {
  const col = { g: '#ffce3c', G: '#fff2a0', R: '#dc323c' };
  const on = (x, y) => CROWN[y] && CROWN[y][x] && CROWN[y][x] !== '.';
  g.fillStyle = '#1a1214'; // outline first, one pixel around every crown pixel
  CROWN.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!on(x + dx, y + dy)) g.fillRect(cx + x + dx, cy + y + dy, 1, 1);
  }));
  CROWN.forEach((row, y) => [...row].forEach((ch, x) => {
    if (col[ch]) { g.fillStyle = col[ch]; g.fillRect(cx + x, cy + y, 1, 1); }
  }));
}

function build(tint, boss) {
  const sx = 6, sy = 7, w = 50, h = 50; // trimmed box of the source image
  const c = document.createElement('canvas');
  c.width = w; c.height = h + PAD;
  const g = c.getContext('2d');
  g.translate(w, 0); g.scale(-1, 1);
  g.drawImage(img, sx, sy, w, h, 0, PAD, w, h);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (tint) {
    const d = g.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      if (!d.data[i + 3]) continue;
      const n = recolour([d.data[i], d.data[i + 1], d.data[i + 2]], tint);
      if (n) d.data.set(n, i);
    }
    g.putImageData(d, 0, 0);
  }
  if (boss) drawCrown(g, 9, PAD + 4); // on the head, in front of the mane
  return c;
}

const cache = new Map();
/** tint: null keeps the original colours, otherwise { body:[r,g,b], mane:[r,g,b] }. */
export function pixelBoar(key, tint, boss) {
  if (!img.complete || !img.naturalWidth) return null;
  const k = `${key}-${boss}`;
  if (!cache.has(k)) cache.set(k, build(tint, boss));
  return cache.get(k);
}
