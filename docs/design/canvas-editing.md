# Canvas editing (roadmap 1.2): approved design

Approved 2026-12-08. Direction A (top-bar toolbar); Reset keeps the layout.

## Layout

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ 🐜 Ant Colony  [⏸ Pause] [↻ Reset] [🎲 New world] │ [👆 Watch|🍎 Food|🏠 Nest|🧽 Erase] │ stats… │
├──────────────────────────────────────────────────────────────┬────────────────┤
│  canvas (cursor: crosshair when a tool other than Watch is on)  │  config dock   │
└──────────────────────────────────────────────────────────────┴────────────────┘
```

- **Tool group:** a segmented control built from native radio inputs (`role` comes from the
  radios; the group is labelled "Canvas tool"). The active tool uses the accent fill, like the
  primary button. Arrow keys move between tools natively. When keyboard shortcuts are on, keys
  **1–4** select tools.
- **🎲 New world:** throws away the custom layout and generates a random one, which is the old
  Reset behaviour.

## Tools

| Tool | Click on canvas | Rejected (nothing happens) |
|---|---|---|
| 👆 Watch | nothing; the default | — |
| 🍎 Food | adds a pile of `foodPerSource` units centred on the click | the click overlaps the nest, there are already 20 piles, or it is outside the world |
| 🏠 Nest | moves the nest to the click (kept inside the world margin) | outside the world |
| 🧽 Erase | removes the pile under the click (within its radius plus 8) | no pile there |

- Edits apply live and don't pause the sim.
- Moving the nest leaves the existing trails and the ants' path memory pointing at the old spot.
  That's intentional: the colony has to re-learn.

## Reset and layout

- **Before any edit:** Reset makes a random layout, as in v1.
- **After the first edit:** the world has a *custom layout* (nest position plus pile positions).
  Reset rebuilds it with piles refilled to `foodPerSource`, new ants and cleared trails.
- **The "Food sources" slider** only affects random worlds. Its hint says so.
- **Restore defaults** resets the settings and generates a new random world.

## States

| State | Visible |
|---|---|
| Watch tool | default cursor; Watch button active |
| Edit tool | crosshair cursor; that tool's button active |
| Custom layout | the Reset button's tooltip reads "Reset (keeps your layout)" |
| Rejected click | nothing changes; there is no error message, since the canvas shows the result |

## Accessibility

- The tools are radios with visible labels, so the keyboard path is Tab plus the arrow keys.
- Placing things on the canvas is pointer-only. This is accepted for now because the canvas is a
  visual sandbox. A keyboard cursor for the canvas is a possible follow-up.
- Keys 1–4 and Space are covered by the "Keyboard shortcuts" setting, which can turn them off
  (WCAG 2.1.4).
