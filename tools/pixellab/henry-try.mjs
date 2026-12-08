// One careful PixelLab generation of Henry, for iterating on his design.
// Calls the REST API directly: the JS library rejects free-trial replies (usage counted in
// "generations" instead of USD) and would throw the image away.
// Usage: node tools/pixellab/henry-try.mjs <tryNumber>
// Settings for the try come from tools/pixellab/henry-prompt.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const n = process.argv[2] ?? '1';
const env = Object.fromEntries((await readFile('.env', 'utf8')).split('\n')
  .map(l => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
const secret = process.env.PIXELLAB_SECRET || env.PIXELLAB_SECRET;
if (!secret) throw new Error('PIXELLAB_SECRET missing in .env');

const cfg = JSON.parse(await readFile('tools/pixellab/henry-prompt.json', 'utf8'));
const body = {
  description: cfg.description,
  negative_description: cfg.negativeDescription,
  image_size: cfg.imageSize,
  text_guidance_scale: cfg.textGuidanceScale,
  outline: cfg.outline, shading: cfg.shading, detail: cfg.detail,
  view: cfg.view, direction: cfg.direction,
  no_background: true,
  seed: cfg.seed,
};
// Optional: start from an earlier try so the new one keeps its look (strength 1-999, higher = closer).
if (cfg.initImage) {
  body.init_image = { type: 'base64', base64: (await readFile(cfg.initImage)).toString('base64'), format: 'png' };
  body.init_image_strength = cfg.initImageStrength ?? 300;
}
const res = await fetch('https://api.pixellab.ai/v1/generate-image-pixflux', {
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
await writeFile(`public/assets/generated/henry_try${n}.json`, JSON.stringify({ request: body, usage: data.usage }, null, 2));
console.log('SAVED', out);
console.log('USAGE', JSON.stringify(data.usage));
console.log('PNG_BASE64_START');
console.log(data.image.base64);
console.log('PNG_BASE64_END');
