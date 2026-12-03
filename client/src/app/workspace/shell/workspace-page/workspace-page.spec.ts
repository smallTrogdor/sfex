import { ComponentFixture, TestBed } from '@angular/core/testing';
import { WorkspacePage } from './workspace-page';

describe('WorkspacePage', () => {
  let fixture: ComponentFixture<WorkspacePage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [WorkspacePage] }).compileComponents();
    fixture = TestBed.createComponent(WorkspacePage);
    await fixture.whenStable();
  });

  it('composes the journey editor', () => {
    expect(fixture.nativeElement.querySelector('app-journey-editor')).not.toBeNull();
  });
});
