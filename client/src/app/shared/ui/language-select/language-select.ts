import { Component, input, output } from '@angular/core';
import { SbbHeaderButton } from '@sbb-esta/lyne-angular/header';
import { SbbMenu, SbbMenuButton, SbbMenuTrigger } from '@sbb-esta/lyne-angular/menu';
import { LANGUAGES, type Language } from '../../util';

/** Each language under its own name, so that a user finds it in any language. */
const LANGUAGE_NAMES: Readonly<Record<Language, string>> = {
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
  en: 'English',
};

/** The language choice of a header: a button with the current language that opens the others. */
@Component({
  imports: [SbbHeaderButton, SbbMenu, SbbMenuButton, SbbMenuTrigger],
  selector: 'app-language-select',
  template: `
    <sbb-header-button
      icon-name="globe-small"
      [sbbMenu]="menu"
      [attr.aria-label]="label() + ': ' + names[language()]"
    >
      {{ names[language()] }}
    </sbb-header-button>
    <sbb-menu #menu="sbbMenu">
      @for (option of languages; track option) {
        <sbb-menu-button
          [attr.lang]="option"
          [attr.aria-current]="option === language() ? 'true' : null"
          [iconName]="option === language() ? 'tick-small' : ''"
          (click)="languageChange.emit(option)"
        >
          {{ names[option] }}
        </sbb-menu-button>
      }
    </sbb-menu>
  `,
})
export class LanguageSelect {
  readonly language = input.required<Language>();
  /** What the choice is called, in the current language. */
  readonly label = input.required<string>();

  readonly languageChange = output<Language>();

  protected readonly languages = LANGUAGES;
  protected readonly names = LANGUAGE_NAMES;
}
