# Ember Banner — Tactics of the Shattered Sky

[![Competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xavier015869/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/xavier015869/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

![Ember Banner cover](screenshots/1-cover.jpg)

A complete, original turn-based tactics game that plays offline in a desktop
browser. Four heroes cross three floating isles at sunset to raise the Ember
Banner against the Ashen Court — rout the raiders, seize the banner, then
slay Vesskar, the Ash Tyrant, on his throne isle. Every visual is hand-drawn
canvas code (isometric board with cliff faces, animated unit figures, sunset
sky with drifting isles and embers) and every sound is synthesised WebAudio.
No libraries, no images, no fonts, no network requests.

Built for the make.fun competition
[best-turn-based-tactics-game-20261213-1600](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).
New to make.fun? Join with my referral link: https://make.fun/r/9d3wsaqp

## How to play

```sh
node serve.ts        # then open http://localhost:8080
```

Each hero may move once (blue tiles) and take one action per turn:

- **Attack** — red-ringed enemies are in range; hover one for the damage
  forecast (hit %, damage, crit chance, counter-attack).
- **Ability** — Bram's Shield Bash (knockback), Sera's Piercing Shot
  (range 4, ignores cover), Ilia's Cinder Meteor (plus-shaped AoE + burn),
  Noor's Dawn Mend (heal + ward shield). Abilities run on cooldowns.
- **Guard** (+3 DEF), **Seize** the banner on map II, **Wait**, **Undo** a move.

Terrain matters: cinderwood and ruins give cover, plateaus are high ground
(+hit, +damage), dawn shrines heal, and open sky blocks movement. The enemy
AI flanks, focuses wounded heroes, takes cover, secures kills, frosts your
advance and — on the throne isle — slams clustered heroes. Win each map for
up to 3 stars (victory, no hero lost, under par turns).

Controls: mouse to select / move / target; arrow keys or WASD move the
cursor, Enter confirms, Tab cycles heroes, Space ends the turn, Esc cancels,
1–4 trigger actions, M mutes, P pauses, H shows help.

## Screenshots

| Mid-battle: ranges + forecast | Cinder Meteor | Campaign victory |
| --- | --- | --- |
| ![Battle](screenshots/2-battle.jpg) | ![Ability](screenshots/3-ability.jpg) | ![Victory](screenshots/4-victory.jpg) |

Screenshots are deterministic renders of the game's own code
(`?shot=cover|battle|ability|victory&seed=1`, see `shots.json`).

## Source layout

- `game/index.html` — the page; loads `game/src/main.js` as an ES module.
- `game/src/config.js` — constants, palette, terrain table, combat tuning.
- `game/src/rng.js` — seeded RNG (combat + cosmetic streams, tile hashing).
- `game/src/maps.js` — the three campaign isles and their objectives.
- `game/src/units.js` — hero/enemy classes, stats, abilities.
- `game/src/iso.js` — isometric projection and mouse picking.
- `game/src/path.js` — Dijkstra movement ranges, attack-range bands.
- `game/src/engine.js` — turns, combat maths, abilities, status, enemy AI.
- `game/src/fx.js` — particles, projectiles, floating text, screen shake.
- `game/src/render.js` — sky, board, terrain decoration, unit figures.
- `game/src/hud.js` — turn-order ribbon, panels, forecast, all screens.
- `game/src/audio.js` — synthesised WebAudio SFX and ambient pad.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — state, input, screen flow, render loop.
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged).
- `serve.ts` — local static server for `game/`.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
