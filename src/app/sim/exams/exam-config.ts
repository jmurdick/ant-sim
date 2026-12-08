import { DEFAULT_CONFIG, SimConfig } from '../sim-config';

/** The default settings with some overridden. */
export const config = (overrides: Partial<SimConfig> = {}): SimConfig => ({
  ...DEFAULT_CONFIG,
  ...overrides,
});
