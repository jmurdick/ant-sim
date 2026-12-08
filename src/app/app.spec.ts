import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { Simulation } from './simulation';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
  });

  async function createApp(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('pauseButton_clicked_pausesAndRelabelsToPlay', async () => {
    const page = await createApp();
    const button = [...page.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Pause'),
    )!;

    button.click();
    TestBed.tick();

    expect(TestBed.inject(Simulation).paused()).toBe(true);
    expect(button.textContent).toContain('Play');
  });

  it('spaceKey_onPage_togglesPause', async () => {
    await createApp();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));

    expect(TestBed.inject(Simulation).paused()).toBe(true);
  });

  it('spaceKey_insideSlider_doesNotTogglePause', async () => {
    const page = await createApp();
    const slider = page.querySelector('input[type=range]')!;

    slider.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));

    expect(TestBed.inject(Simulation).paused()).toBe(false);
  });
});

describe('App shortcut setting', () => {
  it('spaceKey_shortcutDisabled_doesNotTogglePause', async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    TestBed.createComponent(App);
    const simulation = TestBed.inject(Simulation);
    simulation.setFlag('spaceTogglesPause', false);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));

    expect(simulation.paused()).toBe(false);
  });
});
