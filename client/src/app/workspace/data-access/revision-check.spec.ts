import { DestroyRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RevisionCheck } from './revision-check';

function setup() {
  const snapshot = signal({ revision: 0 });
  const session = signal(0);
  const pending: { resolve: (items: readonly string[]) => void; reject: () => void }[] = [];
  const check = TestBed.runInInjectionContext(
    () =>
      new RevisionCheck(
        snapshot,
        () =>
          new Promise<readonly string[]>((resolve, reject) =>
            pending.push({ resolve, reject: () => reject(new Error('failed')) }),
          ),
        TestBed.inject(DestroyRef),
        session,
      ),
  );
  return { snapshot, session, pending, check };
}

describe('RevisionCheck', () => {
  it('marks edits pending immediately and retains previous results', async () => {
    const { snapshot, pending, check } = setup();
    const run = check.runNow();
    pending[0].resolve(['old']);
    await run;
    expect(check.state()).toBe('complete');
    snapshot.set({ revision: 1 });
    expect(check.state()).toBe('checking');
    expect(check.diagnostics()).toEqual(['old']);
  });
  it('rejects superseded results even during the debounce interval', async () => {
    const { snapshot, pending, check } = setup();
    const run = check.runNow();
    snapshot.set({ revision: 1 });
    pending[0].resolve(['wrong']);
    await run;
    expect(check.diagnostics()).toEqual([]);
    expect(check.state()).toBe('checking');
  });
  it('does not let out-of-order completion replace a newer run', async () => {
    const { pending, check } = setup();
    const first = check.runNow();
    const second = check.runNow();
    pending[1].resolve(['new']);
    await second;
    pending[0].resolve(['old']);
    await first;
    expect(check.diagnostics()).toEqual(['new']);
  });
  it('retains failed rerun results and permits retry', async () => {
    const { pending, check } = setup();
    const first = check.runNow();
    pending[0].resolve(['old']);
    await first;
    const second = check.runNow();
    pending[1].reject();
    await second;
    expect(check.state()).toBe('failed');
    expect(check.diagnostics()).toEqual(['old']);
    const retry = check.runNow();
    pending[2].resolve([]);
    await retry;
    expect(check.state()).toBe('complete');
    expect(check.diagnostics()).toEqual([]);
  });
  it('retains a failed first run without claiming completion', async () => {
    const { pending, check } = setup();
    const run = check.runNow();
    pending[0].reject();
    await run;
    expect(check.state()).toBe('failed');
    expect(check.lastRunAt()).toBeNull();
  });
  it('clears results synchronously when a new journey loads', async () => {
    const { session, pending, check } = setup();
    const run = check.runNow();
    pending[0].resolve(['old']);
    await run;
    session.set(1);
    expect(check.diagnostics()).toEqual([]);
    expect(check.lastRunAt()).toBeNull();
    expect(check.state()).toBe('checking');
  });
});
