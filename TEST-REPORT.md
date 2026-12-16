# TuxChirp Linux test report

Test revision `dd2e16c364e197d3605a7a2ff7c9bdd3af9e80fe`. Debian 13 x86_64 Cloud runner, Node 24.22.3, Electron 45.7.0, Xvfb and synthetic fixtures. The application and packaging code is unchanged from `93aa0f14134f5cac07091a0d2bc3d46c828f0d58`.

## Automated evidence

- The lockfile check passed. The checkout uses npm ci with lifecycle scripts disabled. No npm dependencies were added. The separate Electron runtime was restored from its verified cache.
- The combined research patch passed `git apply --check` against 0330311. Its first full check passed 637 tests with two OS skips. The alternative patches were not applied.
- Final `npm run check` runs Prettier and all Node tests. 654 passed, 0 failed and 2 skipped out of 656. The Linux pointer test ran with GStreamer introspection data. Two Windows-only cases were skipped.
- The research renderer smoke passed under Chromium with Playwright, synthetic canvas video and blocked network requests. It covered refusal, manual retry, JPEG frame reuse and track cleanup.
- `xvfb-run -a npm run smoke` passed, including lost mic cleanup, synthetic recording, takeover, approval and recovery. The upstream smoke measured 5.0 ms median and 10.7 ms p95 from warm label submission to overlay DOM in 20 samples. This is a separate UI path.
- `xvfb-run -a node scripts/start.js scripts/smoke-tuxchirp.js` passed with the system sandbox helper. Set TUXCHIRP_SMOKE_MODEL to the verified model file to repeat the import and removal checks. The bar queried a simulated battery in Urdu, cancelled a microphone change, detected fake audio through the worklet and handled Stop. No hardware was used.
- The real installer downloaded the public speech asset with Node's Cloud proxy enabled. SHA-256 and byte length matched a second public copy. Tests rejected wrong size, corrupt content, cancellation and foreign redirects.
- Installed dependency integrity passed and npm audit returned zero known vulnerabilities. Two attempts at npm audit signatures failed during TUF timestamp download. The full audit command is incomplete.
- The upstream unpacked build passed with `npm run pack -- --publish never --config.electronDist=node_modules/electron/dist`. This is separate from the dedicated Linux artifacts.

## Block rows from the research matrix

All rows below refer to the test revision and platform above.

| Issue | Result                   | Evidence and remaining checks                                                                                                                                                                                                                                                           |
| ----- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #180  | Automatic input disabled | The Linux package omits input injection. The legacy GNOME dispatcher rejects keyboard batches. Fake same-looking windows, delayed review, cancellation, mixed workflows and Unicode manual copy passed in test/linux-reliability.test.js. Physical target identity remains unavailable. |
| #134  | Simulated pass           | test/bar-preview.test.js and renderer smoke cover failure, interrupted chooser, regrant, stale startup and replacement streams. Real portal and recording need Fedora.                                                                                                                  |
| #161  | Simulated pass           | Worklet stalls, lost device, blank speech, response body timeout, stale callbacks, mic test and typed recovery passed. No reproduction with the reported upstream model.                                                                                                                |
| #149  | Simulated pass           | Workflow tests and Electron smoke stop subsequent input on takeover and late observation. The standalone build omits workflow replay.                                                                                                                                                   |
| #102  | Simulated pass           | Malformed, trailing and prose-wrapped tool data produced zero actions. Optional text replies have no dispatcher.                                                                                                                                                                        |

Additional coverage includes default and explicit browser resolution, RPM and Flatpak fixtures, stale choices, hidden desktop entries, mixed-script negatives, provider cancellation, response bounds and credential isolation. See [Fedora acceptance](FEDORA-ACCEPTANCE.md) for physical gates.

## Unsigned package evidence

The Linux packaging script byte-checked the allowlisted ASAR and disabled Node execution, NODE_OPTIONS, CLI inspector arguments and loading outside the application ASAR. The initial directory permissions warning was fixed. The final AppImage build warned about absent AppStream metadata. Extract-and-run under Xvfb with isolated user data opened a 510 × 550 TuxChirp window. The RPM's archived application and executable speech worker matched the staged files byte for byte. RPM installation and GNOME Software remain untested.

| Workspace artifact                  | SHA-256                                                          |
| ----------------------------------- | ---------------------------------------------------------------- |
| dist/tuxchirp-alpha.x86_64.rpm      | baedf7b62b8e811363af86a88af1d1bfb3f03e907664acc3a66f0b8285140ca5 |
| dist/TuxChirp-alpha-x86_64.AppImage | 372b2be379170ab83e9134cdcb9f983faf59f3e02c6bcaeca2e09515b751ec85 |

These hashes identify this build only. They do not establish publisher trust. No artifacts were published.
