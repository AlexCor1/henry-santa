// Repaint only part of an existing Henry sprite with PixelLab inpaint (e.g. bulk up the body,
// keep the head). White pixels in the mask are repainted, black ones are kept.
// Usage: node tools/pixellab/henry-inpaint.mjs <tryNumber>
// Settings come from tools/pixellab/henry-inpaint.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const n = process.argv[2] ?? '1';
const env = Object.fromEntries((await readFile('.env', 'utf8')).split('\n')
  .map(l => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
const secret = process.env.PIXELLAB_SECRET || env.PIXELLAB_SECRET;
if (!secret) throw new Error('PIXELLAB_SECRET missing in .env');

const cfg = JSON.parse(await readFile('tools/pixellab/henry-inpaint.json', 'utf8'));
const img = async p => ({ type: 'base64', base64: (await readFile(p)).toString('base64'), format: 'png' });
const body = {
  description: cfg.description,
  negative_description: cfg.negativeDescription,
  image_size: cfg.imageSize,
  text_guidance_scale: cfg.textGuidanceScale,
  outline: cfg.outline, shading: cfg.shading, detail: cfg.detail,
  view: cfg.view, direction: cfg.direction,
  no_background: true,
  inpainting_image: await img(cfg.image),
  mask_image: await img(cfg.mask),
};
const res = await fetch('https://api.pixellab.ai/v1/inpaint', {
  method: 'POST',
  headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const text = await res.text();
if (!res.ok) { console.error('HTTP', res.status, text.slice(0, 500)); process.exit(1); }
const data = JSON.parse(text);

await mkdir('public/assets/generated', { recursive: true });
const out = `public/assets/generated/henry_try${n}.png`;
await writeFile(out, Buffer.from(data.image.base64, 'base64'));
console.log('SAVED', out);
console.log('USAGE', JSON.stringify(data.usage));
console.log('PNG_BASE64_START');
console.log(data.image.base64);
console.log('PNG_BASE64_END');
