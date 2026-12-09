# The lint package bundles the XSD verbatim

Lint needs the SFERA XSD in the browser, in Node and in a Web Worker. We decided that the build copies the text of the XSD file, unchanged, into the package's JavaScript, and that the package exports one function with no XSD parameter. A caller then needs no file to fetch and no setup, and one version of the package means one version of the XSD.

The XSD file in the repo stays the only copy that anyone replaces. The bundled text is a build output and is not committed.

## Considered options

- The caller passes the XSD bytes when it creates a linter. We rejected it because every caller has to locate and load the file, and the browser client has to ship it as a separate asset.
- The package ships the `.xsd` as a separate file next to its JavaScript. We rejected it because each consumer's bundler needs configuration to find the file.

## Consequences

- The XSD adds 360 kB to the package, or 53 kB after gzip. The bundled XSD is SFERA 4.00, which replaced 3.00 in issue #100.
- The SFERA Core Group statement in `README.md` allows including the unmodified XSD in the software. The project owner judged that verbatim text inside the package is covered. The build must never transform, trim or minify the XSD text.
- Supporting a second SFERA version means bundling a second XSD and adding a way to choose between them.
