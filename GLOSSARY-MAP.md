# Glossary map

Sfera Explorer is a monorepo. Each component keeps its own glossary, and this file only points to them.

## Contexts

- [Sfera Explorer](./GLOSSARY.md): SFERA terms that more than one component uses
- [Lint](./lint/GLOSSARY.md): checks SFERA XML and reports diagnostics
- [Client](./client/GLOSSARY.md): edits one Journey file set and imports and exports its SFERA files

## Relationships

- **Client and Lint**: the web client in `client/` calls Lint with a document set and shows the diagnostics.
- **Shared terms**: both components use the terms in the root glossary with the same meaning.
