// PROTOTYPE (prototype/xml-projection): edits one Service Point.

import { Component, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SbbButton } from '@sbb-esta/lyne-angular/button';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import {
  STOP_SKIP_PASS_VALUES,
  type ServicePointChanges,
  type ServicePointRow,
  type StopSkipPass,
} from '../../../../domain';

@Component({
  imports: [FormsModule, SbbButton, SbbFormField],
  selector: 'app-service-point-form',
  styleUrl: './service-point-form.scss',
  templateUrl: './service-point-form.html',
})
export class ServicePointForm {
  readonly row = input.required<ServicePointRow>();
  readonly save = output<ServicePointChanges>();

  protected readonly stopSkipPassValues = STOP_SKIP_PASS_VALUES;
  protected readonly name = linkedSignal(() => this.row().name ?? '');
  protected readonly abbreviation = linkedSignal(() => this.row().abbreviation ?? '');
  protected readonly countryCode = linkedSignal(() => this.row().countryCode ?? '');
  protected readonly primaryCode = linkedSignal(() => this.row().primaryCode ?? '');
  protected readonly stopSkipPass = linkedSignal(
    () => (this.row().stopSkipPass ?? 'Stopping_Point') as StopSkipPass,
  );

  protected submit(): void {
    this.save.emit({
      name: this.name(),
      abbreviation: this.abbreviation(),
      countryCode: this.countryCode(),
      primaryCode: this.primaryCode(),
      stopSkipPass: this.stopSkipPass(),
    });
  }
}
