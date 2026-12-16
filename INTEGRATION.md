# Linux integration

The development base is `033031173550a9ce89f4c7ea96cc3cc981b93092`. The separate [research tree](https://github.com/hashirjadoon/tuxchirp/tree/0fb2bd1b08f8f8ec48e5a609b617523a2a918131/docs/tuxchirp) contains review material. Its combined patch has already been applied. Do not stack its alternatives.

## Reconcile the Fedora alpha

1. Preserve the laptop's working tree and all eleven commits on a private backup branch. Compare merge bases and inspect both sides of the history before choosing commits. Keep the original alpha intact. The Milestone 3 checkout found the local development branch at b529667. Its eleven commits remain separate. The simulated Wayland smoke test uses the same X11 switch.
2. Stage the integration on a separate branch from the alpha. Bring over the native engine if absent. Review `cf28d99` separately for the upstream renderer, translations, partial transcription and timeout handling. Compare existing grant cleanup and speech generation counters before porting. Check the GNOME denial in `c89e096` before enabling any automation. Preserve LICENSE and Opensky PR 187 attribution.
3. Use [the Linux entry point](app/tuxchirp/main.js) as the packaged application. The legacy default entry point remains available to developers via npm start. Never start both controllers. The Linux build omits model-driven desktop control, screen capture, arbitrary key injection, saved workflows and the legacy update client.
4. To reuse just the [session](app/tuxchirp/session.js), give it one native engine, a worker, a trusted main-process approval dialog and state notifications. Route complete typed text to command, 16 kHz mono PCM16 little-endian blocks of 640 bytes to mic after ready, and Stop, shutdown and replacement to stop. Close the worker on shutdown. Preserve turn IDs and reject stale grants. Do not forward unknown input to another dispatcher. Optional questions use their own form, review and single-use key. Existing local Whisper servers and upstream provider settings are not migrated.
5. Run the test report checks on the combined branch and complete [Fedora acceptance](FEDORA-ACCEPTANCE.md). Keep rollback possible by leaving both the old app and user data separate.

## Build from source

These are developer steps. The RPM and AppImage contain Electron, the command modules and the CPU worker. Do not distribute the upstream Opensky packaging output as TuxChirp.

Use x86_64 Linux, Node 24, npm, a C++ compiler and CMake. Build outside the checkout because Node discovers third-party test files recursively. From the repository root on a fresh checkout run

```sh
node scripts/check-lockfile.js
npm ci --ignore-scripts
node node_modules/electron/install.js
cmake -S packaging/tuxchirp -B ../tuxchirp-worker -DCMAKE_BUILD_TYPE=Release
cmake --build ../tuxchirp-worker -j3 --target tuxchirp-speech
mkdir -p dist/speech
cp ../tuxchirp-worker/tuxchirp-speech ../tuxchirp-worker/WHISPER-LICENSE dist/speech/
curl -fL https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en-q5_1.bin -o dist/speech/tiny.en-q5_1.bin
echo "c77c5766f1cef09b6b7d47f21b546cbddd4157886b3b5d6d4f709e91e66c7c2b  dist/speech/tiny.en-q5_1.bin" | sha256sum -c -
node scripts/start.js app/tuxchirp/main.js
```

The native build pins whisper.cpp v1.8.2 by SHA-256. The tested build uses AVX2, FMA, BMI2 and F16C. Keep CPU compatibility checks in the Fedora test plan. The English trial packages the 32,166,155-byte Tiny English Q5 weights with the [OpenAI model license](packaging/tuxchirp/WHISPER-MODEL-LICENSE). The packager verifies the SHA-256 digest before producing the RPM and AppImage. The app verifies the model before listening. The English full-precision model is optional and lives under userData. Removal affects that optional copy only. The local speech.json stores language, profile and model ID. The worker uses private pipes and unloads after two idle minutes.

For packaging, put the following verified Linux utilities on the build PATH. Verify the downloaded archives before extraction. Continuous builds can change. Stop on any digest mismatch.

| File                                                                                                                | SHA-256                                                          |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| [nFPM 2.49.2 tarball](https://github.com/goreleaser/nfpm/releases/download/v2.49.2/nfpm_2.49.2_Linux_x86_64.tar.gz) | 494554fc9105c0bcea5c5e8e6cb9b4ac155ff5b22f27501c9e9e8d8803ca1c15 |
| [appimagetool](https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-x86_64.AppImage)  | e8c1169c4af66c3184d7ee110713d4be04befe671fa358e2c1591ee840553b03 |
| [runtime-x86_64](https://github.com/AppImage/type2-runtime/releases/download/continuous/runtime-x86_64)             | 617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46 |

Run `node scripts/package-tuxchirp.js /absolute/path/to/runtime-x86_64` with the tools named nfpm and appimagetool. The script checks archived source bytes, disables Node and inspector entry points, makes both artifacts in dist and prints their checksums. It does not sign or publish. The binaries and model stay out of Git.

## Data boundaries

Local commands use installed Linux tools. The optional English full-precision model installer contacts Hugging Face and its approved CDN hosts. See the exact allowlists in app/tuxchirp/model.js. Only the separate question form can send question text, after confirmation, to either Ollama on 127.0.0.1 port 11434 or OpenAI's fixed HTTPS chat completions endpoint. Ollama can itself forward data. Use a trusted local-only server. The key field clears on submit, Stop, destination change or closing the panel. No provider credential is persisted by this entry point. There is no background recognition, telemetry or automatic fallback. Successful launch means a request was accepted. Desktop entries and launched apps are part of the user's trusted environment.
