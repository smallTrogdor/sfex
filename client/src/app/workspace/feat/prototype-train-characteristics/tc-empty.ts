// PROTOTYPE (TC tab): the smaller start page of the File explorer, for a Journey without a
// TrainCharacteristics. Throwaway.
import { Component, output, signal } from '@angular/core';
import { SbbButton, SbbMiniButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import { SbbPopover, SbbPopoverTrigger } from '@sbb-esta/lyne-angular/popover';
import { injectMessages } from '../../util';

@Component({
  imports: [SbbButton, SbbMiniButton, SbbPopover, SbbPopoverTrigger, SbbSecondaryButton],
  selector: 'app-prototype-tc-empty',
  host: {
    '(dragover)': '$event.preventDefault(); dragging.set(true)',
    '(dragleave)': 'dragging.set(false)',
    '(drop)': 'drop($event)',
  },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      padding-block: 2.5rem;
    }
    .title {
      margin: 0;
      font-size: 1rem;
      font-weight: normal;
      color: var(--sbb-color-4);
    }
    .start {
      display: grid;
      grid-template-rows: auto auto;
      gap: 1rem;
      width: min(36rem, 100%);
    }
    article {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.875rem;
      padding: 1.5rem;
    }
    .drop {
      border: 2px dashed var(--sbb-color-4);
      border-radius: var(--sbb-border-radius-4x);
      background: var(--sbb-background-color-1);
      padding-block: 2.25rem;
    }
    :host(.dragging) .drop,
    .drop.dragging {
      border-color: var(--sbb-color-2);
      background: var(--sbb-background-color-2);
    }
    header {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    h3 {
      margin: 0;
      font-size: 1.125rem;
    }
    .or {
      margin: 0 0 -0.75rem;
      font-size: 0.875rem;
      color: var(--sbb-color-4);
    }
    .info {
      max-width: 24rem;
      font-size: 0.875rem;
      margin: 0;
    }
  `,
  template: `
    <h2 class="title">{{ m().prototypeTc.emptyTitle }}</h2>
    <div class="start">
      <article class="drop" [class.dragging]="dragging()">
        <header>
          <h3>{{ m().prototypeTc.uploadTitle }}</h3>
          <sbb-mini-button
            icon-name="circle-information-small"
            [attr.aria-label]="m().prototypeTc.uploadInfoLabel"
            [sbbPopover]="uploadInfo"
          />
        </header>
        <sbb-button size="m" icon-name="upload-small" (click)="upload.emit()">
          {{ m().fileExplorer.chooseFiles }}
        </sbb-button>
        <sbb-popover #uploadInfo="sbbPopover" hover-trigger>
          <p class="info">{{ m().prototypeTc.uploadInfo }}</p>
        </sbb-popover>
      </article>
      <article>
        <p class="or">{{ m().fileExplorer.or }}</p>
        <header>
          <h3>{{ m().prototypeTc.createTitle }}</h3>
          <sbb-mini-button
            icon-name="circle-information-small"
            [attr.aria-label]="m().prototypeTc.createInfoLabel"
            [sbbPopover]="createInfo"
          />
        </header>
        <sbb-secondary-button size="m" icon-name="plus-small" (click)="create.emit()">
          {{ m().prototypeTc.create }}
        </sbb-secondary-button>
        <sbb-popover #createInfo="sbbPopover" hover-trigger>
          <p class="info">{{ m().prototypeTc.createInfo }}</p>
        </sbb-popover>
      </article>
    </div>
  `,
})
export class PrototypeTcEmpty {
  readonly upload = output<void>();
  readonly create = output<void>();
  readonly dropped = output<File[]>();
  protected readonly m = injectMessages();
  protected readonly dragging = signal(false);

  protected drop(event: DragEvent): void {
    event.preventDefault();
    this.dragging.set(false);
    this.dropped.emit(Array.from(event.dataTransfer?.files ?? []));
  }
}
