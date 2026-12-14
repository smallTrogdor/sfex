import { Component, input, linkedSignal, output } from '@angular/core';
import { SbbChipGroup } from '@sbb-esta/lyne-angular/chip';
import { SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { parseKilometre } from '../../../../domain';
import { injectMessages } from '../../../../util';

/** The Kilometre references of one JourneyPoint as chips. Emits the whole list on Enter or x. */
@Component({
  imports: [SbbChipGroup, SbbFormField, SbbHint],
  selector: 'app-kilometre-references',
  styles: `
    sbb-form-field {
      width: 100%;
    }
  `,
  template: `
    <sbb-form-field size="s">
      <label [for]="inputId()">{{ m().journeyPointForm.kilometreReferences }}</label>
      <sbb-chip-group
        [value]="[...chips()]"
        (change)="readChips($event)"
        (click)="editChip($event)"
      >
        <input
          [id]="inputId()"
          [placeholder]="m().journeyPointForm.addKilometre"
          (blur)="restore()"
        />
      </sbb-chip-group>
      <sbb-hint>{{ m().journeyPointForm.kilometreHint }}</sbb-hint>
    </sbb-form-field>
  `,
})
export class KilometreReferences {
  readonly values = input.required<readonly number[]>();
  readonly inputId = input.required<string>();
  readonly valuesChange = output<readonly number[]>();

  protected readonly m = injectMessages();

  /** What the chips show. A chip that the user clicked to edit leaves it until Enter. */
  protected readonly chips = linkedSignal(() => this.values().map(String));

  /** The chip group's change event bubbles up from its input, so read the group itself. */
  protected readChips(event: Event): void {
    const group = event.currentTarget as unknown as { value: unknown };
    if (!Array.isArray(group.value)) {
      return;
    }
    const typed = group.value.map(String);
    const refused = typed.filter((text) => parseKilometre(text) === undefined);
    const accepted = typed.filter((text) => parseKilometre(text) !== undefined);
    if (refused.length > 0) {
      // A value that is not a number is refused, and the input keeps what was typed.
      group.value = accepted;
      const input = (event.currentTarget as HTMLElement).querySelector('input');
      if (input) {
        input.value = refused[refused.length - 1];
      }
    }
    this.chips.set(accepted);
    const numbers = accepted.map((text) => parseKilometre(text) as number);
    if (numbers.join() !== this.values().join()) {
      this.valuesChange.emit(numbers);
    }
  }

  /** A click on the text of a chip, not on its x, moves its value into the input. */
  protected editChip(event: Event): void {
    const path = event.composedPath();
    const chipIndex = path.findIndex(
      (node) => node instanceof HTMLElement && node.localName === 'sbb-chip',
    );
    const onButton = path
      .slice(0, Math.max(chipIndex, 0))
      .some((node) => node instanceof HTMLElement && node.localName === 'button');
    if (chipIndex < 0 || onButton) {
      return;
    }
    const chip = String((path[chipIndex] as unknown as { value: unknown }).value);
    const input = (event.currentTarget as HTMLElement).querySelector('input');
    this.chips.update((chips) => chips.filter((value) => value !== chip));
    if (input) {
      input.value = chip;
      input.focus();
    }
  }

  /** The file changes only on Enter, so a chip that was being edited comes back. */
  protected restore(): void {
    this.chips.set(this.values().map(String));
  }
}
