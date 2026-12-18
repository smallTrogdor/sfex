# Domain rules run as an unordered chain over the Journey file set

Issue #42 adds the first domain rules, and some later rules depend on the result of another rule. Issue #44 checks that a TimingPointConstraints refers to a TimingPoint of its SegmentProfile, which only makes sense once #42 has found that SegmentProfile. ADR 0004 already decided that the engine extracts facts and that a domain rule never sees the XML tree. This ADR decides how the rules run together.

The shell runs the domain rules after the per-document checks. The rules have no order among them. A rule that uses the result of another rule declares that dependency, and the shell runs it after that rule. The facts of every document that is well-formed and has an AcceptedRoot form the Journey file set, also when schema validation reports problems in that document. The extraction skips an element that lacks a value a fact needs, such as a SegmentProfileReference without `SP_ID`, because schema validation already reports it.

Each rule receives the Journey file set and the results of the rules it depends on, and it returns its diagnostics and what it established. A rule marks the elements it could not use, and the rules that depend on it skip those elements and stay silent about them. For example, `segment-profile-reference-match` establishes which SegmentProfileReferences resolve, and #44 skips the constraints of a reference that did not resolve. A rule can also stop the chain, but the default is to mark and continue. A rule imports no other rule, as ADR 0004 requires. The shell passes each rule's result to the rules that depend on it.

Compilers handle name resolution the same way. An unresolved name gives one diagnostic and becomes an error symbol, and later phases stay silent where they meet it.

## Considered options

- A plain chain of responsibility, where a rule that reports a problem stops the rest. We rejected it because one missing SegmentProfile would hide an unrelated problem, such as a duplicate physical signal id from #46. The user would fix one problem per lint run.
- A fixed order of all rules, declared as one list. We rejected it because most rules depend on nothing, and a list order suggests dependencies that do not exist. For example, `version-integer` and `segment-profile-reference-match` from #42 do not depend on each other.
- Independent rules with no shared results, as ESLint runs them. We rejected it because #44 would report every TimingPointConstraints of a reference that #42 already reports, which gives many diagnostics for one cause.
- Run the domain rules only when schema validation reports nothing, either for the whole document set or per document. We rejected it because an unrelated schema problem in a SegmentProfile file, such as a bad `SP_Length`, would leave that SegmentProfile out of the Journey file set. The JourneyProfile would then get a false diagnostic that the SegmentProfile is missing. The client also accepts files with invalid content, because fixing them is one reason to use the editor.

## Consequences

- A document can get schema diagnostics and domain-rule diagnostics in the same lint run. The README sentence that a check reports only when the checks before it report nothing applies to the per-document checks only.
- The result type of each rule is part of `model`, because the shell passes it to other rules. A rule that other rules depend on has to keep that result stable.
- The dependencies between rules form a graph without cycles. A new rule declares the rules it depends on, and a rule that depends on nothing declares nothing.
- A rule test builds the Journey file set and the results of the rules it depends on by hand, without the engine and without the other rules.
