import { DOCUMENT, Injectable, effect, inject, signal } from '@angular/core';
import { isLanguage, pickLanguage, type Language } from './language';

/** Where the browser keeps the language the user chose. */
export const LANGUAGE_STORAGE_KEY = 'sfex.language';

/**
 * The language of the user interface. It starts as the language the user chose earlier, or else
 * as the first language the browser prefers that the user interface has. A choice overrides the
 * browser and stays after a reload.
 */
@Injectable({ providedIn: 'root' })
export class LanguageStore {
  private readonly document = inject(DOCUMENT);
  private readonly chosen = signal<Language>(
    readStoredLanguage() ?? pickLanguage(this.document.defaultView?.navigator.languages ?? []),
  );

  readonly language = this.chosen.asReadonly();

  constructor() {
    // Lyne reads the language of its own texts from the lang attribute of the document.
    effect(() => {
      this.document.documentElement.lang = this.chosen();
    });
  }

  choose(language: Language): void {
    this.chosen.set(language);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Without storage the choice holds until the next reload.
    }
  }
}

function readStoredLanguage(): Language | undefined {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(stored) ? stored : undefined;
  } catch {
    return undefined;
  }
}
