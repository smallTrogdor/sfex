// PROTOTYPE (prototype/xml-projection): edits the functions of one Signal.

import { Component, input, linkedSignal, output } from '@angular/core';
import { SbbButton } from '@sbb-esta/lyne-angular/button';
import { SIGNAL_FUNCTIONS, type SignalRow } from '../../../../domain';

@Component({
  imports: [SbbButton],
  selector: 'app-signal-form',
  styleUrl: './signal-form.scss',
  templateUrl: './signal-form.html',
})
export class SignalForm {
  readonly row = input.required<SignalRow>();
  readonly save = output<readonly string[]>();

  protected readonly signalFunctions = SIGNAL_FUNCTIONS;
  protected readonly selected = linkedSignal(() => new Set(this.row().functions));

  protected toggle(value: string, checked: boolean): void {
    this.selected.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(value);
      } else {
        next.delete(value);
      }
      return next;
    });
  }

  protected submit(): void {
    this.save.emit(this.signalFunctions.filter((value) => this.selected().has(value)));
  }
}
