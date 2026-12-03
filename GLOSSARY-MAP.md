# Glossary map

SFEX is a monorepo. Each component keeps its own glossary, and this file only points to them.

## Contexts

- [Lint](./lint/GLOSSARY.md): checks SFERA XML and reports diagnostics

## Relationships

- **Client and Lint**: the web client in `client/` calls Lint with a document set and shows the diagnostics. The client has no glossary yet.
