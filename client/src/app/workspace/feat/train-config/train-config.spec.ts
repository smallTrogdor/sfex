import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FixtureStore } from '../../data-access';
import { TrainConfig } from './train-config';

async function render(): Promise<{
  fixture: ComponentFixture<TrainConfig>;
  page: HTMLElement;
  store: FixtureStore;
}> {
  await TestBed.configureTestingModule({
    imports: [TrainConfig],
    providers: [FixtureStore],
  }).compileComponents();

  const fixture = TestBed.createComponent(TrainConfig);
  await fixture.whenStable();
  return {
    fixture,
    page: fixture.nativeElement,
    store: TestBed.inject(FixtureStore),
  };
}

function setFieldValue(page: HTMLElement, name: string, value: string): void {
  const field = page.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`);
  if (!field) throw new Error(`Expected form field named ${name}`);
  field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.dispatchEvent(new Event('change', { bubbles: true }));
}

function clickButton(page: HTMLElement, label: string): void {
  const buttons = Array.from(
    page.querySelectorAll<HTMLElement>(
      'sbb-button, sbb-mini-button, sbb-secondary-button, sbb-expansion-panel-header',
    ),
  );
  const target = buttons.find((button) => button.textContent?.trim().startsWith(label));
  if (!target) throw new Error(`Expected button labelled "${label}"`);
  target.click();
}

describe('TrainConfig', () => {
  it('marks the identification group as error when no OTN or TAF/TAP is provided', async () => {
    const { page } = await render();

    // Field-level error replaces the floating banner.
    expect(page.textContent).toContain('Enter an operational train number or a TAF/TAP core ID');
    const header = Array.from(
      page.querySelectorAll<HTMLElement>('sbb-expansion-panel-header'),
    ).find((candidate) => candidate.textContent?.includes('Identification'));
    expect(header?.textContent).toContain('!');
  });

  it('clears the field-level error once the OTN company and number are filled in', async () => {
    const { fixture, page, store } = await render();

    setFieldValue(page, 'otn-company', '1085');
    setFieldValue(page, 'otn-number', '1513');
    await fixture.whenStable();

    expect(store.trainConfig().trainIdentification.otn.company).toBe('1085');
    expect(store.trainConfig().trainIdentification.otn.operationalTrainNumber).toBe('1513');
    expect(page.textContent).not.toContain(
      'Enter an operational train number or a TAF/TAP core ID',
    );
  });

  it('clears the warning when only a TAF/TAP identifier is provided', async () => {
    const { fixture, page, store } = await render();

    setFieldValue(page, 'taftap-coreId', 'ABCDEF1234');
    await fixture.whenStable();

    expect(store.trainConfig().trainIdentification.tafTap?.coreId).toBe('ABCDEF1234');
    expect(page.textContent).not.toContain(
      'Enter an operational train number or a TAF/TAP core ID',
    );
  });

  it('writes brake series edits back through the store', async () => {
    const { fixture, page, store } = await render();

    setFieldValue(page, 'brake-series', 'D');
    setFieldValue(page, 'brake-weight', '115');
    await fixture.whenStable();

    expect(store.trainConfig().brakeSeries).toEqual({
      trainSeries: 'D',
      brakedWeightPercentage: 115,
    });
  });

  it('renders the default braked-weight percentage of zero as empty', async () => {
    const { page } = await render();
    const field = page.querySelector<HTMLInputElement>('[name="brake-weight"]');
    expect(field?.value).toBe('');
  });

  it('writes journey-wide overrides round-trip through the store', async () => {
    const { fixture, page, store } = await render();

    setFieldValue(page, 'train-length', '220');
    setFieldValue(page, 'train-weight', '350');
    setFieldValue(page, 'train-maxSpeed', '160');
    setFieldValue(page, 'train-ruId', '1285');
    await fixture.whenStable();

    const config = store.trainConfig();
    expect(config.trainLength).toBe(220);
    expect(config.trainWeight).toBe(350);
    expect(config.trainMaxSpeed).toBe(160);
    expect(config.ruId).toBe('1285');
  });

  it('adds and removes an additional brake series through the store', async () => {
    const { fixture, page, store } = await render();

    clickButton(page, 'Add brake series');
    await fixture.whenStable();
    setFieldValue(page, 'brake-draft-series', 'R');
    setFieldValue(page, 'brake-draft-weight', '125');
    setFieldValue(page, 'brake-draft-label', 'Alternate');
    clickButton(page, 'Save');
    await fixture.whenStable();

    expect(store.trainConfig().availableBrakeSeries).toEqual([
      { trainSeries: 'R', brakedWeightPercentage: 125, label: 'Alternate' },
    ]);

    const removeButton = page.querySelector<HTMLElement>(
      'sbb-mini-button[aria-label="Remove brake series"]',
    );
    removeButton?.click();
    await fixture.whenStable();

    expect(store.trainConfig().availableBrakeSeries).toEqual([]);
  });

  it('writes version bumps through the Versions accordion group', async () => {
    const { fixture, page, store } = await render();

    setFieldValue(page, 'sp-major', '4');
    setFieldValue(page, 'tc-minor', '7');
    await fixture.whenStable();

    expect(store.trainConfig().versions.segmentProfile.major).toBe(4);
    expect(store.trainConfig().versions.trainCharacteristics.minor).toBe(7);
  });
});
