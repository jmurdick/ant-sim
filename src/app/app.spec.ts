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
    simulation.setFlag('keyboardShortcuts', false);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));

    expect(simulation.paused()).toBe(false);
  });
});

describe('App canvas tools', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
  });

  it.each([
    ['1', 'watch'],
    ['2', 'food'],
    ['3', 'nest'],
    ['4', 'wall'],
    ['5', 'erase'],
  ])('numberKey%s_onPage_selects%sTool', async (key, tool) => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    TestBed.inject(Simulation).setTool(key === '1' ? 'erase' : 'watch');

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

    expect(TestBed.inject(Simulation).tool()).toBe(tool);
  });

  it('numberKey_onFocusedToolbarButton_selectsTool', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const pauseButton = (fixture.nativeElement as HTMLElement).querySelector('button')!;

    pauseButton.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));

    expect(TestBed.inject(Simulation).tool()).toBe('food');
  });

  it('numberKey_insideTextField_keepsCurrentTool', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const textField = document.createElement('input');
    (fixture.nativeElement as HTMLElement).appendChild(textField);

    textField.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));

    expect(TestBed.inject(Simulation).tool()).toBe('watch');
  });

  it('numberKey_shortcutsOff_keepsCurrentTool', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    TestBed.inject(Simulation).setFlag('keyboardShortcuts', false);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));

    expect(TestBed.inject(Simulation).tool()).toBe('watch');
  });

  it('numberKey_withCtrlHeld_keepsCurrentTool', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    document.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: '2', ctrlKey: true, bubbles: true }),
    );

    expect(TestBed.inject(Simulation).tool()).toBe('watch');
  });

  it('toolRadio_nestChosen_selectsNestTool', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const radio = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'input[name=canvas-tool][value=nest]',
    )!;

    radio.click();

    expect(TestBed.inject(Simulation).tool()).toBe('nest');
  });
});
