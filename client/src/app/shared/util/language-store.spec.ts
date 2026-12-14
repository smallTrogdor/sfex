import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LANGUAGE_STORAGE_KEY, LanguageStore } from './language-store';

/** A document whose browser prefers the given locales. */
function documentPreferring(...languages: string[]): Document {
  return {
    defaultView: { navigator: { languages } },
    documentElement: document.documentElement,
  } as unknown as Document;
}

function storeFor(...preferredLocales: string[]): LanguageStore {
  TestBed.configureTestingModule({
    providers: [{ provide: DOCUMENT, useValue: documentPreferring(...preferredLocales) }],
  });
  return TestBed.inject(LanguageStore);
}

describe('LanguageStore', () => {
  const initialLang = document.documentElement.lang;

  afterEach(() => {
    localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    document.documentElement.lang = initialLang;
  });

  it('starts with the language the browser prefers', () => {
    expect(storeFor('it-CH', 'de').language()).toBe('it');
  });

  it('starts with English when the browser prefers no language of the user interface', () => {
    expect(storeFor('es').language()).toBe('en');
  });

  it('starts with the language the user chose earlier, whatever the browser prefers', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');

    expect(storeFor('de-CH').language()).toBe('fr');
  });

  it('ignores a stored value that is no language of the user interface', () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'es');

    expect(storeFor('de-CH').language()).toBe('de');
  });

  it('keeps a choice for the next start', () => {
    const store = storeFor('en-US');

    store.choose('de');

    expect(store.language()).toBe('de');
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('de');
  });

  it('sets the language of the document, which Lyne reads for its own texts', () => {
    const store = storeFor('en-US');
    TestBed.tick();
    expect(document.documentElement.lang).toBe('en');

    store.choose('it');
    TestBed.tick();

    expect(document.documentElement.lang).toBe('it');
  });
});
