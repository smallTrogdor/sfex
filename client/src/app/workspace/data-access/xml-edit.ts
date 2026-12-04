import { children } from './sfera-xml-lookup';

/** An element to build: its name, attributes, and child elements or text. */
export interface XmlTree {
  readonly name: string;
  readonly attributes?: Readonly<Record<string, string>>;
  readonly children?: readonly XmlTree[];
  readonly text?: string;
}

/** Sets an attribute, or removes it when the value is blank. */
export function setOrRemoveAttribute(element: Element, name: string, value: string): void {
  const trimmed = value.trim();
  if (trimmed) {
    element.setAttribute(name, trimmed);
  } else {
    element.removeAttribute(name);
  }
}

/** Creates an empty child element and inserts it before the first child named in `before`. */
export function insertChild(parent: Element, name: string, before: readonly string[]): Element {
  return insertTree(
    parent,
    { name },
    children(parent).find((candidate) => before.includes(candidate.localName)),
  );
}

/**
 * Builds the tree in the parent's namespace and inserts it before `next`, or after the last child.
 * It gets the whitespace that separates its siblings, and its children are indented one level
 * deeper.
 */
export function insertTree(parent: Element, tree: XmlTree, next: Element | undefined): Element {
  const document = parent.ownerDocument;
  const parentIndent = lineIndent(parent);
  const separator = whitespaceBefore(next ?? parent.lastElementChild) || `\n${parentIndent}    `;
  const indent = separator.slice(separator.lastIndexOf('\n') + 1);
  const unit = indent.slice(parentIndent.length) || '    ';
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
      element.append(`\n${depth}${unit}`, build(child, depth + unit));
    }
    if (node.children?.length) {
      element.append(`\n${depth}`);
    }
    return element;
  };
  const element = build(tree, indent);
  if (next) {
    parent.insertBefore(element, next);
    parent.insertBefore(document.createTextNode(separator), next);
  } else if (parent.lastElementChild) {
    parent.lastElementChild.after(separator, element);
  } else {
    parent.replaceChildren(separator, element, `\n${parentIndent}`);
  }
  return element;
}

/** Removes an element together with the indentation before it. */
export function removeElement(element: Element): void {
  const previous = element.previousSibling;
  if (previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()) {
    previous.remove();
  }
  element.remove();
}

/**
 * Moves an element, together with the whitespace before it, to the parent and before `next`, or
 * after the last child. It keeps its own whitespace, and the siblings keep theirs. The element may
 * come from another document.
 */
export function moveElement(element: Element, parent: Element, next: Element | undefined): void {
  const document = parent.ownerDocument;
  const indent = precedingWhitespace(element);
  indent?.remove();
  element.remove();
  const moved = [indent, element]
    .filter((node): node is Text | Element => node !== undefined)
    .map((node) => document.adoptNode(node));
  if (next) {
    const anchor = precedingWhitespace(next) ?? next;
    moved.forEach((node) => parent.insertBefore(node, anchor));
  } else if (parent.lastElementChild) {
    parent.lastElementChild.after(...moved);
  } else {
    parent.replaceChildren(...moved, `\n${lineIndent(parent)}`);
  }
}

/** The whitespace-only text node right before the node, if there is one. */
function precedingWhitespace(node: Node): Text | undefined {
  const previous = node.previousSibling;
  return previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()
    ? (previous as Text)
    : undefined;
}

/** The whitespace text right before the node, such as a line break and spaces. */
function whitespaceBefore(node: Node | null | undefined): string {
  const previous = node?.previousSibling;
  return previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()
    ? (previous.textContent ?? '')
    : '';
}

/** The spaces before the element on its own line. */
function lineIndent(element: Element): string {
  const text = whitespaceBefore(element);
  return text.includes('\n') ? text.slice(text.lastIndexOf('\n') + 1) : '';
}
