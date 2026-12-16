// Feed only test clips to the actual endpoint detector. Never create a real driver.
const { createSession } = require("../app/tuxchirp/session");
const { SpeechWorker } = require("../app/tuxchirp/speech-worker");
const { parse } = require("../app/linux-native");
const { isLoud } = require("../app/speech");
const { isDeepStrictEqual } = require("node:util");
const { setTimeout: wait } = require("node:timers/promises");
const { resolve } = require("node:path");
const { readFileSync } = require("node:fs");

async function main() {
  const [model, profile, language] = process.argv.slice(2);
  const worker = new SpeechWorker(
    resolve("dist/speech/tuxchirp-speech"),
    model,
    profile,
  );
  worker.completePhrase = process.argv[5] === "unified";
  const clips = JSON.parse(readFileSync(0));
  const timings = [],
    correctTimes = [],
    results = {};
  let early = 0,
    noEndpoint = 0,
    cold;
  try {
    for (const [index, [label, encoded]] of [clips[0], ...clips].entries()) {
      const expected = label.startsWith("!") ? null : parse(label);
      if (!expected && !label.startsWith("!")) throw Error("Invalid fixture");
      const audio = Buffer.concat([
        Buffer.from(encoded, "base64"),
        Buffer.alloc(30 * 640),
      ]);
      const done = Promise.withResolvers();
      let got = null,
        released = false,
        last,
        cut = false;
      const commands = createSession({
        worker,
        approve: async (_, intent) => {
          got = intent;
          return false;
        },
        engine: {
          cancel() {},
          async execute(text) {
            got = parse(text);
            return { status: "ok", data: { percent: 70 }, latencyMs: 0 };
          },
        },
        notify(state, message) {
          if (
            state === "Cancelled" &&
            message === "Stopped" &&
            released &&
            !got
          )
            got = { kind: "cancel" };
          if (state === "Release") released = true;
          if (["Cancelled", "Completed", "Failed"].includes(state))
            done.resolve(performance.now());
        },
      });
      const detector = { active: false };
      if (worker.completePhrase)
        require("../app/tuxchirp/phrase").completePhrase(detector);
      const detect = detector.detect ?? isLoud;
      let consecutive = 0;
      const mic = commands.mic(language);
      mic.ready();
      const start = performance.now();
      for (let i = 0; i + 640 <= audio.length; i += 640) {
        const block = audio.subarray(i, i + 640);
        const loud = detect(block);
        consecutive = loud ? consecutive + 1 : 0;
        if (consecutive >= detector.onsetBlocks) detector.active = true;
        if (released) {
          if (loud) cut = true;
          continue;
        }
        if (loud) last = performance.now();
        mic.push(Uint8Array.from(block).buffer);
        await wait(Math.max(0, start + (i / 640 + 1) * 20 - performance.now()));
      }
      const ended = released;
      if (!ended) {
        if (index) noEndpoint++;
        commands.stop();
        got = null;
      }
      const elapsed = Math.round((await done.promise) - (last ?? start));
      if (!index) {
        cold = elapsed;
        continue;
      }
      if (cut) early++;
      const score = isDeepStrictEqual(got, expected)
        ? expected
          ? "correct"
          : "safe"
        : got
          ? expected
            ? "wrong"
            : "falseMatch"
          : "reject";
      results[score] = (results[score] || 0) + 1;
      if (!cut && ended && last) {
        timings.push(elapsed);
        if (score === "correct") correctTimes.push(elapsed);
      }
    }
  } finally {
    worker.close();
  }
  function stats(values) {
    values.sort((a, b) => a - b);
    return [
      values.length,
      ...[0.5, 0.95].map((q) => values[Math.ceil(q * values.length) - 1]),
    ];
  }
  console.log({
    model,
    profile,
    language,
    cold,
    results,
    early,
    noEndpoint,
    all: stats(timings),
    correct: stats(correctTimes),
  });
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
