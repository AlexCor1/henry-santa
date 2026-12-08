// Pixel art boars, drawn in code so every stage tier can get its own colours.
// makeBoar(variant, boss) returns { w, h, px } where px[y][x] is [r,g,b] or null.

export const BOAR_TIERS = [
  { name: 'Sanglier sauvage', body: [132, 86, 52], mane: [62, 38, 26] },
  { name: 'Sanglier de boue', body: [110, 92, 70], mane: [52, 44, 34] },
  { name: 'Sanglier gris', body: [128, 124, 120], mane: [70, 66, 66] },
  { name: 'Sanglier des ombres', body: [64, 58, 70], mane: [30, 26, 36] },
  { name: 'Sanglier de feu', body: [190, 82, 46], mane: [110, 30, 20] },
  { name: 'Sanglier de givre', body: [150, 190, 214], mane: [70, 104, 140] },
  { name: 'Sanglier de bronze', body: [176, 112, 64], mane: [96, 58, 32] },
  { name: 'Sanglier cosmique', body: [120, 80, 190], mane: [50, 30, 100] },
];

const OUTLINE = [26, 18, 20];
const mix = (c, f) => c.map(v => Math.max(0, Math.min(255, Math.round(v * f))));

export function makeBoar(tier, boss = false) {
  const W = 42, H = 30;
  const px = Array.from({ length: H }, () => Array(W).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) px[y][x] = c; };
  const body = tier.body, dark = mix(body, 0.78), light = mix(body, 1.18), mane = tier.mane;
  const snout = [232, 150, 150], tusk = [246, 240, 222], hoof = [40, 32, 30];
  const ox = 1, oy = 2; // breathing room for the outline and crown

  // body
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const bx = (x - 25) / 12.5, by = (y - 15) / 8;
    if (bx * bx + by * by <= 1) set(x + ox, y + oy, y > 18 ? dark : y < 10 ? light : body);
  }
  // legs + hooves
  for (const lx of [14, 18, 29, 33]) for (let y = 21; y <= 25; y++)
    set(lx + ox, y + oy, y === 25 ? hoof : lx === 18 || lx === 33 ? dark : body),
    set(lx + 1 + ox, y + oy, y === 25 ? hoof : lx === 18 || lx === 33 ? dark : body),
    set(lx + 2 + ox, y + oy, y === 25 ? hoof : dark);
  // head
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const hx = (x - 10) / 7.5, hy = (y - 15) / 6;
    if (hx * hx + hy * hy <= 1) set(x + ox, y + oy, y > 18 ? dark : body);
  }
  // snout
  for (let y = 15; y <= 19; y++) for (let x = 0; x <= 4; x++) set(x + ox, y + oy, x === 0 ? mix(snout, 0.85) : snout);
  set(0 + ox, 16 + oy, OUTLINE); set(0 + ox, 18 + oy, OUTLINE);
  // tusk
  for (const [x, y] of [[7, 20], [6, 20], [5, 19], [5, 18], [4, 17]]) set(x + ox, y + oy, tusk);
  // eye + angry brow
  set(9 + ox, 13 + oy, OUTLINE); set(10 + ox, 13 + oy, OUTLINE); set(10 + ox, 12 + oy, [255, 255, 255]);
  for (const [x, y] of [[8, 11], [9, 11], [10, 12 - 1], [11, 12]]) set(x + ox, y + oy, mane);
  // ear
  for (const [x, y] of [[14, 5], [13, 6], [14, 6], [15, 6], [13, 7], [14, 7], [15, 7], [12, 8], [13, 8], [14, 8], [15, 8], [16, 8]])
    set(x + ox, y + oy, body);
  set(14 + ox, 7 + oy, snout);
  // mane along the back
  for (let x = 13; x <= 30; x++) {
    const top = Math.ceil(15 - 8 * Math.sqrt(Math.max(0, 1 - ((x - 25) / 12.5) ** 2)));
    const spike = x % 3 === 0 ? 3 : x % 3 === 1 ? 2 : 1;
    for (let y = top - spike; y <= top + 1; y++) set(x + ox, y + oy, mane);
  }
  // tail
  for (const [x, y] of [[37, 11], [38, 10], [39, 10], [39, 11]]) set(x + ox, y + oy, mane);
  // boss crown
  if (boss) {
    const gold = [255, 206, 60];
    for (let x = 7; x <= 13; x++) set(x + ox, 7 + oy, gold), set(x + ox, 6 + oy, gold);
    for (const x of [7, 10, 13]) set(x + ox, 5 + oy, gold), set(x + ox, 4 + oy, gold);
    set(10 + ox, 6 + oy, [220, 50, 60]);
  }
  // outline
  const filled = px.map(r => r.map(c => c !== null));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (filled[y][x]) continue;
    if ((filled[y]?.[x - 1]) || filled[y]?.[x + 1] || filled[y - 1]?.[x] || filled[y + 1]?.[x]) px[y][x] = OUTLINE;
  }
  return { w: W, h: H, px };
}

/** Browser only: turn a boar into a canvas you can drawImage. */
export function boarCanvas(tier, boss) {
  const { w, h, px } = makeBoar(tier, boss);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  px.forEach((row, y) => row.forEach((col, x) => {
    if (!col) return;
    const i = (y * w + x) * 4;
    img.data.set([...col, 255], i);
  }));
  g.putImageData(img, 0, 0);
  return c;
}
