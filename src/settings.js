// Player settings, saved on their own so a save wipe keeps them.
const KEY = 'henry-settings';
const DEFAULTS = { music: true, sfx: true, vibe: true, lowfx: false, sci: false };
export const settings = Object.assign({}, DEFAULTS, (() => {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
})());
if (localStorage.getItem('henry-muted') === '1' && !localStorage.getItem(KEY)) settings.sfx = false; // old mute button
export function setSetting(k, v) {
  settings[k] = v;
  localStorage.setItem(KEY, JSON.stringify(settings));
}
