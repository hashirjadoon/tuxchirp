# Opensky issues → TuxChirp checks

16 December 2026 • [GitHub issue search](https://github.com/saadkamal/opensky/issues?q=is%3Aissue) • 30 open, 9 closed, pull requests excluded. Titles below are short summaries. State is upstream status at review time. It does not establish that the fork has the defect. Priorities and acceptance checks are TuxChirp recommendations.

Block means hold the affected capability pending verification. High means test before advertising that feature. Scope identifies platform boundaries, enhancements and community requests. Only results in START-HERE.md were measured here.

## Block

| Source | Upstream | Concern | Proposed check or decision |
|---|---|---|---|
| [#180](https://github.com/saadkamal/opensky/issues/180) | open | Wrong window receives keys | Bind each press, paste and typing step to a verified target. Simulate two identical windows changing focus during approval and between chunks. Zero input may reach B. If identity is unavailable, pause and offer manual insertion. Test Stop, lost focus and deliberate selection separately. |
| [#134](https://github.com/saadkamal/opensky/issues/134) | open | Failed screen start persists | Candidate tested on synthetic media. Deny once, allow manually, cancel while selecting or starting, then restart. Old tracks end and never replace the new stream. Repeat with GNOME portal and recording. |
| [#161](https://github.com/saadkamal/opensky/issues/161) | open | Local command appears stuck | Candidate covers missing PCM, blank text and reply timeout. Test unplug, mute, silence, missing model, stalled response, Stop, then a fresh typed query. The original long Nemotron wait is unverified. |
| [#149](https://github.com/saadkamal/opensky/issues/149) | open | Manual takeover during workflow | Manually complete a paused step. Require explicit restart and re-observe before deciding what remains. No automatic replay or duplicate input. |
| [#102](https://github.com/saadkamal/opensky/issues/102) | open | Tool proposal returned as prose | Malformed JSON, extra braces and tool-like text must cause zero side effects. Show a clear model incompatibility and offer typed local control. Retest upstream 0.8 handling. |

## High

| Source | Upstream | Concern | Proposed check or decision |
|---|---|---|---|
| [#162](https://github.com/saadkamal/opensky/issues/162) | open | Installed app reported missing | Test Brave via RPM and Flatpak, default browser, Files, VS Code and absent tools. Resolve exact installed IDs once or offer a chooser. Never silently open Firefox or a search page. |
| [#175](https://github.com/saadkamal/opensky/issues/175) | open | Approval shortcut triggers pause | Windows example. On GNOME verify the supported review interaction, release and move intentionally. Never swallow a subsequent user action. |
| [#168](https://github.com/saadkamal/opensky/issues/168) | open | No reply audio and false takeover | Distinguish text-only replies, unavailable TTS, wrong speaker and missing mic. Keep response text visible. Verify no phantom takeover during playback. |
| [#106](https://github.com/saadkamal/opensky/issues/106) | open | Typing loses characters | Windows-specific input path. Fedora analogue is exact Unicode round trip in an empty editor, including Urdu, combining marks and emoji. Verify clipboard restoration and no duplicate characters. |
| [#104](https://github.com/saadkamal/opensky/issues/104) | open | Hidden review and speech feedback | Check visible pending approval in bar at 100%, 125%, 150% scaling. No simultaneous listening promise or auto-approval. Test model selection with real audio. |
| [#103](https://github.com/saadkamal/opensky/issues/103) | open | Installed app outside catalog | Windows examples. Show installed, unsupported and ambiguous as separate states. No generic command execution. Preserve explicit app choice. |
| [#90](https://github.com/saadkamal/opensky/issues/90) | open | Live connection fails | Test offline, expired key, unknown model, provider outage and timeout with mocks. No key in diagnostics and no silent provider substitution. |
| [#79](https://github.com/saadkamal/opensky/issues/79) | open | False takeover and unsupported apps | Test review click, held shortcut, app lookup, pointer jitter and real takeover independently. Never relax Stop to improve apparent success. |
| [#55](https://github.com/saadkamal/opensky/issues/55) | open | Ubuntu GNOME Wayland support | Upstream reports support in 0.8. Test fresh Fedora grants, partial grants and regrant on second session. Do not claim Ubuntu testing. |
| [#51](https://github.com/saadkamal/opensky/issues/51) | closed | Model capitalizes app name | Map known name variants to allowed desktop entries. Unknown targets do nothing. No fallback search or dynamic command. |
| [#28](https://github.com/saadkamal/opensky/issues/28) | open | App missing from executable search path | Windows report. Validate installed desktop entries independent of PATH and outdated desktop caches. |
| [#22](https://github.com/saadkamal/opensky/issues/22) | closed | Late reply after app closure | Close during microphone start, chooser, model response and approval. No uncaught exception, live helper, dangling stream or delayed action. |
| [#21](https://github.com/saadkamal/opensky/issues/21) | closed | Linux Wayland input support | Test GNOME portal backend selection without X11 tools. Unsupported compositor must retain typed local queries. |
| [#10](https://github.com/saadkamal/opensky/issues/10) | closed | Custom model endpoint | Test explicit endpoint binding, model list, bad TLS and redirects. Never forward a key across origins. Keep ordinary controls account-free. |
| [#8](https://github.com/saadkamal/opensky/issues/8) | closed | Global activation shortcut | Handle shortcut collision and revoked permission. A visible command bar must remain accessible by mouse. |
| [#4](https://github.com/saadkamal/opensky/issues/4) | closed | Small pointer drift pauses actions | Validate small jitter separately from actual takeover, multiple scaling factors and Stop. Avoid broad movement exemptions. |
| [#2](https://github.com/saadkamal/opensky/issues/2) | closed | Mic permission blocked | Originally macOS. Deny, grant, change device and retry. Show local guidance and retain typed mode. |
| [#189](https://github.com/saadkamal/opensky/issues/189) | closed | Cannot finish initial setup | Windows onboarding report. Test packaged app in a fresh Fedora account with no developer tools. Time the first verified command without coaching. |
| [#163](https://github.com/saadkamal/opensky/issues/163) | open | Custom URL and key request | Verify session-only credentials if secure storage unavailable, delete key, change endpoint and re-open settings. No default paid model. |
| [#154](https://github.com/saadkamal/opensky/issues/154) | open | Sluggish Windows experience | Record local and provider time separately. Print real warm and cold latency per action on Fedora. Include failures. |
| [#141](https://github.com/saadkamal/opensky/issues/141) | open | General automation does nothing | Windows installer example. Never claim completion without evidence. Show unavailable tasks clearly and suggest a known working starter action. |

## Scope

| Source | Upstream | Concern | Proposed check or decision |
|---|---|---|---|
| [#85](https://github.com/saadkamal/opensky/issues/85) | open | niri and Sway controls | Upstream reports limited support shipped. Check capability detection and unsupported paths. No generic Wayland claim. |
| [#186](https://github.com/saadkamal/opensky/issues/186) | open | Continuous streaming proposal | Keep frequent capture opt-in. No frame read for battery or media controls. Measure demand before adding streaming. |
| [#183](https://github.com/saadkamal/opensky/issues/183) | open | KDE portal support | Do not detect Plasma as GNOME. No Plasma support claim without separate tests of grants, keyboard layout and second session. |
| [#182](https://github.com/saadkamal/opensky/issues/182) | open | External control via MCP | No new control server or delegated desktop access in the alpha. |
| [#169](https://github.com/saadkamal/opensky/issues/169) | open | Claude connection | Do not depend on subscription login. Show only providers supported by the build. |
| [#153](https://github.com/saadkamal/opensky/issues/153) | open | Alternative shells | Sparse issue. Avoid inferring exact failure. Show session capabilities and retain non-desktop mode. |
| [#144](https://github.com/saadkamal/opensky/issues/144) | open | Contribution roadmap | Maintain a public tested-environment table and reproducible issue template once released. |
| [#131](https://github.com/saadkamal/opensky/issues/131) | open | Chinese localization | Separate UI language, speech recognition and supported actions. Test fallback labels and untranslated controls. |
| [#110](https://github.com/saadkamal/opensky/issues/110) | open | Windows component blocked | No Windows change. Check packaged helper integrity and permissions on clean Fedora without weakening OS protections. |
| [#157](https://github.com/saadkamal/opensky/issues/157) | open | Windows launch blocked | No Windows change. Verify signed package trust and disclose alpha limitations. Never instruct users to disable OS protection. |
| [#105](https://github.com/saadkamal/opensky/issues/105) | closed | Animation and speed request | Display immediate acknowledgement while real work proceeds. Test reduced motion. Never show success before readback. |
| [#45](https://github.com/saadkamal/opensky/issues/45) | open | General agent runtime proposal | Defer runtime expansion. Preserve per-step permission and cancellation boundaries. |
| [#39](https://github.com/saadkamal/opensky/issues/39) | open | Community discussion | Provide one clear feedback link and privacy-safe bug template. No runtime work. |
