import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Simulation } from '../simulation';
import { WORLD_HEIGHT, WORLD_WIDTH } from '../sim/world';
import { WorldRenderer } from '../sim/world-renderer';
import { toWorldPoint } from './canvas-point';

/** Hosts the canvas and runs the requestAnimationFrame loop for the Simulation. */
@Component({
  selector: 'app-sim-canvas',
  templateUrl: './sim-canvas.html',
  styleUrl: './sim-canvas.scss',
})
export class SimCanvas {
  protected readonly simulation = inject(Simulation);
  protected readonly worldWidth = WORLD_WIDTH;
  protected readonly worldHeight = WORLD_HEIGHT;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  /** Set when the browser cannot draw; shown on the page instead of a blank canvas. */
  protected readonly unsupported = signal(false);
  private frameHandle = 0;

  constructor() {
    afterNextRender(() => this.start());
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frameHandle));
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    const box = this.canvas().nativeElement.getBoundingClientRect();
    const point = toWorldPoint(event, box, { width: WORLD_WIDTH, height: WORLD_HEIGHT });
    if (point) this.simulation.applyTool(point.x, point.y);
  }

  private start(): void {
    const canvas = this.canvas().nativeElement;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = WORLD_WIDTH * ratio;
    canvas.height = WORLD_HEIGHT * ratio;
    const context = canvas.getContext('2d');
    if (!context) {
      this.unsupported.set(true);
      return;
    }
    const renderer = new WorldRenderer(context, ratio);
    const loop = (now: number) => {
      // Schedule first so one thrown frame (reported by the global error listener) cannot stop the loop.
      this.frameHandle = requestAnimationFrame(loop);
      this.simulation.frame(now);
      renderer.render(this.simulation.world, this.simulation.config());
    };
    this.frameHandle = requestAnimationFrame(loop);
  }
}
