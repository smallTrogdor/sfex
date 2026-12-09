# Lint owns turning a source file into Journey files

Issue #97 lets the client import SFERA messages, and lint must accept the same files as the client without relying on it. Both tools therefore need the same rules: which roots are accepted, how a message is unwrapped, which Journey files are skipped because of their status, and which replies are skipped because they report an error. We decided that lint owns these rules and exports one function that takes a source file and returns its Journey files, the Skipped Journey files and its notes. The client calls that function at import, so the rules exist once.

## Considered options

- Each tool unwraps on its own. We rejected it because the accepted roots and filters would drift apart, and a file could pass one tool and fail the other.
- A third package that both tools depend on. We rejected it because it adds a build target and buys nothing while there are only two users, and the client already depends on lint.

## Consequences

- Lint validates a message against the XSD as a whole, header included, and runs its domain rules on the Journey files the message yields. It reports an incompatible SFERA version itself.
- The client passes lint the unwrapped Journey files, so in the client the SFERA version warning stays an import note.
