# lantern-bay-kart-gp

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/zzzhai0829-wq/lantern-bay-kart-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/zzzhai0829-wq/lantern-bay-kart-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Lantern Bay Kart Grand Prix — a sunset harbour kart racer for the browser. Eight karts, three laps of a lantern-lit bay circuit, drift boosts, item boxes and a chequered finish. You start fifth on the grid; hunt down Miso, Pico, Nova and the rest before the line.

## How to play

- **Drive:** WASD or arrow keys. Mouse works too: hold to accelerate, move to steer, click the item box to fire it.
- **Drift:** hold Shift while steering to charge the drift meter, release for a boost — a full charge gives a max boost.
- **Items:** drive through the floating `?` boxes for a Turbo, a Shield bubble, a homing Firework or an Ink splash that blinds every rival ahead. Leaders draw defensive tools, chasers draw comebacks.
- **Watch out:** rivals drop oil slicks, the grass and sand slow you down, and the hairpin throws you wide if you do not counter-steer.
- **Race:** 3 laps, live position, lap counter, minimap, best-lap timing and a full results table at the finish. `P` pauses, `R` restarts, `M` mutes the synthesized engine and fanfares.

The game is plain static files under `game/` with no build step and no network requests: a pseudo-3D road renderer, rival AI with rubber-banding and lane changes, and WebAudio sound, all drawn and generated in code.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rp2gabr7&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
