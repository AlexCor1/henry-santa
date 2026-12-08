// Pixel-art 9-slice frames, drawn once at startup and handed to CSS as
// custom properties (--f-<name> and --f-<name>-down for the pressed look).
// Each frame is 9px wide: 1px outline with cut corners, 1px bevel
// (light top/left, dark bottom/right) and a flat fill. Buttons get a
// `depth` lip under them; the pressed version moves the face down instead.
// CSS uses them as border-image with slice 3 (+depth at the bottom).

const FRAMES = {
  chip:   { fill: '#141a30', light: '#2c3560', dark: '#0a0d1a' },
  plate:  { fill: 'rgba(13,16,32,0.9)', light: 'rgba(255,255,255,0.16)', dark: 'rgba(0,0,0,0.3)' },
  card:   { fill: '#222a47', light: '#36416c', dark: '#171c33', depth: 2, side: '#0d1020' },
  cardOn: { fill: '#2a2f4d', light: '#ffe27a', dark: '#c9921c', depth: 2, side: '#5c4510' },
  panel:  { fill: '#2b3350', light: '#3b4672', dark: '#222944' },
  gold:   { fill: '#ffd23f', light: '#fff2a8', dark: '#d19c17', depth: 2, side: '#8a6410' },
  dark:   { fill: '#2b3350', light: '#424e7c', dark: '#1d2340', depth: 2, side: '#0d1020' },
  purple: { fill: '#7b5bd0', light: '#a98cf0', dark: '#573ca3', depth: 2, side: '#33226a' },
  red:    { fill: '#d9473f', light: '#ff8a80', dark: '#9e2c2c', depth: 2, side: '#5e1717' },
  blue:   { fill: '#2f7fa8', light: '#7fd0f0', dark: '#1f5a7a', depth: 2, side: '#123a52' },
  green:  { fill: '#3f9a4a', light: '#8fe08f', dark: '#2a6e33', depth: 2, side: '#173f1c' },
};
const EDGE = '#05060c';
export const FRAME_PX = 9;

function draw({ fill, light, dark, depth = 0, side }, pressed) {
  const W = 9, face = 9, H = face + depth;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const top = pressed ? depth : 0; // pressed: face sits at the bottom, no lip
  const faceH = pressed ? face : face; // face height is constant
  // lip (unpressed only): side colour between the outline, below the face
  if (!pressed && depth) {
    for (let y = face - 1; y < H; y++) for (let x = 0; x < W; x++) {
      const corner = y === H - 1 && (x === 0 || x === W - 1);
      if (corner) continue;
      const edge = x === 0 || x === W - 1 || y === H - 1;
      px(x, y, edge ? EDGE : side);
    }
  }
  for (let y = 0; y < faceH; y++) for (let x = 0; x < W; x++) {
    const yy = top + y;
    const cornerOut = (y === 0 || y === faceH - 1) && (x === 0 || x === W - 1);
    if (cornerOut) continue;
    const edge = x === 0 || x === W - 1 || y === 0 || y === faceH - 1;
    if (edge) { if (!(y === faceH - 1 && !pressed && depth)) px(x, yy, EDGE); continue; }
    let col = fill;
    if (y === 1 || x === 1) col = light;
    if (y === faceH - 2 || x === W - 2) col = dark;
    if (y === 1 && x === W - 2) col = light;
    if (y === faceH - 2 && x === 1) col = dark;
    // cut inner corners a bit for a rounder pixel look
    if ((y === 1 || y === faceH - 2) && (x === 1 || x === W - 2)) col = EDGE;
    px(x, yy, col);
  }
  return c.toDataURL();
}

export function installFrames(root = document.documentElement) {
  for (const [name, f] of Object.entries(FRAMES)) {
    root.style.setProperty(`--f-${name}`, `url("${draw(f, false)}")`);
    if (f.depth) root.style.setProperty(`--f-${name}-down`, `url("${draw(f, true)}")`);
  }
  root.style.setProperty('--f-backdrop', `url("${backdrop()}")`);
}

// Tiled pattern for the letterbox around the 9:16 frame: dark checker with
// faint coins and cans, drawn at 1px and scaled up pixelated by CSS.
function backdrop() {
  const S = 48;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#0c0f1c'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#0f1324';
  for (let y = 0; y < S; y += 8) for (let x = (y / 8) % 2 ? 8 : 0; x < S; x += 16) g.fillRect(x, y, 8, 8);
  const blit = (rows, ox, oy, pal) => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(ox + x, oy + y, 1, 1); } }));
  const coin = [' ### ', '#o#o#', '#o#o#', '#o#o#', ' ### '];
  const can = [' ## ', '####', '#oo#', '#oo#', '#oo#', '####'];
  blit(coin, 6, 7, { '#': '#2a3150', o: '#1f2640' });
  blit(can, 31, 29, { '#': '#2a3150', o: '#1f2640' });
  return c.toDataURL();
}
