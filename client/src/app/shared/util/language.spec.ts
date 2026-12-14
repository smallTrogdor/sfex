import { pickLanguage } from './language';

describe('pickLanguage', () => {
  it('takes the first preferred locale that has a language', () => {
    expect(pickLanguage(['es-ES', 'fr-CH', 'de'])).toBe('fr');
  });

  it('takes a locale with a region for its language', () => {
    expect(pickLanguage(['de-CH'])).toBe('de');
    expect(pickLanguage(['IT-ch'])).toBe('it');
  });

  it('falls back to English when no preferred locale has a language', () => {
    expect(pickLanguage(['es', 'pt-BR'])).toBe('en');
    expect(pickLanguage([])).toBe('en');
  });
});
