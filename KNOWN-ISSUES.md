# Known issues and remaining gates

## Release blockers

- Fedora 44 on GNOME Wayland with Intel graphics remains untested. The Cloud run used Debian x86_64, Xvfb, a system Chromium sandbox helper and simulated services. No real microphone, monitor, portal session, audio routing, battery or user applications were controlled.
- The 600 ms warm voice goal was missed. The same synthetic query worked for one voice and failed for another. Unknown speech remains local. Explicit review is required before changes. Typed English, Roman Urdu, Urdu, Hindi and mixed aliases have tests. Human recognition accuracy, especially code-switching and Urdu and Hindi, is unknown.
- RPM and AppImage are unsigned developer artifacts. The RPM was inspected without installing. AppImage extraction and startup passed but mounting through FUSE and launching from Files remain unverified. AppStream metadata and a signed distribution path are absent. npm signature validation could not download TUF metadata.
- The eleven laptop commits are absent. Reconcile them before considering any release. Keep automatic keyboard input disabled until the GNOME driver has trustworthy per-step target identity. Matching window titles and screenshots are insufficient.

## Operating limits

- The Linux package runs one utterance per click. The detector is an energy threshold. Pauses can split a phrase and background sound may trigger recognition. Stop cannot reverse an already delivered operation. No wake word, dictation, replay or streaming desktop control is enabled.
- Setup reports installed helper executables. Presence does not prove service health or permission. Missing tools disable that feature. Power profiles depend on a compatible service and client. Brightness needs a supported writable backlight. Multiple media players cause refusal. Browser detection depends on xdg-settings. Desktop files are trusted OS configuration, and launching them can start processes that make their own connections.
- The speech build targets modern x86_64 CPUs. Older CPUs may reject the worker. Model import is restricted to the verified multilingual base Q5_1 binary. Download availability depends on the pinned public mirror. A failed update leaves any existing verified file intact.
- Only optional, separately reviewed text questions reach a configured model. The packaged app supports Ollama's local OpenAI-compatible endpoint and a fixed OpenAI endpoint. No live provider or billing test was run. A local model server may itself use remote services.
- The original desktop agent has separate settings, provider choices and security boundaries. Its screen recovery and workflow tests do not imply those features are enabled in the standalone package. The specific upstream Nemotron stall and physical GNOME capture failure remain unverified.
