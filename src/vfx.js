// Sprite Fusion pixel VFX (MIT, vendor/spritefusion-vfx) drawn onto the scene canvas.
// The effects draw into a small pixel buffer. One buffer pixel = 3 scene pixels, the same size as
// Henry's and the boars' pixels. The effects take positions in their own units (2 per buffer pixel),
// so scene coordinates are converted with u().
import impact from '../vendor/spritefusion-vfx/impact/impact.ts';
import explosion from '../vendor/spritefusion-vfx/explosion/explosion.ts';
import powerUp from '../vendor/spritefusion-vfx/power-up/power-up.ts';
import sparkle from '../vendor/spritefusion-vfx/sparkle/sparkle.ts';

const FS = 3; // scene pixels per effect pixel
const u = v => (v * 2) / FS;
const active = [];
let frame = null, colorCv, lightCv, colorG, lightG, colorImg, lightImg;
let seed = 1;
const nextSeed = () => (seed = (seed * 1103515245 + 12345) >>> 0) || 1;

function setup(W, H) {
  const w = Math.ceil(W / FS), h = Math.ceil(H / FS);
  if (frame && frame.w === w && frame.h === h) return;
  colorCv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  lightCv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  colorG = colorCv.getContext('2d'); lightG = lightCv.getContext('2d');
  colorImg = new ImageData(w, h); lightImg = new ImageData(w, h);
  frame = { w, h, ox: 0, oy: 0, color: new Uint32Array(colorImg.data.buffer), light: new Uint32Array(lightImg.data.buffer) };
}

const add = fx => { active.push(fx); if (active.length > 24) active.shift(); return fx; };

/** A punch landing at scene point (x, y). size: 1 normal, bigger for crits and Power Punch. */
export function vfxImpact(x, y, size = 1, gold = false) {
  add(impact({ x: u(x), y: u(y), angle: -0.15, size, seed: nextSeed(),
    ramp: gold ? ['#ffffff', '#fffbe0', '#ffec92', '#ffd243', '#f4a923', '#a8601a'] : undefined }));
}
/** Boss or Golden Boar knocked out, centred on x, sitting on the ground line. */
export function vfxExplosion(x, ground, size = 1) {
  add(explosion({ x: u(x), ground: u(ground), size, chunks: 14, seed: nextSeed() }));
}
/** Aura that hugs Henry's sprite. henry() returns { img, x, y, scale } for where he is drawn now. */
const PALETTES = {
  cyan: undefined,
  pink: ['#ffffff', '#ffe0f6', '#ffa6e6', '#ff5fd0', '#d43cc4', '#8a2bb0', '#4b1a7a'],
  gold: ['#ffffff', '#fffbe0', '#ffec92', '#ffd243', '#f4a923', '#c9761b', '#7a3e12'],
};
let silhouette = null;
export function vfxPowerUp(henry, palette = 'cyan') {
  const actor = {
    feet: () => { const h = henry(); return [u(h.x + 32 * FS), u(h.y + 61 * FS)]; },
    silhouette: () => {
      const h = henry();
      if (!h.img.naturalWidth) return null;
      if (!silhouette) {
        const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
        const g = c.getContext('2d'); g.drawImage(h.img, 0, 0);
        silhouette = new Uint32Array(g.getImageData(0, 0, 64, 64).data.buffer);
      }
      return { x: Math.round(h.x / FS), y: Math.round(h.y / FS), w: 64, h: 64, data: silhouette };
    },
  };
  add(powerUp({ actor, palette: PALETTES[palette], seed: nextSeed() }));
}
/** Twinkling star flares around scene point (x, y). */
export function vfxSparkle(x, y, size = 1) {
  add(sparkle({ x: u(x), y: u(y), size: 19 * size, flares: 7, seed: nextSeed() }));
}

/** Step every effect and draw them over the scene. Costs nothing when no effect is running. */
export function drawVfx(ctx, dt) {
  if (!active.length) return;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  setup(W, H);
  for (let i = active.length - 1; i >= 0; i--) {
    active[i].update(dt);
    if (active[i].done()) active.splice(i, 1);
  }
  if (!active.length) return;
  frame.color.fill(0); frame.light.fill(0);
  for (const fx of active) fx.draw(frame);
  colorG.putImageData(colorImg, 0, 0);
  lightG.putImageData(lightImg, 0, 0);
  const smooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(colorCv, 0, 0, frame.w * FS, frame.h * FS);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85;
  ctx.drawImage(lightCv, 0, 0, frame.w * FS, frame.h * FS);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = smooth;
}
