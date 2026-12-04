import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { SbbButton, SbbSecondaryButton } from '@sbb-esta/lyne-angular/button';
import {
  SbbDialog,
  SbbDialogActions,
  SbbDialogCloseButton,
  SbbDialogContent,
  SbbDialogTitle,
} from '@sbb-esta/lyne-angular/dialog';
import { SbbDivider } from '@sbb-esta/lyne-angular/divider';
import { SbbFormField } from '@sbb-esta/lyne-angular/form-field';
import { SbbNotification } from '@sbb-esta/lyne-angular/notification';
import { SbbStatus } from '@sbb-esta/lyne-angular/status';
import { SbbTag, SbbTagGroup } from '@sbb-esta/lyne-angular/tag';
import { SbbTitle } from '@sbb-esta/lyne-angular/title';
import { saveArchive, WorkspaceStore } from '../../data-access';
import { diffLines, foldContext, type ReviewProblem } from '../../domain';
import { ReviewDiff, type DiffItem } from './ui/review-diff';
import { ReviewFileList, type ReviewListFile } from './ui/review-file-list';

/** The unchanged lines that the diff keeps around a change or a lint problem. */
const CONTEXT_LINES = 3;

type Filter = 'all' | 'changed' | 'errors';

const ROOT_NAMES = {
  JourneyProfile: 'JourneyProfile',
  SegmentProfile: 'SegmentProfile',
  TrainCharacteristics: 'TrainCharacteristics',
} as const;

/**
 * The Review step: every file of the Journey with how it differs from the upload and what lint
 * finds in it, then the export. Lint checks the files as they would be exported. Errors do not
 * block the export, but the user confirms it.
 */
@Component({
  imports: [
    ReviewDiff,
    ReviewFileList,
    SbbButton,
    SbbDialog,
    SbbDialogActions,
    SbbDialogCloseButton,
    SbbDialogContent,
    SbbDialogTitle,
    SbbDivider,
    SbbFormField,
    SbbNotification,
    SbbSecondaryButton,
    SbbStatus,
    SbbTag,
    SbbTagGroup,
    SbbTitle,
  ],
  selector: 'app-journey-review',
  styleUrl: './journey-review.scss',
  templateUrl: './journey-review.html',
})
export class JourneyReview {
  private readonly store = inject(WorkspaceStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Whether the user sees this step. Lint runs, and the files are compared, only then. */
  readonly active = input(false);

  protected readonly journeyLoaded = this.store.journeyLoaded;

  protected readonly query = signal('');
  protected readonly filter = signal<Filter>('all');
  private readonly pickedKey = signal<string | undefined>(undefined);

  /** Lint runs when the step opens, and again each time the user comes back with edits. */
  private readonly lint = resource({
    params: () => (this.active() ? this.store.reviewFiles() : undefined),
    loader: () => this.store.lintJourney(),
  });
  protected readonly lintFailed = computed(() => this.lint.status() === 'error');
  protected readonly lintRunning = computed(() => this.lint.isLoading());
  private readonly problemsByKey = computed(() =>
    this.lint.hasValue() ? this.lint.value() : undefined,
  );

  protected readonly entries = computed(() =>
    this.store.reviewFiles().map((file) => ({
      ...file,
      rootName: ROOT_NAMES[file.root],
      errors: this.problemsByKey()?.get(file.key)?.filter(isError).length,
    })),
  );
  protected readonly changedCount = computed(
    () => this.entries().filter((entry) => entry.changed).length,
  );
  protected readonly errorCount = computed(() =>
    this.entries().reduce((sum, entry) => sum + (entry.errors ?? 0), 0),
  );
  protected readonly filesWithErrors = computed(
    () => this.entries().filter((entry) => entry.errors).length,
  );

  /** The files that match the search and the filter: errors first, then changed, then the rest. */
  protected readonly shownFiles = computed<ReviewListFile[]>(() => {
    const query = this.query().trim().toLowerCase();
    const filter = this.filter();
    const shown = this.entries().filter(
      (entry) =>
        entry.fileName.toLowerCase().includes(query) &&
        (filter === 'all' ||
          (filter === 'changed' && entry.changed) ||
          (filter === 'errors' && !!entry.errors)),
    );
    const rank = (entry: (typeof shown)[number]) => (entry.errors ? 0 : entry.changed ? 1 : 2);
    return shown.sort((a, b) => rank(a) - rank(b));
  });

  /** The file the user picked, or the first file with errors, or else the first changed file. */
  protected readonly currentKey = computed(() => {
    const entries = this.entries();
    const picked = this.pickedKey();
    if (picked !== undefined && entries.some((entry) => entry.key === picked)) {
      return picked;
    }
    return (
      entries.find((entry) => entry.errors) ??
      entries.find((entry) => entry.changed) ??
      entries[0]
    )?.key;
  });
  protected readonly current = computed(() =>
    this.entries().find((entry) => entry.key === this.currentKey()),
  );

  protected readonly problems = computed<readonly ReviewProblem[]>(
    () => this.problemsByKey()?.get(this.currentKey() ?? '') ?? [],
  );
  /** What lint reported in the current file, by line. */
  protected readonly problemsByLine = computed(() => {
    const byLine = new Map<number, ReviewProblem[]>();
    for (const problem of this.problems()) {
      byLine.set(problem.line, [...(byLine.get(problem.line) ?? []), problem]);
    }
    return byLine;
  });
  private readonly problemLines = computed(() => new Set(this.problemsByLine().keys()));
  protected readonly fileErrors = computed(() => this.problems().filter(isError).length);
  protected readonly fileWarnings = computed(() => this.problems().length - this.fileErrors());
  protected readonly lines = computed(() => {
    const texts = this.store.reviewTexts(this.currentKey() ?? '');
    return texts ? diffLines(texts.before, texts.after) : [];
  });
  /** The gaps the user opened. Another file starts with every gap closed. */
  protected readonly openedGaps = linkedSignal<string | undefined, ReadonlySet<number>>({
    source: this.currentKey,
    computation: () => new Set(),
  });
  protected readonly items = computed<DiffItem[]>(() => {
    const lines = this.lines();
    const opened = this.openedGaps();
    return foldContext(lines, CONTEXT_LINES, this.problemLines()).flatMap((row): DiffItem[] => {
      if (row.kind === 'line') {
        return [row];
      }
      return opened.has(row.key)
        ? row.lines.map((line, offset) => ({ kind: 'line', index: row.key + offset, line }))
        : [{ kind: 'gap', key: row.key, count: row.lines.length }];
    });
  });

  /** The items where a run of changed lines starts. */
  private readonly hunkStarts = computed(() =>
    this.items().flatMap((item, position, items) => {
      const previous = items[position - 1];
      const changes = (candidate?: DiffItem) =>
        candidate?.kind === 'line' && candidate.line.kind !== 'same';
      return changes(item) && !changes(previous) && item.kind === 'line' ? [item.index] : [];
    }),
  );
  protected readonly hunkCount = computed(() => this.hunkStarts().length);
  private readonly hunkCursor = linkedSignal<string | undefined, number>({
    source: this.currentKey,
    computation: () => -1,
  });
  private readonly problemCursor = linkedSignal<string | undefined, number>({
    source: this.currentKey,
    computation: () => -1,
  });

  protected pick(key: string): void {
    this.pickedKey.set(key);
  }

  protected setFilter(event: Event): void {
    const { value } = event.currentTarget as HTMLElement & { value: Filter | null };
    if (value !== null) {
      this.filter.set(value);
    }
  }

  protected openGap(key: number): void {
    this.openedGaps.update((opened) => new Set([...opened, key]));
  }

  protected moveToHunk(delta: 1 | -1): void {
    const starts = this.hunkStarts();
    if (starts.length === 0) {
      return;
    }
    const next = (this.hunkCursor() + delta + starts.length) % starts.length;
    this.hunkCursor.set(next);
    this.scrollToRow(starts[next]);
  }

  /** Scrolls the diff to the next or previous problem. Problem lines are always shown. */
  protected moveToProblem(delta: 1 | -1): void {
    const problems = this.problems();
    if (problems.length === 0) {
      return;
    }
    const next = (this.problemCursor() + delta + problems.length) % problems.length;
    this.problemCursor.set(next);
    const index = this.lines().findIndex((line) => line.afterLine === problems[next].line);
    if (index >= 0) {
      this.scrollToRow(index);
    }
  }

  /** Exports at once, or first asks the user to confirm when a file has errors. */
  protected requestExport(dialog: SbbDialog): void {
    if (this.errorCount() > 0) {
      dialog.open();
    } else {
      this.exportArchive();
    }
  }

  protected exportAnyway(dialog: SbbDialog): void {
    dialog.close();
    this.exportArchive();
  }

  private exportArchive(): void {
    saveArchive(this.store.exportArchive());
  }

  private scrollToRow(index: number): void {
    this.host.nativeElement
      .querySelector(`[id="diff-row-${index}"]`)
      ?.scrollIntoView({ block: 'center' });
  }
}

function isError(problem: ReviewProblem): boolean {
  return problem.severity === 'error';
}
