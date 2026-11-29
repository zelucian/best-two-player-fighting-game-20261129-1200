# Ember Clash — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zelucian/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zelucian/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game built for the [make.fun bounty](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200): Kael, the Ember Brawler, and Sable, the Dusk Duelist, settle it in the Ember Colosseum. Best of 3 rounds, 60-second rounds, first to 2 round wins takes the match. Play against a friend on one keyboard, or against the CPU.

## How to play

Serve `game/` with any static server and open `game/index.html` in desktop Chrome. No network, no build step, no libraries — vanilla JS and canvas, with all sound synthesized in the browser.

- **Mode** — `1` versus CPU, `2` two players (or click a mode button).
- **Character select** — P1: `A`/`D` to pick, `F` to lock. P2: `←`/`→` to pick, `,` to lock. Click a fighter card to lock it too. The CPU takes the fighter you did not pick.
- **P1** — `A`/`D` move, `W` jump, `S` block, `F` punch, `G` kick, `H` special, `E` dash (or double-tap a direction).
- **P2** — `←`/`→` move, `↑` jump, `↓` block, `,` punch, `.` kick, `/` special, `Shift` dash (or double-tap a direction).
- **P** / `Esc` pauses, `M` mutes, `R` starts a rematch.

## The fighters

| Fighter | Style | Punch / Kick | Special (40 meter) |
| --- | --- | --- | --- |
| **Kael** — The Ember Brawler | Fast, close range | 6 / 10 | **Ember Bolt** — a fireball that crosses the arena (12 dmg) |
| **Sable** — The Dusk Duelist | Slower, harder hits | 8 / 13 | **Dusk Lunge** — a shadow dash that slashes through the foe (14 dmg) |

Meter builds as you deal and take damage. A special costs 40 meter and has a cooldown. Blocking eats only chip damage (15%); a blocked fireball still stings. Punches are quick with short reach; kicks are slower, longer, and knock the foe back. Hits freeze the action for a beat (hitstop), sparks fly, and the arena shakes on heavy blows.

## Layout

- `game/index.html` — the page; loads `game/src/boot.js`.
- `game/src/settings.js` — constants, palette, fighter stats, move data.
- `game/src/rng.js` — seeded RNG (mulberry32).
- `game/src/sfx.js` — synthesized Web Audio sound effects and music loop (no audio files).
- `game/src/combatant.js` — fighter state, body boxes, poses.
- `game/src/bout.js` — the bout: movement, attacks, blocking, specials, hitstun, knockback, hitstop, projectiles, rounds, timer, match result.
- `game/src/cpu.js` — the CPU opponent's brain (approach, guard, punish, specials).
- `game/src/controls.js` — keyboard and mouse for both players on one keyboard.
- `game/src/painter.js` — all canvas drawing: stage, fighters, HUD, screens.
- `game/src/stage.js` — deterministic staged states for screenshots.
- `game/src/boot.js` — screens, game loop, input routing, sound triggers.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — real renders of the game running in a browser.

## Screenshots

Deterministic staged states, via URL query (same seed every time):

- `?shot=fight&seed=7` — mid-fight: Kael's kick landing on Sable, sparks flying.
- `?shot=select&seed=7` — character select: both fighters, stats and specials.
- `?shot=special&seed=7` — Kael's Ember Bolt about to meet Sable's guard.
- `?shot=ko&seed=7` — the round ends: K.O., Sable down, Kael victorious.

## License

MIT — see [LICENSE](LICENSE).

---
Built for [make.fun](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?ref=182mp9cr)
