import { TestBed } from '@angular/core/testing';
import { seededRandom } from './sim/random';
import { DEFAULT_CONFIG } from './sim/sim-config';
import { RANDOM_SOURCE, Simulation } from './simulation';

/** A frame timestamp late enough that stats are refreshed. */
const PAST_STATS_INTERVAL = 1000;

describe('Simulation', () => {
  let simulation: Simulation;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: RANDOM_SOURCE, useValue: seededRandom(9) }],
    });
    simulation = TestBed.inject(Simulation);
  });

  it('setNumber_resetOnlyField_isPendingAndNotYetApplied', () => {
    simulation.setNumber('antCount', 50);

    expect(simulation.pendingResetKeys().has('antCount')).toBe(true);
    expect(simulation.world.ants).toHaveLength(DEFAULT_CONFIG.antCount);
  });

  it('reset_afterPendingChange_appliesItAndClearsPending', () => {
    simulation.setNumber('antCount', 50);

    simulation.reset();

    expect(simulation.world.ants).toHaveLength(50);
    expect(simulation.pendingResetKeys().size).toBe(0);
  });

  it('setNumber_liveField_isNeverPending', () => {
    simulation.setNumber('evaporation', 0.02);

    expect(simulation.pendingResetKeys().size).toBe(0);
  });

  it('setNumber_aboveSliderMax_isClampedToMax', () => {
    simulation.setNumber('stepsPerFrame', 1e9);

    expect(simulation.config().stepsPerFrame).toBe(10);
  });

  it('setNumber_notANumber_isIgnored', () => {
    simulation.setNumber('antSpeed', Number.NaN);

    expect(simulation.config().antSpeed).toBe(DEFAULT_CONFIG.antSpeed);
  });

  it('frame_running_advancesWorldByStepsPerFrame', () => {
    simulation.setNumber('stepsPerFrame', 3);

    simulation.frame(PAST_STATS_INTERVAL);

    expect(simulation.world.stats().tick).toBe(3);
  });

  it('frame_whilePaused_doesNotAdvanceWorld', () => {
    simulation.togglePause();

    simulation.frame(PAST_STATS_INTERVAL);

    expect(simulation.world.stats().tick).toBe(0);
  });

  it('frame_worldFinished_doesNotAdvanceAndReportsFinished', () => {
    simulation.setNumber('foodSourceCount', 1);
    simulation.reset();
    simulation.world.foodSources[0].amount = 0;

    simulation.frame(PAST_STATS_INTERVAL);

    expect(simulation.world.stats().tick).toBe(0);
    expect(simulation.finished()).toBe(true);
  });

  it('reset_afterRunning_startsFreshWorldAndKeepsPausedState', () => {
    simulation.frame(PAST_STATS_INTERVAL);
    simulation.togglePause();

    simulation.reset();

    expect(simulation.stats().tick).toBe(0);
    expect(simulation.paused()).toBe(true);
  });

  it('restoreDefaults_afterChanges_restoresDefaultConfig', () => {
    simulation.setNumber('antSpeed', 3);

    simulation.restoreDefaults();

    expect(simulation.config()).toEqual(DEFAULT_CONFIG);
  });

  it('applyTool_watchTool_leavesLayoutRandom', () => {
    simulation.setTool('watch');

    simulation.applyTool(200, 150);

    expect(simulation.hasCustomLayout()).toBe(false);
  });

  it('applyTool_rejectedEdit_leavesLayoutRandom', () => {
    simulation.setTool('erase');

    simulation.applyTool(simulation.world.nest.x, simulation.world.nest.y);

    expect(simulation.hasCustomLayout()).toBe(false);
  });

  it('applyTool_foodToolOnOpenGround_addsPileAndMakesLayoutCustom', () => {
    const piles = simulation.world.foodSources.length;
    simulation.setTool('food');

    simulation.applyTool(200, 150);

    expect(simulation.world.foodSources).toHaveLength(piles + 1);
    expect(simulation.hasCustomLayout()).toBe(true);
  });

  it('reset_afterEdit_keepsEditedLayout', () => {
    simulation.setTool('nest');
    simulation.applyTool(300, 200);

    simulation.reset();

    expect({ x: simulation.world.nest.x, y: simulation.world.nest.y }).toEqual({ x: 300, y: 200 });
  });

  it('newRandomWorld_afterEdit_dropsCustomLayout', () => {
    simulation.setTool('nest');
    simulation.applyTool(300, 200);

    simulation.newRandomWorld();

    expect(simulation.hasCustomLayout()).toBe(false);
  });
});
