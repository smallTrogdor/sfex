// Vite turns an import with the `?raw` suffix into a module whose default export is the text of
// the file. The build and the tests both get the XSD text this way (ADR 0002).
declare module '*.xsd?raw' {
  const text: string;
  export default text;
}
