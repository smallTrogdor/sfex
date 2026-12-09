# Lint

The lint component checks SFERA XML and reports what is wrong and where. It runs in the browser and in Node, and it knows nothing about the web client.

## Language

**Lint**:
The whole check Sfera Explorer runs on SFERA XML. It runs on a **document set** and consists of the **well-formedness check**, **schema validation** and the **domain rules**. Each problem it finds is a **diagnostic**.
_Avoid_: Validate, verify

**Well-formedness check**:
The part of **lint** that decides whether a text is XML at all, before any schema is involved.
_Avoid_: XML validation, syntax check

**Schema validation**:
The part of **lint** that checks well-formed XML against the unmodified SFERA XSD.
_Avoid_: XSD validation, XML validation

**Domain rule**:
A rule about SFERA content that the SFERA XSD cannot express, such as no two Segment Profiles with the same id and version in one **Journey**. Domain rules have no order among them. A rule that uses the result of another rule runs after it and can skip what that rule could not resolve.
_Avoid_: Business rule, project rule

**Check**:
One part of **lint** that reports one kind of **diagnostic**: the **well-formedness check**, the accepted-root check, **schema validation** or one **domain rule**. The `ruleId` of a **diagnostic** names its check.
_Avoid_: Validator, step, pass

**Document**:
One piece of SFERA XML given to **lint**, identified by a key that the caller chooses.
_Avoid_: File

**Document set**:
The **documents** given to one **lint** run. It has no order. The **domain rules** read the **Journey** from the documents that are well-formed and have an **accepted root**, also when **schema validation** reports problems in them.
_Avoid_: Bundle, workspace, files, Journey when meaning the bytes

**Diagnostic**:
One problem that **lint** reports about a **document**, or about the **Journey** as a whole. Its severity is error or **warning**.
_Avoid_: Error, finding, issue

**Warning**:
A **diagnostic** about content that is likely a mistake but leaves the **Journey** usable, such as an **unreferenced SegmentProfile**. A warning never stops the user from exporting the **Journey**.
_Avoid_: Info, notice, soft error

**Hint**:
Advice in Sfera Explorer wording on what to change to resolve one **diagnostic**. A **diagnostic** has one hint or none.
_Avoid_: Recommended action, fix, quick fix, suggestion

**Bare profile**:
XML whose root element is a Journey Profile, a Segment Profile or a Train Characteristics, with no SFERA message around it.
_Avoid_: Fragment, snippet

**Accepted root**:
A root element that **lint** and the client treat as a SFERA file: the root of a **bare profile**, a ground-to-board event payload, a Related Train Information, a ground-to-board reply message or a ground-to-board event message. Any other root is reported, even where the SFERA XSD allows it.
_Avoid_: Valid root, top-level element
