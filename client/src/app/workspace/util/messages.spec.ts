import { MESSAGES } from './messages';

describe('MESSAGES', () => {
  it('writes a count with the singular or the plural of the language', () => {
    expect(MESSAGES.en.common.errors(1)).toBe('1 error');
    expect(MESSAGES.en.common.errors(0)).toBe('0 errors');
    expect(MESSAGES.de.common.warnings(1)).toBe('1 Warnung');
    expect(MESSAGES.de.common.warnings(2)).toBe('2 Warnungen');
    expect(MESSAGES.it.common.errors(2)).toBe('2 errori');
  });

  it('takes the singular for none in French', () => {
    expect(MESSAGES.fr.common.errors(0)).toBe('0 erreur');
    expect(MESSAGES.fr.common.errors(2)).toBe('2 erreurs');
  });

  it('gives a new JourneyPoint the gender of its type in German', () => {
    expect(MESSAGES.de.journeyView.newKind('servicePoint')).toBe('Neuer Betriebspunkt');
    expect(MESSAGES.de.journeyView.newKind('signal')).toBe('Neues Signal');
  });

  it('has the six Signal functions of das_client in German, French and Italian, and none in English', () => {
    const fromDasClient = ['block', 'entry', 'exit', 'intermediate', 'laneChange', 'protection'];

    expect(Object.keys(MESSAGES.en.terms.signalFunctions)).toEqual([]);
    for (const language of ['de', 'fr', 'it'] as const) {
      expect(Object.keys(MESSAGES[language].terms.signalFunctions).sort()).toEqual(fromDasClient);
    }
  });
});
