import { Component, inject, isDevMode, signal } from '@angular/core';
import { SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFileSelectorDropzone } from '@sbb-esta/lyne-angular/file-selector';
import { WorkspaceStore } from '../../data-access';
import { summarize, type ImportSummary } from './prototype-import-summary';
import { PrototypeVariantA } from './prototype-variant-a';
import { PrototypeVariantB } from './prototype-variant-b';
import { PrototypeVariantC } from './prototype-variant-c';
import { PrototypeVariantSwitcher } from './prototype-variant-switcher';

// PROTOTYPE for #81: three summaries of an import, switchable with ?variant=A|B|C.
const VARIANTS = { A: 'Report', B: 'Route ribbon', C: 'Ledger', D: 'Ledger, Lyne table' };

@Component({
  imports: [
    PrototypeVariantA,
    PrototypeVariantB,
    PrototypeVariantC,
    PrototypeVariantSwitcher,
    SbbFileSelectorDropzone,
    SbbSecondaryButton,
  ],
  selector: 'app-journey-upload',
  styleUrl: './journey-upload.scss',
  templateUrl: './journey-upload.html',
})
export class JourneyUpload {
  private readonly store = inject(WorkspaceStore);

  protected readonly summary = signal<ImportSummary | undefined>(undefined);
  protected readonly dragging = signal(false);
  protected readonly variants = VARIANTS;
  protected readonly variant = signal(
    new URLSearchParams(location.search).get('variant') ?? 'A',
  );
  protected readonly devMode = isDevMode();

  /** Takes the files from the dropzone and empties it, so Lyne lists no files of its own. */
  protected fromSelector(event: { files: readonly File[]; target: EventTarget | null }): void {
    const files = [...event.files];
    (event.target as unknown as { files: File[] }).files = [];
    this.upload(files);
  }

  protected fromBar(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.upload(Array.from(event.dataTransfer?.files ?? []));
  }

  protected fromInput(input: HTMLInputElement): void {
    this.upload(Array.from(input.files ?? []));
    input.value = '';
  }

  private upload(files: readonly File[]): void {
    if (files.length === 0) return;
    void this.store.upload(files);
    void summarize(files).then((summary) => this.summary.set(summary));
  }
}
