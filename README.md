# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/wuyanzu1101/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/wuyanzu1101/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the desktop browser. Four lantern-keepers —
Mara the warden, Tobin the longbow, Sef the pyre-sister and Lio the
lantern-bearer — cross three ash-choked maps against husks, stingers,
brutes, hexers and the Ash Herald himself.

## How to play

- **Units act in initiative order**, fastest first, friend and foe
  interleaved. The order strip above the map always shows who is next.
- **Click a blue tile to move** (pines, hills and ruins cost extra
  movement; blackwater blocks everyone), then **click a red foe in range**
  to attack. Hover a foe first: the forecast panel shows damage, hit
  chance, lethality and the counterattack before you commit.
- **Terrain is cover**: cinder pines and fallen ruins blunt enemy hits,
  watch hills add damage and accuracy, and a keeper ending a turn on a
  lantern shrine mends 4 HP.
- **Specials (S)**, each recharging over two rounds: Mara's Shieldwall
  (+3 DEF around her), Tobin's piercing shot (ignores cover), Sef's ember
  nova (area blast), Lio's Rekindle (heal an ally).
- **Wraiths hunt the light**: their AI scores every reachable tile by
  expected damage, kills and counters — and prefers Lio. Reinforcements
  slip in from the east on later maps.
- Clear all three maps; keepers rest and level up between them.
  Three difficulties (1/2/3 on the title screen), synthesized sound (M),
  undo-move (U), Wait (Space), help (H), arrow-key cursor with Enter.

All art and sound are synthesized in code. No network, no external
assets: plain static files under `game/`.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Or open `game/index.html` through any static file server.

## Layout

- `game/index.html` — the page and canvas
- `game/src/main.js` — maps, classes, initiative, movement, forecast
  combat, enemy AI, rendering, input, sound, staged screenshots
- `main.ts` — hands in `game/`, `screenshots/` and `dossier.json`
- `screenshots/` — the game itself, staged via `?shot=` modes in `shots.json`

MIT licensed. Built for the make.fun best-turn-based-tactics-game bounty.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
