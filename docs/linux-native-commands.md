# TuxChirp Linux commands

The [engine](../app/linux-native/index.js) and [parser](../app/linux-native/parse.js) are standalone CommonJS modules. The dedicated Linux bar routes complete commands locally and asks for confirmation before changes. See [integration](../INTEGRATION.md). The command engine itself needs no model or network. Optional speech and text questions are separate.

## Connect the alpha

Use Node 24 in the trusted main process. Create one engine per desktop session. Route final typed commands or final local transcripts through it after the alpha's consent checks. Keep the existing global Stop handler first and call stopNative from that handler and on session teardown. Keep IPC narrow and supply only text from the renderer. Never accept a driver, parsed intent or program name over IPC.

```js
// From a module directly inside app/
const { createEngine, parse } = require("./linux-native");
const native = createEngine();

async function handleLocal(text, signal) {
  if (process.platform !== "linux" || !parse(text)) return null;
  return native.execute(text, signal);
}

function stopNative() {
  return native.cancel();
}
```

Pass an optional AbortSignal from the current session. Consume every recognized command locally, including failures. For a null result, ask for clarification or continue with other local handlers. Avoid sending rejected text to a provider automatically. The engine accepts one active request. A second request returns `busy` immediately. Bare `stop`, `cancel`, `cancel karo` and `ruk jao` interrupt the current request and return `ok` with `data.interrupted`. Use `stop music` for playback. Cancellation signals the running helper and blocks later steps. It cannot undo an effect already delivered to a service or close a launched app.

## Supported commands

Install the helpers you need through your distribution. The driver uses absolute paths under `/usr/bin`, separate argument arrays, a limited desktop environment and a four-second deadline per command. It never requests elevated privileges. Use the logged-in user's session with its normal D-Bus and device permissions.

| Helper and scope                                                      | English                                                                  | Roman Urdu                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------- |
| WirePlumber `wpctl` on the default PipeWire sink                      | set volume to 40 percent, mute, volume up                                | awaaz barhao, awaz kam karo                 |
| `wpctl` on the default PipeWire source                                | mute mic, unmute microphone, mic level                                   | mic band karo, mic 60 pe set karo           |
| `playerctl` over MPRIS                                                | play, pause, toggle playback, next track, previous song, playback status | gaana chalao, music roko, agla gana         |
| `upower` composite display battery                                    | battery status, is my laptop charging                                    | battery kitni hai                           |
| `brightnessctl` with backlight write access and minimum-value support | increase brightness by 10, screen brightness                             | roshni kam karo                             |
| `powerprofilesctl` with a compatible daemon                           | power profile, switch to performance mode                                | power saver mode lagao, balanced mode lagao |
| `gio launch` with installed desktop entries                           | open browser, launch calculator                                          | firefox kholo, files kholo                  |

The parser matches whole phrases up to 160 characters with optional polite prefixes and terminal punctuation. Use integer digits or supported English number words such as “volume forty percent kar do”. Audio accepts 0–100 and brightness accepts 1–100. Relative steps default to 5 percentage points. Audio writes cap at 100%. Brightness uses the default backlight and a minimum of one hardware unit. External DDC monitors are outside scope.

Media actions require a single player at discovery and target its reported name. Player availability can change before dispatch. Only power-saver, balanced and performance are recognized. Hardware may expose fewer modes. App aliases resolve installed Brave, Firefox, VS Code and GNOME desktop entries. Browser uses the desktop ID returned by xdg-settings. Multiple matches require explicit choice. Review installed desktop entries before enabling launch. Extend the parser and fixed ID table together for other desktops. Launch accepts no arguments or URLs. Apps can use their own network connections and settings once started.

## Results and verification

`execute(text, signal)` resolves to `{ status, intent, data, latencyMs }`. Monotonic elapsed time covers parsing through helper completion or error, excluding transcription and subsequent app startup. Successful writes return `ok`. Launch returns the requested desktop ID without claiming that a window opened. Queries return percent with muted for audio, percent with state for battery, percent for brightness, state for playback or profile for power mode.

Handle `unrecognized`, `invalid` (bad signal), `unsupported`, `busy`, `cancelled`, `timeout`, `ambiguous`, `unavailable`, `invalid-output` and `failed` locally. Missing executables and absent batteries can produce `unavailable`. Nonzero tool exits, including some missing devices and permission errors, produce `failed`. Raw diagnostics are omitted. No command retries automatically.

Run `node --test test/linux-native.test.js` for [mocked service tests](../test/linux-native.test.js) and `npm run check` for formatting and the complete suite. Tests inject a trusted driver that receives the tool, argument array and AbortSignal. A replacement driver must honor cancellation. For an opt-in local hardware check, query levels first, try a small change, verify it in desktop settings and restore the original value. Verify Stop separately while a request is pending.
