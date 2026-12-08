// Tiny pixel icons drawn from text grids, outlined automatically.
// iconUrl(name) gives a PNG data URL for <img>, iconCanvas(name) a canvas for the game scene.

const PAL = {
  Y: [255, 210, 63], y: [204, 140, 30], W: [255, 255, 255], w: [200, 204, 214],
  G: [150, 152, 164], g: [84, 86, 98], R: [229, 83, 75], r: [160, 40, 40],
  S: [242, 168, 115], s: [204, 124, 76], B: [140, 200, 240], b: [60, 110, 170],
  k: [36, 36, 44], o: [255, 150, 60], C: [120, 220, 240],
  N: [206, 164, 104], n: [150, 108, 60], P: [170, 110, 230], L: [111, 211, 111], l: [60, 150, 70],
};
const OUTLINE = [20, 14, 18];

const ICONS = {
  gold: ['..YYYYYY..', '.YYWWYYYY.', 'YYWYyyyYYy', 'YWYYyYYYYy', 'YYYYyyYYYy', 'YYYYYYyYYy', 'YYYYyyyYYy', 'YYYYYYYYYy', '.yYYYYYYy.', '..yyyyyy..'],
  xp: ['....YY....', '....YY....', '...YWYY...', 'YYYYWYYYYy', '.YYYYYYYy.', '..YYYYYy..', '..YYyYYy..', '.YYy..yYy.', '.Yy....yy.'],
  stage: ['g.........', 'gRRRRRR...', 'gRWRRRRR..', 'gRRRRRRRR.', 'gRRRRRRr..', 'gRrrrr....', 'g.........', 'g.........', 'g.........', 'gg........'],
  legend: ['Y...YY...Y', 'YY..YY..YY', 'YYY.YY.YYY', 'YYYYYYYYYY', 'YyYRYYBYyY', 'YYYYYYYYYY', 'yyyyyyyyyy'],
  muscles: ['.SSSSSS...', 'SSsSsSsS..', 'SsSsSsSSS.', 'SSSSSSSSs.', 'SssssSSSs.', '.SSSSSSSs.', '.SSSSSSs..', '..SSSSSs..', '..RRRRRR..', '..rrrrrr..'],
  gym: ['.gg....gg.', 'gGGg..gGGg', 'gGGGwwGGGg', 'gGGGwwGGGg', 'gGGg..gGGg', '.gg....gg.'],
  glasses: ['g........g', 'gggg..gggg', 'gWBggggWBg', 'gBBg..gBBg', 'gggg..gggg'],
  hustle: ['...nnnn...', '....nn....', '...NNNN...', '..NNNNNN..', '.NNNYYNNN.', 'NNNYNNNNNN', 'NNNNYYNNNN', 'NNNNNNYNNN', '.NNNYYNNN.', '..nnnnnn..'],
  focus: ['...RRRR...', '.RRWWWWRR.', '.RWWRRWWR.', 'RWWRWWRWWR', 'RWRWRRWRWR', 'RWRWRRWRWR', 'RWWRWWRWWR', '.RWWRRWWR.', '.RRWWWWRR.', '...RRRR...'],
  crit: ['.....YYY..', '....YYY...', '...YYY....', '..YYYYYY..', '.....YYY..', '....YYY...', '...YY.....', '..YY......', '.Y........'],
  auto: ['..wwwwww..', '.wWWWWWWw.', 'wWWWgWWWWw', 'wWWWgWWWWw', 'wWWWgggWWw', 'wWWWWWWWWw', 'wWWWWWWWWw', '.wWWWWWWw.', '..wwwwww..'],
  best: ['YYYYYYYYYY', 'Y.WYYYYy.Y', 'Y.YYYYYy.Y', '.YYYYYYYy.', '..YYYYYy..', '...YYYy...', '....Yy....', '...yYYy...', '..yyyyyy..'],
  sound: ['....g.....', '...gg..W..', 'gggWg...W.', 'gWWWg.W.W.', 'gWWWg.W.W.', 'gggWg...W.', '...gg..W..', '....g.....'],
  mute: ['....g.....', '...gg.....', 'gggWg.R..R', 'gWWWg..RR.', 'gWWWg..RR.', 'gggWg.R..R', '...gg.....', '....g.....'],
  heart: ['.RR..RR..', 'RWRRRRRr.', 'RRRRRRRr.', '.RRRRRr..', '..RRRr...', '...Rr....'],
  boss: ['Y.Y.Y.Y', 'YYYYYYY', 'YRYYYBY', 'yyyyyyy'],
  // energy drinks (made-up brands)
  volt: ['.wGGGw.', 'kkkkkkk', 'kkkkYkk', 'kkkYYkk', 'kkYYkkk', 'kYYYYYk', 'kkkYYkk', 'kkYYkkk', 'kkYkkkk', 'kkkkkkk', '.wGGGw.'],
  turbo: ['.wGGGw.', 'bBBBBBb', 'bWBBWBb', 'bBWBBWb', 'bWBBWBb', 'RRRRRRR', 'bBBBBBb', 'bBCCCBb', 'bBBBBBb', 'bbbbbbb', '.wGGGw.'],
  goldrush: ['.wGGGw.', 'yYYYYYy', 'yYWWWYy', 'yWYYYWy', 'yWYyYWy', 'yWYYYWy', 'yYWWWYy', 'yYYYYYy', 'ooooooo', 'yyyyyyy', '.wGGGw.'],
  can: ['.wGGGw.', 'gGGGGGg', 'gGWGGGg', 'gGWGGGg', 'gGGGGGg', 'gGGGGGg', 'gGGGGGg', 'gGGGGGg', 'gGGGGGg', 'ggggggg', '.wGGGw.'],
  anger: ['.R.R.', 'RR.RR', '.....', 'RR.RR', '.R.R.'],
  fridge: ['wwwwwwww', 'wWWWWWWw', 'wWWWWWgw', 'wWWWWWgw', 'wwwwwwww', 'wWWWWWWw', 'wWWWWWgw', 'wWWWWWgw', 'wWWWWWgw', 'wWWWWWWw', 'wwwwwwww', '.g....g.'],
  tolerance: ['..W..W...', '...W..W..', '..W..W...', '.........', 'WWWWWWW..', 'WnnnnnWWW', 'WnNNNnW.W', 'WnnnnnW.W', 'WWWWWWWWW', '.WWWWWW..', '..wwww...'],
  gloves: ['..RRRRR...', '.RRWRRRR..', 'RRWRRRRRR.', 'RRRRRRRRRr', 'RRRRRRRRRr', 'RRRRRRRRr.', '.RRRRRRRr.', '..rrrrrr..', '..WWWWWW..', '..wwwwww..'],
  cat: ['k.......k.', 'kk.....kk.', 'kSkkkkkSk.', 'kkkkkkkkk.', 'kWkkkWkkk.', 'kkkSkkkkk.', '.kkkkkkk..', '.kkkkkkkk.', '.kk.kk.kkk', '...........'],
  pigeon: ['...ggg....', '..gGGGg...', '..gGkGgo..', '..gGGGgoo.', '.gGGGGg...', 'gGwGGGGg..', 'gwwGGGGGg.', '.gGGGGGGg.', '..gggggg..', '...o..o...'],
  bot: ['....R.....', '...ggg....', '.gGGGGGg..', '.gCgggCg..', '.gGGGGGg..', 'gg.ggg.gg.', 'gGgGGGgGg.', 'gg.GGG.gg.', '...g.g....', '..gg.gg...'],
  scroll: ['.NNNNNNNn.', 'NnNNNNNNNn', '.NkkkkkkN.', '.NNNNNNNN.', '.NkkkkkN..', '.NNNNNNNN.', '.NkkkkkkN.', 'NnNNNNNNNn', '.NNNNNNNn.'],
  chest: ['.nnnnnnnn.', 'nNNNNNNNNn', 'nNNNNNNNNn', 'kkkkYYkkkk', 'nNNNYyNNNn', 'nNNNNNNNNn', 'nNNNNNNNNn', 'nnnnnnnnnn'],
  gift: ['..R...R...', '...R.R....', 'YYYYRYYYYY', 'YyyyRyyyyY', 'BBBBRBBBBB', 'BbBBRBBBbB', 'BbBBRBBBbB', 'BbBBRBBBbB', 'bbbbRbbbbb'],
  gear: ['...gg.....', '.g.GG.g...', '..gGGGg...', 'gGGg.gGGg.', 'gGg...gGg.', 'gGGg.gGGg.', '..gGGGg...', '.g.GG.g...', '...gg.....'],
  music: ['....kkkkk.', '....kkkkk.', '....k...k.', '....k...k.', '....k...k.', '..kkk.kkk.', '.kkkkkkkk.', '..kk..kk..'],
  lock: ['..gggg..', '.g....g.', '.g....g.', 'GGGGGGGG', 'GwwwwwwG', 'GwwkkwwG', 'GwwkkwwG', 'GwwwwwwG', 'GGGGGGGG'],
  power: ['..SSSS....', '.SSsSsS...', 'SSsSsSsSS.', 'SSSSSSSSsY', 'SssssSSSsY', '.SSSSSSSs.', '..YSSSSs..', '.Y.RRRRR..', 'Y..rrrrr..'],
};

function grid(name) {
  const rows = ICONS[name];
  const w = Math.max(...rows.map(r => r.length)) + 2, h = rows.length + 2;
  const px = Array.from({ length: h }, () => Array(w).fill(null));
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') px[y + 1][x + 1] = PAL[ch]; }));
  const filled = px.map(r => r.map(Boolean));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (!filled[y][x] && (filled[y][x - 1] || filled[y][x + 1] || filled[y - 1]?.[x] || filled[y + 1]?.[x])) px[y][x] = OUTLINE;
  return { w, h, px };
}

export function iconPixels(name) { return grid(name); }

const canvasCache = {}, urlCache = {};
export function iconCanvas(name) {
  if (canvasCache[name]) return canvasCache[name];
  const { w, h, px } = grid(name);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h);
  px.forEach((row, y) => row.forEach((col, x) => { if (col) img.data.set([...col, 255], (y * w + x) * 4); }));
  g.putImageData(img, 0, 0);
  return (canvasCache[name] = c);
}
// PixelLab icons (public/assets/icons/<name>.png, 1 art pixel = 1 image pixel) for every name in ART_ICONS.
// The game scene (iconCanvas) and any other name keep the code-drawn grids above.
const ART_ICONS = new Set([
  'muscles', 'gym', 'glasses', 'hustle', 'focus', 'fridge', 'tolerance', 'gloves',
  'gold', 'stage', 'xp', 'legend', 'best', 'auto', 'crit', 'power', 'can', 'volt', 'turbo', 'goldrush',
  'gear', 'chest', 'gift', 'lock', 'sound', 'mute', 'music', 'vibe', 'lowfx', 'shop', 'paw', 'scroll',
  'cat', 'pigeon', 'bot',
]);
export const iconUrl = name => (urlCache[name] ??= ART_ICONS.has(name)
  ? `${import.meta.env.BASE_URL}assets/icons/${name}.png`
  : iconCanvas(name).toDataURL());
/** <img> markup for an icon, sized by CSS class .ico */
export const icon = (name, cls = '') => `<img class="ico ${cls}" src="${iconUrl(name)}" alt="">`;
export const ICON_NAMES = Object.keys(ICONS);
