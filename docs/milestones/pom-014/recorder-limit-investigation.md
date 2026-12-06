# POM-014F-000 recording-limit investigation

## Verified evidence

The historical terminal-status failure was observed in the original assessment and recurred in the D baseline rerun on the retained C archive. The final D archive passed the limit scenario. The exact D baseline rerun for E passed all 54 Chromium checks. The browser test sends 250 trusted mouse down/up pairs over CDP, then waits for the stopped state and limit message. It also checks the bounded step count and overlay cleanup.

The content recorder emits the last step before calling `stop('limit')` and cleaning up listeners. The panel validates version, session and contiguous sequence on its active port. A limit message sets the terminal phase and typed display text. The panel can also enforce its own accumulated workflow bound. Explicit stop sets the bound stopping flag before posting; an active-port disconnect without the expected acknowledgement takes an interrupted path. Project ownership is tied to the panel journey. The background worker configures the side-panel action and does not relay this recorder port.

## Controlled reproduction for F

F used the extracted POM-014E candidate and the unchanged Chromium fixture. Four independent focused processes passed in 3.32, 4.53, 2.98 and 4.51 seconds. The full retained-candidate run passed all 56 browser checks in 235.57 seconds. The browser suite also exercised explicit stop, navigation/disconnect, project pause and resumed recording under representative document changes.

One F mixed run reached the default polling deadline. The immediate diagnostic then found 250 fixture clicks, the correct stopped and limit status, 250 visible steps and zero overlays. This run identifies a late test observation with correct final state. It does not establish the root cause of the earlier reports. The test now uses a four-second poll, consistent with other panel waits, and keeps the original state, count and cleanup assertions. The stop protocol and transport ordering remain intact.

## If the failure recurs

1. Reproduce on the final packaged candidate with the original CDP fixture. Compare focused and full runs with browser revision and workload recorded.
2. Capture only sequence, event kind, session correlation, phase and disconnect reason around the 249th/250th events. Compare content emission, port receipt, panel state and DOM visibility. Keep locator content, form text and secrets out of traces.
3. Compare standalone capture, project ownership, explicit stop and document interruption independently. Attribute timing changes to an observed dropped or delayed event before changing the controller.
4. Add a failing deterministic test for the confirmed boundary. Keep this work item open until transport, terminal acknowledgement and harness timing are separated.

Possible causes include CDP delivery timing, delayed receipt of the terminal event, early port disposal or a harness wait that observes the wrong intermediate state. These remain hypotheses.
