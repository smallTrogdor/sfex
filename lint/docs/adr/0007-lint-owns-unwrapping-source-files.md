# Lint owns turning a SourceFile into JourneyFiles

Issue #97 lets the client import SFERA messages, and lint must accept the same files as the client without relying on it. Both tools therefore need the same rules: which roots are accepted, how a message is unwrapped, which JourneyFiles are skipped because of their status, and which replies are skipped because they report an error. We decided that lint owns these rules and exports one function that takes a SourceFile and returns its JourneyFiles, the SkippedFiles and its notes. The client calls that function at import, so the rules exist once.

## Considered options

- Each tool unwraps on its own. We rejected it because the AcceptedRoots and filters would drift apart, and a file could pass one tool and fail the other.
- A third package that both tools depend on. We rejected it because it adds a build target and buys nothing while there are only two users, and the client already depends on lint.

## Consequences

- Lint validates a message against the XSD as a whole, header included, and runs its domain rules on the JourneyFiles the message yields. It reports an incompatible SFERA version itself.
- The client passes lint the unwrapped JourneyFiles, so in the client the SFERA version warning stays an import note.
