import { Component, inject } from '@angular/core';
import { ConfigPanel } from './config-panel/config-panel';
import { SimCanvas } from './sim-canvas/sim-canvas';
import { Simulation } from './simulation';

@Component({
  selector: 'app-root',
  imports: [SimCanvas, ConfigPanel],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class App {
  protected readonly simulation = inject(Simulation);

  /** Space toggles pause, unless a control has focus (it owns Space there). */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.code !== 'Space' || !this.simulation.config().spaceTogglesPause) return;
    const target = event.target;
    const interactive =
      'input, button, select, textarea, summary, a, [tabindex], [contenteditable]';
    if (target instanceof Element && target.closest(interactive)) {
      return;
    }
    event.preventDefault();
    this.simulation.togglePause();
  }
}
