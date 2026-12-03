const NEWLINE = 0x0a;
const LESS_THAN = 0x3c;
const GREATER_THAN = 0x3e;
const SLASH = 0x2f;
const EXCLAMATION_MARK = 0x21;
const QUESTION_MARK = 0x3f;
const EQUALS = 0x3d;

const COMMENT_START = bytes('<!--');
const COMMENT_END = bytes('-->');
const CDATA_START = bytes('<![CDATA[');
const CDATA_END = bytes(']]>');
const PROCESSING_INSTRUCTION_END = bytes('?>');
const TAG_END = bytes('>');
const XMLNS = bytes('xmlns');

/** The package builds without the type declarations that hold `TextEncoder`. */
function bytes(ascii: string): Uint8Array {
  return Uint8Array.from(ascii, (character) => character.charCodeAt(0));
}

function isWhitespace(byte: number | undefined): boolean {
  return byte === 0x20 || byte === NEWLINE || byte === 0x09 || byte === 0x0d;
}

/** An element whose start tag the scan has passed and whose end tag it has not reached. */
interface OpenElement {
  /** The path of the element with an index on every step, or the empty string above the root. */
  readonly path: string;
  /** Whether a default namespace applies to child elements without a prefix. */
  readonly inDefaultNamespace: boolean;
  /** The number of child elements so far. */
  childCount: number;
  /** The number of child elements so far per name, for the children that the engine names. */
  readonly childCountByName: Map<string, number>;
}

/**
 * Rewrites a path from the engine so that every step has an index. The engine leaves the index
 * out when the element has no sibling of the same name.
 */
function withIndexOnEveryStep(path: string): string {
  return path
    .split('/')
    .slice(1)
    .map((step) => (step.endsWith(']') ? `/${step}` : `/${step}[1]`))
    .join('');
}

/**
 * Finds the line of each given element in the bytes of a well-formed document.
 *
 * The engine stores the line of an element in 16 bits. Past line 65 535 it reports the line of a
 * text node near the element, which is wrong by the number of line breaks in that text. This
 * function reads the bytes a second time and counts the lines itself.
 *
 * A path has the form that the engine reports, such as `/SegmentProfile/SP_Points/TimingPoint[2]`.
 * A line is the line where the start tag of the element ends, starting at 1. The engine uses the
 * same line up to line 65 535.
 *
 * The result has no entry for a path that the function cannot find. It finds no path in a document
 * with a document type declaration, because entities can add elements that the bytes do not show.
 * It finds no path in an encoding that does not store ASCII characters as single ASCII bytes, such
 * as UTF-16, and no path that has a character outside ASCII in an element name.
 */
export function elementLines(
  content: Uint8Array,
  paths: Iterable<string>,
): ReadonlyMap<string, number> {
  // UTF-16 and UTF-32 put a zero byte or a byte order mark in the first four bytes.
  const start = content.subarray(0, 4);
  if (start.includes(0x00) || start[0] === 0xfe || start[0] === 0xff) {
    return new Map();
  }
  const pathsByIndexedPath = new Map<string, string>();
  for (const path of paths) {
    pathsByIndexedPath.set(withIndexOnEveryStep(path), path);
  }
  const lines = new Map<string, number>();
  const open: OpenElement[] = [
    { path: '', inDefaultNamespace: false, childCount: 0, childCountByName: new Map() },
  ];
  let position = 0;
  let line = 1;

  function startsWith(text: Uint8Array): boolean {
    return text.every((byte, offset) => content[position + offset] === byte);
  }

  /** Moves to the byte after the next occurrence of the text and counts the lines on the way. */
  function skipPast(text: Uint8Array): void {
    while (position < content.length && !startsWith(text)) {
      if (content[position] === NEWLINE) {
        line++;
      }
      position++;
    }
    position += text.length;
  }

  function skipWhitespace(): void {
    while (isWhitespace(content[position])) {
      if (content[position] === NEWLINE) {
        line++;
      }
      position++;
    }
  }

  /** Reads the start tag at the current position and moves to the byte after it. */
  function readStartTag(): void {
    // The array always holds the entry above the root, because a well-formed document closes
    // no more elements than it opens.
    const parent = open[open.length - 1]!;
    position++;
    const nameStart = position;
    while (
      position < content.length &&
      !isWhitespace(content[position]) &&
      content[position] !== SLASH &&
      content[position] !== GREATER_THAN
    ) {
      position++;
    }
    let name = '';
    for (const byte of content.subarray(nameStart, position)) {
      name += String.fromCharCode(byte);
    }

    let inDefaultNamespace = parent.inDefaultNamespace;
    // The bounds on the position end the scan of bytes that are not ASCII markup.
    while (position < content.length) {
      skipWhitespace();
      if (content[position] === SLASH || content[position] === GREATER_THAN) {
        break;
      }
      const attributeStart = position;
      while (
        position < content.length &&
        !isWhitespace(content[position]) &&
        content[position] !== EQUALS
      ) {
        position++;
      }
      const isDefaultNamespaceDeclaration =
        position - attributeStart === XMLNS.length &&
        XMLNS.every((byte, offset) => content[attributeStart + offset] === byte);
      skipWhitespace();
      position++;
      skipWhitespace();
      const quote = content.subarray(position, position + 1);
      position++;
      const valueStart = position;
      skipPast(quote);
      if (isDefaultNamespaceDeclaration) {
        // An empty value removes the default namespace. The position is after the closing quote.
        inDefaultNamespace = position - 1 > valueStart;
      }
    }

    // The engine names an element by its position among all siblings when the element has a
    // namespace and no prefix. Otherwise it names the element by its position among the siblings
    // with the same name.
    parent.childCount++;
    let step: string;
    if (inDefaultNamespace && !name.includes(':')) {
      step = `*[${parent.childCount}]`;
    } else {
      const count = (parent.childCountByName.get(name) ?? 0) + 1;
      parent.childCountByName.set(name, count);
      step = `${name}[${count}]`;
    }
    const indexedPath = `${parent.path}/${step}`;
    const path = pathsByIndexedPath.get(indexedPath);
    if (path !== undefined) {
      lines.set(path, line);
    }

    if (content[position] === SLASH) {
      position += 2;
    } else {
      position++;
      open.push({
        path: indexedPath,
        inDefaultNamespace,
        childCount: 0,
        childCountByName: new Map(),
      });
    }
  }

  while (position < content.length && lines.size < pathsByIndexedPath.size) {
    const byte = content[position];
    if (byte === NEWLINE) {
      line++;
      position++;
    } else if (byte !== LESS_THAN) {
      position++;
    } else if (content[position + 1] === EXCLAMATION_MARK) {
      if (startsWith(COMMENT_START)) {
        skipPast(COMMENT_END);
      } else if (startsWith(CDATA_START)) {
        skipPast(CDATA_END);
      } else {
        return new Map();
      }
    } else if (content[position + 1] === QUESTION_MARK) {
      skipPast(PROCESSING_INSTRUCTION_END);
    } else if (content[position + 1] === SLASH) {
      open.pop();
      skipPast(TAG_END);
    } else {
      readStartTag();
    }
  }
  return lines;
}
