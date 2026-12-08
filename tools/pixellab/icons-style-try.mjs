// One PixelLab Bitforge generation of an icon sheet that copies the style of a reference image.
// Direct REST call (the JS library drops free-trial images). Usage: node tools/pixellab/icons-style-try.mjs <tryNumber>
// Settings come from tools/pixellab/icons-style-prompt.json.
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const n = process.argv[2] ?? '1';
const env = Object.fromEntries((await readFile('.env', 'utf8')).split('\n')
  .map(l => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
const secret = process.env.PIXELLAB_SECRET || env.PIXELLAB_SECRET;
if (!secret) throw new Error('PIXELLAB_SECRET missing in .env');

const cfg = JSON.parse(await readFile('tools/pixellab/icons-style-prompt.json', 'utf8'));
const body = {
  description: cfg.description,
  negative_description: cfg.negativeDescription,
  image_size: cfg.imageSize,
  text_guidance_scale: cfg.textGuidanceScale,
  style_strength: cfg.styleStrength,
  outline: cfg.outline, shading: cfg.shading, detail: cfg.detail,
  no_background: true,
  style_image: { type: 'base64', base64: (await readFile(cfg.styleImage)).toString('base64'), format: 'png' },
};
const res = await fetch('https://api.pixellab.ai/v1/generate-image-bitforge', {
  method: 'POST',
  headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const text = await res.text();
if (!res.ok) { console.error('HTTP', res.status, text.slice(0, 500)); process.exit(1); }
const data = JSON.parse(text);
await mkdir('public/assets/generated', { recursive: true });
const out = `public/assets/generated/icons_style_try${n}.png`;
await writeFile(out, Buffer.from(data.image.base64, 'base64'));
delete body.style_image.base64; body.style_image.file = cfg.styleImage;
await writeFile(`public/assets/generated/icons_style_try${n}.json`, JSON.stringify({ request: body, usage: data.usage }, null, 2));
console.log('SAVED', out);
console.log('USAGE', JSON.stringify(data.usage));
