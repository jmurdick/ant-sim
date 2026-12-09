import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NUMERIC_FIELDS } from '../sim/config-fields';
import { Simulation } from '../simulation';
import { ConfigPanel, digitsFor } from './config-panel';

describe('ConfigPanel', () => {
  let fixture: ComponentFixture<ConfigPanel>;
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ConfigPanel] }).compileComponents();
    fixture = TestBed.createComponent(ConfigPanel);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it.each(NUMERIC_FIELDS.map((f) => f.key))('render_%s_hasSliderWithLabel', (key) => {
    expect(element.querySelector(`label[for="cfg-${key}"]`)).not.toBeNull();
    expect(element.querySelector(`input[type=range]#cfg-${key}`)).not.toBeNull();
  });

  it('render_unstampedPage_saysLocalBuild', () => {
    expect(element.querySelector('.build')?.textContent?.trim()).toBe('Local build');
  });

  it('sliderInput_movingEvaporation_updatesSimulationConfig', () => {
    const slider = element.querySelector<HTMLInputElement>('#cfg-evaporation')!;

    slider.value = '0.02';
    slider.dispatchEvent(new Event('input'));

    expect(TestBed.inject(Simulation).config().evaporation).toBe(0.02);
  });

  it('sliderInput_resetOnlyField_showsPendingMarker', async () => {
    const slider = element.querySelector<HTMLInputElement>('#cfg-antCount')!;

    slider.value = '500';
    slider.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(element.querySelector('output[for="cfg-antCount"] .pending')).not.toBeNull();
  });

  it('checkboxChange_untickedFoodTrail_hidesFoodTrail', () => {
    const checkbox = element.querySelector<HTMLInputElement>('#cfg-showFoodTrail')!;

    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));

    expect(TestBed.inject(Simulation).config().showFoodTrail).toBe(false);
  });
});

describe('ConfigPanel on a deployed page', () => {
  const SHA = '25a7533f0c1d2e3b4a5968778695a4b3c2d1e0f9';
  let stamp: HTMLMetaElement;

  beforeEach(() => {
    stamp = document.createElement('meta');
    stamp.name = 'build-commit';
    stamp.content = SHA;
    document.head.append(stamp);
  });

  afterEach(() => stamp.remove());

  it('render_stampedPage_linksShortShaToCommit', async () => {
    const fixture = TestBed.createComponent(ConfigPanel);
    await fixture.whenStable();

    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      '.build a',
    )!;
    expect(link.textContent?.trim()).toBe('25a7533');
    expect(link.href).toBe(`https://github.com/jmurdick/ant-sim/commit/${SHA}`);
  });
});

describe('digitsFor', () => {
  it.each([
    [0.001, '1.3-3'],
    [0.1, '1.1-1'],
    [1, '1.0-0'],
    [10, '1.0-0'],
    [0, '1.0-0'],
  ])('digitsFor_step%s_returns%s', (step, expected) => {
    expect(digitsFor(step)).toBe(expected);
  });
});
