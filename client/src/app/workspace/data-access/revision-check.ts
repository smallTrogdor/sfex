import { computed, effect, signal, type Signal, DestroyRef, untracked } from '@angular/core';

/** Retains the last completed snapshot, but never presents it as current after an edit. */
export class RevisionCheck<T, D> {
  readonly #result = signal<{ snapshot: T; session: number; items: readonly D[]; at: Date } | null>(
    null,
  );
  readonly #attempt = signal<{ snapshot: T; session: number; state: 'checking' | 'failed' } | null>(
    null,
  );
  #token = 0;
  #timer: ReturnType<typeof setTimeout> | undefined;
  readonly diagnostics;
  readonly lastRunAt;
  readonly state;
  readonly isRunning;

  constructor(
    private readonly snapshot: Signal<T>,
    private readonly check: (snapshot: T) => readonly D[] | Promise<readonly D[]>,
    destroyRef: DestroyRef,
    private readonly session: Signal<number>,
  ) {
    let previousSession = session();
    this.diagnostics = computed(() =>
      session() === this.#result()?.session ? (this.#result()?.items ?? []) : [],
    );
    this.lastRunAt = computed(() =>
      session() === this.#result()?.session ? (this.#result()?.at ?? null) : null,
    );
    this.state = computed(() => {
      const current = snapshot();
      const attempt = this.#attempt();
      if (attempt?.snapshot === current && attempt.session === session()) return attempt.state;
      return this.#result()?.snapshot === current && this.#result()?.session === session()
        ? 'complete'
        : 'checking';
    });
    this.isRunning = computed(() => this.state() === 'checking');
    effect(() => {
      const current = snapshot();
      const nextSession = session();
      untracked(() => {
        if (nextSession !== previousSession) {
          previousSession = nextSession;
          if (this.#result()?.session !== nextSession) this.#result.set(null);
        }
        if (
          (this.#result()?.snapshot === current && this.#result()?.session === nextSession) ||
          (this.#attempt()?.snapshot === current && this.#attempt()?.session === nextSession)
        )
          return;
        ++this.#token;
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => void this.runNow(), 150);
      });
    });
    destroyRef.onDestroy(() => {
      ++this.#token;
      clearTimeout(this.#timer);
    });
  }

  async runNow(): Promise<void> {
    clearTimeout(this.#timer);
    const token = ++this.#token;
    const snapshot = this.snapshot();
    const session = this.session();
    this.#attempt.set({ snapshot, session, state: 'checking' });
    try {
      const result = this.check(snapshot);
      const items = result instanceof Promise ? await result : result;
      if (token !== this.#token || snapshot !== this.snapshot() || session !== this.session())
        return;
      this.#result.set({ snapshot, session, items, at: new Date() });
      this.#attempt.set(null);
    } catch {
      if (token === this.#token && snapshot === this.snapshot() && session === this.session()) {
        this.#attempt.set({ snapshot, session, state: 'failed' });
      }
    }
  }
}
