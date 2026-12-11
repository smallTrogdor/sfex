// PROTOTYPE, throwaway. Variant B: the Journey as an outline. The JourneyProfile is on top, its
// SegmentProfileReferences follow in journey order, and a reference without a file shows as
// missing in its place. The actions are in a rail on the right.
import { Component, computed, input, output, signal } from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbFileSelectorDropzone } from '@sbb-esta/lyne-angular/file-selector';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import type {
  SbbFileChangeEvent,
  SbbFileSelectorDropzoneElement,
} from '@sbb-esta/lyne-elements/file-selector.pure.js';
import type { SegmentReference } from '../../data-access';
import type { ImportRow } from '../../domain';
import {
  describeDiagnostics,
  EMPTY_PRESET,
  type AddPreset,
  type JourneyWarning,
} from './explorer-model';

@Component({
  imports: [SbbButton, SbbFileSelectorDropzone, SbbFormField, SbbSecondaryButton],
  selector: 'app-variant-b',
  styles: `
    :host {
      display: block;
    }
    .hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.5rem;
      max-width: 48rem;
      margin: 3rem auto 0;
    }
    .hero sbb-file-selector-dropzone {
      width: 100%;
    }
    .hero p {
      margin: 0;
      color: var(--sbb-color-4);
    }
    .layout {
      display: grid;
      grid-template-columns: 1fr 16rem;
      gap: 2rem;
      align-items: start;
    }
    .rail {
      position: sticky;
      top: 1rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .rail h2 {
      margin: 0;
      font-size: 1rem;
    }
    .rail .numbers {
      margin: 0 0 0.5rem;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .outline {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .profile {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem 1.25rem;
      border-radius: 0.75rem;
      background: var(--sbb-color-white);
      border: 1px solid var(--sbb-color-cloud);
    }
    .profile.absent {
      border: 2px dashed var(--sbb-color-peach);
      background: none;
    }
    .profile .kind {
      width: 11rem;
      font-weight: bold;
    }
    .profile .name {
      flex: 1;
      font-family: monospace;
      font-size: 0.875rem;
      word-break: break-all;
    }
    .lint {
      color: var(--sbb-color-error);
      font-size: 0.875rem;
      white-space: nowrap;
    }
    ol,
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    ol.chain {
      margin-left: 1.5rem;
      border-left: 3px solid var(--sbb-color-cloud);
    }
    ol.chain li,
    ul.plain li {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.375rem 1rem;
      font-size: 0.875rem;
    }
    ol.chain li {
      position: relative;
    }
    ol.chain li::before {
      content: '';
      position: absolute;
      left: -0.5rem;
      width: 0.75rem;
      height: 0.75rem;
      border-radius: 50%;
      background: var(--sbb-color-granite);
    }
    ol.chain li.missing::before {
      background: var(--sbb-color-white);
      border: 2px solid var(--sbb-color-error);
      box-sizing: border-box;
    }
    .index {
      width: 2.5rem;
      color: var(--sbb-color-4);
      font-variant-numeric: tabular-nums;
    }
    .id {
      flex: 1;
      font-family: monospace;
      word-break: break-all;
    }
    li.missing .id {
      color: var(--sbb-color-error);
    }
    h3 {
      margin: 0.5rem 0 0;
      font-size: 1rem;
    }
    h3 span {
      font-weight: normal;
      color: var(--sbb-color-4);
    }
    details summary {
      cursor: pointer;
      font-weight: bold;
    }
  `,
  template: `
    @if (rows().length === 0) {
      <div class="hero">
        <sbb-file-selector-dropzone
          multiple
          titleContent="Drop the files of one Journey"
          accessibilityLabel="Upload Journey files or ground-to-board messages"
          (fileChanged)="takeFromDropzone($event)"
        />
        <p>You have no files?</p>
        <sbb-secondary-button icon-name="plus-small" (click)="add.emit(newJourney)">
          Start a new Journey
        </sbb-secondary-button>
      </div>
    } @else {
      <div class="layout">
        <div class="outline">
          @if (journeyProfile(); as profile) {
            <div class="profile">
              <span class="kind">JourneyProfile</span>
              <span class="name">{{ profile.fileName }}</span>
              <span class="lint">{{ describeDiagnostics(profile) }}</span>
            </div>
          } @else {
            <div class="profile absent">
              <span class="kind">JourneyProfile</span>
              <span class="name">The Journey has none, so its SegmentProfiles have no order.</span>
              <sbb-secondary-button
                size="s"
                (click)="
                  add.emit({ journeyProfile: true, trainCharacteristics: false, segmentIds: [] })
                "
              >
                Create it
              </sbb-secondary-button>
            </div>
          }

          @if (references().length > 12) {
            <sbb-form-field size="s">
              <label for="explorer-b-search">Search the SegmentProfiles</label>
              <input id="explorer-b-search" [value]="query()" (input)="query.set(value($event))" />
            </sbb-form-field>
          }

          @if (chain().length > 0) {
            <ol class="chain">
              @for (entry of chain(); track entry.index) {
                <li [class.missing]="!entry.row">
                  <span class="index">{{ entry.index + 1 }}</span>
                  @if (entry.row; as row) {
                    <span class="id">{{ row.fileName }}</span>
                    <span class="lint">{{ describeDiagnostics(row) }}</span>
                  } @else {
                    <span class="id">{{ entry.reference.id }} is missing</span>
                    <sbb-secondary-button
                      size="s"
                      (click)="
                        add.emit({
                          journeyProfile: false,
                          trainCharacteristics: false,
                          segmentIds: [entry.reference.id],
                        })
                      "
                    >
                      Create it
                    </sbb-secondary-button>
                  }
                </li>
              }
            </ol>
          }

          @if (unreferenced().length > 0) {
            <h3>
              SegmentProfiles that no reference matches <span>{{ unreferenced().length }}</span>
            </h3>
            <ul class="plain">
              @for (row of unreferenced(); track row.fileName) {
                <li>
                  <span class="id">{{ row.fileName }}</span>
                  <span class="lint">{{ describeDiagnostics(row) }}</span>
                </li>
              }
            </ul>
          }

          @if (trainCharacteristics().length > 0) {
            @for (row of trainCharacteristics(); track row.fileName) {
              <div class="profile">
                <span class="kind">TrainCharacteristics</span>
                <span class="name">{{ row.fileName }}</span>
                <span class="lint">{{ describeDiagnostics(row) }}</span>
              </div>
            }
          } @else {
            <div class="profile absent">
              <span class="kind">TrainCharacteristics</span>
              <span class="name">The Journey has none.</span>
              <sbb-secondary-button
                size="s"
                (click)="
                  add.emit({ journeyProfile: false, trainCharacteristics: true, segmentIds: [] })
                "
              >
                Create it
              </sbb-secondary-button>
            </div>
          }

          @if (auxiliary().length > 0) {
            <details>
              <summary>Auxiliary files ({{ auxiliary().length }})</summary>
              <ul class="plain">
                @for (row of auxiliary(); track row.fileName) {
                  <li>
                    <span class="id">{{ row.fileName }}</span>
                    <span>{{ row.root }}</span>
                    <span class="lint">{{ describeDiagnostics(row) }}</span>
                  </li>
                }
              </ul>
            </details>
          }
        </div>

        <aside class="rail">
          <h2>{{ trainNumber() ? 'Train ' + trainNumber() : 'Journey' }}</h2>
          <p class="numbers">
            {{ rows().length }} Journey files, {{ missingCount() }} missing,
            {{ warnings().length }} warnings about the Journey
          </p>
          <sbb-button size="m" icon-name="upload-small" (click)="pick.emit()">
            Upload files
          </sbb-button>
          <sbb-secondary-button size="m" icon-name="plus-small" (click)="add.emit(emptyPreset)">
            Add Journey files
          </sbb-secondary-button>
          <sbb-secondary-button size="m" icon-name="trash-small" (click)="clear.emit()">
            Clear Journey
          </sbb-secondary-button>
        </aside>
      </div>
    }
  `,
})
export class VariantB {
  readonly rows = input.required<readonly ImportRow[]>();
  readonly references = input.required<readonly SegmentReference[]>();
  readonly warnings = input.required<readonly JourneyWarning[]>();
  readonly trainNumber = input<string>();

  readonly pick = output<void>();
  readonly files = output<readonly File[]>();
  readonly add = output<AddPreset>();
  readonly clear = output<void>();

  protected readonly query = signal('');
  protected readonly describeDiagnostics = describeDiagnostics;
  protected readonly emptyPreset = EMPTY_PRESET;
  protected readonly newJourney: AddPreset = {
    journeyProfile: true,
    trainCharacteristics: true,
    segmentIds: [],
  };

  private readonly byName = computed(
    () => new Map(this.rows().map((row) => [row.fileName ?? '', row])),
  );
  protected readonly journeyProfile = computed(() =>
    this.rows().find((row) => row.root === 'JourneyProfile'),
  );
  protected readonly trainCharacteristics = computed(() =>
    this.rows().filter((row) => row.root === 'TrainCharacteristics'),
  );
  protected readonly auxiliary = computed(() =>
    this.rows().filter(
      (row) => row.root === 'RelatedTrainInformation' || row.root === 'G2B_EventPayload',
    ),
  );
  protected readonly missingCount = computed(
    () => this.references().filter((reference) => reference.fileName === undefined).length,
  );

  /** The references in journey order, each with the row of its file. A search keeps the positions. */
  protected readonly chain = computed(() => {
    const query = this.query().trim().toLowerCase();
    const byName = this.byName();
    return this.references()
      .map((reference, index) => ({
        index,
        reference,
        row: reference.fileName === undefined ? undefined : byName.get(reference.fileName),
      }))
      .filter(({ reference }) =>
        [reference.id, reference.fileName ?? ''].some((text) => text.toLowerCase().includes(query)),
      );
  });

  protected readonly unreferenced = computed(() => {
    const referenced = new Set(this.references().map((reference) => reference.fileName));
    return this.rows().filter(
      (row) => row.root === 'SegmentProfile' && !referenced.has(row.fileName),
    );
  });

  protected takeFromDropzone(event: SbbFileChangeEvent): void {
    const files = [...event.files];
    (event.target as SbbFileSelectorDropzoneElement).files = [];
    this.files.emit(files);
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }
}
