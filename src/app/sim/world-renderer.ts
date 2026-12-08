import { ObstacleGrid } from './obstacle-grid';
import { World } from './world';

const BACKGROUND = '#1b1712';
/** Pheromone level that renders at full intensity. */
const TRAIL_FULL_INTENSITY = 6;
const FOOD_TRAIL_RGB = [255, 150, 60] as const;
const HOME_TRAIL_RGB = [80, 150, 255] as const;
const WALL_RGB = [0x6b, 0x62, 0x58] as const;
const ANT_SIZE = 12;
/** The 🐜 glyph faces left on common emoji fonts; rotate so it faces its heading. */
const ANT_SPRITE_HEADING = Math.PI;
const LABEL_FONT = '600 11px system-ui, sans-serif';

export interface TrailVisibility {
  showFoodTrail: boolean;
  showHomeTrail: boolean;
}

/** Draws a World onto a 2D canvas. The canvas is sized to the world times `pixelRatio`. */
export class WorldRenderer {
  private readonly trailCanvas: HTMLCanvasElement;
  private readonly trailContext: CanvasRenderingContext2D;
  private trailImage: ImageData | null = null;
  private readonly antSprite: HTMLCanvasElement;
  private readonly wallCanvas: HTMLCanvasElement;
  private readonly wallContext: CanvasRenderingContext2D;
  /** The ObstacleGrid (and its version) the wall canvas was last drawn from. */
  private drawnWalls: { grid: ObstacleGrid; version: number } | null = null;

  constructor(
    private readonly context: CanvasRenderingContext2D,
    private readonly pixelRatio: number,
  ) {
    this.trailCanvas = document.createElement('canvas');
    this.trailContext = requireContext(this.trailCanvas);
    this.antSprite = createEmojiSprite('🐜', ANT_SIZE * pixelRatio);
    this.wallCanvas = document.createElement('canvas');
    this.wallContext = requireContext(this.wallCanvas);
  }

  render(world: World, visibility: TrailVisibility): void {
    const ctx = this.context;
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, world.width, world.height);
    this.drawTrails(world, visibility);
    this.drawWalls(world.obstacles);
    this.drawFood(world);
    this.drawNest(world);
    this.drawAnts(world);
  }

  private drawTrails(world: World, visibility: TrailVisibility): void {
    if (!visibility.showFoodTrail && !visibility.showHomeTrail) return;
    const { cols, rows } = world.foodTrail;
    const image = this.ensureTrailImage(cols, rows);
    const food = world.foodTrail.cells;
    const home = world.homeTrail.cells;
    const pixels = image.data;
    for (let i = 0; i < cols * rows; i++) {
      const f = visibility.showFoodTrail ? intensity(food[i]) : 0;
      const h = visibility.showHomeTrail ? intensity(home[i]) : 0;
      const p = i * 4;
      pixels[p] = Math.min(255, FOOD_TRAIL_RGB[0] * f + HOME_TRAIL_RGB[0] * h);
      pixels[p + 1] = Math.min(255, FOOD_TRAIL_RGB[1] * f + HOME_TRAIL_RGB[1] * h);
      pixels[p + 2] = Math.min(255, FOOD_TRAIL_RGB[2] * f + HOME_TRAIL_RGB[2] * h);
      pixels[p + 3] = Math.min(255, 255 * Math.max(f, h));
    }
    this.trailContext.putImageData(image, 0, 0);
    this.context.imageSmoothingEnabled = true;
    this.context.drawImage(this.trailCanvas, 0, 0, world.width, world.height);
  }

  private ensureTrailImage(cols: number, rows: number): ImageData {
    if (this.trailImage?.width !== cols || this.trailImage.height !== rows) {
      this.trailCanvas.width = cols;
      this.trailCanvas.height = rows;
      this.trailImage = this.trailContext.createImageData(cols, rows);
    }
    return this.trailImage;
  }

  /** Walls change only when edited, so the cell image is rebuilt only when the version moves. */
  private drawWalls(walls: ObstacleGrid): void {
    const drawn = this.drawnWalls;
    if (drawn?.grid !== walls || drawn.version !== walls.version) {
      this.redrawWallImage(walls);
      this.drawnWalls = { grid: walls, version: walls.version };
    }
    this.context.imageSmoothingEnabled = false;
    this.context.drawImage(this.wallCanvas, 0, 0, walls.worldWidth, walls.worldHeight);
  }

  private redrawWallImage(walls: ObstacleGrid): void {
    this.wallCanvas.width = walls.cols;
    this.wallCanvas.height = walls.rows;
    const image = this.wallContext.createImageData(walls.cols, walls.rows);
    const blocked = walls.blocked;
    for (let i = 0; i < blocked.length; i++) {
      if (blocked[i] !== 1) continue;
      const p = i * 4;
      image.data[p] = WALL_RGB[0];
      image.data[p + 1] = WALL_RGB[1];
      image.data[p + 2] = WALL_RGB[2];
      image.data[p + 3] = 255;
    }
    this.wallContext.putImageData(image, 0, 0);
  }

  private drawFood(world: World): void {
    const ctx = this.context;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const food of world.foodSources) {
      if (food.amount <= 0) continue;
      const share = food.amount / Math.max(1, food.initialAmount);
      ctx.font = `${Math.round(14 + 18 * Math.sqrt(share))}px serif`;
      ctx.fillText('🍎', food.x, food.y);
      drawLabel(ctx, String(food.amount), food.x, food.y + food.radius + 8);
    }
  }

  private drawNest(world: World): void {
    const ctx = this.context;
    const { nest } = world;
    ctx.fillStyle = 'rgba(120, 85, 50, 0.85)';
    ctx.beginPath();
    ctx.arc(nest.x, nest.y, nest.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '26px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🏠', nest.x, nest.y);
    drawLabel(ctx, String(nest.foodStored), nest.x, nest.y + nest.radius + 9);
  }

  private drawAnts(world: World): void {
    const ctx = this.context;
    const half = ANT_SIZE / 2;
    for (const ant of world.ants) {
      if (ant.inNest) continue;
      const heading = ant.angle - ANT_SPRITE_HEADING;
      const cos = Math.cos(heading) * this.pixelRatio;
      const sin = Math.sin(heading) * this.pixelRatio;
      ctx.setTransform(cos, sin, -sin, cos, ant.x * this.pixelRatio, ant.y * this.pixelRatio);
      ctx.drawImage(this.antSprite, -half, -half, ANT_SIZE, ANT_SIZE);
      if (ant.carryingFood) {
        ctx.fillStyle = '#7dff6a';
        ctx.beginPath();
        ctx.arc(-half - 1, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
  }
}

function intensity(value: number): number {
  return Math.min(1, Math.sqrt(value / TRAIL_FULL_INTENSITY));
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number): void {
  ctx.font = LABEL_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = '#f4ead8';
  ctx.fillText(text, x, y);
}

function createEmojiSprite(glyph: string, size: number): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = Math.ceil(size);
  const ctx = requireContext(sprite);
  ctx.font = `${size * 0.9}px serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, size / 2, size / 2);
  return sprite;
}

function requireContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available');
  return ctx;
}
