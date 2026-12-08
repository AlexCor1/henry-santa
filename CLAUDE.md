# Henry (incremental web game, Secret Santa gift)

- Vite + vanilla JS, no framework. Game rules only in src/game.js; rendering/UI only in src/main.js.
- Mobile first: the whole game is a fixed 9:16 portrait frame (#app), letterboxed on desktop. Size UI with cqw units on children of #app, never px/vw. Test at 390x844 and 1280x720.
- Enemies are boars (src/boar.js draws them in code; colour tier changes every 10 stages, bosses wear a crown). No other enemy types unless asked.
- Pixel art: canvas imageSmoothingEnabled=false, scale sprites by whole numbers.
- Final Henry design not done yet: placeholder sprites in public/assets/placeholder/. Look: messy dark hair, grey glasses, smirk, black tank top, khaki pants, dark sneakers. No energy drinks for now.
- Sprites should be made with PixelLab (MCP server in .mcp.json, or `npm run sprite`). Secret in PIXELLAB_SECRET / .env, never commit it.
- No browser alert/confirm dialogs; use the inline confirm pattern in main.js.
- UI polish conventions: pixel icons come from src/icons.js (text grids, use icon('name') in HTML or iconCanvas in canvas); sounds from src/audio.js (sfx('name'), buzz() for vibration, both respect mute); fonts Press Start 2P (titles/numbers) and VT323 (body) in public/fonts.
- Henry sprite: public/assets/henry/henry.png = final look (PixelLab try 6, recoloured by hand; 64x64, facing right, feet on row 60). One sprite only: poses are code motion in main.js (lean, breathe, hop). Hand-drawn extra limbs looked bad; PixelLab animate-with-text gave inconsistent frames with white smears (try in public/assets/generated/anim/).
- Pixel frames: src/frames.js draws 9-slice frames used as border-image. Give an element `fr` + a colour class (f-chip, f-plate, f-card, f-gold, f-dark, f-purple, f-red, f-blue, f-green); add `d` for a 3D button lip that presses down on :active. Don't use border-radius/box-shadow on framed elements.
- Game rules push UI events into `events` in game.js (kill, level, boss, bossFail); main.js turns them into effects. Overlay effects go on the #fx canvas.

## Boars and effects
- Boar art: public/assets/boar/boar.png = PixelLab boar try 2 (faces right in the file, mirrored in code). src/boarSprite.js recolours its fur/mane palette per tier (tier 0 keeps the original colours), draws the boss crown and the Golden Boar. Drawn at scale 3 (boss 3.5), same pixel size as Henry. src/boar.js code boars are only a fallback while the image loads.
- Effects: src/vfx.js runs Sprite Fusion pixel VFX (MIT, vendor/spritefusion-vfx/*.ts, imported as TypeScript by Vite). One effect pixel = 3 scene pixels. Used: impact (every punch), explosion (boss/golden kill), power-up (drink cyan, Sugar Rush pink, level up gold, hugging Henry's silhouette), sparkle (Golden Boar appears). energy and pickup are downloaded but unused.

## Extra systems (2026-12-07)
- src/meta.js: pets, perks (perk points = Legend gained on Rebirth), quests, treasure chests, daily gift. It plugs into game.js through `mods` (multipliers) and `hooks` (track/kill/rushWin); game.js never imports meta.js.
- Layout: HUD, then the arena (flex:1; the scene canvas height is fitted to it by fitScene in main.js, width stays 360), then the action bar (Power | stats | MENU | Drink). Tabs + panel live in #sheet, which slides up from behind the action bar; tab dots count as seen only while the sheet is open (paneSeen), and #menu-dot shows when any tab dot would. Rebirth = the crown chip in the HUD (#legend-stat, modal in main.js showRebirth); perks have their own tab; Wipe save is in the gear menu.
- src/metaUi.js: the Pets / Quests tabs, perks under Legend, chest button, daily gift modal, settings + stats menu (gear in the HUD), first-minute tutorial hints.
- src/settings.js: music / sfx / vibration / fewer effects / scientific numbers, saved in localStorage 'henry-settings' (survives a save wipe).
- Boss rush: every 50 stages, 3 bosses in a row on one 60s timer, then a big chest (game.js RUSH_*).
- Day/night (4 min cycle), pets hopping in the scene, boss charge-in + ROAR, chiptune music per area (audio.js setSong) all live in main.js/audio.js.
- PWA: pwa/plugin.js (via vite.config.js) injects manifest/icons/sw registration into index.html and generates dist/sw.js; icons in public/icons/.
- Language: the whole game is in FRENCH (person's ask, 2026-12-07). All player text is written in French in place (no i18n layer). Boar names are noun + mood ("Sanglier des ombres grognon"); #enemy-name and canvas banners shrink to fit long French text.
- Treasure chest: drawn on the grass in the scene (drawChest in main.js, 2x the chest icon); tapping it calls tapChest() in metaUi.js. There is no chest button any more.
