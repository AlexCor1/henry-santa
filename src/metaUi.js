// Screens for the extra systems: Pets, Quests and Perks tabs, opening the chest,
// the daily gift, the settings + stats menu and the first-minute tutorial hints.
import { state, combo } from './game.js';
import { PETS, petCost, petUnlocked, buyPet, PERKS, perkLvl, perkCost, buyPerk, openChest, claimQuest, questLabel, questsReady, dailyReady, claimDaily } from './meta.js';
import { settings, setSetting } from './settings.js';
import { fmt, fmtTime } from './format.js';
import { icon } from './icons.js';
import { holdRepeat } from './hold.js';

let ui; // helpers handed over by main.js: $, toast, sfx, buzz, bounce, unlockAudio, celebrate(el, text), modal(html)
const $ = id => document.getElementById(id);

export function initMetaUi(helpers) {
  ui = helpers;
  buildPets();
  buildPerks();
  $('menu-btn').onclick = () => { ui.unlockAudio(); showMenu(); };
  if (dailyReady()) setTimeout(showDaily, 400);
}

// ---------- pets ----------
const petCards = {};
function buildPets() {
  for (const p of PETS) {
    const card = document.createElement('button');
    card.className = 'upgrade fr d f-card';
    card.innerHTML = `${icon(p.id, 'lg')}
      <div class="info"><div class="name"><span class="nm">${p.name}</span><span class="lvl"></span></div><div class="effect"></div></div>
      <div class="price fr">${icon('gold')}<span class="cost"></span><div class="afford"><div></div></div></div>`;
    const buy = () => {
      ui.unlockAudio();
      if (!buyPet(p)) { ui.bounce(card, 'nope'); return false; }
      ui.sfx('buy'); ui.bounce(card, 'bought'); ui.celebrate(card, '+1 Nv');
      update();
      return true;
    };
    card.onclick = buy;
    holdRepeat(card, buy);
    $('pets').append(card);
    petCards[p.id] = card;
  }
}
function updatePets() {
  let any = false;
  for (const p of PETS) {
    const card = petCards[p.id], lvl = state.pets[p.id], open = petUnlocked(p), cost = petCost(p);
    ui.setTxt(card.querySelector('.lvl'), open ? `Nv ${lvl}` : '');
    const eff = p.id === 'pigeon' ? `+${p.per * lvl}% or, +${lvl} auto` : `+${fmt(p.per * lvl)} dég. auto`;
    ui.setHtml(card.querySelector('.effect'), open ? `${p.desc}: <b>${eff}</b>` : `Débloqué à l'étape <b>${p.unlock}</b>`);
    ui.setTxt(card.querySelector('.cost'), open ? fmt(cost) : '?');
    const can = open && state.gold >= cost;
    card.classList.toggle('can', can);
    card.classList.toggle('locked', !open);
    if (!can) ui.setPct(card.querySelector('.afford > div'), open ? (100 * state.gold) / cost : 0);
    any ||= can;
  }
  $('pet-dot').hidden = !any || ui.paneSeen('pets-pane');
}

// ---------- perks ----------
const PERK_ICONS = { drinks: 'can', bargain: 'hustle', heavy: 'crit', start: 'stage', nose: 'chest' };
const perkCards = {};
function buildPerks() {
  for (const p of PERKS) {
    const card = document.createElement('button');
    card.className = 'upgrade perk fr d f-card';
    card.innerHTML = `${icon(PERK_ICONS[p.id], 'lg')}
      <div class="info"><div class="name"><span class="nm">${p.name}</span><span class="lvl"></span></div><div class="effect">${p.desc}</div></div>
      <div class="price fr">${icon('legend')}<span class="cost"></span></div>`;
    card.onclick = () => {
      if (!buyPerk(p)) { ui.bounce(card, 'nope'); return; }
      ui.sfx('buy'); ui.bounce(card, 'bought'); ui.celebrate(card, 'Atout +1!');
      update();
    };
    $('perks').append(card);
    perkCards[p.id] = card;
  }
}
function updatePerks() {
  let any = false;
  ui.setHtml($('pp-text'), `Chaque Légende gagnée en renaissant donne aussi 1 point d'atout. Tu en as <b>${state.pp}</b>.`);
  for (const p of PERKS) {
    const card = perkCards[p.id], lvl = perkLvl(p.id), maxed = lvl >= p.max;
    ui.setTxt(card.querySelector('.lvl'), `${lvl}/${p.max}`);
    ui.setTxt(card.querySelector('.cost'), maxed ? 'MAX' : `${perkCost(p)}`);
    card.classList.toggle('can', !maxed && state.pp >= perkCost(p));
    card.classList.toggle('maxed', maxed);
    any ||= !maxed && state.pp >= perkCost(p);
  }
  $('perk-dot').hidden = !any || ui.paneSeen('perks-pane');
}

// ---------- quests ----------
function updateQuests() {
  const key = JSON.stringify(state.quests.map(q => [q.text, q.got, q.done])) + dailyReady();
  if ($('quests').dataset.v !== key) {
    $('quests').dataset.v = key;
    $('quests').innerHTML = state.quests.map((q, i) => `
      <div class="quest fr ${q.done ? 'f-cardOn' : 'f-chip'}">
        ${icon('scroll')}
        <div class="info"><div class="q-name">${questLabel(q)}</div>
          <div class="bar"><div style="width:${(100 * q.got) / q.n}%"></div><span>${fmt(q.got)} / ${fmt(q.n)}</span></div>
          <div class="q-reward">${icon('gold')} ${fmt(q.reward)}${q.chest ? ` + ${icon('chest')}` : ''}</div></div>
        ${q.done ? `<button class="claim fr d f-green" data-i="${i}">Prendre</button>` : ''}
      </div>`).join('') + `
      <button id="daily-btn" class="big fr d ${dailyReady() ? 'f-gold' : 'f-dark'}" ${dailyReady() ? '' : 'disabled'}>
        ${icon('gift')} ${dailyReady() ? 'Cadeau du jour prêt!' : `Prochain cadeau demain (série: ${state.daily.streak})`}</button>`;
    for (const b of $('quests').querySelectorAll('.claim')) b.onclick = () => {
      const q = claimQuest(+b.dataset.i);
      if (!q) return;
      ui.sfx('level'); ui.celebrate(b, `+${fmt(q.reward)}`);
      update();
    };
    $('daily-btn').onclick = showDaily;
  }
  $('quest-dot').hidden = !(questsReady() || dailyReady()) || ui.paneSeen('quests-pane');
}

// ---------- daily gift ----------
function showDaily() {
  if (!dailyReady()) return;
  const next = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; })();
  const streak = state.daily.last === next ? Math.min(7, state.daily.streak + 1) : 1;
  ui.modal(`
    <div class="card fr d f-card pop-in">
      <div class="card-title">${icon('gift')}Cadeau du jour</div>
      <p>Jour <b>${streak}</b> de ta série${streak < 7 ? ` (plus gros chaque jour jusqu'au jour 7)` : ' (max!)'}.</p>
      <div class="streak">${Array.from({ length: 7 }, (_, i) => `<span class="${i < streak ? 'on' : ''}">${i + 1}</span>`).join('')}</div>
      <p>De l'or et une canette d'énergie pleine.</p>
      <button class="big fr d f-green" id="daily-claim">Ouvrir le cadeau</button>
    </div>`, root => {
    root.querySelector('#daily-claim').onclick = () => {
      ui.unlockAudio();
      const r = claimDaily();
      ui.closeModal();
      if (r) { ui.sfx('level'); ui.toast('gift', `Jour ${r.streak}: +${fmt(r.amount)} d'or`); }
      update();
    };
  });
}

// ---------- menu: settings + stats ----------
const TOGGLES = [['music', 'Musique', 'music'], ['sfx', 'Sons', 'sound'], ['vibe', 'Vibration', 'vibe'], ['lowfx', 'Mode léger', 'lowfx'], ['sci', 'Grands nombres en 1.2e9', 'xp']];
function showMenu() {
  const st = state.stats, l = state.life;
  ui.modal(`
    <div class="card fr d f-card pop-in menu">
      <div class="card-title">${icon('gear')}Réglages</div>
      <div class="toggles">${TOGGLES.map(([k, label, ic]) => `<button class="toggle fr d ${settings[k] ? 'f-green' : 'f-dark'}" data-k="${k}">${icon(ic)}<span>${label}</span><b>${settings[k] ? 'OUI' : 'NON'}</b></button>`).join('')}</div>
      <div class="card-title">${icon('best')}Statistiques</div>
      <div class="stats-grid">
        <span>Temps de jeu</span><b>${fmtTime(st.playtime)}</b>
        <span>Coups tapés</span><b>${fmt(st.taps)}</b>
        <span>Plus gros coup</span><b>${fmt(st.bestHit)}</b>
        <span>Sangliers vaincus</span><b>${fmt(l.kills)}</b>
        <span>Boss battus</span><b>${fmt(l.bosses)}</b>
        <span>Sangliers dorés</span><b>${fmt(l.golden)}</b>
        <span>Boissons ouvertes</span><b>${fmt(l.drinks)}</b>
        <span>Meilleur combo</span><b>${fmt(l.bestCombo)}</b>
        <span>Meilleure étape</span><b>${fmt(l.bestStage)}</b>
        <span>Or gagné</span><b>${fmt(l.goldEarned)}</b>
        <span>Renaissances</span><b>${fmt(state.rebirths)}</b>
      </div>
      <button class="big fr d f-dark" id="menu-close">Fermer</button>
      <button class="big danger fr d f-red" id="reset">Effacer la sauvegarde</button>
    </div>`, root => {
    const reset = root.querySelector('#reset');
    reset.onclick = () => { if (reset.dataset.armed) { ui.wipe(); return; } reset.dataset.armed = 1; reset.textContent = 'Touche encore pour tout effacer'; };
    for (const b of root.querySelectorAll('.toggle')) b.onclick = () => {
      setSetting(b.dataset.k, !settings[b.dataset.k]);
      showMenu();
      ui.onSettings?.();
    };
    root.querySelector('#menu-close').onclick = ui.closeModal;
  });
}

// ---------- tutorial: a few hints in the first minute, each shown once ----------
const TUT = [
  { text: 'Tape le sanglier pour le frapper!', done: () => state.stats.taps >= 5, at: 'scene' },
  { text: 'Touche MENU et achète Gros muscles', done: () => state.upgrades.muscles > 0, at: 'shop', show: () => state.gold >= 10 },
  { text: 'Énergie pleine: touche la canette!', done: () => state.life.drinks > 0, at: 'drink', show: () => state.energy >= 100 },
  { text: 'Essaie un SUPER COUP', done: () => state.life.powers > 0, at: 'power', show: () => state.powerCd === 0 && state.stats.taps > 15 },
];
function updateTutorial() {
  const tip = $('tut');
  if (state.tut === 0 && state.maxStage > 15) state.tut = TUT.length; // old saves skip the tutorial
  while (state.tut < TUT.length && TUT[state.tut].done()) state.tut++;
  const t = TUT[state.tut];
  const on = !!t && (!t.show || t.show()) && $('modal').hidden;
  tip.hidden = !on;
  if (!on) return;
  ui.setTxt(tip.querySelector('span'), t.text);
  tip.className = `fr f-gold at-${t.at}`;
}

// ---------- chest: lies on the grass in the fight scene; main.js draws it and calls this on a tap ----------
/** Opens the chest. Returns the floating text to show where it was, or null if there was none. */
export function tapChest() {
  const big = state.chest?.big;
  const r = openChest();
  if (!r) return null;
  ui.sfx('level'); ui.buzz([20, 30, 20]);
  ui.toast(r.kind === 'gold' ? 'gold' : 'can', big ? 'Coffre du rush de boss!' : r.jackpot ? 'Coffre jackpot!' : 'Coffre ouvert!');
  update();
  return r.kind === 'gold' ? `+${fmt(r.amount)}` : 'ÉNERGIE PLEINE!';
}

// ---------- every UI tick ----------
export function update() {
  updatePets();
  updatePerks();
  updateQuests();
  updateTutorial();
}

/** Game events that the extra screens care about. */
export function onEvent(ev) {
  if (ev.type === 'quest') { ui.toast('scroll', `Quête finie: ${ev.text}`); ui.sfx('coin'); }
  if (ev.type === 'chest') { ui.sfx('coin'); ui.buzz(20); }
}
export const comboNow = () => combo.count;
