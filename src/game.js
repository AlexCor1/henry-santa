// All game rules live here: state, formulas, upgrades, saving.
// main.js only draws things and forwards clicks.
import { BOAR_TIERS } from './boar.js';

const SAVE_KEY = 'henry-save-v1';
const BOSS_EVERY = 10;
const BOSS_TIME = 30; // seconds to beat a boss
const MAX_OFFLINE = 8 * 3600;

/** Things that just happened, for the UI to animate. main.js reads and clears it each frame. */
export const events = [];

/** Extra systems (pets, perks, quests, chests in meta.js) plug in here without game.js importing them. */
export const mods = {
  dmg: () => 1, gold: () => 1, autoBase: () => 0, cost: () => 1, drinkBonus: () => 0, critBonus: () => 0, startStage: () => 1,
};
export const hooks = { track: () => {}, kill: () => {}, rushWin: () => {} };
const track = (type, n = 1) => hooks.track(type, n);

export const UPGRADES = [
  { id: 'muscles', name: 'Gros muscles', stat: 'Coup', base: 10, growth: 1.15 },
  { id: 'gym', name: 'Routine muscu', stat: 'Dégâts auto/s', base: 30, growth: 1.17 },
  { id: 'glasses', name: 'Lunettes fétiches', stat: 'Critique (x5)', base: 150, growth: 1.6, max: 40 },
  { id: 'hustle', name: 'Petit business', stat: "Bonus d'or", base: 250, growth: 1.45 },
  { id: 'focus', name: 'Focus laser', stat: 'Tous les dégâts', base: 5000, growth: 4 },
  { id: 'fridge', name: 'Mini-frigo', stat: "Gain d'énergie", base: 400, growth: 1.9, max: 15 },
  { id: 'tolerance', name: 'Canettes XL', stat: 'Durée des boissons', base: 1200, growth: 2.2, max: 15 },
  { id: 'gloves', name: 'Gants de boxe', stat: 'Super Coup', base: 2500, growth: 2.1 },
];

// ---------- areas: new scenery every AREA_LEN stages, looping with a "+" after the last ----------
export const AREA_LEN = 20;
export const AREAS = [
  { id: 'meadow', name: 'Prairie ensoleillée' },
  { id: 'autumn', name: "Forêt d'érables" },
  { id: 'snow', name: 'Pics gelés' },
  { id: 'desert', name: 'Canyon poussiéreux' },
  { id: 'city', name: 'Ville néon' },
  { id: 'volcano', name: 'Terres de lave' },
];
export const areaIndex = s => Math.floor((s - 1) / AREA_LEN);
export const areaOf = s => {
  const i = areaIndex(s), a = AREAS[i % AREAS.length], loop = Math.floor(i / AREAS.length);
  return { ...a, index: i, name: a.name + (loop ? ` ${'+'.repeat(Math.min(3, loop))}` : '') };
};

// ---------- achievements: each one gives +3% damage forever (kept through Rebirth) ----------
export const ACH_BONUS = 0.03;
export const ACHIEVEMENTS = [
  { id: 'kill1', name: 'Échauffé', desc: 'Vaincs 50 sangliers', icon: 'muscles', test: l => l.kills >= 50 },
  { id: 'kill100', name: 'Briseur de sangliers', desc: 'Vaincs 500 sangliers', icon: 'muscles', test: l => l.kills >= 500 },
  { id: 'kill1k', name: 'Chasseur de sangliers', desc: 'Vaincs 5 000 sangliers', icon: 'muscles', test: l => l.kills >= 5000 },
  { id: 'kill10k', name: 'Cauchemar des sangliers', desc: 'Vaincs 50 000 sangliers', icon: 'muscles', test: l => l.kills >= 50000 },
  { id: 'boss1', name: 'Tueur de boss', desc: 'Bats 3 boss', icon: 'boss', test: l => l.bosses >= 3 },
  { id: 'boss10', name: 'Faiseur de rois', desc: 'Bats 25 boss', icon: 'boss', test: l => l.bosses >= 25 },
  { id: 'boss50', name: 'Plaie royale', desc: 'Bats 100 boss', icon: 'boss', test: l => l.bosses >= 100 },
  { id: 'area2', name: 'Explorateur', desc: "Atteins la Forêt d'érables", icon: 'stage', test: l => l.bestStage > AREA_LEN },
  { id: 'area4', name: 'Globe-trotteur', desc: 'Atteins le Canyon poussiéreux', icon: 'stage', test: l => l.bestStage > AREA_LEN * 3 },
  { id: 'area6', name: 'Tour du monde', desc: 'Atteins les Terres de lave', icon: 'stage', test: l => l.bestStage > AREA_LEN * 5 },
  { id: 'lvl10', name: 'Ça pousse', desc: 'Atteins le niveau 15', icon: 'xp', test: (l, s) => s.level >= 15 },
  { id: 'lvl25', name: 'Bien gonflé', desc: 'Atteins le niveau 30', icon: 'xp', test: (l, s) => s.level >= 30 },
  { id: 'lvl50', name: 'Gigachad', desc: 'Atteins le niveau 50', icon: 'xp', test: (l, s) => s.level >= 50 },
  { id: 'drink1', name: 'Assoiffé', desc: 'Ouvre 10 boissons énergisantes', icon: 'can', test: l => l.drinks >= 10 },
  { id: 'drink50', name: 'Caféiné', desc: 'Ouvre 150 boissons énergisantes', icon: 'can', test: l => l.drinks >= 150 },
  { id: 'sugar', name: 'Shoot de sucre', desc: 'Déclenche 3 Rushs de sucre', icon: 'crit', test: l => l.sugars >= 3 },
  { id: 'sugar10', name: 'Son dentiste le déteste', desc: 'Déclenche 25 Rushs de sucre', icon: 'crit', test: l => l.sugars >= 25 },
  { id: 'combo', name: 'Maître du combo', desc: 'Atteins un combo de 100', icon: 'auto', test: l => l.bestCombo >= 100 },
  { id: 'power', name: 'Un seul coup', desc: 'Place 100 Super Coups', icon: 'power', test: l => l.powers >= 100 },
  { id: 'golden1', name: 'Coup de chance', desc: 'Attrape 3 Sangliers dorés', icon: 'gold', test: l => l.golden >= 3 },
  { id: 'golden10', name: "Chercheur d'or", desc: 'Attrape 25 Sangliers dorés', icon: 'gold', test: l => l.golden >= 25 },
  { id: 'rich', name: "Baron de l'or", desc: "Gagne 10M d'or au total", icon: 'hustle', test: l => l.goldEarned >= 1e7 },
  { id: 'reborn', name: 'Nouveau départ', desc: 'Renais une fois', icon: 'legend', test: (l, s) => s.rebirths >= 1 },
  { id: 'reborn5', name: 'Légende confirmée', desc: 'Renais 10 fois', icon: 'legend', test: (l, s) => s.rebirths >= 10 },
];
const newLife = () => ({ kills: 0, bosses: 0, drinks: 0, sugars: 0, powers: 0, golden: 0, goldEarned: 0, bestCombo: 0, bestStage: 1 });

// ---------- Golden Boar: rare, runs away after a few seconds, pays big and fills the energy can ----------
const GOLDEN_CHANCE = 0.04;
export const GOLDEN_SECONDS = 8;
const GOLDEN_GOLD = 12;

export const RUSH_EVERY = 50, RUSH_BOSSES = 3, RUSH_TIME = 60;
const MOODS = ['grognon', 'affamé', 'dodu', 'sournois', 'endormi', 'renifleur', 'crotté', 'touffu', 'furieux', 'insolent']; // after the noun, as in French
const BOSS_TITLES = ['Roi', 'Chef', 'Méga', 'Ancien', 'Ultime'];

/** Boar colours change every 10 stages (after each boss). */
export const boarTier = s => Math.floor((s - 1) / BOSS_EVERY) % BOAR_TIERS.length;

export function newState() {
  return {
    gold: 0, level: 1, xp: 0, stage: 1, maxStage: 1, kills: 0,
    upgrades: Object.fromEntries(UPGRADES.map(u => [u.id, 0])),
    legend: 0, rebirths: 0, life: newLife(), ach: [],
    enemy: null, bossTimer: 0, farming: false,
    energy: 0, drink: null, sugar: 0, chain: 0, chainWindow: 0, powerCd: 0, drinks: 0,
    pets: { cat: 0, pigeon: 0, bot: 0 }, perks: {}, pp: 0, quests: [], chest: null,
    daily: { last: '', streak: 0 }, stats: { taps: 0, playtime: 0, bestHit: 0 }, tut: 0,
    lastSeen: Date.now(),
  };
}


// ---------- formulas ----------
export const xpToNext = lvl => Math.floor(30 * 1.22 ** (lvl - 1)); // slowed down 2026-12-07 (was 10 * 1.25^n): about half as many levels early on
const levelMult = () => 1 + 0.1 * (state.level - 1);
const legendMult = () => 1 + 0.1 * state.legend;
const focusMult = () => 1.5 ** state.upgrades.focus;
export const achMult = () => 1 + ACH_BONUS * state.ach.length;
const allMult = () => levelMult() * legendMult() * focusMult() * achMult() * mods.dmg();
const energyMult = () => 1 + 0.25 * state.upgrades.fridge;
export const drinkSeconds = () => DRINK_SECONDS + 2 * state.upgrades.tolerance + mods.drinkBonus();
export const powerMult = () => POWER_MULT + 5 * state.upgrades.gloves;

// "base" values ignore temporary buffs (used for shop previews and offline progress).
export const baseClickDamage = () => (1 + state.upgrades.muscles) * allMult();
export const baseAutoDps = () => (2 * state.upgrades.gym + mods.autoBase()) * allMult();
export const buffMult = () => (state.drink?.id === 'volt' ? 2 : 1) * (state.sugar > 0 ? SUGAR_MULT : 1);
export const clickDamage = () => baseClickDamage() * buffMult();
export const autoDps = () => baseAutoDps() * buffMult();
export const comboMult = () => 1 + 0.05 * Math.min(combo.count, COMBO_CAP);
export const critChance = () => Math.min(0.8, 0.02 * state.upgrades.glasses);
export const goldMult = () => (1 + 0.15 * state.upgrades.hustle) * mods.gold();
export const critDamage = () => 5 + mods.critBonus();

export const isBossStage = s => s % BOSS_EVERY === 0;
const enemyHp = s => Math.ceil(10 * 1.2 ** (s - 1) * (isBossStage(s) ? 6 : 1));
export const enemyGold = s => Math.ceil(3 * 1.17 ** (s - 1) * (isBossStage(s) ? 8 : 1) * goldMult());
const enemyXp = s => Math.ceil(s * (isBossStage(s) ? 5 : 1));

export const upgradeCost = u => Math.ceil(u.base * u.growth ** state.upgrades[u.id] * mods.cost());
export const legendGain = () => state.maxStage < 25 ? 0 : Math.floor((state.maxStage - 20) ** 0.8);

// ---------- actions ----------
export function spawnEnemy() {
  const s = state.stage;
  const boss = isBossStage(s);
  const tier = boarTier(s);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const name = boss
    ? `${BOSS_TITLES[Math.floor(s / BOSS_EVERY / BOAR_TIERS.length) % BOSS_TITLES.length]} ${BOAR_TIERS[tier].name}`
    : `${BOAR_TIERS[tier].name} ${pick(MOODS)}`;
  const golden = !boss && s >= 3 && Math.random() < GOLDEN_CHANCE;
  const hp = enemyHp(s) * (golden ? 2 : 1);
  state.enemy = golden ? { name: 'Sanglier doré', hp, maxHp: hp, boss: false, tier, golden: true } : { name, hp, maxHp: hp, boss, tier };
  state.bossTimer = boss ? BOSS_TIME : golden ? GOLDEN_SECONDS : 0;
  if (boss && s % RUSH_EVERY === 0) { // boss rush: 3 bosses back to back, one long timer
    state.enemy.rush = { n: 1, of: RUSH_BOSSES };
    state.enemy.name = `${name} 1/${RUSH_BOSSES}`;
    state.bossTimer = RUSH_TIME;
  }
  if (boss) events.push({ type: 'boss', name: state.enemy.name, rush: !!state.enemy.rush });
  if (golden) events.push({ type: 'golden' });
}

/** Deal damage; returns { dmg, crit, killed } so the UI can show effects. */
export function hit(base, canCrit = true) {
  const crit = canCrit && Math.random() < critChance();
  const dmg = base * (crit ? critDamage() : 1);
  if (crit) track('crit');
  if (dmg > state.stats.bestHit) state.stats.bestHit = dmg;
  const e = state.enemy;
  e.hp -= dmg;
  let killed = false;
  if (e.hp <= 0) { killed = true; onKill(); }
  return { dmg, crit, killed };
}

function onKill() {
  const s = state.stage, e = state.enemy;
  const gold = enemyGold(s) * (state.drink?.id === 'goldrush' ? 3 : 1) * (e.golden ? GOLDEN_GOLD : 1), xp = enemyXp(s);
  state.gold += gold;
  events.push({ type: 'kill', gold, xp, boss: e.boss, tier: e.tier, golden: !!e.golden, rush: e.rush });
  gainXp(xp);
  state.kills++;
  const l = state.life;
  l.kills++; l.goldEarned += gold;
  track('kill'); track('gold', gold);
  if (e.boss) { l.bosses++; track('boss'); }
  if (e.golden) { l.golden++; state.energy = 100; }
  hooks.kill(e);
  if (e.rush && e.rush.n < e.rush.of) { // next boss of the rush on the same stage, a bit tougher
    const n = e.rush.n + 1, hp = Math.ceil(e.maxHp * 1.3);
    state.enemy = { ...e, hp, maxHp: hp, rush: { n, of: e.rush.of }, name: e.name.replace(/\d+\/\d+$/, `${n}/${e.rush.of}`) };
    events.push({ type: 'rushNext', n, of: e.rush.of, name: state.enemy.name });
    checkAchievements();
    return;
  }
  if (e.rush) { events.push({ type: 'rushWin' }); hooks.rushWin(); }
  // While farming we stay on the stage before the boss until the player retries.
  const area = areaIndex(s);
  if (!state.farming) {
    state.stage++;
    state.maxStage = Math.max(state.maxStage, state.stage);
    l.bestStage = Math.max(l.bestStage, state.stage);
    if (areaIndex(state.stage) !== area) events.push({ type: 'area', area: areaOf(state.stage) });
  }
  spawnEnemy();
  checkAchievements();
}


function gainXp(x) {
  state.xp += x;
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level++;
    events.push({ type: 'level', level: state.level });
  }
}

/** Unlock any achievement whose goal is met; each pushes an event for a toast. */
export function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (state.ach.includes(a.id) || !a.test(state.life, state)) continue;
    state.ach.push(a.id);
    events.push({ type: 'ach', ach: a });
  }
}

/** Current and next value of the stat an upgrade improves, as display numbers. */
export function upgradeEffect(u, n = 1) {
  const read = () => ({
    muscles: baseClickDamage(), gym: baseAutoDps(), glasses: critChance() * 100,
    hustle: (goldMult() - 1) * 100, focus: focusMult(),
    fridge: energyMult() * 100, tolerance: drinkSeconds(), gloves: powerMult(),
  })[u.id];
  const now = read();
  state.upgrades[u.id] += n;
  const next = read();
  state.upgrades[u.id] -= n;
  const unit = { glasses: '%', hustle: '%', focus: 'x', fridge: '%', tolerance: 's', gloves: 'x' }[u.id] ?? '';
  return { now, next, unit };
}

export const BOSS_CYCLE = BOSS_EVERY;
export const BOSS_SECONDS = BOSS_TIME;

/** How many levels of an upgrade a buy mode gets, and the total price. mode: 1, 10 or 'max'. */
export function bulkCost(u, mode) {
  let lvl = state.upgrades[u.id], count = 0, cost = 0;
  const limit = mode === 'max' ? Infinity : mode;
  while (count < limit && !(u.max && lvl >= u.max)) {
    const c = Math.ceil(u.base * u.growth ** lvl * mods.cost());
    if (mode === 'max' && cost + c > state.gold) break;
    cost += c; lvl++; count++;
  }
  if (mode === 'max' && count === 0) cost = upgradeCost(u), count = 1;
  return { count, cost };
}

export function buyBulk(u, mode) {
  const { count, cost } = bulkCost(u, mode);
  if (state.gold < cost) return 0;
  for (let i = 0; i < count; i++) buy(u);
  return count;
}

export function buy(u) {
  const cost = upgradeCost(u);
  if (state.gold < cost || (u.max && state.upgrades[u.id] >= u.max)) return false;
  state.gold -= cost;
  state.upgrades[u.id]++;
  return true;
}

/** After losing to a boss you farm the previous stage; this sends Henry back at the boss. */
export function retryBoss() {
  if (!state.farming) return;
  state.farming = false;
  state.stage++;
  spawnEnemy();
}

export function rebirth() {
  const gain = legendGain();
  if (!gain) return false;
  const keep = { legend: state.legend + gain, rebirths: state.rebirths + 1, life: state.life, ach: state.ach,
    pp: state.pp + gain, perks: state.perks, quests: state.quests, pets: state.pets, daily: state.daily, stats: state.stats, tut: state.tut };
  Object.assign(state, newState(), keep);
  state.stage = state.maxStage = Math.max(1, Math.floor(mods.startStage()));
  spawnEnemy();
  checkAchievements();
  save();
  return true;
}

export function wipe() {
  localStorage.removeItem(SAVE_KEY);
  Object.assign(state, newState());
  spawnEnemy();
}

// ---------- punches, combo, energy drinks, power punch ----------
export const DRINKS = [
  { id: 'volt', name: 'Volt', desc: 'Dégâts x2', color: '#ffd23f' },
  { id: 'turbo', name: 'Turbo', desc: 'Coups auto', color: '#8cc8f0' },
  { id: 'goldrush', name: "Ruée vers l'or", desc: 'Or x3', color: '#ffb84d' },
];
export const DRINK_SECONDS = 15;
export const SUGAR_SECONDS = 10;
const SUGAR_MULT = 5;
const CHAIN_WINDOW = 12; // seconds after a drink ends to open the next one and keep the chain
const ENERGY_PER_TAP = 3.4; // about 30 taps per can
const ENERGY_PER_SEC = 1.5;
export const POWER_COOLDOWN = 20;
const POWER_MULT = 10;
const COMBO_CAP = 60; // combo 60 = x4 damage
const COMBO_TIMEOUT = 0.9;
const TURBO_RATE = 5;

/** Combo is not saved: it only lives while you keep tapping. */
export const combo = { count: 0, timer: 0 };
let turboAcc = 0;

/** A tap on the arena. */
export function punch() {
  combo.count++;
  combo.timer = COMBO_TIMEOUT;
  state.stats.taps++;
  track('combo', combo.count);
  state.energy = Math.min(100, state.energy + ENERGY_PER_TAP * energyMult());
  if (combo.count > state.life.bestCombo) { state.life.bestCombo = combo.count; if (combo.count === COMBO_CAP) checkAchievements(); }
  return hit(clickDamage() * comboMult());
}

export function powerPunch() {
  if (state.powerCd > 0) return null;
  state.powerCd = POWER_COOLDOWN;
  const r = hit(clickDamage() * comboMult() * powerMult(), false);
  events.push({ type: 'power', dmg: r.dmg });
  track('power');
  state.life.powers++;
  checkAchievements();
  return r;
}

/** Open a random energy drink when the meter is full. 3 in a row triggers Sugar Rush. */
export function drink() {
  if (state.energy < 100 || state.drink) return null;
  const d = DRINKS[Math.floor(Math.random() * DRINKS.length)];
  state.energy = 0;
  state.drinks++;
  state.life.drinks++;
  state.drink = { id: d.id, left: drinkSeconds(), max: drinkSeconds() };
  state.chain = state.chainWindow > 0 ? state.chain + 1 : 1;
  events.push({ type: 'drink', drink: d, chain: state.chain });
  track('drink');
  if (state.chain >= 3) {
    state.sugar = SUGAR_SECONDS;
    state.chain = 0;
    state.life.sugars++;
    events.push({ type: 'sugar' });
  }
  checkAchievements();
  return d;
}

function tickPowerups(dt) {
  state.energy = Math.min(100, state.energy + ENERGY_PER_SEC * energyMult() * dt);
  state.powerCd = Math.max(0, state.powerCd - dt);
  state.sugar = Math.max(0, state.sugar - dt);
  if (combo.timer > 0 && (combo.timer -= dt) <= 0) combo.count = 0;
  if (state.drink) {
    if (state.drink.id === 'turbo') {
      turboAcc += dt * TURBO_RATE;
      while (turboAcc >= 1) { turboAcc--; const r = hit(clickDamage()); events.push({ type: 'turbo', ...r }); }
    }
    if ((state.drink.left -= dt) <= 0) {
      state.drink = null;
      state.chainWindow = CHAIN_WINDOW;
    }
  } else {
    state.chainWindow = Math.max(0, state.chainWindow - dt);
  }
}

// ---------- time ----------
export function tick(dt) {
  state.stats.playtime += dt;
  const dps = autoDps();
  if (dps > 0) hit(dps * dt, false);
  tickPowerups(dt);
  if (state.enemy.golden) {
    if ((state.bossTimer -= dt) <= 0) { events.push({ type: 'goldenEscape' }); spawnEnemy(); }
  } else if (state.enemy.boss) {
    state.bossTimer -= dt;
    if (state.bossTimer <= 0) {
      state.stage = Math.max(1, state.stage - 1);
      state.farming = true;
      events.push({ type: 'bossFail' });
      spawnEnemy();
    }
  }
}

/** Rough offline progress: auto damage farms the current stage (no stage push). */
function applyOffline(s) {
  const secs = Math.min(MAX_OFFLINE, (Date.now() - s.lastSeen) / 1000);
  return secs;
}

// ---------- save / load ----------
export function save() {
  state.lastSeen = Date.now();
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = Object.assign(newState(), JSON.parse(raw));
    s.upgrades = Object.assign(newState().upgrades, s.upgrades);
    s.life = Object.assign(newLife(), s.life);
    s.pets = Object.assign(newState().pets, s.pets);
    s.stats = Object.assign(newState().stats, s.stats);
    s.daily = Object.assign(newState().daily, s.daily);
    s.life.bestStage = Math.max(s.life.bestStage, s.maxStage);
    if (s.enemy && s.enemy.tier === undefined) s.enemy = null; // saves from before boars
    s._offline = applyOffline(s);
    return s;
  } catch {
    return null;
  }
}

/** Called once at startup: converts offline seconds into gold + xp. Returns a summary or null. */
export function claimOffline() {
  const secs = state._offline || 0;
  delete state._offline;
  const dps = baseAutoDps();
  if (secs < 30 || dps <= 0) return null;
  const s = isBossStage(state.stage) ? Math.max(1, state.stage - 1) : state.stage;
  const kills = Math.floor((dps * secs) / enemyHp(s));
  if (!kills) return null;
  const gold = kills * enemyGold(s);
  state.gold += gold;
  state.life.kills += kills; state.life.goldEarned += gold;
  gainXp(kills * enemyXp(s));
  return { secs, kills, gold };
}

/** After the page was hidden (not reloaded): treat the time away as offline progress. */
export function resumeOffline() {
  state._offline = applyOffline(state);
  return claimOffline();
}

// Created last so every formula above is defined before the first enemy spawns.
export const state = load() ?? newState();
if (!state.enemy) spawnEnemy();
checkAchievements();
events.length = 0; // achievements already earned in an old save unlock quietly
