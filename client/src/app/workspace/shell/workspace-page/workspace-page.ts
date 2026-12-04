import { Component } from '@angular/core';
import { WorkspaceStore } from '../../data-access';
import { JourneyExport } from '../../feat/journey-export';
import { JourneyUpload } from '../../feat/journey-upload';
import { JourneyViewPrototype } from '../../feat/journey-view-prototype';

@Component({
  imports: [JourneyExport, JourneyUpload, JourneyViewPrototype],
  providers: [WorkspaceStore],
  selector: 'app-workspace-page',
  styleUrl: './workspace-page.scss',
  templateUrl: './workspace-page.html',
})
export class WorkspacePage {}
