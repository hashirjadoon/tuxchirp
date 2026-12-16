const { completePhrase, normalize } = require("./phrase");
const { Speech, isLoud } = require("../speech");
const { parse } = require("../linux-native");

function readOnly(intent) {
  return (
    intent.kind === "battery" ||
    intent.action === "get" ||
    intent.action === "status" ||
    (intent.kind === "profile" && !intent.profile)
  );
}

function createSession({ engine, worker, notify, approve }) {
  let current;
  function stop() {
    const active = current;
    current = null;
    active?.abort();
    engine.cancel();
    if (active) notify("Cancelled", "Stopped");
  }
  function start() {
    stop();
    current = new AbortController();
    return current.signal;
  }
  async function route(text, signal) {
    if (signal.aborted) return;
    const intent = parse(text);
    if (!intent)
      return finish(
        signal,
        "Failed",
        "No match for “" + text + "”. Try typing the command.",
      );
    if (intent.kind === "cancel") return stop();
    if (!readOnly(intent)) {
      notify("Awaiting approval", text);
      if (!(await approve(text, intent, signal)))
        return finish(signal, "Cancelled", "No command sent");
    }
    if (signal.aborted) return;
    notify("Executing", text);
    const result = await engine.execute(text, signal);
    if (signal.aborted) return;
    if (result.status !== "ok")
      return finish(
        signal,
        result.status === "cancelled" ? "Cancelled" : "Failed",
        result.status + " · Check setup or try again.",
      );
    const data = result.data;
    let answer = data?.requested
      ? "Launch requested · " + data.requested
      : "Request sent";
    if (readOnly(intent))
      answer = Object.entries(data)
        .map(([k, v]) =>
          k === "percent"
            ? v + "%"
            : k === "muted"
              ? v
                ? "muted"
                : "unmuted"
              : v,
        )
        .join(" · ");
    finish(
      signal,
      "Completed",
      answer + " · " + Math.round(result.latencyMs) + " ms local command",
    );
  }
  function finish(signal, state, message) {
    if (signal.aborted) return;
    current = null;
    notify(state, message);
  }
  function command(text) {
    const signal = start();
    return route(text, signal).catch(() =>
      finish(signal, "Failed", "Command unavailable"),
    );
  }
  function mic(language, test = false) {
    const signal = start();
    if (test === false || test === "preview" || test === "draft")
      worker.warm?.(language);
    let blocks = 0,
      noise = 0,
      voice = 0,
      peak = 0,
      lastSpeech,
      timer,
      ready = false,
      limit,
      closed = false;
    function release() {
      clearTimeout(timer);

      clearTimeout(limit);
      closed = true;
      notify("Release", "");
    }
    const fail = (message) => {
      if (!signal.aborted) {
        release();
        speech.reset();
        finish(signal, "Failed", message);
      }
    };
    const speech = new Speech(
      () => notify("Listening", "Speech detected"),
      async (audio, pending) => {
        release();
        notify("Processing", "Transcribing on this device");
        try {
          const text = pending
            ? await pending.result
            : await speech.transcript(audio, signal);
          if (signal.aborted) return;
          if (pending?.timeout) throw pending.timeout;
          if (text === undefined) throw Error("Speech unavailable");
          if (typeof text !== "string" || text.length > 160)
            return fail("Invalid transcript");
          if (!text.trim()) return fail("No words recognized. Try again.");
          if (test === "draft") return finish(signal, "Draft", text);
          if (test === "preview") {
            const intent = parse(text);
            const result = intent
              ? Object.values(intent).join(" ")
              : "No exact command";
            return finish(
              signal,
              "Test only",
              text +
                " · " +
                result +
                " · " +
                Math.round(performance.now() - lastSpeech) +
                " ms after speech",
            );
          }
          await route(text, signal);
        } catch (error) {
          fail(
            error.message === "Speech timed out"
              ? "Speech timed out"
              : "Speech unavailable. Check the model.",
          );
        }
      },
      undefined,
      16000,
    );
    speech.useLocalTranscription((wav, early) => {
      const pcm = Buffer.from(wav.split(",")[1], "base64").subarray(44);
      return worker.recognize(
        worker.completePhrase ? normalize(pcm) : pcm,
        language,
        AbortSignal.any([early, signal]),
      );
    });
    if (worker.completePhrase) {
      // Preserve the lead-in, including quiet negations. Decode a final clip only.
      completePhrase(speech);
    } else if (worker.profile === "fast") {
      // Start decoding after 80 ms, but allow 360 ms for a continuation.
      speech.earlyBlocks = 4;
      speech.pauseBlocks = 18;
    }
    signal.addEventListener(
      "abort",
      () => {
        speech.reset();
        release();
      },
      { once: true },
    );
    function watchdog() {
      clearTimeout(timer);
      timer = setTimeout(
        () => fail("Microphone stalled. Check your device."),
        5000,
      );
    }
    return {
      ready() {
        if (signal.aborted || closed || ready) return;
        ready = true;
        notify(
          "Listening",
          test === "calibrate"
            ? "Stay quiet for one second…"
            : test === true
              ? "Speak to test microphone level"
              : test === "preview"
                ? "Say a command. Nothing will run."
                : "Say one command",
        );
        watchdog();
        limit = setTimeout(
          () => fail("No complete command. Try again."),
          15000,
        );
      },
      push(block) {
        if (signal.aborted || closed || !ready) return;
        if (!(block instanceof ArrayBuffer) || block.byteLength !== 640)
          return fail("Invalid microphone format");
        watchdog();
        const bytes = Buffer.from(block);
        if (++blocks >= 750) return fail("No complete command. Try again.");
        if (test === "calibrate") {
          let power = 0;
          for (let i = 0; i < 640; i += 2) {
            const sample = bytes.readInt16LE(i);
            power += sample ** 2;
            peak = Math.max(peak, Math.abs(sample));
          }
          const rms = Math.sqrt(power / 320);
          if (blocks <= 50) noise += rms / 50;
          else voice = Math.max(voice, rms);
          if (blocks % 5 === 0) notify("Level", Math.round(rms));
          if (blocks === 50)
            notify("Listening", "Speak normally for three seconds…");
          if (blocks === 200) {
            release();
            const advice =
              peak >= 32760
                ? "Clipping · lower input gain"
                : noise >= 380
                  ? "High background noise · try a quieter location"
                  : voice < Math.max(760, noise * 3)
                    ? "Low speech level · move closer"
                    : "Good speech level";
            finish(
              signal,
              "Calibration",
              advice +
                " · room " +
                Math.round(noise) +
                " · speech " +
                Math.round(voice) +
                " RMS",
            );
          }
          return;
        }
        if (!speech.detect && isLoud(bytes)) lastSpeech = performance.now();
        if (test === true) {
          if (isLoud(bytes)) {
            release();
            finish(signal, "Completed", "Microphone detected sound");
          }
        } else {
          speech.push(bytes);
          if (speech.detect && speech.active && !speech.quiet)
            lastSpeech = performance.now();
        }
      },
      fail: () => {
        if (!closed)
          fail("Microphone unavailable. Check permissions or type instead.");
      },
    };
  }
  return { command, stop, mic };
}
module.exports = { createSession, readOnly };
