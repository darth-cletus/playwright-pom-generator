# Capture session contract

`CaptureStart` carries project ID, test ID, draft ID, checkpoint version and insertion. A new test uses its reserved ID. `beginCapture` checks the IDs, catalog revision and anchor against the checkpoint, then allocates a capture ID. Each authorized document port still has its own transport session and sequence counter. The panel retains the immutable capture owner across those ports.

The existing per-window Web Lock governs live transport. The project Web Lock and checkpoint version govern durable writes, including writes from different windows. One pending capture is allowed per draft. Workspace, active project and saved-test selection cannot transfer ownership.

The panel holds the live tab, document and origin. The durable checkpoint stores capture ID, insertion, bounded evidence, choices and `open` or `review` status inside the test draft. Pause, same-origin transitions, popup attachment and disconnect continue through the existing recorder. Optional access and frame rules remain governed by the existing browser integration. A restarted panel can recover authoring evidence, and must initiate a new authorized recording to establish a new transport.
