const { join } = require("node:path");
const { createEngine } = require("../linux-native");
const { SpeechWorker } = require("./speech-worker");
const { createSession } = require("./session");
const { verified, models } = require("./model");

function createLocal({ folder, ask, notify }) {
  const id = "base.en-q5_1";
  const model = join(folder, id + ".bin");
  const worker = new SpeechWorker(
    join(folder, "tuxchirp-speech"),
    model,
    "fast",
  );
  worker.completePhrase = true;
  const session = createSession({
    worker,
    notify,
    engine: createEngine({
      choose: (ids, signal) =>
        ask(
          "Choose one installed application",
          "Only this desktop entry will be requested.",
          ids,
          signal,
        ),
    }),
    approve: async (text, intent, signal) =>
      (await ask(
        "Allow this command once?",
        text + "\n" + Object.values(intent).join(" "),
        ["Allow once"],
        signal,
      )) === "Allow once",
  });
  let current = 0,
    mic;
  function stop() {
    current++;
    mic = null;
    session.stop();
  }
  return {
    stop,
    close() {
      stop();
      worker.close();
    },
    async start(mode) {
      if (!["local", "draft", "preview", "calibrate"].includes(mode))
        throw Error("Unknown microphone mode");
      const token = ++current;
      if (mode !== "calibrate" && !(await verified(model, models.get(id))))
        throw Error("Reinstall TuxChirp to restore English speech.");
      if (token !== current) return null;
      mic = session.mic("en", mode === "local" ? false : mode);
      return { rate: 16000, token };
    },
    audio(token, data) {
      if (token !== current || !mic) return;
      if (data === "ready") mic.ready();
      else mic.push(data);
    },
    command: (text) => session.command(text),
  };
}
module.exports = { createLocal };
