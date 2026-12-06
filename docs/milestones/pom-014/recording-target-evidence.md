# Recording target evidence

Capture preserves structural locator evidence, an element tag and a normalized route where available. Route normalization removes query and fragment data and rejects credentials. Captured parameter values and approval flags are excluded. Popup annotations preserve supported replay transitions.

Review can compare evidence with saved elements. A unique candidate still needs deliberate selection, and ambiguous evidence remains unresolved until the author chooses, stages or omits it. The author can stage a new page and element from an observed route, or stage an element against a selected page. Multiple observations on the same new route can share the staged page. Subsequent recordings can use explicitly selected saved elements.

The draft holds staged discoveries until atomic commit. The projected pages and elements are selectable in the assertion form before commit. G can build richer evidence and ranked matching on `RecordedStep`, `CaptureChoice` and the existing `TargetReview` and discovery contracts. F uses manual review, and generated names can be edited in Pages after commit.
