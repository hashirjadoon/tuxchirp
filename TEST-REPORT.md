# Linux alpha verification • 16 December 2026

Candidate built from b183007 on HP EliteBook 840 G11, Fedora 44 x86-64, GNOME Shell 50.0 Wayland at 125%, Intel Meteor Lake-P graphics, 15 GiB RAM, PipeWire 1.6.12. Electron 45.7.0 uses XWayland for the bar and the GNOME portal for native desktop interaction. Node 24.24.0, npm 10.9.9. This is one machine.

## What ran

- Verified upstream tree and applied the supplied patch once. Lockfile check and script-free npm install passed. Initial npm audit found zero known advisories and verified 272 registry signatures and 49 attestations. No dependency version changes.
- Baseline with patch passed 456 tests and skipped two. Final `npm run check` passed 469 and skipped two Windows-only tests. `npm run smoke` passed using simulated drivers. The initial fake compositor startup needed explicit X11 on this Wayland host.
- All six Fedora doctor checks passed. A separate, consented GNOME check confirmed screen access, visible labels, session cleanup and a fresh session after interrupting startup. Two incomplete permission grants failed closed before a full grant. Stop ended the first two measured shares within 81 and 47 ms. GNOME can display its indicator for longer.
- Real Calculator dispatch took 17 ms in one run with screen access and model fetches disabled in the harness. Verified the process appeared. This excludes application startup. Brave was detected and mapped, without opening a personal browser session.
- The live isolated input harness checked a color patch from the shared frame. At 125% scaling the first movement tests refused to click. After conversion to physical stream coordinates the harness verified the patch, exact pointer, single click and typed word in its own window. This exercises the driver. Model-based visual interpretation still needs a user-selected vision model.
- Simulated stale approvals, edit, Stop, repeated approvals, source replacement, malicious names, link swaps, missing and tied PDFs, exclusive creation, byte verification, Roman Urdu text, invalid intents, late replies and remote metadata were tested. In 31 separate state-machine trials, stale and duplicate calls were rejected and the verified result was always Calculus 0, Statistics 1. No unauthorized writes observed. These tiny synthetic files on /tmp do not establish safety for real folders.

## Latency

`npm run test:alpha` used an isolated profile, simulated launcher, blocked main-process fetch and real Electron windows. Cold main-script start to bar availability was 478 ms. Times below are milliseconds, with the first trial separate and 30 warm trials for each row. The renderer measured form submission through matching visible text and a following animation frame. Panel visibility used the Electron visible flag. Neither is a hardware measurement of display scanout.

| Task | First | Warm median | Warm p95 |
| --- | ---: | ---: | ---: |
| Simulated Calculator dispatch receipt | 110.7 | 26.4 | 36.1 |
| Typed PDF preview in bar | 36.1 | 32.7 | 33.6 |
| Replaced preview in bar | 47.7 | 37.8 | 44.7 |
| Initial review panel visible | 86.2 | 59.7 | 75.4 |
| Copy and verify after simulated approval, separate Node harness | 0.65 | 0.18 | 0.28 |

All renderer trials passed. Synthetic confirmation clicks failed to approve. Zero fetch calls were observed in the typed benchmark. Main-process RSS was 234 MiB at the end, excluding renderers and the speech server. The separate PCM transport check mocked Whisper and verified exactly one dispatch. The upstream baseline lacks the corrected preview route. Human approval time is excluded from the copy measurements.

## English voice

`npm run test:voice` used real CPU whisper.cpp and tiny.en with four espeak-ng clips repeated eight times each. Input was 16 kHz mono PCM. Timing starts with a complete clip in memory and ends at the final transcript. No microphone, desktop input, model purchase or cloud request was involved. These repeated synthetic clips were used for tuning. They do not predict accuracy for a person.

| Settings | First inference | Median | p95 | Correct intent | Different intent |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full context, initial settings | 1071 ms | 1269 ms | 1668 ms | 4/32 | 0 |
| Short context, vocabulary and beam search | 448 ms | 370 ms | 1318 ms | 20/32 | 0 |

Tuned matches were 6/8 Calculator, 6/8 scroll, 3/8 PDF request, 5/8 correction. Twelve samples were unmatched. These tests used no prerecorded human audio. Bilingual speech and real Ollama inference remain unverified.

**Live microphone** — In a separate isolated Electron bar, the owner held the waveform and spoke the Calculator request. One local Whisper inference request produced one matching Calculator dispatch in 1,920 ms from inference start. The harness intercepted the app launch, recorded only counts and timing and saved no microphone audio. This single successful observation excludes hold duration and startup. It cannot establish a voice p95 or overall success rate. Validate with held-out natural speech and noisy conditions before everyday use.

## Human confirmation and packaging

A separate isolated test submitted the initial and corrected typed commands and waited for the owner to click the revised trusted panel. The result was **Calculus 0, Statistics 1**. The harness compared the destination bytes with the original Week-02.pdf and they matched.

Both the unpacked and AppImage builds passed source verification with publishing and signing disabled. The packaged Python helper, MIT license and custom AppRun matched the checkout. No update manifest was present. The legacy runtime needed libfuse.so.2. The final static runtime still encountered a FUSE mount denial in this environment. Using `--appimage-extract-and-run` produced a visible window and a separate profile. The packaged Stop command hid the test bar and Quit exited cleanly. Electron emitted X11 toolbar and VSync warnings. Verify on a clean Fedora account before sharing.

The local candidate is `dist/VoiceKit-alpha-0.8.0-x86_64.AppImage`. SHA256 is `b43f0103cebeddb166d45f96065080ff60a1c807def7d60451cc4440f0871907`. No signatures, deployment, upload, hosted provider tests or public release.
