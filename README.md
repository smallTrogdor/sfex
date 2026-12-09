<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/sfex-logo-dark.svg" />
  <img src="docs/brand/sfex-logo.svg" alt="Sfera Explorer" height="56" />
</picture>

# Sfera Explorer

Sfera Explorer (SFEX) is a client-side GUI for files that follow the SFERA protocol, specified in UIC IRS 90940. It runs in the browser and has four jobs:

- View SFERA messages such as Journey Profiles, Segment Profiles and Train Characteristics in a readable form.
- Edit them, for example to build test fixtures.
- Search them for elements such as signals, stopping points or speed restrictions.
- Lint them against the SFERA XSD and report what is invalid and where.

Sfera Explorer follows SFERA 4.00. Lint validates against `SFERA_v4.00.xsd`, and the client warns when an uploaded message states a SFERA version with another major number.

Sfera Explorer processes files locally. It does not send them to a server.

The project is in an early stage. Nothing is implemented yet.

## Product name

The product is called Sfera Explorer. Use that name in the user interface and in prose. Write "Sfera" with one capital letter. "SFERA" in capitals names the protocol, not the product.

SFEX is the short name. It stays in the repository name `smallTrogdor/sfex`, the package names `sfex-client` and `sfex-lint`, the deploy path `/sfex/` and the logo files in `docs/brand`. The directories `client` and `lint` keep their names.

## Use of the SFERA specification

SFERA and IRS 90940 are published by the International Union of Railways (UIC). UIC holds the copyright on the specification and on the XSD.

Members of the SFERA Core Group confirmed in writing that this project may include the unmodified SFERA XSD in its repository, use it in the software and publish the software as open source. No further permission is needed for that. The statement also names two things that are not allowed. The XSD may not be copied and then extended or modified. Text from the SFERA specification may not be reproduced in other documentation and published as that documentation.

For contributors this means:

- Keep the SFERA XSD files exactly as UIC publishes them. Do not edit, extend or merge them. Put project-specific rules in separate files.
- Do not copy text from the IRS 90940 specification or the XSD annotations into this project's documentation. Write your own wording and refer to the specification by section.
- Download the specification from the [UIC shop](https://shop.uic.org/en/15061-digitalisation-data-emerging-innovations-exchange-of-data-data-exchange-with-driver-advisory-systems-das-following-the-sfera-protocol.html) and read it before you implement against it.

Sfera Explorer is not an official UIC product, and UIC does not endorse it.

## License

The Sfera Explorer source code is licensed under the [GNU General Public License v3.0](LICENSE). The SFERA XSD files remain under UIC copyright and are not covered by this license.
