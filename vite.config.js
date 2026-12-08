import { defineConfig } from 'vite';
import henryPwa from './pwa/plugin.js';

export default defineConfig({
  plugins: [henryPwa()],
});
