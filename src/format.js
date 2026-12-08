import { settings } from './settings.js';
const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function fmt(n) {
  if (!isFinite(n)) return '∞';
  if (Math.abs(n) < 1000) return Math.floor(n).toString();
  if (settings.sci && Math.abs(n) >= 1e6) return n.toExponential(2).replace('+', '');
  let tier = Math.floor(Math.log10(Math.abs(n)) / 3);
  if (Math.abs(n) / 10 ** (tier * 3) >= 999.5) tier++; // 999,999 shows as 1.00M, not 1000K
  if (tier < SUFFIXES.length) {
    const scaled = n / 10 ** (tier * 3);
    return scaled.toFixed(scaled < 10 ? 2 : scaled < 100 ? 1 : 0) + SUFFIXES[tier];
  }
  return n.toExponential(2).replace('+', '');
}

export function fmtTime(sec) {
  sec = Math.floor(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${s}s` : `${s}s`;
}
