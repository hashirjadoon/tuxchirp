# TuxChirp Linux handoff

Based on 0330311. Reviewed research commit 0fb2bd1 and applied only all-candidates.patch after a clean applicability check. The microphone and local timeout work adapts [Opensky PR 187](https://github.com/saadkamal/opensky/pull/187), MIT, Saad Kamal and Opensky contributors. Display recovery follows the independent research candidate. Preserve LICENSE. The original Fedora alpha is unavailable in this checkout.

## Milestone 2 · 16 December 2026

Development branch [feature/linux-reliability](https://github.com/hashirjadoon/tuxchirp/tree/feature/linux-reliability). Linux package source is [93aa0f1](https://github.com/hashirjadoon/tuxchirp/commit/93aa0f14134f5cac07091a0d2bc3d46c828f0d58). Follow-up tests and benchmark reporting are at [dd2e16c](https://github.com/hashirjadoon/tuxchirp/commit/dd2e16c364e197d3605a7a2ff7c9bdd3af9e80fe).

The standalone Linux entry point is `app/tuxchirp/main.js`. Start it from a configured source checkout with `node scripts/start.js app/tuxchirp/main.js`. The default npm start still launches the legacy application. The dedicated build asks for no screen access and cannot generate keyboard input. For changes, review the parsed intent in the native dialog. Stop or Escape cancels work. Cancel dismisses a native review.

- [Integration and building](INTEGRATION.md) explains the split from the upstream app and how to reconcile the unsynchronized commits.
- [Test evidence](TEST-REPORT.md) covers the issue matrix, package checks and remaining signature check.
- [Performance](PERFORMANCE.md) separates the synthetic speech comparison from end-of-speech timings.
- [Known issues](KNOWN-ISSUES.md) lists conditions that prevent release.
- [Fedora acceptance](FEDORA-ACCEPTANCE.md) is the next physical test pass.

Do not distribute the unsigned Cloud artifacts. Keep real speech, GNOME permissions, external inference and signing under user control. No alpha integration, merge, release or change to GitHub access was performed.

## Milestone 3 · 17 December 2026

Branched from 78fca67. The original alpha is present locally at development (b529667, eleven commits ahead of local main). Preserve it separately. The six launch languages share the existing native command engine and mandatory change review. See test/language-packs.test.js for the six demonstrated commands through simulated drivers. Existing Urdu, Roman Urdu and Hindi routes are retained.

The speech settings, model catalog and diagnostic modes are in app/tuxchirp. Preferences are validated in the main process. Stop invalidates pending recognition before a model swap. The isolated Electron smoke verified Spanish selection, profile change, calibration, import/removal, cancellation and fake audio. Only the simulated Wayland smoke subprocess uses the original Fedora alpha's X11 fix. Existing desktop and workflow entry points remain separate.
