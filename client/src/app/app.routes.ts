import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./workspace/shell').then((module) => module.WorkspacePage),
  },
];
