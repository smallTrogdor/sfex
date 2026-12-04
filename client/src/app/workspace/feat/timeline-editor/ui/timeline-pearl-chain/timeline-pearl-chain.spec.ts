import { TestBed } from '@angular/core/testing';
import type { TimelinePoint, TimelinePointId } from '../../../../domain';
import { TimelinePearlChain } from './timeline-pearl-chain';

function row(id: string, kind: 'servicePoint' | 'signal' = 'servicePoint') {
  const point: TimelinePoint = { id: id as TimelinePointId, kind, kilometre: [] };
  return { point };
}

async function render(rows: readonly { readonly point: TimelinePoint }[]) {
  await TestBed.configureTestingModule({ imports: [TimelinePearlChain] }).compileComponents();
  const fixture = TestBed.createComponent(TimelinePearlChain);
  fixture.componentRef.setInput('rows', rows);
  await fixture.whenStable();
  const page: HTMLElement = fixture.nativeElement;
  return { fixture, page };
}

describe('TimelinePearlChain', () => {
  it('renders only service points in order, at their original row positions', async () => {
    const { page } = await render([
      row('before', 'signal'),
      row('a'),
      row('between', 'signal'),
      row('b'),
      row('c'),
    ]);
    const nodes = Array.from(page.querySelectorAll<HTMLElement>('sbb-pearl-chain-node'));
    expect(nodes.map((node) => node.dataset['pointId'])).toEqual(['a', 'b', 'c']);
    expect(nodes.map((node) => node.style.gridRow)).toEqual(['2', '4', '5']);
    expect(nodes.map((node) => node.getAttribute('type'))).toEqual(['start', 'stop', 'end']);
    expect(page.getAttribute('aria-hidden')).toBe('true');
  });

  for (const rows of [[], [row('signal', 'signal')], [row('a'), row('signal', 'signal')]]) {
    it(`renders nothing with ${rows.filter(({ point }) => point.kind === 'servicePoint').length} service points`, async () => {
      const { page } = await render(rows);
      expect(page.querySelector('sbb-pearl-chain')).toBeNull();
      expect(page.children.length).toBe(0);
    });
  }

  it('updates order, row positions and visibility when the input changes', async () => {
    const { fixture, page } = await render([row('a'), row('b')]);
    fixture.componentRef.setInput('rows', [row('b'), row('signal', 'signal'), row('a')]);
    await fixture.whenStable();
    const nodes = Array.from(page.querySelectorAll<HTMLElement>('sbb-pearl-chain-node'));
    expect(nodes.map((node) => node.dataset['pointId'])).toEqual(['b', 'a']);
    expect(nodes.map((node) => node.style.gridRow)).toEqual(['1', '3']);
    fixture.componentRef.setInput('rows', [row('a')]);
    await fixture.whenStable();
    expect(page.querySelector('sbb-pearl-chain')).toBeNull();
  });
});
