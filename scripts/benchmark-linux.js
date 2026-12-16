// Synthetic speech only. Never dispatch a parsed action.
const { execFileSync } = require("node:child_process");
const { isDeepStrictEqual } = require("node:util");
const { SpeechWorker } = require("../app/tuxchirp/speech-worker");
const { parse } = require("../app/linux-native");
const { isLoud } = require("../app/speech");
const { resolve } = require("node:path");
async function main() {
  const model = resolve(process.argv[2]);
  const worker = new SpeechWorker(
    resolve("dist/speech/tuxchirp-speech"),
    model,
  );
  const samples = [];
  for (const voice of ["slt", "rms"]) {
    for (const phrase of [
      "battery status",
      "volume up",
      "open calculator",
      "mute microphone",
      "unmute microphone",
      "set volume to forty percent",
      "music band karo",
      "do not mute",
      "what a nice day",
      "never open calculator",
    ]) {
      const raw = execFileSync("ffmpeg", [
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "flite=text=" + phrase + ":voice=" + voice,
        "-ar",
        "16000",
        "-f",
        "s16le",
        "pipe:1",
      ]);
      let end = 0;
      for (let i = 0; i + 640 <= raw.length; i += 640)
        if (isLoud(raw.subarray(i, i + 640))) end = i + 640;
      samples.push({
        phrase,
        voice,
        pcm: Buffer.concat([raw.subarray(0, end), Buffer.alloc(640 * 6)]),
      });
    }
  }
  try {
    for (const language of ["en", "auto"]) {
      const timings = [];
      let errors = 0,
        misses = 0,
        wrong = 0,
        negative = 0;
      for (const sample of [samples[0], ...samples]) {
        const start = performance.now();
        let actual;
        try {
          actual = parse(
            await worker.recognize(
              sample.pcm,
              language,
              new AbortController().signal,
            ),
          );
        } catch {
          errors++;
          actual = null;
        }
        const elapsed = performance.now() - start;
        const expected = parse(sample.phrase);
        if (timings.length) {
          if (!expected) negative++;
          if (!isDeepStrictEqual(actual, expected)) {
            if (actual) wrong++;
            else misses++;
          }
        }
        timings.push(elapsed);
      }
      const cold = timings.shift();
      timings.sort((a, b) => a - b);
      console.log({
        language,
        cold,
        n: timings.length,
        negative,
        errors,
        misses,
        wrong,
        median: timings[9],
        p95: timings[18],
        max: timings[19],
      });
    }
  } finally {
    worker.close();
  }
}
main().catch(() => {
  console.error("Speech benchmark failed");
  process.exitCode = 1;
});
