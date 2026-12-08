import { Component, inject } from '@angular/core';
import { ConfigPanel } from './config-panel/config-panel';
import { EDIT_TOOLS } from './edit-tool';
import { SimCanvas } from './sim-canvas/sim-canvas';
import { Simulation } from './simulation';

/** Controls that Space activates or toggles; Space stays theirs when they have focus. */
const SPACE_OWNING_ELEMENTS =
  'input, button, select, textarea, summary, a, [tabindex], [contenteditable]';

/** Controls where typing a digit enters text; tool keys stay out of their way. */
const TEXT_ENTRY_ELEMENTS =
  'input:not([type=range], [type=radio], [type=checkbox]), select, textarea, [contenteditable]';

@Component({
  selector: 'app-root',
  imports: [SimCanvas, ConfigPanel],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class App {
  protected readonly simulation = inject(Simulation);
  protected readonly tools = EDIT_TOOLS;

  /**
   * Space toggles pause and 1–5 pick a tool, unless shortcuts are off or the focused control
   * uses that key itself (Space presses buttons; digits type into text fields).
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (!this.simulation.config().keyboardShortcuts || event.ctrlKey || event.metaKey) return;
    if (event.code === 'Space') {
      if (focusedWithin(event, SPACE_OWNING_ELEMENTS)) return;
      event.preventDefault();
      this.simulation.togglePause();
      return;
    }
    const option = EDIT_TOOLS.find((t) => t.key === event.key);
    if (option && !focusedWithin(event, TEXT_ENTRY_ELEMENTS)) this.simulation.setTool(option.tool);
  }
}

function focusedWithin(event: KeyboardEvent, selector: string): boolean {
  return event.target instanceof Element && event.target.closest(selector) !== null;
}
