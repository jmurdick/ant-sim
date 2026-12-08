# Ant Colony Simulation

A browser ant-colony simulation (Angular 21, canvas 2D, emoji sprites) for experimenting with
behavioural algorithms such as Ant Colony Optimisation.

## Run

```bash
npm install
npx ng serve --port 4791     # then open http://localhost:4791
npx ng test --watch=false    # unit tests (Vitest)
```

## How it works

- **Engine** (`src/app/sim/`, no Angular): `World` holds the nest, ants, food and two
  `PheromoneGrid`s, the *food trail* (laid by ants carrying food) and the *home trail* (laid by
  searching ants). Each step every ant steers (`ant-behavior.ts`), moves, picks up or drops food,
  and lays pheromone whose strength fades with steps since it last touched the nest or food.
  The grids then diffuse and evaporate.
- **Steering**: three sensors (left/centre/right) sample the trail the ant is following; it turns
  toward the strongest one, plus a random wander. Scent below `SCENT_THRESHOLD` is ignored.
- **UI**: `Simulation` (signals) owns the world and config; `SimCanvas` runs the
  `requestAnimationFrame` loop; `ConfigPanel` builds its sliders from `config-fields.ts`.
  Settings marked ↻ apply on **Reset**; all others apply live.

Keyboard: **Space** pauses/resumes (can be turned off under Display).
