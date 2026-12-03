// PROTOTYPE (prototype/xml-projection): DOM helpers that keep untouched XML as it was.

/** Child element order from the SFERA XSD sequences, for inserting new elements. */
export const SEQUENCES: Readonly<Record<string, readonly string[]>> = {
  SegmentProfile: [
    'SP_Zone',
    'SP_Points',
    'SP_Areas',
    'SP_Characteristics',
    'SP_ContextInformation',
    'SP_NextSP',
  ],
  SP_Points: [
    'TimingPoint',
    'Signal',
    'BaliseGroup',
    'VirtualBalise',
    'UnprotectedLevelCrossingStop',
    'NetworkSpecificPoint',
  ],
  SP_Areas: [
    'Platform',
    'Tunnel',
    'NoStoppingArea',
    'AxleLoadSpeedProfile',
    'PermittedBrakingDistanceArea',
    'SwitchOffRegenerativeBrakeArea',
    'SwitchOffEddyCurrentBrakeArea',
    'SwitchOffEddyCurrentEmergencyBrakeArea',
    'SwitchOffMagneticShoeBrakeArea',
    'DAS_ModesUnavailabilityArea',
    'DynamicBrakeForceInhibitionArea',
    'LimitedDynamicBrakeForceArea',
    'TAF_TAP_Location',
    'GuardRails',
    'BatteryChargingArea',
    'NoAdvicePresentedToDriver',
    'NetworkSpecificArea',
  ],
  SegmentProfileReference: [
    'SP_Zone',
    'TimingPointConstraints',
    'TemporaryConstraints',
    'TemporarySignalConstraints',
    'TrainCharacteristicsRef',
    'ChangeReason',
    'JP_ContextInformation',
  ],
  Signal: [
    'Signal_ID',
    'SignalApplication',
    'SignalInformation',
    'SignalFunction',
    'SignalPhysicalCharacteristics',
    'Signal_NSPs',
  ],
  TimingPoint: [
    'TAF_TAP_LocationReference',
    'TP_Name',
    'TimingPointZone',
    'PassingPointLocation',
    'StoppingPointLocation',
    'TimingPoint_NSPs',
  ],
  TAF_TAP_Location: ['TAF_TAP_LocationIdent', 'TAF_TAP_LocationName', 'TAF_TAP_Location_NSP'],
  TAF_TAP_LocationReference: [
    'teltsi_CountryCodeISO',
    'teltsi_LocationPrimaryCode',
    'LocationSubsidiaryReference',
  ],
  TAF_TAP_LocationIdent: [
    'teltsi_CountryCodeISO',
    'teltsi_LocationPrimaryCode',
    'teltsi_PrimaryLocationName',
    'LocationSubsidiaryIdentification',
  ],
};

export function childElements(parent: Element, name?: string): Element[] {
  return Array.from(parent.children).filter((child) => !name || child.localName === name);
}

export function firstChild(parent: Element | undefined, name: string): Element | undefined {
  return parent ? childElements(parent, name)[0] : undefined;
}

export function childText(parent: Element | undefined, name: string): string | undefined {
  return firstChild(parent, name)?.textContent?.trim() || undefined;
}

export function numberAttribute(element: Element | undefined, name: string): number {
  return Number(element?.getAttribute(name) ?? 0);
}

/** Builds an element in the namespace of the given document, without whitespace. */
export function createElement(
  doc: Document,
  name: string,
  attributes: Record<string, string> = {},
  content: (Element | string)[] = [],
): Element {
  const element = doc.createElementNS(doc.documentElement.namespaceURI, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  for (const part of content) {
    element.append(typeof part === 'string' ? doc.createTextNode(part) : part);
  }
  return element;
}

/** Returns the child, creating it at its XSD position when it is missing. */
export function ensureChild(parent: Element, name: string): Element {
  const existing = firstChild(parent, name);
  if (existing) {
    return existing;
  }
  const created = createElement(parent.ownerDocument, name);
  insertOrdered(parent, created);
  return created;
}

/**
 * Inserts the element at its XSD position. Among siblings with the same name it goes before the
 * first one with a greater sort value, so that the files stay in location order.
 */
export function insertOrdered(
  parent: Element,
  element: Element,
  sortValue?: (sibling: Element) => number,
): void {
  const sequence = SEQUENCES[parent.localName] ?? [];
  const rank = sequence.indexOf(element.localName);
  const before = childElements(parent).find((sibling) => {
    const siblingRank = sequence.indexOf(sibling.localName);
    if (siblingRank !== rank) {
      return siblingRank > rank;
    }
    return sortValue !== undefined && sortValue(sibling) > sortValue(element);
  });
  insertIndented(parent, element, before);
}

/** Removes the element together with the whitespace in front of it. */
export function removeElement(element: Element): void {
  const previous = element.previousSibling;
  if (previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()) {
    previous.remove();
  }
  element.remove();
}

/** Replaces the value of a child element, creating the child when it is missing. */
export function setChildText(parent: Element, name: string, value: string): void {
  const child = ensureChild(parent, name);
  child.textContent = value;
}

export function setOrRemoveAttribute(element: Element, name: string, value: string): void {
  if (value) {
    element.setAttribute(name, value);
  } else {
    element.removeAttribute(name);
  }
}

function insertIndented(parent: Element, element: Element, before: Element | undefined): void {
  const doc = parent.ownerDocument;
  const unit = indentUnit(doc);
  const parentIndent = indentOf(parent);
  const childIndent = parentIndent + unit;
  // Elements moved from elsewhere keep their own whitespace; only new ones get indented.
  if (!Array.from(element.childNodes).some((node) => node.nodeType === Node.TEXT_NODE)) {
    formatSubtree(element, childIndent, unit);
  }
  if (before) {
    // The whitespace in front of `before` stays in front of it.
    const previous = before.previousSibling;
    const anchor =
      previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim() ? previous : before;
    parent.insertBefore(doc.createTextNode(`\n${childIndent}`), anchor);
    parent.insertBefore(element, anchor);
    return;
  }
  const trailing = parent.lastChild;
  const hasTrailingWhitespace =
    trailing?.nodeType === Node.TEXT_NODE && !trailing.textContent?.trim();
  if (hasTrailingWhitespace) {
    parent.insertBefore(doc.createTextNode(`\n${childIndent}`), trailing);
    parent.insertBefore(element, trailing);
    return;
  }
  parent.append(
    doc.createTextNode(`\n${childIndent}`),
    element,
    doc.createTextNode(`\n${parentIndent}`),
  );
}

function formatSubtree(element: Element, indent: string, unit: string): void {
  const children = childElements(element);
  if (children.length === 0) {
    return;
  }
  const doc = element.ownerDocument;
  for (const child of children) {
    element.insertBefore(doc.createTextNode(`\n${indent}${unit}`), child);
    formatSubtree(child, indent + unit, unit);
  }
  element.append(doc.createTextNode(`\n${indent}`));
}

function indentOf(element: Element): string {
  const previous = element.previousSibling;
  if (previous?.nodeType !== Node.TEXT_NODE) {
    return '';
  }
  const text = previous.textContent ?? '';
  return text.slice(text.lastIndexOf('\n') + 1);
}

function indentUnit(doc: Document): string {
  const first = doc.documentElement.firstElementChild;
  return (first && indentOf(first)) || '    ';
}
