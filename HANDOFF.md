# TuxChirp Linux handoff

## Unified Fedora build · 0.8.0-0.2.alpha · 17 December 2026

**Internal test only.** Use the TuxChirp RPM built from aaf6232 and 4bb54ae. The old Tiny English tarball, standalone app and earlier instructions below are historical. The current RPM launches `app/main.js` with the TuxChirp product name. It uses one bar, approval path for native commands, Stop and an isolated app profile. The full provider, screen, workflow and control code is included.

- **Local** starts offline with built-in Base English Q5. Click the mic or type a command and press Enter. Review the target before choosing Allow once. For Brave choose the installed entry you intend. Unknown local speech stays local.
- **Desktop** uses the same English recognizer for an editable draft. Check the text before pressing Enter. Exact native commands stay local. Desktop tools and workflows can run, and other requests can share the screen and text with a configured provider. Use the sliders for connections and permissions.
- **Live AI** uses the configured provider's voice path. Depending on the provider it can share microphone audio and screen content, require an account or require its own speech service. Automatic listening and upstream updates are disabled in this trial. The default connection choice is local Ollama.
- **Test voice** shows the transcript, matched intent and observed time without execution. **Mic level** measures the first second of ambient sound and three seconds of speech. Stop or Escape cancels. GNOME keyboard automation remains blocked.
- The eleven development commits remain on `development`. The language packs and original provider language support remain in source. This build targets English locally. No publication or merge.

### Installed on the test laptop

Open TuxChirp from the Fedora app grid. The local installation lives at `~/.local/opt/tuxchirp-0.8.0-0.2.alpha` with `~/.local/share/applications/tuxchirp.desktop`. The system RPM installer has not been validated. A per-user entry takes precedence over a matching system entry. Retire the test launcher when switching to a system install. No automatic updates or login startup were enabled.

### Build and test

Use Node 24 and the existing pinned whisper.cpp worker, notices and nFPM. Stage `tuxchirp-speech`, `WHISPER-LICENSE` and [ggml-base.en-q5_1.bin](https://huggingface.co/ggerganov/whisper.cpp/blob/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.en-q5_1.bin) as `dist/speech/base.en-q5_1.bin` for the weights, with the two other files beside them. The model check requires 59,721,011 bytes and SHA-256 `4baf70dd0d7c4247ba2b81fafd9c01005ac77c2f9ef064e00dcf195d0e2fdd2f`.

Run `npm run check`, `node scripts/start.js scripts/smoke-unified.js`, `npm run smoke`, `npm run audit:deps` and `node scripts/package-tuxchirp.js`. The final command builds a Linux directory with publishing disabled, verifies the packaged sources including OCR and the portal helper, and produces the local RPM. The trial passed 677 tests, two skipped, both Electron smoke suites, dependency audit and RPM digest checks. No user audio, screenshots or provider keys are included. See [Fedora evidence](FEDORA-ACCEPTANCE.md) and [speech comparison](SPEECH-BENCHMARK.md).

## Historical notes

Based on 0330311. Reviewed research commit 0fb2bd1 and applied only all-candidates.patch after a clean applicability check. The microphone and local timeout work adapts [Opensky PR 187](https://github.com/saadkamal/opensky/pull/187), MIT, Saad Kamal and Opensky contributors. Display recovery follows the independent research candidate. Preserve LICENSE. The original Fedora alpha was unavailable during Milestone 2.

## English Fedora trial · 17 December 2026

The compact bar supersedes the multilingual setup window for this trial. Start the current TuxChirp build, select **Speak**, say “Open Calculator” and choose **Allow once** in the separate dialog. Typing the same words and pressing Enter uses the same approval path. Stop or Escape cancels the turn. The sliders button opens calibration, an action-free recognition test and advanced settings. The English model is included. No setup or network is required. Other language packs remain in source for later use.

The small bar is 414 × 84 logical pixels including margins. The smoke test verified compact and expanded layouts and routed Calculator to the installed GNOME desktop entry with the actual launch intercepted. A live user approval and physical recognition outcome have not been verified by the automated checks. See [the English results](SPEECH-BENCHMARK.md).

### Local Fedora artifacts and verification

Build cb3c148 has verified Tiny English Q5 weights in each local artifact. The portable archive in dist is a copy of the complete packaged AppDir. Its contents compared cleanly against the directory and RPM digest verification passed. See [Fedora acceptance](FEDORA-ACCEPTANCE.md) for launch instructions. No binaries or human recordings are committed. The unsigned test packages are local only.

675 tests passed and two platform-specific cases skipped. Both Electron smoke suites passed. The packaged launch produced a Wayland Vulkan compatibility warning. Rendering, microphone capture and final desktop effects still require observation. The 95% accuracy goal remains open. Next collect opt-in, independently scored real Calculator commands across speakers and microphones. Keep raw audio private and evaluate whole-command errors and missed endpoints separately.

## Milestone 3 · 17 December 2026

Branched from 78fca67. The original alpha is present locally at development (b529667, eleven commits ahead of local main). Preserve it separately. The six launch languages share the existing native command engine and mandatory change review. See test/language-packs.test.js for the six demonstrated commands through simulated drivers. Existing Urdu, Roman Urdu and Hindi routes are retained.

The speech settings, model catalog and diagnostic modes are in app/tuxchirp. Preferences are validated in the main process. Stop invalidates pending recognition before a model swap. The isolated Electron smoke verified Spanish selection, profile change, calibration, import/removal, cancellation and fake audio. Only the simulated Wayland smoke subprocess uses the original Fedora alpha's X11 fix. Existing desktop and workflow entry points remain separate.

Use [feature/speech-performance](https://github.com/hashirjadoon/tuxchirp/tree/feature/speech-performance) for further work. The original multilingual development build offered language and model selection. The later English trial ships with Tiny English Q5 and Fast. Speech and typed commands need no account or key. Recognition is experimental.

Start physical testing in the [Fedora checklist](FEDORA-ACCEPTANCE.md) with **Test recognition**. This mode displays the transcript, intent and estimated response time without approval or execution. For regular commands the trusted native review is still mandatory for changes. Escape or Stop cancels the turn. Use the visible Stop button even if spoken cancellation is missed. Unverified GNOME keyboard automation stays disabled.

Read [the speech benchmark](SPEECH-BENCHMARK.md) before changing the defaults. Human data only tested cancellation and unrelated words. The main blocker is speech accuracy. Get independent recordings with permission before tuning further and report results by language. Do not route rejected speech to screen, workflow or network handlers.

Application source at 8fbcaa5. Node 24.24.0 lockfile check and isolated npm ci with install scripts disabled passed. The final check passed 672 tests with two Windows skips. Both Electron smokes passed, including a real worker processing generated PCM in preview mode. All six model files matched the catalog. Dependency audit found zero advisories, 272 verified signatures and 49 attestations. Legacy unpacked packaging passed. No physical microphone, live desktop control or fresh-system installation was tested.

Two English replays measured 402 ms warm median, p95 of 1,253 and 508 ms, and only 28 and 27 correct out of 64. Both rejected 24/24 negatives. Multilingual Tiny made two false matches in the separate buffered test. See [performance](PERFORMANCE.md).

Local unsigned artifacts were created with the pinned worker and packaging tools. RPM digests verified. AppImage tooling warned that AppStream metadata is absent. Do not distribute. No deployment, signing, release or merge was performed.

## Milestone 2 · 16 December 2026

Development branch [feature/linux-reliability](https://github.com/hashirjadoon/tuxchirp/tree/feature/linux-reliability). Linux package source is [93aa0f1](https://github.com/hashirjadoon/tuxchirp/commit/93aa0f14134f5cac07091a0d2bc3d46c828f0d58). Follow-up tests and benchmark reporting are at [dd2e16c](https://github.com/hashirjadoon/tuxchirp/commit/dd2e16c364e197d3605a7a2ff7c9bdd3af9e80fe).

The standalone Linux entry point is `app/tuxchirp/main.js`. Start it from a configured source checkout with `node scripts/start.js app/tuxchirp/main.js`. The default npm start still launches the legacy application. The dedicated build asks for no screen access and cannot generate keyboard input. For changes, review the parsed intent in the native dialog. Stop or Escape cancels work. Cancel dismisses a native review.

- [Integration and building](INTEGRATION.md) explains the split from the upstream app and how to reconcile the unsynchronized commits.
- [Test evidence](TEST-REPORT.md) covers the issue matrix, package checks and remaining signature check.
- [Performance](PERFORMANCE.md) separates the synthetic speech comparison from end-of-speech timings.
- [Known issues](KNOWN-ISSUES.md) lists conditions that prevent release.
- [Fedora acceptance](FEDORA-ACCEPTANCE.md) is the next physical test pass.

Do not distribute the unsigned Cloud artifacts. Keep real speech, GNOME permissions, external inference and signing under user control. No alpha integration, merge, release or change to GitHub access was performed.
