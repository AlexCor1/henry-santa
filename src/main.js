import {
  state, mods, UPGRADES, events, tick, hit, save, rebirth, wipe, retryBoss, claimOffline,
  clickDamage, autoDps, critChance, upgradeEffect, bulkCost, buyBulk, legendGain, xpToNext,
  BOSS_CYCLE, BOSS_SECONDS, punch as doPunch, powerPunch, drink, combo, comboMult,
  DRINKS, DRINK_SECONDS, SUGAR_SECONDS, POWER_COOLDOWN, baseClickDamage, baseAutoDps,
  resumeOffline, areaOf, areaIndex, ACHIEVEMENTS, ACH_BONUS, GOLDEN_SECONDS, drinkSeconds, RUSH_TIME,
} from './game.js';
import { holdRepeat } from './hold.js';
import { initMetaUi, update as metaUpdate, onEvent as metaEvent, tapChest } from './metaUi.js';
import { PETS } from './meta.js';
import { settings } from './settings.js';
import { fmt, fmtTime } from './format.js';
import { BOAR_TIERS, boarCanvas } from './boar.js';
import { pixelBoar } from './boarSprite.js';
import { vfxImpact, vfxExplosion, vfxPowerUp, vfxSparkle, drawVfx } from './vfx.js';
import { buildBackground, drawBackground, BG_SCALE } from './background.js';
import { icon, iconUrl, iconCanvas } from './icons.js';
import { sfx, buzz, unlockAudio, setSong, pauseAudio, resumeAudio } from './audio.js';
import { installFrames } from './frames.js';

installFrames();

const $ = id => document.getElementById(id);
const app = $('app');
const scene = $('scene');
const ctx = scene.getContext('2d');
const fxCanvas = $('fx');
const fx = fxCanvas.getContext('2d');
const PIXEL_FONT = '"Press Start 2P", monospace';
const rand = (a, b) => a + Math.random() * (b - a);
const ease = t => 1 - (1 - t) ** 3;

// Fill every <span class="ico-slot" data-icon="..."> with its pixel icon.
for (const el of document.querySelectorAll('.ico-slot')) el.innerHTML = icon(el.dataset.icon);

// ---------- art ----------
// Henry: the final PixelLab sprite (try 6, recoloured), 64x64, facing the boars, feet on row 60.
// One clean sprite; every move (idle bob, punch lunge, cheer hop, drinking step) is a whole-pixel move in code.
const SPRITE_SCALE = 3, HENRY_PX = 64, HENRY_FEET = 61;
const henryImg = Object.assign(new Image(), { src: '/assets/henry/henry.png' });
let drinkPose = 0, powerPose = 0;
const henryAt = { img: henryImg, x: -36, y: 0 }; // where Henry was last drawn (scene pixels), for effects that hug him

// One backdrop per area, built the first time Henry gets there.
const bgCache = new Map();
function areaBackground(id) {
  if (!bgCache.has(id)) bgCache.set(id, buildBackground(scene.width, scene.height, id));
  return bgCache.get(id);
}
// PixelLab backdrops per area (public/assets/bg/<area>.png). Areas without one use the code-drawn landscape.
const AREA_ART = []; // e.g. ['meadow']: the person preferred the code-drawn backdrops (2026-12-07)
const areaArtImgs = new Map();
function areaArt(id) {
  if (!AREA_ART.includes(id)) return null;
  if (!areaArtImgs.has(id)) areaArtImgs.set(id, Object.assign(new Image(), { src: `/assets/bg/${id}.png` }));
  const img = areaArtImgs.get(id);
  return img.complete && img.naturalWidth ? img : null;
}
const weather = []; // snow, leaves, embers, neon sparks (scene pixels)

const GOLDEN = { name: 'Sanglier doré', body: [255, 208, 64], mane: [214, 140, 24] };
const boarCache = new Map();
function boarSprite(tier, boss, golden) {
  // PixelLab boar, recoloured per tier (tier 0 keeps its own colours); the code-drawn boar is only a fallback while it loads.
  const art = pixelBoar(golden ? 'gold' : tier, golden ? GOLDEN : tier ? BOAR_TIERS[tier] : null, boss);
  if (art) return art;
  const key = `${tier}-${boss}-${!!golden}`;
  if (!boarCache.has(key)) boarCache.set(key, boarCanvas(golden ? GOLDEN : BOAR_TIERS[tier], boss));
  return boarCache.get(key);
}

// ---------- effect state ----------
let bossIntro = false, roar = 0;
let time = 0, shake = 0, punch = 0, hurt = 0, cheer = 0, enter = 1, critFlash = 0;
let levelFx = null, bossFx = null, bannerFx = null, powerFx = null, slowmo = 0, comboPop = 0;
const dying = [], rings = [];
let autoAcc = 0, autoTimer = 0, coinSoundCd = 0;
let boarBox = { x: 200, y: 180, w: 140, h: 100 };
const sceneParts = []; // sparks, dust (scene pixels)
const floaters = []; // damage numbers (scene pixels)
let fxDirty = true;
const fxParts = []; // confetti, coins, stars (fx canvas CSS pixels)

// ---------- fx canvas sizing ----------
function sizeFx() {
  const r = app.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  fxCanvas.width = Math.round(r.width * dpr); fxCanvas.height = Math.round(r.height * dpr);
  fx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fx.imageSmoothingEnabled = false;
}
addEventListener('resize', sizeFx); sizeFx();
// Layout boxes are cached: reading them every frame would force the browser to lay out the page.
let rects = null;
const getRects = () => (rects ??= { app: app.getBoundingClientRect(), scene: scene.getBoundingClientRect() });
new ResizeObserver(() => { rects = null; }).observe(scene);
// The scene fills whatever height the arena has (the menu sheet no longer takes room), at 360 pixels wide.
// Its height snaps to whole 3-pixel steps so Henry and the boars keep square pixels.
function fitScene() {
  const r = $('arena').getBoundingClientRect();
  if (!r.width || !r.height) return;
  const h = Math.max(288, Math.round((scene.width * r.height) / r.width / 3) * 3);
  if (h !== scene.height) { scene.height = h; bgCache.clear(); }
  rects = null;
}
new ResizeObserver(fitScene).observe($('arena'));
fitScene();
// The action bar height anchors the sheet and the toasts.
new ResizeObserver(() => app.style.setProperty('--ab-h', $('actionbar').offsetHeight + 'px')).observe($('actionbar'));
addEventListener('resize', () => { rects = null; });
const appRect = () => getRects().app;
/** Scene pixel -> fx canvas CSS pixel */
function sceneToFx(x, y) {
  const a = appRect(), s = getRects().scene;
  return { x: s.left - a.left + (x / scene.width) * s.width, y: s.top - a.top + (y / scene.height) * s.height };
}
/** Centre of a DOM element in fx canvas CSS pixels */
function elCenter(el) {
  const a = appRect(), r = el.getBoundingClientRect();
  return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 };
}
const fxW = () => appRect().width, fxH = () => appRect().height;

// ---------- input ----------
scene.addEventListener('pointerdown', e => {
  unlockAudio();
  if (sheetOpen) { setSheet(false); return; } // tapping the fight closes the menu first
  {
    const rect = getRects().scene;
    const x = ((e.clientX - rect.left) / rect.width) * scene.width, y = ((e.clientY - rect.top) / rect.height) * scene.height;
    if (chestBox && x >= chestBox.x && x <= chestBox.x + chestBox.w && y >= chestBox.y && y <= chestBox.y + chestBox.h) {
      const cx = chestBox.x + chestBox.w / 2, cy = chestBox.y + chestBox.h / 2;
      const text = tapChest();
      if (text) {
        vfxExplosion(cx, chestBox.y + chestBox.h - 10, 0.7); vfxSparkle(cx, cy, 1.2);
        const p = sceneToFx(cx, cy);
        sparkle(p.x, p.y, 24); coinsTo(p, 10);
        fxParts.push({ x: p.x, y: p.y - 20, vx: 0, vy: -50, g: 0, life: 1.1, max: 1.1, text, color: '#ffd23f' });
      }
      return;
    }
  }
  const r = doPunch();
  const rect = getRects().scene;
  const x = ((e.clientX - rect.left) / rect.width) * scene.width;
  const y = ((e.clientY - rect.top) / rect.height) * scene.height;
  hitFx(r, x, y);
  if (combo.count % 10 === 0) { sfx('combo'); comboPop = 0.3; }
  $('tap-hint').hidden = true;
});

/** Sparks, number, shake and sound for one hit. size: 1 normal, 0.6 turbo, 3 power punch. */
function hitFx(r, x, y, size = 1) {
  // Fast taps add up into one growing number instead of a pile of small ones. Crits and Power Punches stay on their own.
  const kind = r.crit || size > 1 ? null : size < 1 ? 'turbo' : 'tap';
  const m = kind && floaters.find(f => f.merge === kind && f.max - f.life < 0.5);
  if (m) { m.sum += r.dmg; m.n++; m.text = fmt(m.sum); m.life = m.max; m.y = m.y0; }
  else floaters.push({ x: x + rand(-10, 10), y: y - 10, y0: y - 10, text: fmt(r.dmg), sum: r.dmg, n: 1, merge: kind, crit: r.crit, small: size < 1, big: size > 1, life: 0.9, max: 0.9 });
  const sx = boarBox.x + boarBox.w * 0.15, sy = boarBox.y + boarBox.h * 0.55;
  vfxImpact(sx, sy, size > 1 ? 2.2 : r.crit ? 1.4 : size < 1 ? 0.5 : 0.8, size > 1 || r.crit);
  shake = Math.max(shake, r.crit ? 10 : 4 * size);
  punch = 0.12; hurt = 0.12;
  if (size < 1) return;
  if (r.crit) { critFlash = 0.15; sfx('crit'); buzz(15); } else sfx('punch');
}

$('power-btn').onclick = () => {
  unlockAudio();
  const r = powerPunch();
  if (!r) { bounce($('power-btn'), 'nope'); return; }
  hitFx(r, boarBox.x + boarBox.w * 0.4, boarBox.y + 20, 3);
  slowmo = 0.45; critFlash = 0.25; shake = 22;
  rings.push({ x: boarBox.x + boarBox.w * 0.2, y: boarBox.y + boarBox.h * 0.55, t: 0 });
  powerFx = { t: 0 };
  powerPose = 0.5; sfx('power'); buzz([20, 30, 80]);
};

$('drink-btn').onclick = () => {
  unlockAudio();
  const d = drink();
  if (!d) { bounce($('drink-btn'), 'nope'); return; }
};


// Rebirth: the crown chip in the HUD is the button. It glows with a dot once stage 25 is reached.
const REBIRTH_AT = 25;
function showRebirth() {
  unlockAudio();
  const g = legendGain();
  openModal(g ? `
    <div class="card fr d f-card pop-in rb-card">
      <div class="card-title">${icon('legend')}Renaissance</div>
      <p>Henry recommence à l'étape ${Math.max(1, Math.floor(mods.startStage()))}. L'or et les améliorations repartent à zéro. Les animaux, les atouts et les trophées restent.</p>
      <p>Tu gagnes <b>+${g} Légende</b> (+10% de dégâts chacune, pour toujours) et <b>+${g} point${g > 1 ? 's' : ''} d'atout</b>.</p>
      <button id="rebirth" class="big fr d f-purple">Renaître pour +${g}</button>
      <button id="rb-close" class="big fr d f-dark">Pas maintenant</button>
    </div>` : `
    <div class="card fr d f-card pop-in rb-card">
      <div class="card-title">${icon('legend')}Renaissance</div>
      <p>La renaissance se débloque quand Henry atteint l'<b>étape ${REBIRTH_AT}</b>. Elle donne des points de Légende: +10% de dégâts chacun, pour toujours.</p>
      <div class="bar rb"><div id="rbbar" style="width:${Math.min(100, (100 * state.maxStage) / REBIRTH_AT)}%"></div><span>ÉTAPE ${state.maxStage} / ${REBIRTH_AT}</span></div>
      <button id="rb-close" class="big fr d f-dark">OK</button>
    </div>`, root => {
    root.querySelector('#rb-close').onclick = closeModal;
    const btn = root.querySelector('#rebirth');
    if (btn) btn.onclick = () => {
      closeModal();
      if (!rebirth()) return;
      toast('legend', 'Henry renaît, plus fort que jamais!');
      levelFx = { t: 0, title: 'RENAISSANCE!', sub: `Légende ${state.legend}` };
      burst(fxW() / 2, fxH() * 0.4, 60);
      sfx('level');
      updateUi();
    };
  });
}
$('legend-stat').onclick = showRebirth;
function wipeSave() { wipe(); renderTrophies(); closeModal(); toast('mute', 'Sauvegarde effacée.'); updateUi(); }

// Two-tap confirm on the button itself (no browser dialogs).
const pending = {};
function confirmInline(id, label) {
  const btn = $(id);
  if (pending[id]) { clearTimeout(pending[id].t); btn.textContent = pending[id].text; delete pending[id]; return true; }
  pending[id] = { text: btn.textContent, t: setTimeout(() => { btn.textContent = pending[id].text; delete pending[id]; }, 3000) };
  btn.textContent = label;
  return false;
}

// menu sheet: Shop, Pets, Quests, Perks and Trophy slide up from behind the action bar
let sheetOpen = false;
/** True when that tab pane is on screen (sheet open and that tab picked). Dots hide only then. */
const paneSeen = id => sheetOpen && !$(id).hidden;
function setSheet(open) {
  sheetOpen = open;
  $('sheet').classList.toggle('open', open);
  $('sheet').setAttribute('aria-hidden', String(!open));
  $('sheet-btn').classList.toggle('open', open);
  $('sheet-btn').setAttribute('aria-expanded', String(open));
  if (open) $('panel').scrollTop = 0;
  buzz(10);
  updateUi();
}
$('sheet-btn').onclick = () => { unlockAudio(); setSheet(!sheetOpen); };
$('sheet-close').onclick = () => setSheet(false);
// Swipe left / right in the menu to change tab, swipe down (from the top of a list) to close it.
{
  let sx = 0, sy = 0, top = true, on = false;
  const sheet = $('sheet');
  sheet.addEventListener('touchstart', e => {
    const t = e.touches[0]; sx = t.clientX; sy = t.clientY; on = e.touches.length === 1;
    top = $('panel').scrollTop <= 0 || !$('panel').contains(e.target);
  }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (!on) return;
    const dy = e.touches[0].clientY - sy, dx = e.touches[0].clientX - sx;
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) e.preventDefault(); // a sideways swipe is a tab change, not browser "back"
    if (top && dy > 0 && dy > Math.abs(dx)) { sheet.style.transition = 'none'; sheet.style.transform = `translateY(${dy * 0.6}px)`; } // follows the finger down
  }, { passive: false });
  sheet.addEventListener('touchend', e => {
    if (!on) return; on = false;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    sheet.style.transition = ''; sheet.style.transform = '';
    if (top && dy > 70 && dy > Math.abs(dx) * 1.3) { setSheet(false); return; }
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const tabs = [...document.querySelectorAll('.tab')];
      const i = tabs.findIndex(x => x.classList.contains('active'));
      const next = tabs[Math.max(0, Math.min(tabs.length - 1, i + (dx < 0 ? 1 : -1)))];
      if (next !== tabs[i]) next.click();
    }
  });
  sheet.addEventListener('touchcancel', () => { on = false; sheet.style.transition = ''; sheet.style.transform = ''; });
}

// tabs
for (const t of document.querySelectorAll('.tab')) {
  t.onclick = () => {
    document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
    document.querySelectorAll('.tabpane').forEach(p => (p.hidden = p.id !== t.dataset.tab));
    $('panel').scrollTop = 0;
    updateUi();
  };
}

// buy modes
let buyMode = 1;
for (const b of document.querySelectorAll('.mode')) {
  b.onclick = () => {
    buyMode = b.dataset.mode === 'max' ? 'max' : Number(b.dataset.mode);
    document.querySelectorAll('.mode').forEach(x => x.classList.toggle('active', x === b));
    updateUi();
  };
}

// retry boss
$('retry').onclick = () => { unlockAudio(); retryBoss(); };

// ---------- shop ----------
const cards = {};
for (const u of UPGRADES) {
  const card = document.createElement('button');
  card.className = 'upgrade fr d f-card';
  card.innerHTML = `
    ${icon(u.id, 'lg')}
    <div class="info">
      <div class="name"><span class="nm">${u.name}</span><span class="lvl"></span></div>
      <div class="effect"></div>
    </div>
    <div class="price fr">${icon('gold')}<span class="cost"></span><small class="count"></small><div class="afford"><div></div></div></div>`;
  const buy = () => {
    unlockAudio();
    const n = buyBulk(u, buyMode);
    if (!n) { bounce(card, 'nope'); return false; }
    sfx('buy');
    bounce(card, 'bought');
    const c = elCenter(card);
    sparkle(c.x, c.y, 18);
    fxParts.push({ x: c.x, y: c.y - 10, vx: 0, vy: -50, g: 0, life: 0.9, max: 0.9, text: `+${n} Nv`, color: '#6fd36f' });
    updateUi();
    return true;
  };
  card.onclick = buy;
  holdRepeat(card, buy);
  $('upgrades').append(card);
  cards[u.id] = card;
}
// Restart a CSS animation without forcing a synchronous layout (no offsetWidth read).
function bounce(el, cls) {
  if (el._bounce) return; // already restarting this frame
  el.classList.remove(cls);
  el._bounce = requestAnimationFrame(() => { el._bounce = 0; el.classList.add(cls); });
}

// ---------- toasts ----------
function toast(iconName, msg) {
  const t = document.createElement('div');
  t.className = 'toast fr d f-gold';
  t.innerHTML = `${icon(iconName)}<span>${msg}</span>`;
  $('toasts').append(t);
  setTimeout(() => t.classList.add('out'), 1600);
  setTimeout(() => t.remove(), 2000);
  while ($('toasts').children.length > 1) $('toasts').firstChild.remove(); // one small pill at a time
}

// ---------- particles ----------
const CONFETTI = ['#ffd23f', '#6fd36f', '#e5534b', '#8cc8f0', '#c58cf0', '#ffffff'];
function burst(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), v = rand(120, 380);
    fxParts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 420, life: rand(0.8, 1.5), size: rand(3, 6), color: CONFETTI[i % CONFETTI.length], spin: rand(-8, 8), rot: 0 });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    fxParts.push({ x, y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, g: 120, life: 1, icon: 'xp', scale: 2 });
  }
}
function sparkle(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), v = rand(60, 200);
    fxParts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 200, life: rand(0.3, 0.6), size: rand(2, 4), color: Math.random() < 0.5 ? '#ffd23f' : '#ffffff' });
  }
}
function coinsTo(from, count) {
  const target = elCenter($('gold-stat').querySelector('.ico'));
  for (let i = 0; i < count; i++)
    fxParts.push({ x: from.x, y: from.y, vx: rand(-140, 140), vy: rand(-260, -120), g: 600, life: 2, icon: 'gold', scale: 2, home: target, delay: 0.25 + i * 0.03, age: 0 });
}

// Light particles that give each area some life.
function drawWeather(kind, dt, W, H, ground) {
  const rate = { snow: 14, leaves: 3, embers: 9, neon: 2 }[kind] ?? 0;
  if (Math.random() < rate * dt) {
    if (kind === 'snow') weather.push({ x: rand(0, W + 60), y: -6, vx: rand(-25, -8), vy: rand(25, 45), size: Math.random() < 0.3 ? 6 : 3, color: '#ffffff', kind });
    if (kind === 'leaves') weather.push({ x: rand(0, W + 60), y: -6, vx: rand(-40, -15), vy: rand(30, 50), size: 6, color: Math.random() < 0.5 ? '#e0572a' : '#f2c040', kind });
    if (kind === 'embers') weather.push({ x: rand(0, W), y: ground + rand(0, 30), vx: rand(-10, 10), vy: rand(-60, -30), size: 3, color: Math.random() < 0.5 ? '#ff9a30' : '#ffcf50', kind, life: rand(2, 4) });
    if (kind === 'neon') weather.push({ x: rand(0, W), y: rand(20, ground - 40), vx: 0, vy: 0, size: 3, color: Math.random() < 0.5 ? '#ff5fb8' : '#5ff0ff', kind, life: 0.4 });
  }
  for (let i = weather.length - 1; i >= 0; i--) {
    const p = weather[i];
    p.x += (p.vx + (p.kind === 'leaves' ? Math.sin(time * 3 + p.y * 0.05) * 30 : 0)) * dt; p.y += p.vy * dt;
    if (p.life !== undefined) p.life -= dt;
    if (p.kind !== kind || p.y > H || p.x < -10 || p.life <= 0) { weather.splice(i, 1); continue; }
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.life !== undefined ? Math.min(1, p.life * 2) : 0.9;
    ctx.fillRect(Math.round(p.x / 3) * 3, Math.round(p.y / 3) * 3, p.size, p.kind === 'leaves' ? 3 : p.size);
  }
  ctx.globalAlpha = 1;
}

// ---------- events from the game ----------
function handleEvents() {
  let levelTo = 0;
  while (events.length) {
    const ev = events.shift();
    if (ev.type === 'kill') onKill(ev);
    if (ev.type === 'level') levelTo = ev.level;
    if (ev.type === 'boss') { bossFx = { t: 0, name: ev.name, title: ev.rush ? 'RUSH DE BOSS!' : 'COMBAT DE BOSS!' }; bossIntro = true; sfx('boss'); buzz([40, 60, 40]); }
    if (ev.type === 'rushNext') { bossFx = { t: 0, name: ev.name, title: `BOSS ${ev.n} SUR ${ev.of}` }; bossIntro = true; enter = 0; sfx('boss'); }
    if (ev.type === 'rushWin') { toast('chest', 'Rush de boss réussi! Gros coffre!'); burst(fxW() / 2, fxH() * 0.35, 70); sfx('sugar'); }
    metaEvent(ev);
    if (ev.type === 'bossFail') { sfx('fail'); toast('boss', "Le boss s'est enfui!"); }
    if (ev.type === 'drink') onDrink(ev);
    if (ev.type === 'sugar') onSugar();
    if (ev.type === 'golden') { vfxSparkle(scene.width - 90, scene.height - 120, 1.2); sfx('coin'); buzz(30); }
    if (ev.type === 'goldenEscape') { toast('gold', 'Le Sanglier doré a filé...'); sfx('fail'); }
    if (ev.type === 'area') onArea(ev.area);
    if (ev.type === 'ach') onAchievement(ev.ach);
    if (ev.type === 'turbo') hitFx(ev, boarBox.x + boarBox.w * rand(0.15, 0.5), boarBox.y + rand(10, 50), 0.6);
  }
  if (levelTo) onLevel(levelTo);
}

function onKill(ev) {
  const cx = boarBox.x + boarBox.w / 2, cy = boarBox.y + boarBox.h / 2;
  for (let i = 0; i < (ev.boss ? 40 : 18); i++)
    sceneParts.push({ x: cx + rand(-boarBox.w / 3, boarBox.w / 3), y: cy + rand(-20, 30), vx: rand(-80, 80), vy: rand(-120, -20), g: -20, life: rand(0.4, 0.8), size: rand(6, 12), color: Math.random() < 0.5 ? '#e8e2d0' : '#c9c1aa', dust: true });
  floaters.push({ x: cx, y: cy - 30, text: `+${fmt(ev.gold)}`, gold: true, life: 1.1, max: 1.1 });
  dying.push({ spr: boarSprite(ev.tier ?? 0, ev.boss, ev.golden), ...boarBox, t: 0, spin: rand(0.8, 1.3) * (Math.random() < 0.5 ? -1 : 1) });
  coinsTo(sceneToFx(cx, cy), ev.boss ? 14 : Math.min(6, 2 + Math.floor(Math.log10(ev.gold + 1))));
  enter = 0; cheer = Math.max(cheer, 0.45);
  sfx('kill');
  if (ev.boss || ev.golden) vfxExplosion(cx, scene.height - 38, ev.boss ? 1.2 : 0.9);
  if (ev.boss) { burst(sceneToFx(cx, cy).x, sceneToFx(cx, cy).y, 40); buzz(60); }
  if (ev.golden) {
    coinsTo(sceneToFx(cx, cy), 16);
    burst(sceneToFx(cx, cy).x, sceneToFx(cx, cy).y, 50);
    sfx('level'); buzz([30, 30, 60]);
  }
}

function onDrink(ev) {
  const h = sceneToFx(70, 150);
  for (let i = 0; i < 26; i++) // fizz bubbles rising from Henry
    fxParts.push({ x: h.x + rand(-30, 30), y: h.y + rand(-10, 40), vx: rand(-20, 20), vy: rand(-220, -90), g: -40, life: rand(0.6, 1.2), size: rand(3, 6), color: Math.random() < 0.5 ? '#ffffff' : ev.drink.color, bubble: true });
  bannerFx = { t: 0, title: `${ev.drink.name.toUpperCase()}!`, sub: `${ev.drink.desc} pendant ${drinkSeconds()}s` + (ev.chain === 2 ? '  · encore 1: RUSH DE SUCRE' : ''), color: ev.drink.color, icon: ev.drink.id };
  drinkPose = 1.1;
  vfxPowerUp(() => henryAt, 'cyan');
  sfx('fizz'); buzz(25);
}

function onArea(area) {
  bannerFx = { t: 0, title: 'NOUVELLE ZONE!', sub: area.name, color: '#8fe08f', icon: 'stage' };
  sfx('level'); buzz([30, 40, 30]);
}

function onAchievement(a) {
  toast('best', `${a.name} +${Math.round(ACH_BONUS * 100)}%`);
  sfx('buy');
  renderTrophies();
}

function onSugar() {
  levelFx = { t: 0, title: 'RUSH DE SUCRE!', sub: `DÉGÂTS x5 pendant ${SUGAR_SECONDS}s` };
  const h = sceneToFx(70, 190);
  burst(h.x, h.y, 80);
  vfxPowerUp(() => henryAt, 'pink');
  sfx('sugar'); buzz([40, 40, 40, 40, 80]);
}

function onLevel(level) {
  levelFx = { t: 0, title: 'NIVEAU SUP!', sub: `Nv ${level}  +10% DÉGÂTS` };
  cheer = 1.6;
  vfxPowerUp(() => henryAt, 'gold');
  const h = sceneToFx(70, 190);
  burst(h.x, h.y, 70);
  bounce($('level-badge'), 'pop');
  bounce($('xpbar').parentElement, 'flash');
  sfx('level');
  buzz([30, 50, 80]);
}

// ---------- day and night: a 4 minute cycle over every area ----------
const STARS = Array.from({ length: 26 }, (_, i) => ({ x: (i * 97) % 360, y: 8 + ((i * 53) % 110), p: i * 0.7 }));
function drawDayNight(W, H, ground) {
  const t = (time / 240) % 1, n = 0.5 - 0.5 * Math.cos(t * Math.PI * 2); // 0 = noon, 1 = midnight
  const night = Math.max(0, Math.min(1, (n - 0.55) / 0.35)), dusk = Math.max(0, 1 - Math.abs(n - 0.45) / 0.15);
  if (dusk > 0) { ctx.fillStyle = `rgba(255,120,60,${0.16 * dusk})`; ctx.fillRect(0, 0, W, ground); }
  if (night <= 0) return;
  ctx.fillStyle = `rgba(16,20,64,${0.45 * night})`; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff8d0';
  for (const s of STARS) {
    ctx.globalAlpha = night * (0.5 + 0.5 * Math.sin(time * 2 + s.p));
    ctx.fillRect(s.x, s.y, s.p % 2 > 1 ? 3 : 2, s.p % 2 > 1 ? 3 : 2);
  }
  ctx.globalAlpha = 1;
}

// ---------- pets: small sidekicks between Henry and the boar (PixelLab sprites, code icons while loading) ----------
const petImgs = Object.fromEntries(PETS.map(p => [p.id, Object.assign(new Image(), { src: `${import.meta.env.BASE_URL}assets/icons/${p.id}.png` })]));
// Where each pet stands (scene px, left edge) and how high it flies; drawn back to front so the cat is in front.
const PET_SPOTS = { bot: { x: 92, fly: 0 }, cat: { x: 128, fly: 0 }, pigeon: { x: 112, fly: 96 } };
function drawPets(ground) {
  for (const id of ['bot', 'pigeon', 'cat']) {
    if (!state.pets[id]) continue;
    const img = petImgs[id], ok = img.complete && img.naturalWidth;
    const pic = ok ? img : iconCanvas(id), sc = 3, spot = PET_SPOTS[id];
    const hop = Math.round(Math.max(0, Math.sin(time * 5 + spot.x)) * 2) * sc;
    const fly = spot.fly ? spot.fly + Math.round(Math.sin(time * 3) * 2) * sc : 0;
    ctx.drawImage(pic, spot.x, Math.round(ground - pic.height * sc - hop - fly + 4), pic.width * sc, pic.height * sc);
  }
}

// ---------- treasure chest on the grass: tap it to open ----------
const chestImg = Object.assign(new Image(), { src: `${import.meta.env.BASE_URL}assets/icons/chest.png` });
let chestBox = null, chestAge = 0;
function drawChest(W, H, dt) {
  if (!state.chest || !chestImg.complete || !chestImg.naturalWidth) { chestBox = null; chestAge = 0; return; }
  const big = state.chest.big, s = chestImg.naturalWidth * 2; // 1 icon pixel = 2 scene pixels
  chestAge += dt;
  const drop = Math.max(0, 1 - chestAge / 0.35); // falls in from above when it appears
  const hop = Math.floor(time * (big ? 4 : 2.5)) % 2 ? 0 : (big ? 6 : 3);
  const x = Math.round(W * 0.5 - s / 2), y = Math.round(H - s + 4 - hop - drop * 160);
  ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(x + 12, H - 8, s - 24, 6);
  if (big || Math.sin(time * 5) > 0) { // gold glow behind it
    ctx.globalAlpha = big ? 0.5 : 0.25; ctx.fillStyle = '#ffe27a';
    ctx.fillRect(x + 6, y + 12, s - 12, s - 24); ctx.fillRect(x + 12, y + 6, s - 24, s - 12);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(chestImg, x, y, s, s);
  if (Math.random() < dt * (big ? 12 : 5))
    sceneParts.push({ x: x + rand(0, s), y: y + rand(0, s * 0.6), vx: 0, vy: rand(-30, -10), g: 0, life: 0.5, size: 3, color: Math.random() < 0.5 ? '#ffffff' : '#ffe27a' });
  chestBox = { x: x - 6, y: y - 6, w: s + 12, h: s + 12 }; // generous tap area
}

// ---------- scene drawing ----------
let aura = null;
function auraCanvas(w, h) {
  if (!aura) { aura = document.createElement('canvas'); aura.width = w + 8; aura.height = h + 8; aura.getContext('2d').imageSmoothingEnabled = false; }
  return aura;
}
function drawScene(dt) {
  const W = scene.width, H = scene.height;
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (settings.lowfx) shake = 0;
  if (shake > 0) { ctx.translate(Math.round(rand(-1, 1) * shake), Math.round(rand(-1, 1) * shake)); shake = Math.max(0, shake - dt * 50); }

  // backdrop (built once). Cleared fully each frame so nothing smears.
  ctx.clearRect(-20, -20, W + 40, H + 40);
  const background = areaBackground(areaOf(state.stage).id);
  const art = areaArt(areaOf(state.stage).id);
  if (art) ctx.drawImage(art, 0, 0, art.width * BG_SCALE, art.height * BG_SCALE); // PixelLab backdrop (120x96, 3x)
  else drawBackground(ctx, background, W, H, time);
  const ground = H - 38;
  drawWeather(background.particles, dt, W, H, ground);
  drawDayNight(W, H, ground);

  // shadows
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(26, ground - 4, 90, 8);

  // Henry
  const hop = cheer > 0 ? Math.round(Math.abs(Math.sin(cheer * 9)) * 4) * SPRITE_SCALE : 0;
  drinkPose = Math.max(0, drinkPose - dt); powerPose = Math.max(0, powerPose - dt);
  const img = henryImg;
  const hw = HENRY_PX * SPRITE_SCALE, hh = HENRY_PX * SPRITE_SCALE;
  const lunge = powerPose > 0 ? 30 : punch > 0 && punch <= 0.09 ? 18 : 0;
  const hx = -36 + lunge, hy = ground - HENRY_FEET * SPRITE_SCALE + 4 - hop;
  henryAt.x = hx; henryAt.y = hy;
  if (state.sugar > 0 && img.complete) { // rainbow aura
    // Henry's outline, filled with a cycling rainbow colour (canvas filters are too slow on phones)
    const a = auraCanvas(hw, hh);
    const ag = a.getContext('2d');
    ag.globalCompositeOperation = 'source-over';
    ag.clearRect(0, 0, a.width, a.height);
    for (const [ox, oy] of [[0, 4], [8, 4], [4, 0], [4, 8]]) ag.drawImage(img, ox, oy, hw, hh);
    ag.globalCompositeOperation = 'source-in';
    ag.fillStyle = `hsl(${(time * 360) % 360}, 100%, 70%)`;
    ag.fillRect(0, 0, a.width, a.height);
    ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 12);
    ctx.drawImage(a, hx - 4, hy - 4);
    ctx.globalAlpha = 1;
    if (Math.random() < dt * 20) sceneParts.push({ x: hx + rand(20, hw - 20), y: hy + rand(0, hh), vx: rand(-20, 20), vy: rand(-90, -40), g: 0, life: 0.6, size: 3, color: CONFETTI[Math.floor(rand(0, CONFETTI.length))] });
  }
  if (img.complete && img.naturalWidth) {
    // Same idle as the boars: a one-pixel bob, no scaling or rotation, so the pixels stay crisp.
    // Punches still lunge forward and cheers still hop (both are whole-pixel moves).
    const busy = punch > 0 || powerPose > 0 || cheer > 0;
    const bob = busy ? 0 : (Math.floor(time * 4) % 2) * SPRITE_SCALE;
    const back = drinkPose > 0 ? -SPRITE_SCALE * 2 : 0; // small step back while drinking
    ctx.drawImage(img, Math.round(hx + back), Math.round(hy + bob), hw, hh);
  }
  if (punch > 0) { // swoosh
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(hx + hw - 14, hy + 33 * SPRITE_SCALE + 6, 26, 4); ctx.fillRect(hx + hw - 8, hy + 33 * SPRITE_SCALE - 4, 20, 3);
  }

  drawPets(ground);

  // boar
  const e = state.enemy;
  const spr = boarSprite(e.tier ?? 0, e.boss, e.golden);
  const big = spr.width > 45; // PixelLab boar is 50px wide, the fallback 42
  const scale = big ? (e.boss ? 3.5 : 3) : e.boss ? 4.4 : 3.4;
  const bw = spr.width * scale, bh = spr.height * scale;
  const wasIn = enter >= 1;
  enter = Math.min(1, enter + dt * (bossIntro && e.boss ? 1.4 : 4)); // bosses charge in slower and land hard
  if (bossIntro && e.boss && enter >= 1 && !wasIn) {
    bossIntro = false; roar = 0.9; shake = Math.max(shake, 14); buzz(40);
    for (let i = 0; i < 16; i++) sceneParts.push({ x: W - rand(20, 180), y: ground - rand(0, 10), vx: rand(-90, 60), vy: rand(-80, -20), g: -10, life: rand(0.4, 0.8), size: rand(6, 12), color: '#c9c1aa', dust: true });
  }
  if (!e.boss) bossIntro = false;
  const bx = W - bw + 6 + (1 - ease(enter)) * 160 + (hurt > 0 ? 10 : 0);
  const by = ground - bh + 6 + (Math.floor(time * 4) % 2) * 2;
  boarBox = { x: bx, y: by, w: bw, h: bh };
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(bx + bw * 0.2, ground - 4, bw * 0.7, 8);
  // squash and stretch on hit, anchored at the feet
  const sq = hurt > 0 ? hurt / 0.12 : 0;
  const sw = bw * (1 + 0.1 * sq), sh = bh * (1 - 0.1 * sq);
  const sxp = bx - (sw - bw) / 2, syp = by + (bh - sh);
  ctx.drawImage(spr, sxp, syp, sw, sh);
  if (hurt > 0) {
    ctx.globalAlpha = 0.6; ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(spr, sxp, syp, sw, sh);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  }
  if (e.golden && Math.random() < dt * 14) // glitter
    sceneParts.push({ x: bx + rand(10, bw - 10), y: by + rand(0, bh - 20), vx: 0, vy: rand(-30, -10), g: 0, life: 0.5, size: 3, color: Math.random() < 0.5 ? '#ffffff' : '#ffe27a' });
  // angry when hurt: throbbing vein mark + steam puffs
  if (e.hp / e.maxHp < 0.5) {
    const pulse = 1 + 0.25 * Math.abs(Math.sin(time * 8));
    const ic = iconCanvas('anger'), s2 = 3 * pulse;
    ctx.drawImage(ic, bx + bw * 0.32 - (ic.width * s2) / 2, by + bh * 0.12 - (ic.height * s2) / 2, ic.width * s2, ic.height * s2);
    if (Math.random() < dt * 6) sceneParts.push({ x: bx + bw * 0.05, y: by + bh * 0.6, vx: rand(-60, -30), vy: rand(-30, -10), g: -30, life: 0.5, size: 6, color: '#f4f4f4', dust: true });
  }

  if (roar > 0) { // boss roar bubble
    roar -= dt;
    const s2 = 1 + Math.max(0, roar - 0.7) * 3;
    ctx.save(); ctx.translate(bx + bw * 0.12, by + 14); ctx.scale(s2, s2);
    ctx.font = `14px ${PIXEL_FONT}`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#1a1214';
    ctx.globalAlpha = Math.min(1, roar * 3);
    ctx.strokeText('GROAR!', 0, 0); ctx.fillStyle = '#ff6b5e'; ctx.fillText('GROAR!', 0, 0);
    ctx.restore(); ctx.globalAlpha = 1;
  }

  // knocked-out boars spin away with stars, then poof
  for (let i = dying.length - 1; i >= 0; i--) {
    const d = dying[i];
    d.t += dt;
    if (d.t > 0.7) {
      for (let k = 0; k < 14; k++) sceneParts.push({ x: d.x + d.w / 2 + rand(-30, 30), y: d.y + rand(-20, 20), vx: rand(-60, 60), vy: rand(-80, -10), g: -20, life: rand(0.3, 0.6), size: rand(6, 12), color: '#e8e2d0', dust: true });
      dying.splice(i, 1); continue;
    }
    const k = d.t / 0.7;
    ctx.save();
    ctx.globalAlpha = 1 - k * 0.6;
    ctx.translate(d.x + d.w / 2 + k * 90, d.y + d.h / 2 - Math.sin(k * Math.PI) * 70);
    ctx.rotate(d.spin * k * 6);
    ctx.drawImage(d.spr, -d.w / 2, -d.h / 2, d.w, d.h);
    ctx.restore();
    for (let j = 0; j < 3; j++) { // dizzy stars
      const a = time * 8 + (j * Math.PI * 2) / 3;
      ctx.drawImage(iconCanvas('xp'), d.x + d.w / 2 + k * 90 + Math.cos(a) * 34 - 9, d.y - Math.sin(k * Math.PI) * 70 + Math.sin(a) * 10 - 9, 18, 18);
    }
  }
  ctx.globalAlpha = 1;

  // particles
  for (let i = sceneParts.length - 1; i >= 0; i--) {
    const p = sceneParts[i];
    p.life -= dt; if (p.life <= 0) { sceneParts.splice(i, 1); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.min(1, p.life * 3);
    ctx.fillStyle = p.color;
    const s = p.dust ? p.size * (0.6 + p.life) : p.size;
    ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
  }
  ctx.globalAlpha = 1;
  if (!settings.lowfx) drawVfx(ctx, dt); // Sprite Fusion effects

  // damage numbers
  ctx.textAlign = 'center';
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt; if (f.life <= 0) { floaters.splice(i, 1); continue; }
    const age = f.max - f.life;
    f.y -= dt * (f.gold ? 40 : 70);
    const pop = age < 0.12 ? 1.6 - age * 5 : 1;
    const size = Math.round(((f.big ? 28 : f.crit ? 20 : f.gold ? 13 : f.auto || f.small ? 9 : 13) + Math.min(9, ((f.n || 1) - 1) * 0.6)) * pop);
    ctx.globalAlpha = Math.min(1, f.life * 3);
    ctx.font = `${size}px ${PIXEL_FONT}`;
    ctx.lineWidth = 4; ctx.strokeStyle = '#1a1214';
    const text = f.crit ? `${f.text}!` : f.text;
    ctx.strokeText(text, f.x, f.y);
    ctx.fillStyle = f.crit ? '#ffd23f' : f.gold ? '#ffe680' : f.auto ? '#d8dbe6' : '#ffffff';
    ctx.fillText(text, f.x, f.y);
    if (f.crit) ctx.drawImage(iconCanvas('crit'), f.x - ctx.measureText(text).width / 2 - 26, f.y - 20, 22, 22);
    if (f.gold) ctx.drawImage(iconCanvas('gold'), f.x - ctx.measureText(text).width / 2 - 18, f.y - 13, 14, 14);
  }
  ctx.globalAlpha = 1;

  // power punch shockwave rings
  for (let i = rings.length - 1; i >= 0; i--) {
    const g = rings[i]; g.t += dt;
    if (g.t > 0.5) { rings.splice(i, 1); continue; }
    ctx.strokeStyle = `rgba(255,255,255,${1 - g.t * 2})`; ctx.lineWidth = 6 * (1 - g.t * 2) + 1;
    ctx.beginPath(); ctx.arc(g.x, g.y, 20 + g.t * 260, 0, Math.PI * 2); ctx.stroke();
  }
  drawChest(W, H, dt);
  // combo counter
  if (combo.count >= 5) {
    const pop = 1 + comboPop * 1.5;
    ctx.textAlign = 'right';
    ctx.font = `${Math.round(11 * pop)}px ${PIXEL_FONT}`;
    ctx.lineWidth = 4; ctx.strokeStyle = '#1a1214';
    const cy0 = 128;
    ctx.strokeText(`COMBO ${combo.count}`, W - 10, cy0); ctx.fillStyle = '#ffffff'; ctx.fillText(`COMBO ${combo.count}`, W - 10, cy0);
    ctx.font = `${Math.round(16 * pop)}px ${PIXEL_FONT}`;
    const m = `x${comboMult().toFixed(2)}`;
    ctx.strokeText(m, W - 10, cy0 + 22); ctx.fillStyle = combo.count >= 40 ? '#ff6b5e' : combo.count >= 20 ? '#ffb84d' : '#ffd23f'; ctx.fillText(m, W - 10, cy0 + 22);
    // timer underline
    ctx.fillStyle = '#ffffff'; ctx.fillRect(W - 10 - 70 * (combo.timer / 0.9), cy0 + 28, 70 * (combo.timer / 0.9), 3);
  }
  comboPop = Math.max(0, comboPop - dt);
  if (state.sugar > 0) { ctx.fillStyle = `hsla(${(time * 200) % 360}, 90%, 60%, 0.12)`; ctx.fillRect(-20, -20, W + 40, H + 40); }
  if (critFlash > 0) { ctx.fillStyle = `rgba(255,240,180,${critFlash * 2})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
  ctx.restore();

  punch = Math.max(0, punch - dt); hurt = Math.max(0, hurt - dt);
  cheer = Math.max(0, cheer - dt); critFlash = Math.max(0, critFlash - dt);
}

// ---------- overlay drawing (level up, boss intro, confetti, coins) ----------
function outlinedText(text, x, y, size, fill, stroke = '#1a1214') {
  fx.font = `${size}px ${PIXEL_FONT}`;
  const maxW = fxW() * 0.92; // French lines run longer: shrink to fit the frame
  const w = fx.measureText(text).width;
  if (w > maxW) { size = Math.floor((size * maxW) / w); fx.font = `${size}px ${PIXEL_FONT}`; }
  fx.textAlign = 'center'; fx.textBaseline = 'middle';
  fx.lineJoin = 'round'; fx.lineWidth = Math.max(4, size / 4); fx.strokeStyle = stroke;
  fx.strokeText(text, x, y); fx.fillStyle = fill; fx.fillText(text, x, y);
}

function drawFx(dt) {
  const W = fxW(), H = fxH();
  const busy = levelFx || bannerFx || powerFx || bossFx || fxParts.length;
  if (!busy && !fxDirty) return; // nothing on the overlay: skip clearing a full-screen canvas
  fxDirty = !!busy;
  fx.clearRect(0, 0, W, H);

  if (levelFx) { // level up / sugar rush / reborn: a small title over the sky, no full-screen flash
    const t = (levelFx.t += dt), dur = 1.3;
    if (t > dur) levelFx = null;
    else {
      const cy = H * 0.25, fade = t > dur - 0.3 ? (dur - t) / 0.3 : 1;
      fx.globalAlpha = fade;
      const pop = t < 0.15 ? ease(t / 0.15) * 1.15 : t < 0.27 ? 1.15 - ((t - 0.15) / 0.12) * 0.15 : 1;
      outlinedText(levelFx.title, W / 2, cy, Math.round(W * 0.055 * pop), '#ffd23f');
      if (t > 0.2) outlinedText(levelFx.sub, W / 2, cy + W * 0.06, Math.round(W * 0.03), '#ffffff');
      fx.globalAlpha = 1;
    }
  }

  if (bannerFx) { // energy drink opened
    const t = (bannerFx.t += dt), dur = 1.2;
    if (t > dur) bannerFx = null;
    else {
      const cy = H * 0.25, inT = ease(Math.min(1, t / 0.2)), fade = t > dur - 0.3 ? (dur - t) / 0.3 : 1;
      fx.globalAlpha = fade;
      const ic = iconCanvas(bannerFx.icon), sc = 3 * (0.5 + 0.5 * inT);
      fx.save(); fx.translate(W / 2, cy - W * 0.055); fx.rotate(Math.sin(t * 10) * 0.15 * (1 - inT * 0.5));
      fx.drawImage(ic, (-ic.width * sc) / 2, (-ic.height * sc) / 2, ic.width * sc, ic.height * sc); fx.restore();
      outlinedText(bannerFx.title, W / 2, cy + W * 0.03, Math.round(W * 0.05 * (0.6 + 0.4 * inT)), bannerFx.color);
      outlinedText(bannerFx.sub, W / 2, cy + W * 0.085, Math.round(W * 0.027), '#ffffff');
      fx.globalAlpha = 1;
    }
  }
  if (powerFx) {
    const t = (powerFx.t += dt), dur = 0.9;
    if (t > dur) powerFx = null;
    else {
      const sc = t < 0.12 ? 1.6 - t * 5 : 1;
      fx.globalAlpha = t > dur - 0.25 ? (dur - t) / 0.25 : 1;
      outlinedText('SUPER COUP!', W / 2 + rand(-3, 3), H * 0.25, Math.round(W * 0.06 * sc), '#ff6b5e');
      fx.globalAlpha = 1;
    }
  }

  if (bossFx) {
    const t = (bossFx.t += dt), dur = 1.4;
    if (t > dur) bossFx = null;
    else {
      const cy = H * 0.3, inT = ease(Math.min(1, t / 0.25)), outT = t > dur - 0.3 ? ease((t - (dur - 0.3)) / 0.3) : 0;
      const off = (1 - inT) * -W + outT * W;
      const g = fx.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.7);
      g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, `rgba(160,0,0,${0.45 * (1 - outT)})`);
      fx.fillStyle = g; fx.fillRect(0, 0, W, H);
      fx.fillStyle = '#1a1214'; fx.fillRect(off, cy - W * 0.11, W, W * 0.22);
      fx.fillStyle = '#c0392b'; fx.fillRect(off, cy - W * 0.095, W, W * 0.19);
      const shakeX = t < 0.6 ? rand(-2, 2) : 0;
      outlinedText(bossFx.title || 'COMBAT DE BOSS!', W / 2 + off + shakeX, cy - W * 0.025, Math.round(W * 0.075), '#ffd23f');
      outlinedText(bossFx.name, W / 2 + off, cy + W * 0.05, Math.round(W * 0.033), '#ffffff');
    }
  }

  // particles: confetti, stars, coins, text
  coinSoundCd -= dt;
  for (let i = fxParts.length - 1; i >= 0; i--) {
    const p = fxParts[i];
    if (p.home) {
      p.age += dt;
      if (p.age < p.delay) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; }
      else { // fly home
        p.x += (p.home.x - p.x) * Math.min(1, dt * 9); p.y += (p.home.y - p.y) * Math.min(1, dt * 9);
        if (Math.hypot(p.home.x - p.x, p.home.y - p.y) < 8) {
          fxParts.splice(i, 1);
          bounce($('gold-stat'), 'pop');
          if (coinSoundCd <= 0) { sfx('coin'); coinSoundCd = 0.07; }
          continue;
        }
      }
    } else {
      p.life -= dt; if (p.life <= 0) { fxParts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.99;
    }
    fx.globalAlpha = p.home ? 1 : Math.min(1, p.life * 2.5);
    if (p.text) outlinedText(p.text, p.x, p.y, 12, p.color);
    else if (p.icon) { const c = iconCanvas(p.icon), s = p.scale; fx.drawImage(c, p.x - (c.width * s) / 2, p.y - (c.height * s) / 2, c.width * s, c.height * s); }
    else {
      fx.save(); fx.translate(p.x, p.y); fx.rotate((p.rot = (p.rot || 0) + (p.spin || 0) * dt));
      fx.fillStyle = p.color; fx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      fx.restore();
    }
  }
  fx.globalAlpha = 1;
}

// ---------- HUD ----------
function setText(id, v) { setTxt($(id), v); }
// Only touch the DOM when a value really changes: every write can cost a style/layout pass.
function setTxt(el, v) { if (el.textContent !== v) el.textContent = v; }
function setHtml(el, v) { if (el._html !== v) { el._html = v; el.innerHTML = v; } }
function setPct(el, pct, prop = 'width') {
  const v = `${Math.max(0, Math.min(100, pct)).toFixed(1)}%`;
  if (el['_' + prop] !== v) { el['_' + prop] = v; el.style[prop] = v; }
}
const effectFmt = (v, unit) => unit === 'x' ? `x${v < 100 ? +v.toFixed(2) : fmt(v)}` : `${v < 100 && v % 1 ? v.toFixed(1) : fmt(v)}${unit}`;
let hpShown = 1;

function updateUi() {
  setText('gold', fmt(state.gold));
  setText('level', fmt(state.level));
  const need = xpToNext(state.level);
  setPct($('xpbar'), (100 * state.xp) / need);
  setText('xptext', `${fmt(state.xp)} / ${fmt(need)} XP`);
  setText('stage', fmt(state.stage));
  setText('legend', fmt(state.legend));
  for (const id of ['gold', 'stage', 'legend']) { // shrink long numbers so they always fit their chip
    const el = $(id), n = el.textContent.length, chip = el.parentElement, room = id === 'gold' ? 1 : 0;
    chip.classList.toggle('long', n >= 4 + room && n < 6 + room);
    chip.classList.toggle('xlong', n >= 6 + room);
  }

  const e = state.enemy;
  setText('enemy-name', e.name);
  $('enemy-name').style.fontSize = `${Math.min(2.8, 64 / e.name.length).toFixed(2)}cqw`; // long French names shrink to fit
  $('enemy-name').classList.toggle('boss', e.boss);
  const hp = Math.max(0, e.hp / e.maxHp);
  setPct($('hpbar'), hp * 100);
  hpShown = hp > hpShown ? hp : hpShown + (hp - hpShown) * 0.25; // trailing bar
  setPct($('hptrail'), hpShown * 100);
  setText('hptext', `${fmt(Math.max(0, e.hp))} / ${fmt(e.maxHp)}`);

  // stage pips: where we are in the 10-stage cycle; the last one is the boss
  const pos = (state.stage - 1) % BOSS_CYCLE;
  const pips = $('pips');
  if (pips.children.length !== BOSS_CYCLE) {
    pips.innerHTML = '';
    for (let i = 0; i < BOSS_CYCLE; i++) {
      const d = document.createElement('span');
      d.className = 'pip' + (i === BOSS_CYCLE - 1 ? ' boss' : '');
      if (i === BOSS_CYCLE - 1) d.innerHTML = icon('legend');
      pips.append(d);
    }
  }
  [...pips.children].forEach((d, i) => { d.classList.toggle('done', i < pos); d.classList.toggle('now', i === pos); });

  const bt = $('boss-timer');
  bt.hidden = !e.boss && !e.golden;
  bt.classList.toggle('golden', !!e.golden);
  $('enemy-name').classList.toggle('golden', !!e.golden);
  if (e.boss || e.golden) {
    setPct($('timerbar'), (100 * state.bossTimer) / (e.golden ? GOLDEN_SECONDS : e.rush ? RUSH_TIME : BOSS_SECONDS));
    setText('timertext', `${Math.max(0, state.bossTimer).toFixed(1)}s`);
    bt.classList.toggle('danger', state.bossTimer < (e.golden ? 3 : 6));
  }
  setText('area-name', areaOf(state.stage).name.toUpperCase());
  $('retry').hidden = !state.farming;

  // power punch cooldown
  const cd = state.powerCd / POWER_COOLDOWN;
  $('power-cd').style.height = `${cd * 100}%`;
  $('power-btn').classList.toggle('ready', cd === 0);
  setText('power-lbl', cd === 0 ? 'SUPER' : `${Math.ceil(state.powerCd)}s`);

  // energy drink meter / active drink
  const dk = state.drink && DRINKS.find(d => d.id === state.drink.id);
  const iconName = dk ? dk.id : state.energy >= 100 ? 'volt' : 'can';
  if ($('drink-icon').dataset.v !== iconName) { $('drink-icon').innerHTML = icon(iconName); $('drink-icon').dataset.v = iconName; }
  setPct($('energybar'), dk ? 100 * (state.drink.left / (state.drink.max ?? DRINK_SECONDS)) : state.energy, 'height');
  $('drink-btn').classList.toggle('ready', !dk && state.energy >= 100);
  $('drink-btn').classList.toggle('active', !!dk);
  setText('drink-lbl', dk ? `${Math.ceil(state.drink.left)}s` : state.energy >= 100 ? 'BOIS!' : `${Math.floor(state.energy)}%`);

  const buff = $('buff');
  const sugar = state.sugar > 0;
  buff.hidden = !dk && !sugar;
  buff.classList.toggle('sugar', sugar);
  if (sugar) {
    setText('buff-name', 'RUSH DE SUCRE x5');
    setPct($('buffbar'), (100 * state.sugar) / SUGAR_SECONDS);
    if ($('buff-icon').dataset.v !== 'crit') { $('buff-icon').innerHTML = icon('crit'); $('buff-icon').dataset.v = 'crit'; }
  } else if (dk) {
    setText('buff-name', `${dk.name}: ${dk.desc}`);
    setPct($('buffbar'), (100 * state.drink.left) / (state.drink.max ?? DRINK_SECONDS));
    if ($('buff-icon').dataset.v !== dk.id) { $('buff-icon').innerHTML = icon(dk.id); $('buff-icon').dataset.v = dk.id; }
  }

  const statsHtml =
    `<span>${icon('muscles')}<b>${fmt(clickDamage())}</b></span>` +
    `<span>${icon('auto')}<b>${fmt(autoDps())}</b></span>` +
    `<span>${icon('crit')}<b>${Math.round(critChance() * 100)}%</b></span>` +
    `<span>${icon('best')}<b>${state.maxStage}</b></span>`;
  if ($('stats').dataset.v !== statsHtml) { $('stats').innerHTML = statsHtml; $('stats').dataset.v = statsHtml; }

  let anyCan = false;
  for (const u of UPGRADES) {
    const card = cards[u.id];
    const lvl = state.upgrades[u.id];
    const maxed = u.max && lvl >= u.max;
    const { count, cost } = bulkCost(u, buyMode);
    const eff = upgradeEffect(u, maxed ? 0 : count);
    setTxt(card.querySelector('.lvl'), `Nv ${lvl}`);
    setHtml(card.querySelector('.effect'), maxed
      ? `${u.stat} <b>${effectFmt(eff.now, eff.unit)}</b>`
      : `${u.stat} ${effectFmt(eff.now, eff.unit)} <span class="arrow">▶</span> <b>${effectFmt(eff.next, eff.unit)}</b>`);
    setTxt(card.querySelector('.cost'), maxed ? 'MAX' : fmt(cost));
    setTxt(card.querySelector('.count'), !maxed && count > 1 ? `x${count}` : '');
    const can = !maxed && state.gold >= cost;
    card.classList.toggle('can', can);
    card.classList.toggle('maxed', !!maxed);
    if (!can && !maxed) setPct(card.querySelector('.afford > div'), (100 * state.gold) / cost);
    anyCan ||= can;
  }
  $('up-dot').hidden = !anyCan || paneSeen('upgrades-pane');

  const g = legendGain();
  $('rb-dot').hidden = !g;
  $('legend-stat').classList.toggle('ready', !!g);
  metaUpdate();
  $('menu-dot').hidden = sheetOpen || ['up-dot', 'pet-dot', 'quest-dot', 'perk-dot'].every(d => $(d).hidden);
  setSong(areaIndex(state.stage));
}

// ---------- trophies ----------
function renderTrophies() {
  const got = new Set(state.ach);
  setText('ach-count', `${got.size} / ${ACHIEVEMENTS.length}`);
  setText('ach-bonus', `+${Math.round(got.size * ACH_BONUS * 100)}% dégâts`);
  $('ach-bar').style.width = `${(100 * got.size) / ACHIEVEMENTS.length}%`;
  const key = [...got].join();
  if ($('achievements').dataset.v === key) return;
  $('achievements').dataset.v = key;
  $('achievements').innerHTML = ACHIEVEMENTS.map(a => `
    <div class="ach fr ${got.has(a.id) ? 'f-cardOn got' : 'f-chip'}">
      ${icon(got.has(a.id) ? a.icon : 'lock')}
      <div><div class="ach-name">${a.name}</div><div class="ach-desc">${a.desc}</div></div>
    </div>`).join('');
}
renderTrophies();

// ---------- offline progress ----------
function showOffline(off) {
  const m = $('modal');
  m.innerHTML = `
    <div class="card fr d f-card pop-in">
      <div class="card-title">${icon('auto')}Bon retour!</div>
      <p>Henry s'est entraîné pendant <b>${fmtTime(off.secs)}</b> et a battu <b>${fmt(off.kills)}</b> sangliers.</p>
      <div class="reward">${icon('gold', 'lg')}<span>+${fmt(off.gold)}</span></div>
      <button class="big fr d f-green" id="collect">Récupérer</button>
    </div>`;
  m.hidden = false;
  $('collect').onclick = () => {
    unlockAudio();
    const c = elCenter($('collect'));
    m.hidden = true;
    coinsTo(c, 16);
    sfx('buy');
  };
}

// ---------- extra screens (pets, quests, perks, daily gift, settings) ----------
function openModal(html, bind) {
  const m = $('modal');
  m.innerHTML = html; m.hidden = false;
  bind?.(m);
}
function closeModal() { $('modal').hidden = true; }
function celebrate(el, text) {
  const c = elCenter(el);
  sparkle(c.x, c.y, 18);
  fxParts.push({ x: c.x, y: c.y - 10, vx: 0, vy: -50, g: 0, life: 0.9, max: 0.9, text, color: '#6fd36f' });
  if (/^\+/.test(text)) coinsTo(c, 8);
}
initMetaUi({ toast, sfx, buzz, bounce, unlockAudio, celebrate, modal: openModal, closeModal, setTxt, setHtml, setPct, onSettings: updateUi, paneSeen, wipe: wipeSave });

// ---------- loop ----------
document.fonts?.load(`16px ${PIXEL_FONT}`);
const off = claimOffline();
events.length = 0; // don't replay level ups earned while away as a celebration storm
if (off) showOffline(off);

let last = performance.now(), uiAcc = 0;
let paused = false;
function frame(now) {
  if (paused) return;
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now; time += dt;

  // auto damage, shown as small grey numbers twice a second
  const before = state.enemy.hp;
  tick(dt);
  autoAcc += Math.max(0, before - state.enemy.hp) || 0;
  if ((autoTimer += dt) > 0.5) {
    if (autoAcc > 0 && autoDps() > 0) floaters.push({ x: boarBox.x + boarBox.w * rand(0.3, 0.8), y: boarBox.y + 10, text: fmt(autoAcc), auto: true, life: 0.7, max: 0.7 });
    autoAcc = 0; autoTimer = 0;
  }

  handleEvents();
  const vdt = slowmo > 0 ? dt * 0.3 : dt; // power punch slow motion (visuals only)
  slowmo = Math.max(0, slowmo - dt);
  drawScene(vdt);
  drawFx(dt);
  if ((uiAcc += dt) > 0.08) { updateUi(); uiAcc = 0; }
  requestAnimationFrame(frame);
}
updateUi();
requestAnimationFrame(frame);
setInterval(save, 5000);
addEventListener('beforeunload', save);
// Phones often keep the page alive in the background: when Henry comes back to the
// foreground after a while, pay out the time away like a fresh load would.
document.addEventListener('visibilitychange', () => {
  // Hidden: save, stop drawing and silence the music to save battery. Time away is paid out on return.
  if (document.hidden) { save(); paused = true; pauseAudio(); return; }
  resumeAudio();
  const off = resumeOffline();
  if (off) { events.length = 0; showOffline(off); }
  last = performance.now();
  if (paused) { paused = false; requestAnimationFrame(frame); }
});

// Pixel fist as the browser tab icon, unless the app icons (pwa/plugin.js) already set one.
const favicon = document.querySelector('link[rel=icon]');
if (favicon && favicon.getAttribute('href') === 'data:,') favicon.href = iconUrl('muscles');
// No long-press menu or image drag on phones: it pops up mid-fight.
app.addEventListener('contextmenu', e => e.preventDefault());
app.addEventListener('dragstart', e => e.preventDefault());
