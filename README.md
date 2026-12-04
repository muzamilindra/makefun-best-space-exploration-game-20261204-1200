# Starlight Survey

A top-down deep-space prospecting game. You fly the survey ship **SS Lumen** out
from Haven Station into an uncharted sector, scan six worlds, haul their riches
home and sell them — before fuel or hull runs out.

## How to play

- **WASD / arrow keys** — thrust and steer (the ship drifts with inertia)
- **Click anywhere** — set an autopilot target; any thrust key takes over again
- **Space** — scan a nearby planet or anomaly (reveals its resource and richness)
- **E** — collect from a scanned planet, or dock at Haven Station to sell cargo
- **P** — pause · **Enter** — start / restart

## The loop

Fly to a planet → scan it → dock and collect into your cargo hold (100 units max,
one resource kind at a time) → fly home to Haven Station to sell and refuel.
Three anomaly sites pay a bonus when scanned. Asteroids in the belt damage your
hull; thrust burns fuel, and Haven tops it up for free.

**Win:** survey all six planets. **Lose:** hull reaches 0%, or you run out of
fuel adrift far from the station.

## Details

- Canvas 2D, no libraries, no network requests, no assets — art and sounds are
  generated in code (WebAudio blips for scan, collect, sale, damage and docking).
- Deterministic: the sector is built from a seeded RNG (`?seed=N`), the
  simulation runs at fixed 1/60 s steps, and `?shot=start|play|survey|end`
  stages a scene for screenshots.
- Serve it with `node serve.ts` and open http://localhost:8080.

## Files

- `game/src/config.js` — tuning, planet and anomaly definitions
- `game/src/random.js` — seeded RNG helpers
- `game/src/sector.js` — builds the sector from a seed
- `game/src/ship.js` — ship physics, steering and autopilot
- `game/src/survey.js` — scan / collect / sell, discovery log, win & lose
- `game/src/render.js` — all canvas drawing (sector, ship, HUD, log, screens)
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — WebAudio blips
- `game/src/shots.js` — staged screenshot scenes
- `game/src/main.js` — boot and fixed-step loop
