import { Injectable, signal } from '@angular/core';

export type EditorMode = 'fixture' | 'advanced';

/**
 * Current editor mode shared across the shell and the import/export
 * features. Fixture mode is the default authoring surface; Advanced mode
 * exposes the SFERA-shaped editor from the first umbrella.
 *
 * Provided at the shell boundary (ticket 080), not `providedIn: 'root'`, so
 * a future multi-workspace design can isolate each workspace's mode.
 */
@Injectable()
export class EditorModeService {
  readonly #mode = signal<EditorMode>('fixture');
  readonly mode = this.#mode.asReadonly();

  set(mode: EditorMode): void {
    this.#mode.set(mode);
  }
}
