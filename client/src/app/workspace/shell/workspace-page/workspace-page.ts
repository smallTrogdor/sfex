import { Component } from '@angular/core';
import { WorkspaceStore } from '../../data-access';
import { JourneyEditor } from '../../feat/journey-editor';

@Component({
  imports: [JourneyEditor],
  providers: [WorkspaceStore],
  selector: 'app-workspace-page',
  styleUrl: './workspace-page.scss',
  templateUrl: './workspace-page.html',
})
export class WorkspacePage {}
