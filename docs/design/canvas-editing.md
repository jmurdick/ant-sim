# Canvas editing (roadmap 1.2 and 1.3): approved design

Approved 2026-12-08. Direction A (top-bar toolbar); Reset keeps the layout. The 1.3 wall tool
extends the same toolbar (section "Walls (1.3)").

## Layout

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│ 🐜 Ant Colony  [⏸ Pause] [↻ Reset] [🎲 New world] │ [👆 Watch|🍎 Food|🏠 Nest|🧱 Wall|🧽 Erase] │ stats… │
├──────────────────────────────────────────────────────────────┬───────────────────────┤
│  canvas (cursor: crosshair when a tool other than Watch is on)  │  config dock          │
└──────────────────────────────────────────────────────────────┴───────────────────────┘
```

- **Tool group:** a segmented control built from native radio inputs (`role` comes from the
  radios; the group is labelled "Canvas tool"). The active tool uses the accent fill, like the
  primary button. Arrow keys move between tools natively. When keyboard shortcuts are on, keys
  **1–5** select tools, in toolbar order.
- **🎲 New world:** throws away the custom layout and generates a random one, which is the old
  Reset behaviour.

## Tools

| Tool     | Click on canvas                                                                                                | Rejected (nothing happens)                                                                    |
| -------- | -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 👆 Watch | nothing; the default                                                                                           | —                                                                                             |
| 🍎 Food  | adds a pile of `foodPerSource` units centred on the click                                                      | the click overlaps the nest or a wall, there are already 20 piles, or it is outside the world |
| 🏠 Nest  | moves the nest to the click (kept inside the world margin)                                                     | outside the world, or the nest would overlap food or a wall                                   |
| 🧱 Wall  | paints wall under a round brush; **drag** to paint a line                                                      | cells under the nest or a pile are skipped, so walls can't bury them                          |
| 🧽 Erase | removes the pile under the click (within its radius plus 8), otherwise rubs out walls; **drag** rubs out walls | nothing there                                                                                 |

- Edits apply live and don't pause the sim.
- Moving the nest leaves the existing trails and the ants' path memory pointing at the old spot.
  That's intentional: the colony has to re-learn.

## Walls (1.3)

- **Brush:** a fixed radius of 8 world units (about 4 grid cells across). There is no size
  setting yet.
- **Drag:** a drag paints a continuous line between pointer samples, so a fast drag leaves no
  gaps.
- **Look:** walls are drawn as solid stone-grey cells (`#6b6258`) above the trails and below the
  food, nest and ants.
- **Painting over ants:** an ant caught inside a new wall can walk out of it, but no ant can walk
  into a wall.
- **Painting over a trail:** pheromone under a new wall is cleared.

## Reset and layout

- **Before any edit:** Reset makes a random layout, as in v1.
- **After the first edit:** the world has a _custom layout_ (nest position, pile positions and
  walls). Reset rebuilds it with piles refilled to `foodPerSource`, new ants and cleared trails.
- **The "Food sources" slider** only affects random worlds. Its hint says so.
- **Restore defaults** resets the settings and generates a new random world (no walls).

## States

| State          | Visible                                                                       |
| -------------- | ----------------------------------------------------------------------------- |
| Watch tool     | default cursor; Watch button active                                           |
| Edit tool      | crosshair cursor; that tool's button active                                   |
| Custom layout  | the Reset button's tooltip reads "Reset (keeps your layout)"                  |
| Rejected click | nothing changes; there is no error message, since the canvas shows the result |

## Accessibility

- The tools are radios with visible labels, so the keyboard path is Tab plus the arrow keys.
- Placing things on the canvas is pointer-only. This is accepted for now because the canvas is a
  visual sandbox. A keyboard cursor for the canvas is a possible follow-up.
- Keys 1–5 and Space are covered by the "Keyboard shortcuts" setting, which can turn them off
  (WCAG 2.1.4).
