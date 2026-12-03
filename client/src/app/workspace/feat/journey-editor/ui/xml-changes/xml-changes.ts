// PROTOTYPE (prototype/xml-projection): shows the XML lines that the last edit changed.

import { Component, input } from '@angular/core';

export interface XmlChange {
  readonly fileName: string;
  readonly hunks: readonly (readonly {
    readonly kind: 'added' | 'removed' | 'context';
    readonly text: string;
  }[])[];
}

@Component({
  selector: 'app-xml-changes',
  styleUrl: './xml-changes.scss',
  templateUrl: './xml-changes.html',
})
export class XmlChanges {
  readonly changes = input.required<readonly XmlChange[]>();
}
