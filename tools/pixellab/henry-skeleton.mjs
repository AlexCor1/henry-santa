// Animate the final Henry with PixelLab "animate with skeleton" (exactly 3 posed frames per call).
// Usage: node tools/pixellab/henry-skeleton.mjs <name>   (poses in tools/pixellab/henry-skeleton.json)
// Frames are saved FIRST to public/assets/generated/anim/henry_skel_<name>_<i>.png.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const name = process.argv[2] ?? 'punch';
const cfg = JSON.parse(await readFile('tools/pixellab/henry-skeleton.json', 'utf8'));
const env = Object.fromEntries((await readFile('.env', 'utf8')).split('\n')
  .map(l => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
const secret = process.env.PIXELLAB_SECRET || env.PIXELLAB_SECRET;
if (!secret) throw new Error('PIXELLAB_SECRET missing in .env');

const body = {
  image_size: { width: 64, height: 64 },
  reference_image: { type: 'base64', base64: (await readFile(cfg.reference)).toString('base64'), format: 'png' },
  skeleton_keypoints: cfg.frames,
  view: cfg.view, direction: cfg.direction,
  guidance_scale: cfg.guidanceScale,
};
const res = await fetch('https://api.pixellab.ai/v1/animate-with-skeleton', {
  method: 'POST',
  headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const text = await res.text();
if (!res.ok) { console.error('HTTP', res.status, text.slice(0, 800)); process.exit(1); }
const data = JSON.parse(text);
await mkdir('public/assets/generated/anim', { recursive: true });
for (const [i, im] of data.images.entries()) {
  const out = `public/assets/generated/anim/henry_skel_${name}_${i}.png`;
  await writeFile(out, Buffer.from((im.base64 || '').replace(/^data:image\/\w+;base64,/, ''), 'base64'));
  console.log('SAVED', out);
}
console.log('USAGE', JSON.stringify(data.usage));
