# Release candidate packaging and verification

The repository builds a single Chromium MV3 extension and an optional pure-Python companion. Extension and Python packages share a product target but have different version grammars. The candidate uses a numeric extension version with a candidate display name and a Python prerelease version. The packager checks consistency and records the source revision, protocol, model compatibility and artifact digests.

Use a Chrome-targeted ZIP with a fixed production inventory and build the Python wheel from its source distribution. An archive copied from the full development directory could contain stale output and source maps. A platform-specific Python executable would bundle and maintain another runtime. The wheel preserves normal Python virtual environment and Playwright dependency installation.

The candidate workflow runs with read-only repository permissions and uploads the same bytes validated by the tests. Workflow artifacts separate evaluation from GitHub releases and store submission. A digest binds the inventory to bytes once the manifest's source is trusted. Signed GitHub attestations remain a separate improvement.

Edge has a compatible sidebar API, but the candidate omits an Edge-branded archive until native sideload and permission behavior are verified. Independent browser verification is a release gate even if two archives eventually share identical contents.
