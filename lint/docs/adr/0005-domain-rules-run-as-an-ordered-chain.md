# Domain rules run as an ordered chain over the Journey

Issue #42 adds the first domain rules, and later rules depend on earlier ones. Issue #44 checks that a TimingPointConstraints refers to a TimingPoint of its SegmentProfile, which only makes sense once #42 has found that SegmentProfile. ADR 0004 already decided that the engine extracts facts and that a domain rule never sees the XML tree. This ADR decides how the rules run together.

The shell runs the domain rules after the per-document checks, in a fixed order that the shell declares. The facts of every document that is well-formed and has an accepted root form the Journey, also when schema validation reports problems in that document. The extraction skips an element that lacks a value a fact needs, such as a SegmentProfileReference without `SP_ID`, because schema validation already reports it.

Each rule receives the Journey and what the earlier rules established, and it returns its diagnostics and what it established. A rule marks the elements it could not use, and later rules skip those elements and stay silent about them. For example, `segment-profile-reference-match` establishes which SegmentProfileReferences resolve, and #44 skips the constraints of a reference that did not resolve. A rule can also stop the chain, but the default is to mark and continue. A rule imports no other rule, as ADR 0004 requires. The shell passes each rule's result to the next one.

Compilers handle name resolution the same way. An unresolved name gives one diagnostic and becomes an error symbol, and later phases stay silent where they meet it.

## Considered options

- A plain chain of responsibility, where a rule that reports a problem stops the rest. We rejected it because one missing SegmentProfile would hide an unrelated problem, such as a duplicate physical signal id from #46. The user would fix one problem per lint run.
- Independent rules with no order and no shared results, as ESLint runs them. We rejected it because #44 would report every TimingPointConstraints of a reference that #42 already reports, which gives many diagnostics for one cause.
- Run the domain rules only when schema validation reports nothing, either for the whole document set or per document. We rejected it because an unrelated schema problem in a SegmentProfile file, such as a bad `SP_Length`, would leave that SegmentProfile out of the Journey. The JourneyProfile would then get a false diagnostic that the SegmentProfile is missing. The client also accepts files with invalid content, because fixing them is one reason to use the editor.

## Consequences

- A document can get schema diagnostics and domain-rule diagnostics in the same lint run. The README sentence that a check reports only when the checks before it report nothing applies to the per-document checks only.
- The result type of each rule is part of `model`, because the shell passes it to later rules. A rule that later rules depend on has to keep that result stable.
- The order of the rules is one list in the shell. A new rule that depends on another rule goes after it in that list. Rules that depend on nothing can go anywhere.
- A rule test builds the Journey and the results of earlier rules by hand, without the engine and without the other rules.
