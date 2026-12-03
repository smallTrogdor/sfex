const TAB = 0x09;
const NEWLINE = 0x0a;
const CARRIAGE_RETURN = 0x0d;
const SPACE = 0x20;
const EXCLAMATION_MARK = 0x21;
const DOUBLE_QUOTE = 0x22;
const SINGLE_QUOTE = 0x27;
const SLASH = 0x2f;
const LESS_THAN = 0x3c;
const EQUALS = 0x3d;
const GREATER_THAN = 0x3e;
const QUESTION_MARK = 0x3f;
const OPENING_BRACKET = 0x5b;
/** Stands for any UTF-16 code unit outside ASCII. No markup contains this byte. */
const OUTSIDE_ASCII = 0x80;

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
  return byte === SPACE || byte === NEWLINE || byte === TAB || byte === CARRIAGE_RETURN;
}

/**
 * Returns the UTF-8 bytes of a text as a string with one character per byte. An element name read
 * from the bytes of a UTF-8 document has the same form.
 */
function utf8ByteString(text: string): string {
  return encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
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
 * Returns bytes in which every ASCII character of the document is one ASCII byte, or `undefined`
 * for UTF-32. A UTF-16 document becomes one byte per code unit, which keeps the markup and the
 * line breaks. Every other encoding that the engine reads stores ASCII in this way already.
 */
function withAsciiAsSingleBytes(content: Uint8Array): Uint8Array | undefined {
  const [first, second, third, fourth] = content;
  const isUtf32 =
    (first === 0x00 && second === 0x00) || (third === 0x00 && fourth === 0x00 && first !== 0x00);
  if (isUtf32) {
    return undefined;
  }
  // UTF-16 starts with a byte order mark or with `<` in two bytes.
  const isLittleEndian =
    (first === 0xff && second === 0xfe) || (first === LESS_THAN && second === 0x00);
  const isBigEndian =
    (first === 0xfe && second === 0xff) || (first === 0x00 && second === LESS_THAN);
  if (!isLittleEndian && !isBigEndian) {
    return content;
  }
  const codeUnits = new Uint8Array(content.length >> 1);
  for (let index = 0; index < codeUnits.length; index++) {
    const low = content[2 * index + (isLittleEndian ? 0 : 1)]!;
    const high = content[2 * index + (isLittleEndian ? 1 : 0)]!;
    codeUnits[index] = high === 0x00 && low < OUTSIDE_ASCII ? low : OUTSIDE_ASCII;
  }
  return codeUnits;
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

function openElement(path: string, inDefaultNamespace: boolean): OpenElement {
  return { path, inDefaultNamespace, childCount: 0, childCountByName: new Map() };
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
 * The result has no entry for a path that the function cannot find. It finds no path in these
 * documents:
 *
 * - A document whose document type declaration has an internal subset, because entities can add
 *   elements that the bytes do not show.
 * - A document in UTF-32.
 *
 * It also does not find an element whose name has a character outside ASCII, unless the document
 * is in UTF-8.
 */
export function elementLines(
  document: Uint8Array,
  paths: Iterable<string>,
): ReadonlyMap<string, number> {
  const content = withAsciiAsSingleBytes(document);
  return content === undefined ? new Map() : scanForElementLines(content, paths);
}

/** Does the work of `elementLines` on bytes in which every ASCII character is one ASCII byte. */
function scanForElementLines(content: Uint8Array, paths: Iterable<string>): Map<string, number> {
  const lines = new Map<string, number>();
  /** The given paths, each under the form in which the scan builds the path of an element. */
  const pathsByScannedPath = new Map<string, string>();
  for (const path of paths) {
    pathsByScannedPath.set(utf8ByteString(withIndexOnEveryStep(path)), path);
  }
  const openElements = [openElement('', false)];
  let position = 0;
  let line = 1;

  function startsWith(text: Uint8Array, start = position): boolean {
    return text.every((byte, offset) => content[start + offset] === byte);
  }

  /** Moves one byte ahead and counts the line if the byte is a line break. */
  function advance(): void {
    if (content[position] === NEWLINE) {
      line++;
    }
    position++;
  }

  /** Moves to the byte after the next occurrence of the text. */
  function skipPast(text: Uint8Array): void {
    while (position < content.length && !startsWith(text)) {
      advance();
    }
    position += text.length;
  }

  function skipWhitespace(): void {
    while (isWhitespace(content[position])) {
      advance();
    }
  }

  /** Moves to the first byte for which the test holds, or to the end of the bytes. */
  function skipTo(isEnd: (byte: number | undefined) => boolean): void {
    while (position < content.length && !isEnd(content[position])) {
      position++;
    }
  }

  /**
   * Moves to the byte after the document type declaration at the current position. Returns false
   * if the declaration has an internal subset.
   */
  function skipDocumentTypeWithoutInternalSubset(): boolean {
    while (position < content.length && content[position] !== GREATER_THAN) {
      const byte = content[position];
      if (byte === OPENING_BRACKET) {
        return false;
      }
      advance();
      if (byte === DOUBLE_QUOTE || byte === SINGLE_QUOTE) {
        skipPast(Uint8Array.of(byte));
      }
    }
    position++;
    return true;
  }

  /** Reads the start tag at the current position and moves to the byte after it. */
  function readStartTag(): void {
    // The array always holds the entry above the root, because a well-formed document closes
    // no more elements than it opens.
    const parent = openElements[openElements.length - 1]!;
    position++;
    const nameStart = position;
    skipTo((byte) => isWhitespace(byte) || byte === SLASH || byte === GREATER_THAN);
    let name = '';
    for (const byte of content.subarray(nameStart, position)) {
      name += String.fromCharCode(byte);
    }

    let inDefaultNamespace = parent.inDefaultNamespace;
    // The bound on the position ends the scan of bytes that are not XML markup.
    while (position < content.length) {
      skipWhitespace();
      if (content[position] === SLASH || content[position] === GREATER_THAN) {
        break;
      }
      const attributeStart = position;
      skipTo((byte) => isWhitespace(byte) || byte === EQUALS);
      const isDefaultNamespaceDeclaration =
        position - attributeStart === XMLNS.length && startsWith(XMLNS, attributeStart);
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
    const scannedPath = `${parent.path}/${step}`;
    const path = pathsByScannedPath.get(scannedPath);
    if (path !== undefined) {
      lines.set(path, line);
    }

    if (content[position] === SLASH) {
      position += 2;
    } else {
      position++;
      openElements.push(openElement(scannedPath, inDefaultNamespace));
    }
  }

  while (position < content.length && lines.size < pathsByScannedPath.size) {
    if (content[position] !== LESS_THAN) {
      advance();
    } else if (content[position + 1] === EXCLAMATION_MARK) {
      if (startsWith(COMMENT_START)) {
        skipPast(COMMENT_END);
      } else if (startsWith(CDATA_START)) {
        skipPast(CDATA_END);
      } else if (!skipDocumentTypeWithoutInternalSubset()) {
        return new Map();
      }
    } else if (content[position + 1] === QUESTION_MARK) {
      skipPast(PROCESSING_INSTRUCTION_END);
    } else if (content[position + 1] === SLASH) {
      openElements.pop();
      skipPast(TAG_END);
    } else {
      readStartTag();
    }
  }
  return lines;
}
