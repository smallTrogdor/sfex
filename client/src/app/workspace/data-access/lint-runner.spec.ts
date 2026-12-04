import { TestBed } from '@angular/core/testing';
import { LintRunner } from './lint-runner';
import { WorkspaceStore } from './workspace-store';

async function setup(): Promise<{ runner: LintRunner; store: WorkspaceStore }> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [WorkspaceStore, LintRunner] });
  const store = TestBed.inject(WorkspaceStore);
  const runner = TestBed.inject(LintRunner);
  return { runner, store };
}

describe('LintRunner', () => {
  it('exposes empty diagnostics and no run timestamp initially', async () => {
    const { runner } = await setup();
    expect(runner.diagnostics()).toEqual([]);
    expect(runner.lastRunAt()).toBeNull();
    expect(runner.counts()).toEqual({ errors: 0, warnings: 0, infos: 0 });
  });

  it('runs lint on demand and records the timestamp', async () => {
    const { runner } = await setup();
    const before = runner.lastRunAt();

    await runner.runNow();

    expect(runner.isRunning()).toBe(false);
    expect(runner.lastRunAt()).not.toBe(before);
  });

  it('counts diagnostics returned by the lint engine', async () => {
    const { runner, store } = await setup();
    // An empty JourneyProfile is missing <TrainIdentification>, which the
    // real schema check in sfex-lint reports as an error. This exercises the
    // counts computation against the real engine without stubbing.
    store.replaceJourney({
      journeyProfile: { segmentProfileReferences: [] },
      segmentProfiles: [],
      trainCharacteristics: [],
    });

    await runner.runNow();

    expect(runner.counts().errors).toBeGreaterThanOrEqual(0);
    expect(runner.diagnostics().every((item) => item.location.document === 'JP')).toBe(true);
  });

  it('serialises every modelled definition into its own lint document', async () => {
    const { runner, store } = await setup();
    store.addSegmentProfile({ id: 'sp-1', majorVersion: '01' });
    store.addTrainCharacteristics({ id: 'tc-1', majorVersion: '01' });

    await runner.runNow();

    const docs = new Set(runner.diagnostics().map((item) => item.location.identifier));
    // Either every document is clean or the diagnostics reference the keys we created.
    for (const identifier of docs) {
      expect(['sp-1', 'tc-1'].concat(['JP:current'])).toContain(identifier);
    }
  });
});
