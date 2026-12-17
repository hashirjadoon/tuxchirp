const { wave, isLoud } = require("./speech");
const { ready, transcribe } = require("./local-services");

async function recognize(
  pcm,
  signal,
  language = "en",
  request = fetch,
  correcting = false,
) {
  if (
    !(pcm instanceof ArrayBuffer) ||
    pcm.byteLength < 3200 ||
    pcm.byteLength > 480000 ||
    pcm.byteLength % 2 ||
    !isLoud(Buffer.from(pcm))
  )
    throw Error("No clear speech. Hold to talk or type instead.");
  signal.throwIfAborted();
  const text = await transcribe(
    wave(Buffer.from(pcm), 16000),
    (url, options) => {
      // Whisper uses 50 encoder frames per second. Keep at least 2s of padding.
      const frames = Math.ceil(pcm.byteLength / 640);
      if (language === "en" && !correcting)
        options.body.set(
          "prompt",
          "Calculator, Files, Brave, PDF, Calculus, Statistics",
        );
      options.body.set("beam_size", "3");
      options.body.set("temperature_inc", "0");
      options.body.set(
        "audio_ctx",
        String(Math.max(384, Math.ceil((frames + 100) / 64) * 64)),
      );
      return request(url, options);
    },
    signal,
    language,
  );
  signal.throwIfAborted();
  if (!text || text.length > 500 || /[\r\n]/.test(text))
    throw Error("Try a shorter command or check the speech language.");
  return text.replace(/^open(Calculator|Brave|Files)$/i, "Open $1");
}
module.exports = {
  recognize,
  check: (signal) => ready("whisper", fetch, signal),
};
