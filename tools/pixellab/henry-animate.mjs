// Animate the final Henry sprite with PixelLab "animate with text" (64x64, 4 frames per call).
// Usage: node tools/pixellab/henry-animate.mjs <name>      e.g. punch
// Settings come from tools/pixellab/henry-animate.json -> animations[<name>].
// Frames are saved FIRST to public/assets/generated/anim/henry_<name>_<i>.png, then printed as base64.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const name = process.argv[2];
const cfg = JSON.parse(await readFile('tools/pixellab/henry-animate.json', 'utf8'));
const anim = cfg.animations[name];
if (!anim) throw new Error(`Unknown animation "${name}". Known: ${Object.keys(cfg.animations).join(', ')}`);

const env = Object.fromEntries((await readFile('.env', 'utf8')).split('\n')
  .map(l => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
const secret = process.env.PIXELLAB_SECRET || env.PIXELLAB_SECRET;
if (!secret) throw new Error('PIXELLAB_SECRET missing in .env');

const ref = { type: 'base64', base64: (await readFile(cfg.reference)).toString('base64'), format: 'png' };
const body = {
  description: cfg.description,
  action: anim.action,
  negative_description: anim.negative ?? cfg.negative ?? '',
  image_size: { width: 64, height: 64 },
  n_frames: 4,
  view: cfg.view, direction: cfg.direction,
  text_guidance_scale: anim.textGuidance ?? cfg.textGuidance ?? 8,
  image_guidance_scale: anim.imageGuidance ?? cfg.imageGuidance ?? 1.4,
  reference_image: ref,
};
const res = await fetch('https://api.pixellab.ai/v1/animate-with-text', {
  method: 'POST',
  headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const text = await res.text();
if (!res.ok) { console.error('HTTP', res.status, text.slice(0, 500)); process.exit(1); }
const data = JSON.parse(text);

await mkdir('public/assets/generated/anim', { recursive: true });
const b64 = data.images.map(im => (im.base64 || '').replace(/^data:image\/\w+;base64,/, ''));
for (const [i, b] of b64.entries()) {
  const out = `public/assets/generated/anim/henry_${name}_${i}.png`;
  await writeFile(out, Buffer.from(b, 'base64'));
  console.log('SAVED', out);
}
console.log('USAGE', JSON.stringify(data.usage));
for (const [i, b] of b64.entries()) { console.log(`FRAME_${i}_START`); console.log(b); console.log(`FRAME_${i}_END`); }
