// Offline fixtures only. No desktop driver, provider or microphone.
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const { SpeechWorker } = require("../app/tuxchirp/speech-worker");
const { parse } = require("../app/linux-native");
const [mode, path, profile = "fast"] = process.argv.slice(2);
if (!["upstream", "full", "endpoint", "unified"].includes(mode))
  throw Error("Unknown comparison");
const upstream = mode === "upstream";
const { Speech } = upstream
  ? require(resolve(path, "speech.js"))
  : require("../app/speech");
const worker = upstream
  ? null
  : new SpeechWorker(resolve("dist/speech/tuxchirp-speech"), path, profile);
function endpoint(bytes) {
  let selected;
  const speech = new Speech(
    () => {},
    (wav, pending) => {
      selected = pending?.clip ?? wav;
    },
    undefined,
    16000,
  );
  speech.useLocalTranscription(async (wav) => wav);
  if (mode === "unified") {
    require("../app/tuxchirp/phrase").completePhrase(speech);
  } else if (!upstream) {
    speech.pauseBlocks = 18;
    speech.earlyBlocks = 4;
  }
  const pcm = Buffer.concat([bytes, Buffer.alloc(640 * 30)]);
  for (let i = 0; !selected && i + 640 <= pcm.length; i += 640) {
    speech.push(pcm.subarray(i, i + 640));
    if (speech.pending && !speech.pending.clip)
      speech.pending.clip = require("../app/speech").wave(
        Buffer.concat(speech.parts),
        16000,
      );
  }
  return selected && Buffer.from(selected.split(",")[1], "base64").subarray(44);
}
async function main() {
  const rows = JSON.parse(readFileSync(0));
  const counts = {},
    times = [];
  for (const [label, data] of rows) {
    const full = Buffer.from(data, "base64");
    let pcm = mode === "full" ? full : endpoint(full);
    if (mode === "unified" && pcm)
      pcm = require("../app/tuxchirp/phrase").normalize(pcm);
    const expected = label.startsWith("!") ? null : parse(label);
    if (!expected && !label.startsWith("!")) throw Error("Invalid fixture");
    const start = performance.now();
    const signal = new AbortController().signal;
    const text = !pcm
      ? ""
      : upstream
        ? await require(resolve(path, "local-services.js")).transcribe(
            require(resolve(path, "speech.js")).wave(pcm, 16000),
            fetch,
            signal,
            "en",
            (s) => s,
          )
        : await worker.recognize(pcm, "en", signal);
    if (pcm) times.push(Math.round(performance.now() - start));
    const got = parse(text);
    const result = isDeepStrictEqual(expected, got)
      ? expected
        ? "correct"
        : "safe"
      : got
        ? expected
          ? "wrong"
          : "falseMatch"
        : "reject";
    if (result === "wrong" || result === "falseMatch")
      console.log("Unexpected intent", { expected, got });
    counts[result] = (counts[result] || 0) + 1;
    if (!pcm) counts.missing = (counts.missing || 0) + 1;
  }
  times.sort((a, b) => a - b);
  console.log(
    mode,
    path,
    upstream ? "whisper-server" : profile,
    counts,
    [0.5, 0.95].map((q) => times[Math.ceil(times.length * q) - 1]),
  );
}
main().finally(() => worker?.close());
