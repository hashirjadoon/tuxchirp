// Feed generated audio through the same PCM recognizer. No desktop dispatch.
const { execFileSync } = require("node:child_process");
const { recognize } = require("../app/push");
const { local } = require("../app/commands");
const { parse } = require("../app/fixture");
function sample(line) {
  const env = { PATH: "/usr/bin:/bin", LANG: "C.UTF-8" };
  const wav = execFileSync(
    "espeak-ng",
    ["-v", "en-us", "-s", "145", "--stdout", line],
    { env },
  );
  const pcm = execFileSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-i",
      "pipe:0",
      "-ar",
      "16000",
      "-ac",
      "1",
      "-f",
      "s16le",
      "pipe:1",
    ],
    { input: wav, env },
  );
  return pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength);
}
module.exports = async () => {
  const lines = [
    "Open calculator",
    "Scroll down",
    "Copy the latest PDF into Calculus",
    "Actually, Statistics",
  ];
  const samples = lines.map(sample);
  const route = (text) => JSON.stringify(parse(text) || local(text, "en"));
  const times = [],
    hits = lines.map(() => 0);
  let wrong = 0;
  for (let i = -1; i < 32; i++) {
    const index = Math.max(i, 0) % 4;
    const start = performance.now();
    const text = await recognize(
      samples[index],
      AbortSignal.timeout(10000),
      "en",
      fetch,
      index === 3,
    ).catch(() => "");
    const ms = performance.now() - start;
    if (i < 0) {
      console.log("First inference ms", ms);
      continue;
    }
    if (i < 4)
      console.log(
        "Generated sample",
        i,
        route(text) === route(lines[index]) ? "matched" : "unmatched",
        Math.round(ms),
      );
    times.push(ms);
    if (route(text) === route(lines[index])) hits[index]++;
    else if (route(text)) wrong++;
  }
  times.sort((a, b) => a - b);
  console.log(
    "Generated English · matches per 8",
    hits,
    "different intents",
    wrong,
    "median ms",
    (times[15] + times[16]) / 2,
    "p95 ms",
    times[30],
  );
};
