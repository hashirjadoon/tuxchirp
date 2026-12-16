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
        "No exact command. Try “battery status”.",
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
    let timer,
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
          if (!text.trim()) return fail("No words recognized. Try again.");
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
    speech.useLocalTranscription((wav, early) =>
      worker.recognize(
        Buffer.from(wav.split(",")[1], "base64").subarray(44),
        language,
        AbortSignal.any([early, signal]),
      ),
    );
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
          test ? "Speak to test microphone level" : "Say one command",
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
        if (test) {
          if (isLoud(bytes)) {
            release();
            finish(signal, "Completed", "Microphone detected sound");
          }
        } else speech.push(bytes);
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
