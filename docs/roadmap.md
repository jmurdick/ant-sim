# Ant Simulation Roadmap

Status: updated 2026-12-08. Built and committed: v1 (one colony, wandering, food/home pheromone
trails, food sources, config panel, reset) and Phase 1 items 1.1, 1.2, 1.2.1 and 1.3, each
marked **Done** below with its commit. See the README for how the sim works.

The phases are ordered by dependency, so each phase builds on the ones before it. Within Phase 1
the items are listed in build order. Every item lists:

- what changes in the sim
- the code seam it needs
- an **exam**: a check that can fail, run before it counts as done

## Guiding rules

- **Add a structural change with the first feature that needs it, not earlier.** The seams
  noted below (pluggable behaviour, named pheromone channels, entity health) are built as part
  of the first item that uses them.
- **Keep the engine free of Angular.** `src/app/sim/` stays plain TypeScript and deterministic
  under a seeded random generator, so emergent behaviour can be unit tested.
- **Expose every new parameter in the config panel** via `config-fields.ts`, marked live or ↻ on
  reset.
- **Keep performance in budget:** at least 300 ants plus new entities within about 8 ms per step
  on this machine. Add a spatial hash once entities need to find each other (combat, enemies).
- **Exams have real numbers before work starts.** A placeholder (N steps, X share) is replaced
  by a number measured on the current build before the item is built, so the exam can fail.
- **Keep `ng test` fast.** Unit tests run on every `ng test`. Exams (multi-seed runs of
  thousands of steps) live in `*.exam.spec.ts` files and run with `npm run exams`, and before
  every commit. To set up with 1.4; until then exams run with the unit tests (~30 s).

---

## Delivery: GitHub, pipeline and a public page (raised 2026-12-08)

Built next, before 1.5, so every later item is tested by the pipeline and can be tried on the
page. Items D1–D3 go in this order.

### D1 Remote repository on GitHub — **Done** (c9ea16a)

- **Change:** create `jmurdick/ant-sim` on GitHub and push `main` with its history. Feature
  branches are pushed and merged through pull requests from then on.
- **Line endings:** add a `.gitattributes` (`* text=auto eol=lf`) so Windows checkouts stop
  showing whole files as changed after Prettier runs (the CRLF noise seen since v1).
- **Before pushing:** read every tracked file for anything private (the one config file,
  `.vscode/mcp.json`, only runs the Angular CLI's MCP server) and pick a licence if public.
  Done 2026-12-09: the repository is public under MIT (`LICENSE`), the files and history held
  nothing private, and the unpushed commits were rewritten to author with the GitHub noreply
  address, which is now this clone's `user.email`.
- **Exam:** a fresh clone builds and passes `npm test` and `npm run exams`; `git status` on a
  Windows checkout is clean after `npx prettier --write .`.

### D2 Pipeline (GitHub Actions) — **Built** (`.github/workflows/ci.yml`)

- **Change:** one workflow on every push and pull request: `npm ci`, Prettier check, `ng build`,
  unit tests, then the exams (about 70 s, cheap enough to run every time). Node pinned to the
  version used locally (24). A failing step fails the pull request.
- **Seam:** `npm test` runs once and exits (no watch) so CI and people run the same command.
- **Exam:** a pull request with a deliberately broken exam shows a red check, and the fixed
  version goes green. **Passed 2026-12-09:** throwaway PR #3 went red on a broken test (run
  48300172041) and green after the revert (run 48300319294). A full run, exams included, takes
  about 80 s on GitHub's runner.

### D3 Public page (GitHub Pages) — **Built** (deploys from `main`)

- **Change:** after D2 passes on `main`, the workflow builds with `--base-href /ant-sim/` and
  deploys to GitHub Pages at `https://jmurdick.github.io/ant-sim/`. Pull requests only build.
- **Note for 1.5:** browser storage is per site, and every Pages project of the account shares
  `jmurdick.github.io`, so saved presets use keys prefixed `ant-sim:`.
- **Exam:** the deployed page loads with no console errors, the colony delivers food, and the
  page shows the commit it was built from (so you can tell an old deploy from a new one).

## Phase 1: Navigation and world editing

### 1.1 Path integration (ants remember the way home) — **Done** (0169d0f)

- **Change:** each ant keeps a running vector back to the nest. A loaded ant with no home scent
  heads along that vector instead of wandering. A small per-step error, controlled by a slider,
  makes the vector less reliable over distance.
- **Fixes:** the v1 gap where loaded ants get lost once the home trail evaporates.
- **Exam:** a world where all trails are cleared mid-run delivers every carried unit within N
  steps.

### 1.2 Interactive canvas editing — **Done** (6a906e5)

- **Change:** a tool picker in the top bar, with tools for watch, food 🍎, nest 🏠 and eraser.
  Click on the canvas to place or remove things; Reset keeps the edited world, and 🎲 New world
  makes a fresh random one. Spec: `docs/design/canvas-editing.md`.
- **Seam:** map screen coordinates to world coordinates in `SimCanvas`, and add `World` methods
  to add and remove entities.
- **Exam:** a food pile placed by clicking gets found and collected.

### 1.2.1 Ants leave the nest gradually — **Done** (3b0244e)

- **Change:** ants start inside the nest and leave a few per step, set by a "release rate"
  slider, instead of all leaving on the first step.
- **Seam:** a per-ant "inside the nest" state, which 2.1 also needs for ants that rest and eat.
- **Exam:** at step N, no more than N × rate ants are outside the nest.

### 1.3 Walls and wall following — **Done** (88f71f8)

- **Change:**
  - A blocked-cell grid, painted with the wall tool 🧱 (key 4; drag to paint, Erase rubs out).
  - Ants can't walk into walls, sensors read zero in them, food and the nest can't be seen
    through them, and pheromone doesn't diffuse through them.
  - Loaded ants heading home by path integration follow a wall's face round its end, keeping
    one side for the trip, instead of pressing into the wall.
- **Shows:** ACO finding the shorter of two routes round a barrier (the two-bridge experiment).
- **Exams:** no ant ever enters a wall (3 seeds); on the two-bridge maze the short route carries
  most traffic (measured 62–75%, threshold 55%, 3 seeds); 40 loaded ants stranded behind a long
  wall all get home within 4,000 steps (was 0 of 40 before wall following, 3 seeds).
- **Known gap:** the food trail still runs straight from the pile into the wall (1.4).

### 1.4 Trails that bend round walls (was 1.3.2) — built

- **Before:** the food trail faded about 400 steps (`trailMemory`) after a pile, but the way round
  a long wall takes about 640, so the nest side had no food trail leading to the gaps. Loaded
  ants also spent 60% of their steps on home scent laid by wandering ants, which led nowhere in
  particular. Exam scene (wall nearly the full height of the world between the nest and two
  piles, seeds 1–3): 409 units delivered by step 10,000, against all 600 by about step 3,000
  with no wall.
- **Change:**
  - Steps spent following a wall don't age the trail, up to `trailMemory` of them per trip.
  - A loaded ant follows home scent only while heading within 90° of where it remembers home is
    (path integration vetoes the scent). Pausing the ageing alone breaks the two-bridge result
    (the long route stops being penalised); the veto restores it. 60° breaks two-bridge, 120°
    helps less. Ignoring scent for the rest of a trip after meeting a wall also breaks
    two-bridge, so it was dropped.
  - Wall following rebuilt as a hand on the wall (the robot "Bug" algorithms), after a V of
    walls trapped loaded ants: an ant keeps one side against the wall and leaves it only when
    the way home is clear **and** it is closer to home than where it hit the wall. Scent is
    ignored only while following a wall. A\* was considered and rejected for steering: it needs
    the whole map, which real ants don't have; it may come back as an "optimal route" overlay.
  - Tests: slow exams moved to `src/app/sim/exams/*.exam.spec.ts`, run with `npm run exams`.
- **Exams:**
  - `detour-trail.exam.spec.ts`: deliveries ≥ 2× before (818): **1,046**; food trail on the
    nest side by the gaps ≥ 5× before (455): **585** (per seed 341, 3, 241, so it varies).
  - `v-wall.exam.spec.ts`: 40 loaded ants stranded inside a V whose point faces the nest all get
    home within 4,000 steps on 3 seeds (0 of 40 before).

### 1.5 Presets, save/load and charts (was 1.4)

- **Today:** Reset keeps an edited world, but only in memory: reloading the page loses it.
- **Change:**
  - Named presets stored in localStorage: config plus world layout (walls, food, nest).
  - Export and import presets as JSON.
  - A small chart of food collected and ants alive over time.
- **Why now:** the remaining Phase 1 items compare runs (detours, climb costs, pile sizes,
  generated terrain), which needs saved setups and graphs. Later phases need it for tuning.
- **Exam:** save, reload the page and load the preset again; the world matches the original
  exactly.

### 1.6 Climbable obstacles (was 1.3.1)

- **Change:** real ants climb over obstacles; it just costs them. Obstacles get a climb cost
  instead of being solid: ants crossing one move slower (and, with 2.1, spend more energy), so a
  short climb can beat a long walk around. Solid walls stay available as a cost of "impassable".
- **Tool:** the wall tool gets a choice of obstacle (🪨 rock: climbable, slow; 🧱 wall: solid),
  or a cost slider for the brush.
- **Behaviour:** today's ants only follow scent, so the colony "chooses" the cheaper route the
  ACO way: the faster route gets more round trips and so a stronger trail. 5.1's τ^α · η^β rule
  can later add the cost directly as a heuristic η (cheaper next cell = more likely).
- **Seam:** `ObstacleGrid` (1.3) stores a cost per cell instead of a yes/no, and movement scales
  speed by it. Wall following applies only to impassable cells.
- **Exam:** with a low climb cost the colony goes over a thin ridge; with a high cost it goes
  around; across 3 seeds.

### 1.7 Food piles of different sizes (was 1.5)

- **Change:**
  - Piles in a random world get different amounts, between a min and max set with sliders (or
    the "Food per source" value with a spread).
  - A pile's drawn size and pickup radius grow with its amount and shrink as it is eaten.
  - The Food tool can place a small, medium or large pile.
- **Shows:** whether the colony favours the richer pile when two are the same distance away (by
  more ants laying a stronger trail to it, or later with 5.1's heuristic).
- **Seam:** `FoodSource` radius becomes derived from `amount`; `WorldLayout` stores each pile's
  size so Reset and presets (1.5) rebuild it.
- **Exam:** in a world with one large and one small pile at the same distance, the large pile's
  trail carries more traffic by step N, across 3 seeds.

### 1.8 Obstacles in random worlds (was 1.3.3)

- **Depends on:** 1.4 (trails round walls) and 1.6 (climbable rocks). Before those, walls cut
  foraging so much that default walls would make every new world feel broken. 1.5 lets a good
  generated world be saved.
- **Change:** a "Terrain" setting (↻, used by 🎲 New world): None, Scattered rocks (the default),
  Walls, Maze. The generator keeps the nest and piles clear and never seals a pile off: every
  pile must be reachable from the nest (a flood fill over open cells).
- **Tests:** exams that run on the default settings pin Terrain to None, so they keep measuring
  what they were written for.
- **Decide first:** open decision 5 (world size), since a maze in 960×640 is small.
- **Exam:** across 20 seeds for each terrain type, every pile is reachable and the colony
  delivers food within N steps.

---

## Phase 2: Colony life

### 2.1 Energy, birth and death

- **Change:**
  - Ants spend energy as they move and eat from the nest's store.
  - The nest turns stored food into new ants, with a cost per ant set by a slider.
  - Ants die of starvation or old age.
  - The colony grows or shrinks with how well it forages.
- **Seam:** an ant list that can grow and shrink during a run (v1's is fixed at reset), and a
  `Colony` object that owns the nest, food store and population.
- **To consider (raised 2026-12-08):**
  - **Do ants eat the food?** Yes in this item: ants eat from the store when they get back to the
    nest, and an ant that can't eat for too long dies. Open: should a forager also eat a little
    at the pile before carrying the rest home?
  - **Can ants breed?** Yes, through the nest turning stored food into new ants. Open: a simple
    food-to-ant conversion, or a queen 👑 that lays eggs and a brood stage (egg → larva → ant)
    that nurses (2.2) speed up. Losing the queen would end the colony's growth.
- **Exam:** a colony with no reachable food dies out; one with plenty of food grows.

### 2.2 Castes (workers, warriors and others)

| Caste   | Role                                                                                             | Look                                  |
| ------- | ------------------------------------------------------------------------------------------------ | ------------------------------------- |
| Worker  | foraging (v1 behaviour)                                                                          | 🐜                                    |
| Warrior | patrols near the nest, answers alarm pheromone, fights enemies; slower, more health, more damage | larger 🐜 with a red tint or ⚔️ badge |
| Scout   | wanders widely, lays a weak food trail when it finds food; recruits workers                      | small, fast                           |
| Nurse   | stays home and speeds up making new ants                                                         | stays inside the nest radius          |

- **Seam:** the **pluggable ant-behaviour strategy**, one behaviour per caste. Each ant gets a
  `caste` and caste stats (speed, health, damage, carrying capacity). Strategies report what the
  ant did (for example "walking along a wall", today a boolean from `steer`), and the deposit
  step decides what that means for the trail; strategies don't set deposit rules themselves.
- **Allocation, an open decision:**
  - (a) Fixed birth ratios set with sliders.
  - (b) **Response-threshold task allocation**, a well-known model of how real colonies divide
    work. Ants switch roles based on stimuli such as alarm level and food shortage. This would
    be a second behavioural algorithm alongside ACO.
- **Exam:** the caste ratio converges to the configured value for (a), or shifts toward
  warriors when enemies appear for (b).

### 2.3 Nest storage and expansion (to consider, raised 2026-12-08)

- **Storage capacity:** the nest holds at most a set amount of food. When it is full, returning
  ants wait or drop food outside, where it can spoil. The capacity grows with the nest's size.
- **Expanding the nest:** some ants become diggers instead of foragers. Digging raises capacity
  and the population limit over time, and could grow the nest's radius on the canvas.
- **How ants are diverted:** this fits the 2.2 allocation decision. Under fixed ratios, diggers
  are another caste. Under response-threshold allocation, ants switch to digging when the store
  is close to full.
- **Seam:** `Colony` (2.1) gets capacity and a digging-progress value. The digger behaviour is
  one more strategy (2.2).
- **Exam:** with capacity on and no diggers, stored food levels off at capacity. With diggers
  on, capacity and population keep growing while food is plentiful.

---

## Phase 3: Threats

### 3.1 Health and combat

- **Change:** ants and other creatures get health. Fights happen on contact, with damage per
  step and death. Dead ants leave a corpse that decays.
- **Seam:** a shared `Creature` base (position, heading, health, faction) and a spatial hash for
  finding nearby creatures.
- **Exam:** a warrior beats one beetle more than X% of the time, and a worker loses to one.

### 3.2 Enemies (beetles 🪲, spiders 🕷️ and more)

- **Change:**
  - Enemies come in from the edges on a timer or at random, at a rate set by a slider.
  - Beetles go after food piles and eat them.
  - Spiders hunt lone ants.
  - Each enemy type has its own behaviour strategy, reusing the creature seam.
- **Exam:** with enemies on and warriors set to 0, colony food income drops by a measurable
  amount compared with enemies off.

### 3.3 Alarm pheromone

- **Change:** an ant that is attacked lays alarm pheromone. Warriors follow it and workers avoid
  it.
- **Seam:** **named pheromone channels**, a `Record<TrailKind, PheromoneGrid>`. Each kind gets a
  colour and an evaporation rate, and the renderer draws every channel.
- **Exam:** warriors reach an attacked ant faster with alarm pheromone on than with it off.

---

## Phase 4: Environment and weather

### 4.1 Weather system

- **Change:** a weather state machine with clear, rain 🌧️ and storm ⛈️ states. Transitions are
  random, with a slider for how often weather changes, plus a manual "make it rain" button.
  Rain is drawn as particles over the canvas.

### 4.2 Rain effects

- **Pheromones:** evaporation goes up for the duration (washing out), and diffusion goes up
  (smearing).
- **Food:** piles lose units, or drift downhill if terrain has slope (stretch goal).
- **Colony damage:**
  - Heavy rain floods the nest and destroys a share of the stored food.
  - Ants caught outside slow down or drown.
  - Nests on low ground could flood worse, if terrain height is added.
- **Behaviour:** ants may shelter in the nest while it rains, using a caste or behaviour hook.
- **Exam:** a storm wipes out existing trails, and they re-form after the rain stops.

### 4.3 Day/night (optional)

- **Change:** a cycle that changes activity levels (fewer foragers at night, more predators).
  Rendered with a darkening overlay.

---

## Phase 5: Advanced algorithms

### 5.1 Classic ACO turning rule

- **Change:** ants pick a direction with probability proportional to τ^α · η^β, where τ is
  pheromone strength and η is a heuristic such as being closer to food. α and β are sliders.
  This is a second steering strategy, switchable in the panel.
- **Exam:** on the two-route maze, the classic rule and the v1 sensor rule both converge on the
  shorter path, and the chart lets you compare how fast.

### 5.2 Repellent / "empty" pheromone

- **Change:** an ant that reaches an empty pile marks the spot with repellent so others stop
  going there.
- **Exam:** visits to a depleted pile fall off faster with repellent on.

---

## Phase 6: Multiple colonies

### 6.1 Competing colonies

- **Change:** 2 to 4 colonies, each with its own colour, pheromone channels and castes. They
  compete for food, and warriors fight rival ants.
- **Seam:** everything becomes per-colony (pheromone channels, stats, config defaults). The
  stats bar and charts show one series per colony.
- **Exam:** two identical colonies placed symmetrically end up with about equal food over 3
  seeds, which tests fairness.

---

## Open decisions

1. Castes: fixed ratios (2.2a) or response-threshold allocation (2.2b), or both as options?
2. How much damage should rain do: cosmetic plus washing out pheromone only, or able to wipe
   out a colony?
3. Do enemies use the same pheromone system (beetles following the food trail to raid piles),
   or simple chase/wander AI?
4. Terrain height: needed for drifting food and flooding (Phase 4), or keep the world flat?
   Hills and valleys (raised 2026-12-08) would come from this: uphill costs more than downhill,
   rain pools in valleys and floods low nests, and food rolls downhill. Decide when Phase 4 is
   close; until then the world stays flat, with obstacles (1.3, 1.6, 1.8).
5. World size: does it stay at 960×640, or grow and scroll once there are several colonies?
6. ~~Repository visibility (D1)~~ **Decided 2026-12-09:** public, MIT licence.
7. Breeding (2.1): a simple food-to-ant conversion, or a queen with eggs and a brood stage?
8. Storage (2.3): what happens to food that arrives at a full nest: does it wait, get dropped,
   or spoil?
9. Do foragers eat at the pile, or only at the nest?

## Seam summary

| Seam                                              | Built with   |
| ------------------------------------------------- | ------------ |
| GitHub remote, CI workflow, Pages deploy          | D1–D3        |
| Path-integration vector on `Ant`                  | 1.1 (done)   |
| Screen-to-world input plus World add/remove       | 1.2 (done)   |
| Per-ant "inside the nest" state                   | 1.2.1 (done) |
| Blocked-cell grid (`ObstacleGrid`), tool handlers | 1.3 (done)   |
| Wall following (`Ant.wallSide`)                   | 1.3 (done)   |
| Trail laying during a detour                      | 1.4          |
| Saved presets (config plus layout)                | 1.5          |
| Climb cost per cell                               | 1.6          |
| Pile size in `FoodSource` and `WorldLayout`       | 1.7          |
| Terrain generator with a reachability check       | 1.8          |
| Growing and shrinking ant list, `Colony` object   | 2.1          |
| Behaviour strategy per caste                      | 2.2          |
| Nest capacity and digging progress on `Colony`    | 2.3          |
| `Creature` base, health, spatial hash             | 3.1          |
| Named pheromone channels                          | 3.3          |
| Weather modifiers on the live config              | 4.1          |
| Per-colony everything                             | 6.1          |
