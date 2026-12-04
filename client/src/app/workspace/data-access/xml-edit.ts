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

/** An element to build: its name, attributes, and either child elements or text. */
export interface XmlTree {
  readonly name: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly children?: readonly XmlTree[];
  readonly text?: string;
}

/**
 * PROTOTYPE (prototype/add-flow-main): builds the tree in the parent's namespace and inserts it
 * before `next`, or after the last child. It gets the indentation of its siblings, and its own
 * children are indented one level deeper.
 */
export function insertTree(parent: Element, tree: XmlTree, next: Element | undefined): Element {
  const document = parent.ownerDocument;
  const between = siblingIndent(parent) || `\n${lineIndent(parent)}    `;
  const indent = between.slice(between.lastIndexOf('\n') + 1);
  const unit = indent.slice(lineIndent(parent).length) || '    ';
  const build = (node: XmlTree, depth: string): Element => {
    const qualifiedName = parent.prefix ? `${parent.prefix}:${node.name}` : node.name;
    const element = document.createElementNS(parent.namespaceURI, qualifiedName);
    for (const [name, value] of Object.entries(node.attributes ?? {})) {
      element.setAttribute(name, value);
    }
    if (node.text !== undefined) {
      element.textContent = node.text;
    }
    for (const child of node.children ?? []) {
      element.append(document.createTextNode(`\n${depth}${unit}`), build(child, depth + unit));
    }
    if (node.children?.length) {
      element.append(document.createTextNode(`\n${depth}`));
    }
    return element;
  };
  const element = build(tree, indent);
  if (next) {
    parent.insertBefore(element, next);
    parent.insertBefore(document.createTextNode(between), next);
  } else if (parent.lastElementChild) {
    parent.lastElementChild.after(document.createTextNode(between), element);
  } else {
    parent.append(document.createTextNode(between), element, `\n${lineIndent(parent)}`);
  }
  return element;
}

/** The spaces before the element on its own line. */
function lineIndent(element: Element): string {
  const previous = element.previousSibling;
  const text = previous?.nodeType === Node.TEXT_NODE ? (previous.textContent ?? '') : '';
  return text.includes('\n') ? text.slice(text.lastIndexOf('\n') + 1) : '';
}

/** The whitespace before the first child element, such as a line break and spaces. */
function siblingIndent(parent: Element): string {
  const first = parent.firstElementChild?.previousSibling;
  return first?.nodeType === Node.TEXT_NODE && !first.textContent?.trim()
    ? (first.textContent ?? '')
    : '';
}
