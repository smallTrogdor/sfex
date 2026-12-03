import { TestBed } from '@angular/core/testing';
import { SbbFileChangeEvent } from '@sbb-esta/lyne-elements/file-selector.pure.js';
import { WorkspaceStore } from '../../data-access';
import { JourneyUpload } from './journey-upload';

describe('JourneyUpload', () => {
  it('uploads the picked files and names each skipped file in a notice', async () => {
    await TestBed.configureTestingModule({
      imports: [JourneyUpload],
      providers: [WorkspaceStore],
    }).compileComponents();
    const fixture = TestBed.createComponent(JourneyUpload);
    const page: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    const store = TestBed.inject(WorkspaceStore);
    const upload = vi.spyOn(store, 'upload');
    const files = [
      new File(['<JourneyProfile>'], 'broken.xml'),
      new File(['<SFERA_G2B_ReplyMessage/>'], 'message.xml'),
    ];

    page.querySelector('sbb-file-selector')?.dispatchEvent(new SbbFileChangeEvent(files));
    await upload.mock.results[0]?.value;
    await fixture.whenStable();

    expect(upload).toHaveBeenCalledWith(files);
    expect(
      Array.from(page.querySelectorAll('sbb-notification'), (notice) => notice.textContent?.trim()),
    ).toEqual([
      'broken.xml was skipped because it is not well-formed XML.',
      'message.xml was skipped because its root is SFERA_G2B_ReplyMessage, not JourneyProfile, SegmentProfile or TrainCharacteristics.',
    ]);
  });
});
