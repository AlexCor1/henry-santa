// Generate a pixel art sprite with PixelLab.
// Usage: npm run sprite -- "description" [width] [height] [out.png]
// Needs PIXELLAB_SECRET in .env (copy .env.example to .env).
import { PixelLabClient } from '@pixellab-code/pixellab';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const [description, w = '64', h = '64', out = 'public/assets/generated/sprite.png'] = process.argv.slice(2);
if (!description) {
  console.error('Usage: npm run sprite -- "description" [width] [height] [out.png]');
  process.exit(1);
}

const client = PixelLabClient.fromEnvFile ? PixelLabClient.fromEnvFile('.env') : PixelLabClient.fromEnv();
const res = await client.generateImagePixflux({
  description,
  imageSize: { width: Number(w), height: Number(h) },
  noBackground: true,
});
await mkdir(path.dirname(out), { recursive: true });
await res.image.saveToFile(out);
console.log('Saved', out);
