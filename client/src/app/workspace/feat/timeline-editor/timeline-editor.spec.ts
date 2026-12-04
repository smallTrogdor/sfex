import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { CdkDropList } from '@angular/cdk/drag-drop';
import { vi } from 'vitest';
import { FixtureStore } from '../../data-access';
import { TimelineEditor } from './timeline-editor';

async function render(): Promise<{
  fixture: ComponentFixture<TimelineEditor>;
  page: HTMLElement;
  store: FixtureStore;
}> {
  await TestBed.configureTestingModule({
    imports: [TimelineEditor],
    providers: [FixtureStore],
  }).compileComponents();

  const fixture = TestBed.createComponent(TimelineEditor);
  await fixture.whenStable();
  return {
    fixture,
    page: fixture.nativeElement,
    store: TestBed.inject(FixtureStore),
  };
}

function clickMenuItem(page: HTMLElement, label: string): void {
  const buttons = Array.from(page.querySelectorAll<HTMLElement>('sbb-menu-button'));
  const target = buttons.find((button) => button.textContent?.trim().startsWith(label));
  if (!target) throw new Error(`Expected menu button labelled "${label}"`);
  target.click();
}

function clickButton(page: HTMLElement, label: string): void {
  const buttons = Array.from(
    page.querySelectorAll<HTMLElement>('sbb-button, sbb-mini-button, sbb-menu-button'),
  );
  const target = buttons.find((button) => button.textContent?.trim().startsWith(label));
  if (!target) throw new Error(`Expected button labelled "${label}"`);
  target.click();
}

describe('TimelineEditor', () => {
  it('displays point kinds as non-interactive chip labels', async () => {
    const { fixture, page, store } = await render();
    store.addTimelinePoint({ kind: 'signal', kilometre: [1] });
    await fixture.whenStable();

    const chip = page.querySelector<HTMLElement>('sbb-chip-label[data-kind="signal"]');
    expect(chip?.textContent?.trim()).toBe('Signal');
    expect(chip?.tabIndex).toBe(-1);
    expect(page.querySelector('sbb-tag')).toBeNull();
  });

  it('shows the pearl chain for imported files too', async () => {
    const { fixture, page, store } = await render();
    const first = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });
    const last = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [2] });
    store.updateTrainConfig({
      sourceDocument: {
        baseline: store.snapshot(),
        journey: {
          journeyProfile: { segmentProfileReferences: [] },
          segmentProfiles: [],
          trainCharacteristics: [],
        },
      },
    });
    await fixture.whenStable();

    expect(page.textContent).toContain('Imported source data is retained.');
    const nodes = Array.from(page.querySelectorAll<HTMLElement>('sbb-pearl-chain-node'));
    expect(nodes.map((node) => node.dataset['pointId'])).toEqual([first, last]);
  });

  it('aligns the decorative chain with service-point rows after reordering', async () => {
    const { fixture, page, store } = await render();
    const first = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });
    store.addTimelinePoint({ kind: 'signal', kilometre: [1] });
    const last = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [2] });
    await fixture.whenStable();

    const assertAlignment = (ids: readonly string[]) => {
      const nodes = Array.from(page.querySelectorAll<HTMLElement>('sbb-pearl-chain-node'));
      expect(nodes.map((node) => node.dataset['pointId'])).toEqual(ids);
      for (const node of nodes) {
        const handle = Array.from(
          page.querySelectorAll<HTMLElement>('.timeline-editor__drag-handle'),
        ).find((element) => element.dataset['pointId'] === node.dataset['pointId']);
        const row = handle?.closest('li');
        if (!row) throw new Error('Expected a matching timeline row');
        const beadRect = node.getBoundingClientRect();
        const rowRect = row.getBoundingClientRect();
        expect(
          Math.abs(beadRect.top + beadRect.height / 2 - rowRect.top - rowRect.height / 2),
        ).toBeLessThan(1);
      }
    };
    assertAlignment([first, last]);
    store.reorderTimelinePoint(last, 0);
    await fixture.whenStable();
    assertAlignment([last, first]);
    store.removeTimelinePoint(first);
    await fixture.whenStable();
    expect(page.querySelector('sbb-pearl-chain')).toBeNull();
  });

  async function reorderSetup() {
    const result = await render();
    const ids = [0, 1, 2].map((km) =>
      result.store.addTimelinePoint({ kind: 'signal', kilometre: [km] }),
    );
    await result.fixture.whenStable();
    const handles = Array.from(
      result.page.querySelectorAll<HTMLButtonElement>('.timeline-editor__drag-handle'),
    );
    const handle = handles[0];
    const reorder = vi.spyOn(result.store, 'reorderTimelinePoint');
    const drop = (previousIndex: number, currentIndex: number) => {
      result.fixture.debugElement
        .query(By.directive(CdkDropList))
        .triggerEventHandler('cdkDropListDropped', {
          previousIndex,
          currentIndex,
          item: { data: ids[previousIndex] },
        });
    };
    const key = (value: string) =>
      handle.dispatchEvent(
        new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }),
      );
    return { ...result, ids, handle, reorder, drop, key };
  }

  it('commits a pointer drop once and restores handle focus', async () => {
    const { fixture, page, store, ids, reorder, drop, handle } = await reorderSetup();
    drop(0, 2);
    await fixture.whenStable();
    expect(reorder).toHaveBeenCalledExactlyOnceWith(ids[0], 2);
    expect(store.timeline().map((point) => point.id)).toEqual([ids[1], ids[2], ids[0]]);
    expect(page.querySelectorAll('.timeline-editor__drag-handle')[2]).toBe(handle);
    expect(document.activeElement).toBe(handle);
  });

  it('does not commit a drop at the original index', async () => {
    const { reorder, drop } = await reorderSetup();
    drop(1, 1);
    expect(reorder).not.toHaveBeenCalled();
  });

  it('surfaces reorder errors without changing the order', async () => {
    const { fixture, page, store, ids, reorder, drop } = await reorderSetup();
    reorder.mockImplementation(() => {
      throw new Error('Reorder rejected');
    });
    drop(0, 2);
    await fixture.whenStable();
    expect(page.querySelector('[role="alert"]')?.textContent).toContain('Reorder rejected');
    expect(store.timeline().map((point) => point.id)).toEqual(ids);
  });

  it('commits one reorder after keyboard grab, move, move, drop', async () => {
    const { fixture, page, ids, handle, reorder, key } = await reorderSetup();
    handle.focus();
    key(' ');
    await fixture.whenStable();
    expect(page.querySelector('[aria-live]')?.textContent).toContain('Point #1 grabbed.');
    key('ArrowDown');
    key('ArrowDown');
    expect(reorder).not.toHaveBeenCalled();
    await fixture.whenStable();
    expect(page.querySelector('[aria-live]')?.textContent).toContain('target position 3');
    key(' ');
    await fixture.whenStable();
    expect(reorder).toHaveBeenCalledExactlyOnceWith(ids[0], 2);
    expect(document.activeElement).toBe(handle);
    expect(page.querySelector('[aria-live]')?.textContent).toContain('dropped at position 3');
  });

  for (const cancel of ['Escape', 'blur']) {
    it(`cancels keyboard reorder on ${cancel}`, async () => {
      const { fixture, page, store, ids, handle, reorder, key } = await reorderSetup();
      handle.focus();
      key('Enter');
      key('ArrowDown');
      if (cancel === 'blur') handle.blur();
      else key(cancel);
      await fixture.whenStable();
      expect(reorder).not.toHaveBeenCalled();
      expect(store.timeline().map((point) => point.id)).toEqual(ids);
      expect(document.activeElement).toBe(handle);
      expect(page.querySelector('[aria-live]')?.textContent).toContain('cancelled');
    });
  }

  it('clamps the keyboard insertion point to the list bounds', async () => {
    const { fixture, ids, reorder, key } = await reorderSetup();
    key('Enter');
    key('ArrowUp');
    key('Enter');
    expect(reorder).not.toHaveBeenCalled();
    key('Enter');
    for (let index = 0; index < 5; index++) key('ArrowDown');
    key('Enter');
    await fixture.whenStable();
    expect(reorder).toHaveBeenCalledExactlyOnceWith(ids[0], 2);
  });

  it('ignores the former Alt+Arrow shortcuts on row selection', async () => {
    const { page, store, reorder } = await reorderSetup();
    const move = vi.spyOn(store, 'moveTimelinePoint');
    const row = page.querySelector('.timeline-editor__row-select');
    for (const key of ['ArrowUp', 'ArrowDown']) {
      row?.dispatchEvent(new KeyboardEvent('keydown', { key, altKey: true, bubbles: true }));
    }
    expect(move).not.toHaveBeenCalled();
    expect(reorder).not.toHaveBeenCalled();
  });

  it('shows the empty state with a hint and an Add first point menu', async () => {
    const { page } = await render();
    expect(page.textContent).toContain('Timeline points are the signals');
    expect(page.textContent).toContain('Add first point');
  });

  it('appends each of the six point kinds from the Add-point menu', async () => {
    const { fixture, page, store } = await render();

    // Empty-state menu
    clickButton(page, 'Add first point');
    await fixture.whenStable();
    clickMenuItem(page, 'Service point');
    await fixture.whenStable();

    const kinds = ['Signal', 'Balise', 'Speed change', 'Curve point', 'Protection section'];
    for (const kind of kinds) {
      clickButton(page, 'Add point');
      await fixture.whenStable();
      clickMenuItem(page, kind);
      await fixture.whenStable();
    }

    expect(store.timeline().map((point) => point.kind)).toEqual([
      'servicePoint',
      'signal',
      'balise',
      'speedChange',
      'curvePoint',
      'protectionSection',
    ]);
  });

  it('deletes a free point from the overflow menu and disables delete when referenced', async () => {
    const { fixture, page, store } = await render();
    const start = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [0] });
    const end = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [10] });
    await fixture.whenStable();

    // Free point: deletes.
    clickMenuItem(page, 'Delete');
    await fixture.whenStable();

    expect(store.timeline().length).toBe(1);

    // Make the remaining point referenced.
    const freshEnd = store.addTimelinePoint({ kind: 'servicePoint', kilometre: [20] });
    store.addSegment({ kind: 'bracketStation', startPointId: start, endPointId: freshEnd });
    void end;
    await fixture.whenStable();

    const buttons = Array.from(page.querySelectorAll<HTMLElement>('sbb-menu-button'));
    const referenced = buttons.find((button) =>
      button.textContent?.includes('Delete (referenced by a segment)'),
    );
    expect(referenced?.hasAttribute('disabled')).toBe(true);
  });
});
