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

/** Sets an attribute to the value as it is, or removes it when the value is undefined. */
export function setOrRemoveValue(element: Element, name: string, value: string | undefined): void {
  if (value === undefined) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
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

/**
 * Moves an element among its siblings, with its own whitespace, to before `next` or after the
 * last child. Nothing changes when the element is already there.
 */
export function moveElement(element: Element, parent: Element, next: Element | undefined): void {
  if (element === next) {
    return;
  }
  if (element.parentNode === parent) {
    const following = element.nextElementSibling ?? undefined;
    if (following === next) {
      return;
    }
  }
  putIn(parent, takeOut(element), next);
}

/** Takes an element out of its document together with the whitespace before it. */
export function takeOut(element: Element): Node[] {
  const previous = element.previousSibling;
  const nodes =
    previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()
      ? [previous, element]
      : [element];
  nodes.forEach((node) => node.parentNode?.removeChild(node));
  return nodes;
}

/**
 * Puts taken-out nodes into the parent before `next` or after its last child. Nodes from another
 * document are adopted. Without their own whitespace they get that of their new siblings.
 */
export function putIn(parent: Element, nodes: readonly Node[], next: Element | undefined): void {
  const document = parent.ownerDocument;
  const adopted = nodes.map((node) =>
    node.ownerDocument === document ? node : document.adoptNode(node),
  );
  const parentIndent = lineIndent(parent);
  const separator = whitespaceBefore(next ?? parent.lastElementChild) || `\n${parentIndent}    `;
  const withWhitespace =
    adopted[0].nodeType === Node.TEXT_NODE
      ? adopted
      : [document.createTextNode(separator), ...adopted];
  if (next) {
    // Before the whitespace of `next`, so that `next` keeps its own.
    const anchor = whitespaceBefore(next) ? next.previousSibling : next;
    withWhitespace.forEach((node) => parent.insertBefore(node, anchor));
  } else if (parent.lastElementChild) {
    parent.lastElementChild.after(...withWhitespace);
  } else {
    parent.replaceChildren(...withWhitespace, `\n${parentIndent}`);
  }
}

/** Removes an element together with the indentation before it. */
export function removeElement(element: Element): void {
  const previous = element.previousSibling;
  if (previous?.nodeType === Node.TEXT_NODE && !previous.textContent?.trim()) {
    previous.remove();
  }
  element.remove();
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
