# Voice Kit Alpha for Linux

Control a Linux desktop from a floating bar. Try `open calculator` or `open brave` with no account, model or screen permission. Hold the waveform button to speak through your own local Whisper server. Screen tasks use the GNOME desktop portal and can use a vision model you select.

**Local evaluation build for Fedora 44, GNOME 50 Wayland, x86-64.** Unsigned. See the [test report](TEST-REPORT.md) for measured limits. This fork of [Opensky](UPSTREAM.md) retains its MIT [license](LICENSE) and some original UI labels. [Upstream documentation](README.upstream.md) describes a different build.

## Run the AppImage

From the directory containing the image and SHA256SUMS, check the digest against a trusted copy. Run as a regular user.

```sh
sha256sum -c SHA256SUMS
chmod +x VoiceKit-alpha-0.8.0-x86_64.AppImage
./VoiceKit-alpha-0.8.0-x86_64.AppImage --appimage-extract-and-run
```

The command above works without mounting FUSE. For quicker repeated starts, extract once in a fresh directory with `--appimage-extract` and run `./squashfs-root/AppRun`. Keep the directory together. No administrator access required. No automatic updates.

**Stop** in the bar or tray ends sharing and cancels pending work. Esc hides a focused bar. A completed action stays completed. For an emergency shortcut on GNOME, bind the absolute path to the extracted `AppRun` with `--stop` in Settings → Keyboard → Custom Shortcuts. Bind a second shortcut without arguments to bring the bar back. Use `--quit` to exit. From source use `npm run quit`. GNOME may block global hotkeys and does not always show a tray.

## Run from source

Use Node 24 and npm. For a fresh checkout only, inspect the source and run the following commands.

```sh
node scripts/check-lockfile.js
npm ci --ignore-scripts
node node_modules/electron/install.js
npm run check
node scripts/fedora-doctor.js
npm start
```

In the prepared kit the dependencies are already installed. From `fedora-assistant`, use `npm run voice` for the bar plus the separate CPU server, or `npm start` for the bar alone. Quit an existing instance before switching launchers. `npm run stop` stops the current task. Quit from Settings to close the companion started by `npm run voice`.

## Try it safely

1. Type `open calculator`. The receipt measures dispatch to Linux, excluding window startup.
2. Open a blank disposable document. Hide private content. Type `label Hello`. In GNOME select the whole display, enable **Allow Remote Interaction** and choose Share. Use the orange sharing indicator to revoke access. The bar uses XWayland for positioning and GNOME for capture and input.
3. On a disposable page, point at the page and try `scroll down`. Try `type hello` in a blank editor. Built-in actions can run immediately. Supervise every action. GNOME cannot reliably identify every focus change or manual keystroke. Stop if anything moves unexpectedly.
4. If the doctor reports missing media support, check `rpm -q python3-gobject gstreamer1-plugins-base pipewire-gstreamer xdg-desktop-portal xdg-desktop-portal-gnome`. The doctor checks capabilities only. App launching and the fixture work without sharing.

## Local voice and models

The optional launcher uses `../local-voice/build/bin/whisper-server` and `../local-voice/ggml-tiny.en.bin` in this prepared workspace. Neither is embedded in the AppImage. To use your own binary and model, set absolute paths.

```sh
VOICE_SERVER=/absolute/path/to/whisper-server VOICE_MODEL=/absolute/path/to/model.bin npm run voice
```

For a separate AppImage session use `npm run whisper` in a terminal, then start the image. Ctrl+C stops the standalone server. Alternatively supply a compatible whisper.cpp server on 127.0.0.1 port 8178. The launcher suppresses server output and binds to loopback. Trust the host and installed server. Other local programs can reach its unauthenticated HTTP interface.

With an empty entry, hold the waveform button or focus it and hold Space. Wait for Listening, say “open calculator”, then release. Release closes the microphone before transcription. A hold is limited to 15 seconds. Exact open, label and scroll commands can execute. Other speech may appear as an editable draft. Check drafts before pressing Enter. A configured provider's separate microphone button follows that provider’s session behavior.

For local screen interpretation, start Ollama with cloud features off and your own vision-capable model on 127.0.0.1 port 11434. Select it under Settings → Connection. A text-only model can use the demo planner below. Local servers determine their own storage and forwarding behavior.

Hosted connections are optional and may incur charges. Select a provider, review the data notice and supply your own credentials. The existing OpenAI-compatible option accepts a model and API root. A hosted vision request can share prompts and screenshots. Some live connections stream audio and images. Leave automatic listening off and sensitive-action approvals on. Saved keys require OS-backed encryption. See [provider details](SECURITY.md). The alpha stores preferences under `$XDG_CONFIG_HOME/voice-kit-alpha` or `~/.config/voice-kit-alpha`.

## Sample copy with a correction

Type `demo reset` to create a fresh private directory under /tmp. The bar shows its location. Each reset leaves previous fixtures intact. Type `demo status` after a copy to see both folder counts and the sample directory. Use only the bar or the local waveform for this demo.

1. Enter `Copy the latest PDF into Calculus`.
2. Before confirming, enter `Actually, Statistics`. Editing cancels the first review.
3. Check the revised filename and destination. Click **Confirm copy** once in the separate review window within 24 seconds. Check that only Statistics contains Week-02.pdf.
4. Reset before repeating. Typed Roman Urdu examples are `Latest PDF Calculus mein copy karo` and `Nahi, Statistics mein`. The English speech model is unsuitable for bilingual evaluation.

For a paraphrase, use `demo model YOUR_LOCAL_MODEL`, then `demo ask Put the newest PDF in stats`. Only the command text, task schema and selected model ID go to local Ollama. Deterministic rules run first. The planner cannot specify a path or approve a copy. Stop exits a pending demo. Personal folders are outside this feature.

## Developer checks

Run `npm run smoke` and `npm run test:alpha` on a graphical desktop. The latter opens multiple temporary review windows. `npm run test:voice` needs espeak-ng, FFmpeg and the optional local speech setup. Live `npm run test:gnome` and `npm run test:input` require explicit consent on a clean display. The input test moves the pointer, clicks and types in its own window.

Build locally with `npm run pack -- --publish never` and `npm run dist:linux`. Review [provenance](UPSTREAM.md) and [handoff](HANDOFF.md) before considering distribution.
