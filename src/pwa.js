// Installable app + offline play: registers the service worker built by pwa/plugin.js.
// Only in production builds: in `npm run dev` a cached copy would hide your edits.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(err => console.warn('Service worker failed:', err));
  });
}
