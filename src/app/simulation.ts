import { computed, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { NUMERIC_FIELDS, NumericConfigKey, BooleanConfigKey } from './sim/config-fields';
import { RandomSource } from './sim/random';
import { DEFAULT_CONFIG, SimConfig } from './sim/sim-config';
import { World, WorldStats } from './sim/world';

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

  /** Rebuilds the world from the current config, keeping the paused state. */
  reset(): void {
    const config = this.config();
    this.currentWorld = new World(config, this.random);
    this.builtFrom.set({ ...config });
    this.statsSignal.set(this.currentWorld.stats());
  }

  restoreDefaults(): void {
    this.config.set({ ...DEFAULT_CONFIG });
    this.reset();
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
