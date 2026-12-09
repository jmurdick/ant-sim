# Ant Colony Simulation

A browser ant-colony simulation (Angular 21, canvas 2D, emoji sprites) for experimenting with
behavioural algorithms such as Ant Colony Optimisation.

**Try it:** https://jmurdick.github.io/ant-sim/ (the latest green `main`; the foot of the
settings panel shows which commit it is).

## Run

```bash
npm install
npx ng serve --port 4791     # then open http://localhost:4791
npm test                     # unit tests (Vitest, a few seconds; `npx ng test` to watch)
npm run exams                # roadmap exams: long multi-seed runs (~70 s); run before committing
```

`.github/workflows/ci.yml` runs the Prettier check, the build, the unit tests and the exams on
every pull request and push to `main`, then publishes a green `main` to GitHub Pages.

## How it works

- **Engine** (`src/app/sim/`, no Angular): `World` holds the nest, ants, food and two
  `PheromoneGrid`s, the _food trail_ (laid by ants carrying food) and the _home trail_ (laid by
  searching ants). Each step every ant steers (`ant-behavior.ts`), moves, picks up or drops food,
  and lays pheromone whose strength fades with steps since it last touched the nest or food.
  Steps spent walking along a wall don't count, up to a per-trip budget, so trails reach round
  long walls.
  The grids then diffuse and evaporate.
- **Steering**: three sensors (left/centre/right) sample the trail the ant is following; it turns
  toward the strongest one, plus a random wander. Scent below `SCENT_THRESHOLD` is ignored.
- **Getting home**: a loaded ant follows home scent while it leads within 90° of where the ant
  remembers home is (path integration); otherwise it heads for home directly. A wall in the way
  is followed with a hand on it, and left only once the way home is clear and the ant is closer
  to home than where it hit the wall, so pockets such as a V don't trap it.
- **UI**: `Simulation` (signals) owns the world and config; `SimCanvas` runs the
  `requestAnimationFrame` loop; `ConfigPanel` builds its sliders from `config-fields.ts`.
  Settings marked ↻ apply on **Reset**; all others apply live.

## Editing the world

Pick a tool in the top bar, then click (or drag) on the canvas:

| Tool     | Key | Does                                                        |
| -------- | --- | ----------------------------------------------------------- |
| 👆 Watch | 1   | nothing (the default)                                       |
| 🍎 Food  | 2   | adds a food pile                                            |
| 🏠 Nest  | 3   | moves the nest                                              |
| 🧱 Wall  | 4   | paints walls; drag to draw a line                           |
| 🧽 Erase | 5   | removes the pile you click, otherwise rubs out walls (drag) |

After your first edit, **Reset** rebuilds your layout (piles refilled, walls kept); **🎲 New
world** makes a random one. Ants can't walk, smell or see through walls, and trails don't spread
through them. The design is in `docs/design/canvas-editing.md`; plans are in `docs/roadmap.md`.

Keyboard: **Space** pauses/resumes and **1–5** pick a tool (both can be turned off with the
"Keyboard shortcuts" setting).

## Licence

MIT; see `LICENSE`.
