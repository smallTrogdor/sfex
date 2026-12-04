import { Component } from '@angular/core';
import { WorkspaceStore } from '../../data-access';
import { JourneyExport } from '../../feat/journey-export';
import { JourneyUpload } from '../../feat/journey-upload';
import { JourneyView } from '../../feat/journey-view';

@Component({
  imports: [JourneyExport, JourneyUpload, JourneyView],
  providers: [WorkspaceStore],
  selector: 'app-workspace-page',
  styleUrl: './workspace-page.scss',
  templateUrl: './workspace-page.html',
})
export class WorkspacePage {}
