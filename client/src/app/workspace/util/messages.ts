import { computed, inject, type Signal } from '@angular/core';
import { LanguageStore, type Language } from '../../shared/util';
import { de } from './messages/de';
import { en, type Messages } from './messages/en';
import { fr } from './messages/fr';
import { it } from './messages/it';

export const MESSAGES: Readonly<Record<Language, Messages>> = { de, fr, it, en };

/**
 * Every text of the workspace in the language of the user interface. Call it where `inject` works,
 * such as a field initializer of a component.
 */
export function injectMessages(): Signal<Messages> {
  const language = inject(LanguageStore).language;
  return computed(() => MESSAGES[language()]);
}
