import { computed, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { NUMERIC_FIELDS, NumericConfigKey, BooleanConfigKey } from './sim/config-fields';
import { RandomSource } from './sim/random';
import { DEFAULT_CONFIG, SimConfig } from './sim/sim-config';
import { World, WorldStats } from './sim/world';
import { WorldLayout } from './sim/world-layout';
import { EditTool } from './edit-tool';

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
   * Applies the current tool at a world position. Returns whether the world changed; a change
   * makes the layout custom, so Reset keeps it.
   */
  applyTool(x: number, y: number): boolean {
    const changed = this.editWorld(x, y);
    if (changed) {
      this.customLayout.set(this.currentWorld.layout());
      this.statsSignal.set(this.currentWorld.stats());
    }
    return changed;
  }

  setTool(tool: EditTool): void {
    this.toolSignal.set(tool);
  }

  /** Rebuilds the world from the current config (and custom layout, if any), keeping paused. */
  reset(): void {
    const config = this.config();
    this.currentWorld = new World(config, this.random, this.customLayout() ?? undefined);
    this.builtFrom.set({ ...config });
    this.statsSignal.set(this.currentWorld.stats());
  }

  /** Drops any custom layout and builds a new random world. */
  newRandomWorld(): void {
    this.customLayout.set(null);
    this.reset();
  }

  restoreDefaults(): void {
    this.config.set({ ...DEFAULT_CONFIG });
    this.newRandomWorld();
  }

  private editWorld(x: number, y: number): boolean {
    const world = this.currentWorld;
    switch (this.tool()) {
      case 'food':
        return world.addFood(x, y, this.config().foodPerSource);
      case 'nest':
        return world.moveNest(x, y);
      case 'erase':
        return world.removeFoodAt(x, y);
      case 'watch':
        return false;
    }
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
