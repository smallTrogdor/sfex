import { children } from './sfera-xml-lookup';

/** Sets an attribute, or removes it when the value is blank. */
export function setOrRemoveAttribute(element: Element, name: string, value: string): void {
  const trimmed = value.trim();
  if (trimmed) {
    element.setAttribute(name, trimmed);
  } else {
    element.removeAttribute(name);
  }
}

/**
 * Creates a child element in the parent's namespace and inserts it before the first child named
 * in `before`, or after the last child. It gets the indentation of its siblings.
 */
export function insertChild(parent: Element, name: string, before: readonly string[]): Element {
  const document = parent.ownerDocument;
  const qualifiedName = parent.prefix ? `${parent.prefix}:${name}` : name;
  const child = document.createElementNS(parent.namespaceURI, qualifiedName);
  const indent = document.createTextNode(siblingIndent(parent));
  const next = children(parent).find((candidate) => before.includes(candidate.localName));
  if (next) {
    parent.insertBefore(child, next);
    parent.insertBefore(indent, next);
  } else if (parent.lastElementChild) {
    parent.lastElementChild.after(indent, child);
  } else {
    parent.append(child);
  }
  return child;
}

/** Removes an element together with the indentation before it. */
export function removeElement(element: Element): void {
  const previous = element.previousSibling;
  if (previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()) {
    previous.remove();
  }
  element.remove();
}

/** The whitespace before the first child element, such as a line break and spaces. */
function siblingIndent(parent: Element): string {
  const first = parent.firstElementChild?.previousSibling;
  return first?.nodeType === Node.TEXT_NODE && !first.textContent?.trim()
    ? (first.textContent ?? '')
    : '';
}
