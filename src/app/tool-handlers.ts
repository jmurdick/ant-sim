import { EditTool } from './edit-tool';
import { ToolHandler } from './tool-handler';

/** One handler per tool; the Record type makes adding a tool without a handler a compile error. */
export const TOOL_HANDLERS: Readonly<Record<EditTool, ToolHandler>> = {
  watch: { down: () => false },
  food: { down: (world, config, at) => world.addFood(at.x, at.y, config.foodPerSource) },
  nest: { down: (world, _config, at) => world.moveNest(at.x, at.y) },
  wall: {
    down: (world, _config, at) => world.paintWall(at, at),
    drag: (world, from, to) => world.paintWall(from, to),
  },
  erase: {
    // A click on a pile removes it; anywhere else it rubs out walls, as a drag does.
    down: (world, _config, at) => world.removeFoodAt(at.x, at.y) || world.eraseWall(at, at),
    drag: (world, from, to) => world.eraseWall(from, to),
  },
};
