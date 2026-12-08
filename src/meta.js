// Extra systems on top of the core rules: pets, perks (paid with Legend points from Rebirth),
// quests, treasure chests and the daily gift. They plug into game.js through `mods` and `hooks`.
import { fmt } from './format.js';
import { state, mods, hooks, events, enemyGold, checkAchievements } from './game.js';

const gold1 = () => enemyGold(Math.max(1, state.maxStage)); // gold for one normal boar at your best stage

// ---------- pets: bought with gold, kept through Rebirth ----------
export const PETS = [
  { id: 'cat', name: 'Chat musclé', desc: 'Griffe fort', stat: 'Dégâts auto', per: 3, base: 500, growth: 1.25, unlock: 5 },
  { id: 'pigeon', name: 'Pigeon banquier', desc: "Ramène l'or", stat: "Bonus d'or", per: 8, base: 2000, growth: 1.35, unlock: 15 },
  { id: 'bot', name: 'Robot haltère', desc: 'Écrase tout', stat: 'Dégâts auto', per: 25, base: 25000, growth: 1.3, unlock: 30 },
];
export const petCost = p => Math.ceil(p.base * p.growth ** state.pets[p.id] * mods.cost());
export const petUnlocked = p => state.maxStage >= p.unlock || state.pets[p.id] > 0;
export function buyPet(p) {
  const c = petCost(p);
  if (!petUnlocked(p) || state.gold < c) return false;
  state.gold -= c;
  state.pets[p.id]++;
  return true;
}

// ---------- perks: Legend points (one per Legend gained) buy permanent bonuses ----------
export const PERKS = [
  { id: 'drinks', name: 'Frigo géant', desc: '+3s par boisson', max: 5 },
  { id: 'bargain', name: 'Chasseur de promos', desc: '-5% prix boutique et animaux', max: 5 },
  { id: 'heavy', name: 'Mains lourdes', desc: '+1x dégâts critiques', max: 5 },
  { id: 'start', name: "Longueur d'avance", desc: 'Renaître 5 étapes plus loin', max: 5 },
  { id: 'nose', name: 'Flair de trésor', desc: '+1% de chance de coffre', max: 5 },
];
export const perkLvl = id => state.perks[id] || 0;
export const perkCost = p => perkLvl(p.id) + 1;
export function buyPerk(p) {
  const c = perkCost(p);
  if (perkLvl(p.id) >= p.max || state.pp < c) return false;
  state.pp -= c;
  state.perks[p.id] = perkLvl(p.id) + 1;
  return true;
}

// ---------- treasure chests ----------
const chestChance = () => 0.02 + 0.01 * perkLvl('nose');
/** What a chest holds, decided when it is opened. big: from a boss rush. */
export function openChest() {
  const c = state.chest;
  if (!c) return null;
  state.chest = null;
  const k = c.big ? 5 : 1, roll = Math.random();
  let r;
  if (roll < 0.6) r = { kind: 'gold', amount: Math.ceil(gold1() * (15 + Math.random() * 25) * k) };
  else if (roll < 0.85) r = { kind: 'energy' };
  else r = { kind: 'gold', amount: Math.ceil(gold1() * 60 * k), jackpot: true };
  if (r.kind === 'gold') { state.gold += r.amount; state.life.goldEarned += r.amount; }
  if (r.kind === 'energy' || c.big) state.energy = 100;
  checkAchievements();
  return r;
}
function dropChest(big) {
  if (state.chest && !big) return;
  state.chest = { big: !!big || !!state.chest?.big };
  events.push({ type: 'chest', big: !!big });
}

// ---------- quests: three small goals at a time ----------
const QUEST_TYPES = [
  { type: 'kill', text: n => `Vaincs ${n} sangliers`, n: () => 20 + 10 * Math.floor(Math.random() * 5) },
  { type: 'crit', text: n => `Place ${n} critiques`, n: () => 10 + 5 * Math.floor(Math.random() * 5), need: () => state.upgrades.glasses > 0 },
  { type: 'boss', text: n => `Bats ${n} boss`, n: () => 1 + Math.floor(Math.random() * 2) },
  { type: 'drink', text: n => `Ouvre ${n} boissons énergisantes`, n: () => 2 + Math.floor(Math.random() * 3) },
  { type: 'power', text: n => `Place ${n} Super Coups`, n: () => 2 + Math.floor(Math.random() * 4) },
  { type: 'combo', text: n => `Atteins un combo de ${n}`, n: () => 25 + 5 * Math.floor(Math.random() * 6), max: true },
  { type: 'gold', text: n => `Gagne ${fmt(n)} d'or`, n: () => 0, gold: true },
];
/** Quest text in the current language (old saves stored English text). */
export const questLabel = q => QUEST_TYPES.find(t => t.type === q.type)?.text(q.n) ?? q.text;
function newQuest() {
  const have = new Set(state.quests.map(q => q.type));
  const pool = QUEST_TYPES.filter(t => !have.has(t.type) && (!t.need || t.need()));
  const t = pool[Math.floor(Math.random() * pool.length)];
  const n = t.gold ? Math.ceil(gold1() * 40) : t.n();
  return { type: t.type, n, got: 0, text: t.text(n), done: false, reward: Math.ceil(gold1() * (20 + Math.random() * 20)), chest: Math.random() < 0.25 };
}
export function questText(q) { return QUEST_TYPES.find(t => t.type === q.type).text(q.n); }
function fillQuests() { while (state.quests.length < 3) state.quests.push(newQuest()); }
export function claimQuest(i) {
  const q = state.quests[i];
  if (!q?.done) return null;
  state.gold += q.reward; state.life.goldEarned += q.reward;
  if (q.chest) dropChest(false);
  state.quests.splice(i, 1);
  fillQuests();
  return q;
}
export const questsReady = () => state.quests.filter(q => q.done).length;

// ---------- daily gift with a login streak (up to 7 days) ----------
const day = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function dailyReady() { return state.daily.last !== day(); }
export function claimDaily() {
  if (!dailyReady()) return null;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const streak = state.daily.last === day(y) ? Math.min(7, state.daily.streak + 1) : 1;
  state.daily = { last: day(), streak };
  const amount = Math.ceil(gold1() * 10 * streak);
  state.gold += amount; state.life.goldEarned += amount;
  state.energy = 100;
  return { streak, amount };
}

// ---------- plug into the core rules ----------
mods.autoBase = () => PETS.filter(p => p.id !== 'pigeon').reduce((a, p) => a + p.per * state.pets[p.id], 0) + state.pets.pigeon;
mods.gold = () => 1 + 0.08 * state.pets.pigeon;
mods.cost = () => 1 - 0.05 * perkLvl('bargain');
mods.drinkBonus = () => 3 * perkLvl('drinks');
mods.critBonus = () => perkLvl('heavy');
mods.startStage = () => 1 + 5 * perkLvl('start');
hooks.kill = e => { if (!e.boss && Math.random() < chestChance() * (e.golden ? 5 : 1)) dropChest(false); };
hooks.rushWin = () => dropChest(true);
hooks.track = (type, n) => {
  for (const q of state.quests) {
    if (q.done || q.type !== type) continue;
    q.got = type === 'combo' ? Math.max(q.got, n) : q.got + n;
    if (q.got >= q.n) { q.got = q.n; q.done = true; events.push({ type: 'quest', text: questText(q) }); }
  }
};
fillQuests();
