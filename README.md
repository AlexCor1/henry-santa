# Henry

A mobile-first incremental (infinite) web game, always shown in a 9:16 portrait frame (letterboxed on desktop). Henry punches boars to earn gold and XP; buy upgrades, level him up, beat a boss every 10 stages, and Rebirth for permanent Legend bonuses.

## Run it

```bash
npm install
npm run dev      # then open the URL it prints (usually http://localhost:5173)
npm run build    # static files in dist/ to host anywhere
```

## Project layout

- `src/game.js`: all game rules (state, formulas, upgrades, bosses, rebirth, save/offline progress). Tweak balance here.
- `src/main.js`: drawing (canvas), HUD and shop UI.
- `src/boar.js`: pixel art boars drawn in code (new colour tier every 10 stages, crowned boss boars).
- `src/format.js`: big number formatting (1.2K, 3.4M ... 1e40).
- `public/assets/placeholder/`: temporary Henry sprites until the final design is made.
- `tools/pixellab/generate.mjs`: generate sprites with PixelLab.

## PixelLab

1. Create an account at https://www.pixellab.ai and copy your API secret.
2. `cp .env.example .env` and paste the secret in `.env` (never commit it).
3. Generate a sprite: `npm run sprite -- "cute pixel art guy with glasses" 64 64 public/assets/generated/henry.png`

Claude Code: `.mcp.json` registers the PixelLab MCP server (`pixellab-mcp`). Export `PIXELLAB_SECRET` in your shell before launching Claude Code in this folder so it can generate and animate sprites directly.
