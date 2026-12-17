// Optional, user-started companion. No installers, downloading or host selection.
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const { setTimeout: wait } = require("node:timers/promises");
const { endpoint, ready } = require("../app/local-services");
const base = path.resolve(__dirname, "../../local-voice");
const server =
  process.env.VOICE_SERVER || path.join(base, "build/bin/whisper-server");
const model = process.env.VOICE_MODEL || path.join(base, "ggml-tiny.en.bin");
const url = endpoint("whisper");
async function run() {
  for (const file of [server, model])
    if (
      !path.isAbsolute(file) ||
      !fs.statSync(file, { throwIfNoEntry: false })?.isFile()
    )
      throw Error("Set VOICE_SERVER and VOICE_MODEL to absolute local paths.");
  const child = spawn(
    server,
    [
      "--host",
      "127.0.0.1",
      "--port",
      new URL(url).port || "80",
      "-m",
      model,
      "-t",
      "4",
      "-bs",
      "1",
      "-nf",
      "-ng",
    ],
    {
      env: { PATH: "/usr/bin:/bin", LANG: "C.UTF-8" },
      cwd: fs.mkdtempSync("/tmp/voice-server-"),
      stdio: "ignore",
    },
  );
  const closed = new Promise((resolve) => {
    child.once("exit", resolve);
    child.once("error", () => resolve(1));
  });
  const stop = () => child.kill("SIGTERM");
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  try {
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null || child.signalCode || !child.pid) break;
      await wait(100);
      if (
        !(await ready("whisper").then(
          () => true,
          () => false,
        ))
      )
        continue;
      if (child.exitCode !== null) break;
      console.log("Whisper ready on " + url);
      if (process.argv.includes("--check"))
        return await require("./measure-voice")();
      if (process.argv.includes("--bar")) {
        const bar = spawn(
          process.execPath,
          [path.join(__dirname, "start.js")],
          { cwd: path.resolve(__dirname, ".."), stdio: "inherit" },
        );
        const result = await Promise.race([
          new Promise((resolve) => bar.once("exit", resolve)),
          closed,
        ]);
        if (result !== 0)
          throw Error("Local voice session ended unexpectedly.");
        return;
      }
      await closed;
      return;
    }
    throw Error("Cannot start local Whisper. Check model, binary and port.");
  } finally {
    stop();
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
