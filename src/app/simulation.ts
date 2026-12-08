import { computed, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { NUMERIC_FIELDS, NumericConfigKey, BooleanConfigKey } from './sim/config-fields';
import { RandomSource } from './sim/random';
import { DEFAULT_CONFIG, SimConfig } from './sim/sim-config';
import { World, WorldStats } from './sim/world';
import { WorldLayout } from './sim/world-layout';
import { EditTool } from './edit-tool';
import { Point } from './sim/point';
import { TOOL_HANDLERS } from './tool-handlers';

/** Random source for new worlds; tests override it with a seeded generator. */
export const RANDOM_SOURCE = new InjectionToken<RandomSource>('RANDOM_SOURCE', {
  factory: () => Math.random,
});

const STATS_INTERVAL_MS = 250;
const NUMERIC_FIELD_BY_KEY = new Map(NUMERIC_FIELDS.map((field) => [field.key, field]));

/**
 * Owns the World and the user-facing state around it (config, paused, stats).
 * The render loop calls `frame()`; everything else is driven by the UI.
 */
@Injectable({ providedIn: 'root' })
export class Simulation {
  private readonly random = inject(RANDOM_SOURCE);

  readonly config = signal<SimConfig>({ ...DEFAULT_CONFIG });
  readonly paused = signal(false);
  readonly fps = signal(0);
  private readonly toolSignal = signal<EditTool>('watch');
  readonly tool = this.toolSignal.asReadonly();
  /** Set by the first canvas edit; Reset then rebuilds this layout instead of a random one. */
  private readonly customLayout = signal<WorldLayout | null>(null);
  readonly hasCustomLayout = computed(() => this.customLayout() !== null);
  /** Config the current world was built from; used to flag reset-only changes as pending. */
  private readonly builtFrom = signal<SimConfig>({ ...DEFAULT_CONFIG });
  private currentWorld = new World(this.config(), this.random);
  private readonly statsSignal = signal<WorldStats>(this.currentWorld.stats());

  readonly stats = this.statsSignal.asReadonly();
  /** Mirrors World.isFinished at the stats refresh rate; the loop itself checks the world directly. */
  readonly finished = computed(() => {
    const s = this.stats();
    return s.foodRemaining === 0 && s.antsCarrying === 0;
  });
  /** Reset-only fields whose value differs from the running world. */
  readonly pendingResetKeys = computed(() => {
    const now = this.config();
    const built = this.builtFrom();
    return new Set(
      NUMERIC_FIELDS.filter((f) => f.appliesOnReset && now[f.key] !== built[f.key]).map(
        (f) => f.key,
      ),
    );
  });

  /** Where the current pointer stroke last was; null when no button is held. */
  private strokeAt: Point | null = null;
  /** Whether the current stroke's drags changed the world since its layout was saved. */
  private strokeChangedWorld = false;
  private lastStatsAt = 0;
  private framesSinceStats = 0;

  get world(): World {
    return this.currentWorld;
  }

  /** Sets a numeric setting, clamped to the range its slider allows. Non-finite input is ignored. */
  setNumber(key: NumericConfigKey, value: number): void {
    const field = NUMERIC_FIELD_BY_KEY.get(key);
    if (!field || !Number.isFinite(value)) return;
    const clamped = Math.min(field.max, Math.max(field.min, value));
    this.config.update((c) => ({ ...c, [key]: clamped }));
  }

  setFlag(key: BooleanConfigKey, value: boolean): void {
    this.config.update((c) => ({ ...c, [key]: value }));
  }

  togglePause(): void {
    this.paused.update((p) => !p);
  }

  /**
   * Applies the current tool at a world position (pointer down) and starts a stroke that
   * `dragTool` continues. Returns whether the world changed; a change makes the layout custom,
   * so Reset keeps it.
   */
  applyTool(x: number, y: number): boolean {
    this.endStroke();
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const at = { x, y };
    this.strokeAt = at;
    const changed = TOOL_HANDLERS[this.tool()].down(this.currentWorld, this.config(), at);
    if (changed) this.saveLayout();
    return changed;
  }

  /** Continues the stroke to (x, y). Ignored without a stroke or for tools that don't drag. */
  dragTool(x: number, y: number): boolean {
    const from = this.strokeAt;
    const drag = TOOL_HANDLERS[this.tool()].drag;
    if (!from || !drag || !Number.isFinite(x) || !Number.isFinite(y)) return false;
    const to = { x, y };
    this.strokeAt = to;
    const changed = drag(this.currentWorld, from, to);
    // Saving the layout scans every wall cell, so a drag saves once, when the stroke ends.
    if (changed) this.strokeChangedWorld = true;
    return changed;
  }

  /** Ends the current stroke (pointer up or cancelled) and saves what it drew. */
  endStroke(): void {
    if (this.strokeChangedWorld) this.saveLayout();
    this.strokeAt = null;
    this.strokeChangedWorld = false;
  }

  setTool(tool: EditTool): void {
    this.endStroke();
    this.toolSignal.set(tool);
  }

  /** Rebuilds the world from the current config (and custom layout, if any), keeping paused. */
  reset(): void {
    this.endStroke();
    const config = this.config();
    this.currentWorld = new World(config, this.random, this.customLayout() ?? undefined);
    this.builtFrom.set({ ...config });
    this.statsSignal.set(this.currentWorld.stats());
  }

  /** Drops any custom layout and builds a new random world. */
  newRandomWorld(): void {
    this.endStroke();
    this.customLayout.set(null);
    this.reset();
  }

  restoreDefaults(): void {
    this.config.set({ ...DEFAULT_CONFIG });
    this.newRandomWorld();
  }

  private saveLayout(): void {
    this.customLayout.set(this.currentWorld.layout());
    this.statsSignal.set(this.currentWorld.stats());
  }

  /** Called once per animation frame. Advances the world unless paused and throttles stats. */
  frame(nowMs: number): void {
    if (!this.paused() && !this.currentWorld.isFinished()) {
      const config = this.config();
      const steps = Math.max(1, Math.floor(config.stepsPerFrame));
      for (let i = 0; i < steps; i++) this.currentWorld.step(config);
    }
    this.framesSinceStats++;
    const elapsed = nowMs - this.lastStatsAt;
    if (elapsed >= STATS_INTERVAL_MS) {
      this.fps.set(Math.round((this.framesSinceStats * 1000) / elapsed));
      this.statsSignal.set(this.currentWorld.stats());
      this.lastStatsAt = nowMs;
      this.framesSinceStats = 0;
    }
  }
}
