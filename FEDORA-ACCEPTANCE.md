# Fedora 44 acceptance checklist

## Unified TuxChirp · 17 December 2026

Open `TuxChirp-0.8.0-0.2.alpha.x86_64.rpm` with GNOME Software. This local test package is unsigned. Respect Fedora trust prompts. SHA-256 `e784d463a5da4bbe9888af29b83367b2691fda9f45bb84ae27a4b527724ad0c6`. The earlier standalone checklist below applies only to previous builds.

- [x] Verified RPM digests, model hash, helper and executable permissions. Extracted application tree matched the staged build. Launched the extracted final binary on Fedora 44 under XWayland. GNOME Software accepted the open request.
- [x] Real PipeWire input from the default device, four English prompts per pass. Captured only after clicking Start, no saved recordings. See [results](SPEECH-BENCHMARK.md). This compares audio pipelines and does not validate every part of Chromium microphone capture.
- [x] The live command engine received separate human approvals through a test dialog. It dispatched Calculator, GNOME Files and Brave using installed desktop entries. Both Brave entries existed. The user chose the RPM-style entry. Dispatch success is not proof of visible window readiness.
- [x] Direct GIO integration test created, copied, renamed and moved a disposable text file. Checked its contents and confirmed both test directories in Files using FileManager1. No existing files were changed. This was not an autonomous spoken file workflow.
- [x] GNOME portal delivered a 1920 × 1200 frame and closed. A separate local document opened in Brave and the application OCR engine located both expected sample labels on the live screen. Frames were discarded in memory. No screen was sent to an external provider.
- [x] Unified simulated smoke confirmed launch cancellation, negation rejection, microphone Stop, settings and Desktop-mode Brave review. Existing smoke covered local workflows, cancellation, control guards, synthetic capture and provider setup.
- [x] The user accepted a graphical per-user installation of the same RPM payload. It was compared byte-for-byte with the extracted tree. The desktop file validated and the installed TuxChirp process and XWayland bar were confirmed after an app-grid launch. No root privileges or login startup.
- [ ] Confirm system installation, launcher and restart on a fresh Fedora account. At the last check RPM did not report TuxChirp installed. This laptop lacked playerctl, brightnessctl and libXScrnSaver when checked. Check Software dependency resolution and optional power profile support.
- [ ] Verify full spoken tasks through the packaged UI, including a real configured vision provider, end-to-end response time, wrong-target cancellation and user takeover. Verify Stop while an approval is open. Keep the GNOME keyboard block.
- [ ] Meet recognition, latency and safety targets on independent human speech before release. Signing, publication and a main-branch merge have not been performed.

## Historical notes

Pending on GNOME Wayland with Intel integrated graphics. Use an isolated standard account, blank sample windows and synthetic credentials. Do not use private documents. Record build digest, CPU flags, session type, power mode, scale, outcome and timing. Keep recordings and screenshots out of the report.

## Installation without a terminal

- [ ] Open a trusted, signed RPM in Software. Confirm the launcher, icon and ordinary-user startup on a system without a development environment. The Cloud artifacts are unsigned internal test builds. Do not bypass trust or sandbox failures.
- [ ] Separately test the AppImage with executable permission from Files, FUSE and desktop integration. Confirm missing helpers appear in Setup. Do not claim a one-click path until this works from a fresh account.
- [ ] With networking off, run a battery query before microphone permission. Verify no screen request, login, provider setup or background connection. Check status against GNOME Settings.
- [ ] Verify microphone denial, later explicit grant, unplug, test level, muted input, five seconds without PCM and Stop during permission. No second prompt without another click.
- [ ] Cancel the model transfer, disconnect, retry, import a corrupt file, then import the verified file. Check previous good data survives errors. Verify removal and restart. Re-test fully offline.

## Command and privacy checks

- [ ] Try each example in PERFORMANCE.md and the multilingual parser tests. Compare the transcript, approved intent and actual desktop result separately. Check microphone mute versus unmute in particular. Reject a wrong proposal.
- [ ] Open the default browser, Brave RPM and Flatpak together and separately, Firefox, Files, VS Code and a missing app. Check ambiguity and cancel. No browser search fallback.
- [ ] Exercise no player, two players, disappearing player, unsupported brightness, missing power profile, low battery and AC changes. Restore original levels. Check one invocation per confirmed command.
- [ ] At 100%, 125% and 150% scale verify floating position, keyboard navigation, visible Stop, Escape and the native Cancel default. Try shutdown during startup, review and worker inference. Check for orphan workers, input and audio after exit.
- [ ] Check optional questions against a controlled endpoint with no real credential. Verify refusal, timeout, model absence, redirection rejection and Stop. Inspect local files, subprocess environment and diagnostics for synthetic canaries. Confirm a response resembling a command remains inert text.

## Upstream integration only

- [ ] Test GNOME portal denial, manual retry, interrupted chooser, recording Stop, regrant, second session and stale track cleanup. The native command package omits screen access.
- [ ] Put identical-looking editors side by side. Switch focus at approval and during a delay. Press, paste, Unicode typing and workflow replay must produce zero automated keyboard input. Explicit manual copying must preserve text. Cancel must leave the clipboard unchanged.
- [ ] Take over during a saved workflow. Confirm subsequent actions remain paused until a new request and observation. Test pointer jitter, shortcut release and actual takeover separately.

For speech acceptance, recruit five consenting speakers across supported languages. Collect only counts for ten commands twice and ten unrelated or negated utterances each. Require at least 95 correct outcomes in 100 positives, zero effects on 50 negatives and zero stale approvals before expanding automatic actions. Report language-specific misses and slow cases even when totals pass.

## Compact English trial

For the unsigned internal x86-64 trial, extract TuxChirp-English-Fedora-x86_64.tar.gz in Files, keep the folder together and open AppRun. The local archive SHA-256 is `26413889f37cb27b2ffc9439306203b0fbed25aec43a7853fd9ed9d44d0a6f60`. This archive needs neither FUSE nor an RPM install. Verify desktop startup on a second machine before distribution.

- [ ] Confirm the green microphone meter reacts to speech, then disappears after Stop. In the sliders panel, use Test recognition to record the displayed milliseconds after speech without taking an action. Use at least 20 warm repetitions and report misses separately from latency. Repeat in a noisy room and include a pause before a negation.

- [ ] With networking off, start the new build. Check that the bar appears near the bottom of the display with Speak enabled and settings closed. Check the drag handle, keyboard navigation, Stop and Close at 100%, 125% and 150% scaling.
- [ ] Click Speak and say “Open Calculator”. Check the transcript and target in the native review. Cancel the first time. Repeat and choose Allow once only if correct. Verify exactly one Calculator launch. Type the same command and compare. Say “Don't open Calculator” and “open” separately. Neither should offer a launch.
- [ ] Open the sliders. Check English · Built in, Fast and the optional English full-precision download. Cancelling a transfer must not disturb the bundled model. Test restart with networking off. Confirm the built-in weights cannot be removed.
- [ ] Review the text when a phrase is not recognized. Test microphone denial, low gain and clipping. Keep private speech and credentials out of test records.

## Prior multilingual build · physical microphone pass

The language selector and automatic detection below apply to the earlier build only. Reuse the English calibration and recognition checks for the compact build.


Use the dedicated TuxChirp build. The smoke suite uses a simulated microphone. Do the following in a consenting, isolated session before making speech claims.

- [ ] Open Setup. On a fresh profile verify English, Tiny English Q5 and Fast. Change language, model and profile. Check the indicated host and size before Download, or Import a verified file. Confirm all three settings survive restart. Check that changing away from English rules out English-only weights. Test automatic detection separately.
- [ ] Open **Microphone calibration & recognition test**. Select Calibrate, keep quiet for one second, then speak for three. Record room and speech RMS and clipping warnings only. Check muted input, a noisy room and an overloaded microphone. Adjust input gain in GNOME Sound and repeat. The meter is advisory.
- [ ] Select Test recognition. Compare the words, parsed action and value with the speaker's intended command. Verify no approval, execution, screen request, audio file or provider traffic. Repeat with a read-only query, a change and a cancellation. Press Stop during capture and decoding. Check that the meter and result clear and no late reply appears.
- [ ] In each launch language try at least 30 distinct commands across all categories. Include local number words, regional accents, slow and quick delivery, negation, background speech and a second clause after a pause. Include Urdu, Roman Urdu and Hindi regressions. Reserve different speakers and phrases for acceptance and tuning. See [the benchmark protocol](SPEECH-BENCHMARK.md).
- [ ] Separately test Speak on harmless examples with simulated or disposable targets. Cancel each proposed change first. Check Stop while switching models and after an interrupted download. Compare the full intent, including numeric value, before allowing once. Report wrong proposals separately from actual effects.
- [ ] Record first-use and warm median and p95 from final speech to result or approval display. Exclude human review time and measure post-approval effects separately. Report false proposals, wrong executions, misses, background CPU, peak memory and results per language. Include rejected trials. Do not count a typed success as a microphone success.
