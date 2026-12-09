import { Component, DOCUMENT, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { readBuildLink } from '../build-commit';
import {
  BOOLEAN_FIELDS,
  BooleanConfigKey,
  CONFIG_GROUPS,
  NUMERIC_FIELDS,
  NumericConfigField,
} from '../sim/config-fields';
import { Simulation } from '../simulation';

/** Side dock with one slider per numeric setting, grouped into collapsible sections. */
@Component({
  selector: 'app-config-panel',
  imports: [DecimalPipe],
  templateUrl: './config-panel.html',
  styleUrl: './config-panel.scss',
})
export class ConfigPanel {
  protected readonly simulation = inject(Simulation);
  protected readonly groups = CONFIG_GROUPS.map((name) => ({
    name,
    fields: NUMERIC_FIELDS.filter((f) => f.group === name),
  }));
  protected readonly toggles = BOOLEAN_FIELDS;
  /** Link to the commit the deployed page was built from; null when running a local build. */
  protected readonly build = readBuildLink(inject(DOCUMENT));

  protected readonly digitsByKey = new Map(NUMERIC_FIELDS.map((f) => [f.key, digitsFor(f.step)]));

  protected onSlide(field: NumericConfigField, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.simulation.setNumber(field.key, event.target.valueAsNumber);
    }
  }

  protected onToggle(key: BooleanConfigKey, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
      this.simulation.setFlag(key, event.target.checked);
    }
  }
}

/** DecimalPipe format matching a slider step: 0.001 → '1.3-3', 1 → '1.0-0'. */
export function digitsFor(step: number): string {
  const decimals = step > 0 && step < 1 ? Math.ceil(-Math.log10(step)) : 0;
  return `1.${decimals}-${decimals}`;
}
