import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./workspace/shell').then((module) => module.WorkspacePage),
  },
  // PROTOTYPE for #112, throwaway: lint on the main thread or in a Web Worker.
  {
    path: 'prototype/lint-worker',
    loadComponent: () =>
      import('./workspace/feat/prototype-lint-worker').then((module) => module.PrototypeLintWorker),
  },
];
