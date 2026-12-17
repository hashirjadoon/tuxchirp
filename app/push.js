const { wave, isLoud } = require("./speech");
const { ready, transcribe } = require("./local-services");

async function recognize(pcm, signal, language = "en", request = fetch) {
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
    request,
    signal,
    language,
  );
  signal.throwIfAborted();
  if (!text || text.length > 500 || /[\r\n]/.test(text))
    throw Error("Try a shorter command or check the speech language.");
  return text;
}
module.exports = {
  recognize,
  check: (signal) => ready("whisper", fetch, signal),
};
