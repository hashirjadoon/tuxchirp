# TuxChirp project pause

**17 December 2026 · Paused indefinitely for university exams.** No active release, scheduled development or approved publication. The last build was an unsigned private Fedora 44 x86-64 alpha. The laptop installation and test profiles were removed. The owner is handling the website separately. No changes were made to Cloudflare or deployment settings during this pause.

## Where the work stopped

The unified application uses the full Electron entry point in `app/main.js`. The TuxChirp product name selects the integrated Linux experience. The earlier standalone entry point in `app/tuxchirp/main.js` is historical. The last build packaged the full UI, local OCR, provider integrations and GNOME portal helper into a single RPM.

- **Local** captures 16 kHz PCM, keeps the lead-in and waits 560 ms after speech. A persistent CPU whisper.cpp worker uses Base English Q5. Only complete recognized text reaches the exact intent parser in `app/linux-native`. Native changes require a separate approval. Unknown local speech stays local.
- **Desktop** puts spoken text into an editable draft. A separate submission can use local actions, workflows and a configured vision provider. **Live AI** uses the selected provider's own voice path and can share audio and screen content. Preserve explicit consent, secure storage, cancellation, Stop, takeover detection and isolated review.
- The English microphone test and level calibration do not execute commands. English, Spanish, German, Brazilian Portuguese, French and Mandarin parser work remains alongside Urdu, Roman Urdu and Hindi. Parser coverage does not establish speech accuracy.
- The GNOME Wayland portal provides screen capture and control. Unverified keyboard automation remains disabled. Never bypass a missing focus check, portal consent or review.
- Real Fedora tests exercised approved launches for Calculator, Files and Brave, temporary file operations, two Files locations, portal capture and offline OCR of two known labels. End-to-end spoken tasks with a real vision provider remain unverified. The last run passed 677 tests, skipped two platform-specific cases and passed both Electron smoke suites. The per-user installation was exercised. System RPM installation, signing and fresh-machine acceptance remain open.

## Measurements and release blockers

Identical recordings were scored with the common TuxChirp intent parser. Opensky used its original endpoint and local multilingual Base server. These are speech comparisons and exclude provider reasoning.

| Supported clips | Original Opensky | Earlier Tiny English | Unified Base English |
| --- | ---: | ---: | ---: |
| Four-prompt live microphone check, three positive | 2/3 | 0/3 | 2/3 |
| Human home commands, one development speaker | 4/30 | 6/30 | 19/30 |
| Synthetic English commands | 23/64 | 26/64 | 32/64 |
| Calculator voice variants | 6/10 | 6/10 | 7/10 |

The unified path recognized Calculator and Files on the second physical microphone pass, missed Brave and rejected the negative. Its broad synthetic result was 50% against a 95% target. It rejected 31 positive clips and confused mute with a read-only volume query once. It rejected all 24 synthetic, 36 home and 12 Calculator negatives. These samples cannot guarantee safety on unseen speech.

Real-time home replay gave **1,511 ms median and 1,610 ms p95** on 64 measurable warm turns. Two of 66 had no endpoint. Successful turns alone had 2,937 ms p95. Simulated review was immediately declined. The less-contended decoder-only repeat measured 919/1,104 ms. Human approval and application startup were excluded. A reliable one-second response is still unproven.

Correct typed labels matched 64/64. The old endpoint missed 17/66 home clips. Retaining low-level speech and changing the gate and gain reduced missing endpoints to two. Full precision Tiny did not improve the broad full-clip score over quantized Tiny. Model errors remain a major problem. See [speech results](SPEECH-BENCHMARK.md), [performance](PERFORMANCE.md), [Fedora checks](FEDORA-ACCEPTANCE.md) and [implementation handoff](HANDOFF.md).

## Git checkpoints

Repository [hashirjadoon/tuxchirp](https://github.com/hashirjadoon/tuxchirp). Main was unchanged. The speech branch contains this handoff on top of the last development commit. The exact final documentation commit is in the backup's `REMOTE-HEADS.txt` and can be located with `git log -1 --format=%H -- PROJECT-PAUSED.md` at restoration.

| Branch | Checkpoint |
| --- | --- |
| main | `2ad949d6574f1a867fc8bfec9a1c73f3e4bba7cf` |
| feature/linux-native-commands | `033031173550a9ce89f4c7ea96cc3cc981b93092` |
| feature/linux-reliability | `78fca67b5dea2676043df90e9a3d0f58adc40f9b` |
| research/linux-reliability | `0fb2bd1b08f8f8ec48e5a609b617523a2a918131` |
| feature/speech-performance before this handoff | `8711796f2af431dee86249356fe402089c65ac95` |
| archive/fedora-alpha | `d33a408cd71d27a921205797f8ed2dfd1089013a` |
| development, local only | `b529667077f8aff54d12cb81d484cd88ff666fe5` |
| fedora-prototype, original local history | `71a9fb6ae164b846ef1dea59e72cf4f9573ad241` |

The archive has eleven commits with neutral metadata. Each tree matches its counterpart on development. The original private history remains local. The original and development tips differ only in handoff text. Do not publish the original authors' private metadata. Preserve the Opensky MIT [license](LICENSE), attribution and third-party notices.

## Local recovery

The project directory is `~/Documents/Fedora-Voice-Kit`. The checkout is `fedora-assistant`. Keep the following backups private and copy them to independent storage before retiring the laptop.

- `Paused-2026-12-17/final.bundle` holds the pause snapshot. `project.bundle` and `recovery.git` preserve the pre-handoff state. `notes/commit-map` maps original alpha to development. `notes/archive-map` maps development to the neutral archive. `experiments/` contains unshipped research scripts, not a runnable release. `site/` contains a public static snapshot and checksum-verified source preview. It does not capture private deployment configuration.
- `tuxchirp-backup-71a9fb6/history.bundle` and its restored `alpha.git` preserve the original eleven commits. The earlier `fedora.bundle`, patches and regression kit are retained. Never apply a patch over commits that already include it.
- The backups exclude local app profiles, credentials, microphone captures, downloaded weights, build output and installed dependencies. Any historical upstream fixtures remain part of their source repositories.

Restore into a new directory, leaving the original checkout untouched.

```sh
cd ~/Documents/Fedora-Voice-Kit/Paused-2026-12-17
sha256sum -c SHA256SUMS
git clone -b feature/speech-performance final.bundle ../tuxchirp-restored
cd ../tuxchirp-restored
git fsck --full
git bundle verify ../Paused-2026-12-17/final.bundle
git remote rename origin backup
git remote add origin https://github.com/hashirjadoon/tuxchirp.git
git fetch origin
git branch -a
```

To inspect the original alpha separately, clone `tuxchirp-backup-71a9fb6/history.bundle` with `-b fedora-prototype` into another empty directory. For online recovery use `git clone -b feature/speech-performance https://github.com/hashirjadoon/tuxchirp.git`. Compare hashes to the recorded remote heads and create a new branch only when development resumes.

## Reinstall after the pause

Read AGENTS.md, CONTRIBUTING.md and SECURITY.md first. Use Node 24, npm, a C++ compiler, CMake, nFPM and the Fedora dependencies in `packaging/tuxchirp/nfpm.yaml`. Use a clean environment without release credentials. Restore Electron through its reviewed installer after the dependency check.

```sh
node scripts/check-lockfile.js
npm ci --ignore-scripts
node node_modules/electron/install.js
cmake -S packaging/tuxchirp -B dist/worker -DCMAKE_BUILD_TYPE=Release
cmake --build dist/worker --target tuxchirp-speech -j2
mkdir -p dist/speech
cp dist/worker/tuxchirp-speech dist/worker/WHISPER-LICENSE dist/speech/
```

Obtain the [pinned English model](https://huggingface.co/ggerganov/whisper.cpp/blob/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.en-q5_1.bin) separately. Save it as `dist/speech/base.en-q5_1.bin`. Verify its SHA-256 before packaging.

```sh
echo '4baf70dd0d7c4247ba2b81fafd9c01005ac77c2f9ef064e00dcf195d0e2fdd2f  dist/speech/base.en-q5_1.bin' | sha256sum -c -
npm run check
npm run audit:deps
node scripts/start.js scripts/smoke-unified.js
npm run smoke
node scripts/package-tuxchirp.js
```

Inspect the RPM and its trust status before opening it in Fedora Software. Do not disable security checks. Reconfigure providers and grant microphone and screen access only as needed. Previous credentials and portal tokens are not restored.

## First decisions on resumption

1. Recheck the last build against independent, consented speakers and real microphones. Measure speech misses, wrong targets, negative matches, endpoint failures and end-of-speech latency separately. Retest Brave and mute before tuning speed.
2. Verify complete screen and file workflows in a disposable Fedora account. Include Stop, focus changes, revoked permissions, missing tools and review cancellation.
3. The earlier review of [Freefall v0.2.0](https://github.com/walidboulanouar/freefall/releases/tag/v0.2.0) recorded revision prefix `2c67a77`, an MIT root license, a Python engine and Rust Linux client with portal, AT-SPI, Stop and timing support. No Freefall code was integrated. Compare the same recordings and tasks in isolation before considering migration. Recheck licensing, dependencies, provider privacy and desktop safety. Preserve the current branch as a rollback point. See the local research notes for context.
4. Reassess release readiness with the owner. No release, deployment, purchase or restart is scheduled.
