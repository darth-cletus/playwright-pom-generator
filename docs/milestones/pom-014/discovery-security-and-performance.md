# Discovery boundaries and workload

Discovery uses the existing document permission, session sequence checks and value-blind capture. It reads only allowlisted marker attributes and the bounded structural locator. Test IDs require live match validation. An imported or saved locator is evidence to compare, while uncertain targets go to explicit review.

The resolver computes route associations once per observed route and state in the batch. It uses maps for proposed page and element identities and runs only once the capture is in review. Checkpoint writes use the F coalescing policy. A batch can hold up to 250 actions.

An isolated Node run measured 100 batches after 20 warmups. Each batch used approved dynamic routes, repeated observations and duplicate test IDs. Serialized size measures the raw fixture capture JSON.

| Shared pages | Elements per page | Actions | Shared matches / ambiguous | Capture bytes | Median | p95 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 5 | 20 | 17 / 3 | 3,984 | 0.03 ms | 0.15 ms |
| 10 | 40 | 120 | 106 / 14 | 23,388 | 0.64 ms | 0.86 ms |
| 20 | 100 | 250 | 222 / 28 | 48,739 | 2.80 ms | 5.84 ms |

Use 16 ms p95 as a local investigation threshold for the largest resolver fixture, leaving time within a display frame. These measurements exclude DOM collection, React rendering, storage and process memory. Browser acceptance separately exercised shared pages across multiple committed tests.

Approved dynamic patterns remain single-segment placeholders on the saved origin. There is no arbitrary regular-expression input or inferred generalization. Project revision and checkpoint version checks remain unchanged.
