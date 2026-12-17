// PROTOTYPE (TC view): one TC_Features field. It refuses a value outside its XSD type and shows
// why, and stores every other value on each keystroke. Throwaway.
import { Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { SbbError, SbbFormField, SbbHint } from '@sbb-esta/lyne-angular/form-field';
import { LanguageStore, type Language } from '../../../shared/util';
import { parseField, type TcFieldSpec } from './fields';

const ERRORS: Readonly<Record<Language, Readonly<Record<string, string>>>> = {
  en: { duration: 'Enter a duration, for example 45 s, 2 min 30 s or 1 h 15 min.', integer: 'Enter a whole number.', number: 'Enter a number.', range: 'Allowed: {range}.', length: 'At most {max} characters.' },
  de: { duration: 'Gib eine Dauer ein, zum Beispiel 45 s, 2 min 30 s oder 1 h 15 min.', integer: 'Gib eine ganze Zahl ein.', number: 'Gib eine Zahl ein.', range: 'Erlaubt: {range}.', length: 'Höchstens {max} Zeichen.' },
  fr: { duration: 'Saisis une durée, par exemple 45 s, 2 min 30 s ou 1 h 15 min.', integer: 'Saisis un nombre entier.', number: 'Saisis un nombre.', range: 'Autorisé : {range}.', length: '{max} caractères au plus.' },
  it: { duration: 'Inserisci una durata, per esempio 45 s, 2 min 30 s o 1 h 15 min.', integer: 'Inserisci un numero intero.', number: 'Inserisci un numero.', range: 'Consentito: {range}.', length: 'Al massimo {max} caratteri.' },
};
const DURATION_HINT: Readonly<Record<Language, string>> = {
  en: 'For example 45 s, 2 min 30 s or 1 h 15 min.',
  de: 'Zum Beispiel 45 s, 2 min 30 s oder 1 h 15 min.',
  fr: 'Par exemple 45 s, 2 min 30 s ou 1 h 15 min.',
  it: 'Per esempio 45 s, 2 min 30 s o 1 h 15 min.',
};
const NOT_SET: Readonly<Record<Language, string>> = { en: 'Not set', de: 'Nicht gesetzt', fr: 'Non défini', it: 'Non impostato' };

@Component({
  imports: [SbbError, SbbFormField, SbbHint],
  selector: 'app-prototype-tc-field',
  styles: `
    sbb-form-field {
      width: 100%;
    }
  `,
  template: `
    @let s = spec();
    <sbb-form-field size="s">
      <label [for]="id()">{{ s.label[lang()] }}</label>
      @if (s.type.kind === 'choice') {
        <select [id]="id()" (change)="take($event)">
          <option value="" [selected]="!text()">{{ notSet() }}</option>
          @for (option of s.type.options; track option) {
            <option [value]="option" [selected]="option === text()">{{ option }}</option>
          }
        </select>
      } @else {
        <input
          [id]="id()"
          [attr.inputmode]="s.type.kind === 'text' || s.type.kind === 'duration' ? null : 'decimal'"
          [value]="text()"
          (input)="take($event)"
        />
      }
      @if (s.unit) {
        <span slot="suffix">{{ s.unit }}</span>
      }
      @if (error(); as error) {
        <sbb-error>{{ error }}</sbb-error>
      } @else if (s.key === 'trainCategoryCode') {
        <sbb-hint>{{ errorText('length') }}</sbb-hint>
      } @else if (s.type.kind === 'duration') {
        <sbb-hint>{{ durationHint() }}</sbb-hint>
      }
    </sbb-form-field>
  `,
})
export class PrototypeTcField {
  readonly spec = input.required<TcFieldSpec>();
  /** The stored value. The field shows it again when it changes from outside. */
  readonly value = input<string>();
  /** Changes when another TrainCharacteristics is shown, so the text starts over. */
  readonly owner = input.required<string>();
  readonly valueChange = output<string>();
  protected readonly lang = inject(LanguageStore).language;
  protected readonly id = computed(() => `tc-${this.spec().key}`);
  protected readonly notSet = computed(() => NOT_SET[this.lang()]);
  protected readonly durationHint = computed(() => DURATION_HINT[this.lang()]);
  protected readonly text = linkedSignal({
    source: () => ({ owner: this.owner(), key: this.spec().key }),
    computation: () => this.value() ?? '',
  });
  protected readonly errorKey = linkedSignal<unknown, string | undefined>({
    source: () => this.owner(),
    computation: () => undefined,
  });
  protected readonly error = computed(() => {
    const key = this.errorKey();
    return key && this.errorText(key);
  });

  protected errorText(key: string): string {
    const type = this.spec().type;
    const range =
      type.kind === 'integer'
        ? `0–${type.max}`
        : type.kind === 'decimal'
          ? `${type.min ?? '…'}–${type.max ?? '…'}`
          : '';
    const max = type.kind === 'text' ? String(type.maxLength ?? '') : '';
    return ERRORS[this.lang()][key].replace('{range}', range).replace('{max}', max);
  }

  protected take(event: Event): void {
    const raw = (event.target as HTMLInputElement | HTMLSelectElement).value;
    this.text.set(raw);
    // A duration is reformatted only when the field loses focus, so typing is not interrupted.
    const result = parseField(this.spec(), raw);
    if ('error' in result) {
      this.errorKey.set(result.error);
    } else {
      this.errorKey.set(undefined);
      this.valueChange.emit(result.value);
    }
  }
}
