// Feed a fixed synthetic clip in real time through the same session as Electron.
// The UPower service is simulated. No desktop action is possible.
const { execFileSync } = require("node:child_process");
const { resolve } = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const { createEngine } = require("../app/linux-native");
const { createSession } = require("../app/tuxchirp/session");
const { SpeechWorker } = require("../app/tuxchirp/speech-worker");
const { isLoud } = require("../app/speech");
async function run() {
  const worker = new SpeechWorker(
    resolve("dist/speech/tuxchirp-speech"),
    resolve(process.argv[2]),
    process.argv[4] || "balanced",
  );
  const voice = process.argv[3] || "slt";
  if (!["slt", "rms"].includes(voice)) throw Error("Unknown synthetic voice");
  const clip = execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "flite=text=battery status:voice=" + voice,
    "-ar",
    "16000",
    "-f",
    "s16le",
    "pipe:1",
  ]);
  const timings = [];
  try {
    for (let round = 0; round <= 10; round++) {
      const finish = Promise.withResolvers();
      let last, dispatch;
      const commands = createSession({
        worker,
        approve: async () => false,
        engine: createEngine({
          driver: async (tool) => {
            if (tool !== "upower") throw Error("Unexpected request");
            dispatch = performance.now();
            return "battery\npresent: yes\npercentage: 64%\nstate: charging";
          },
        }),
        notify: (state, message) => {
          if (state === "Completed" && message.includes("64%"))
            finish.resolve(performance.now());
          else if (["Cancelled", "Failed"].includes(state))
            finish.resolve(null);
        },
      });
      const mic = commands.mic("en");
      mic.ready();
      const padded = Buffer.concat([clip, Buffer.alloc(20 * 640)]);
      for (let i = 0; i + 640 <= padded.length; i += 640) {
        const block = padded.subarray(i, i + 640);
        if (isLoud(block)) last = performance.now();
        mic.push(Uint8Array.from(block).buffer);
        await wait(20);
      }
      const end = await finish.promise;
      if (!end) {
        console.log({ round, miss: true });
        continue;
      }
      const total = end - last;
      console.log({ round, dispatch: dispatch - last, total });
      if (round) timings.push(total);
    }
    timings.sort((a, b) => a - b);
    console.log({
      successes: timings.length,
      median: timings[Math.ceil(timings.length * 0.5) - 1],
      p95: timings.at(-1),
    });
  } finally {
    worker.close();
  }
}
run().catch((error) => {
  console.error(error.name);
  console.error("Unexpected or missing result");
  process.exitCode = 1;
});
