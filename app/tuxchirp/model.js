const fs = require("node:fs");
const { createHash, randomUUID } = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { Transform } = require("node:stream");

const model = Object.freeze({
  url: "https://github.com/trustedlake/speech-assets/releases/download/speech-b5454/ggml-base-q5_1.bin",
  size: 59707625,
  sha256: "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898",
});

const models = new Map([["base-q5_1", model]]);
for (const [id, info] of Object.entries({
  "tiny-q5_1": {
    size: 32152673,
    sha256: "818710568da3ca15689e31a743197b520007872ff9576237bda97bd1b469c3d7",
  },
  "base.en-q5_1": {
    size: 59721011,
    sha256: "4baf70dd0d7c4247ba2b81fafd9c01005ac77c2f9ef064e00dcf195d0e2fdd2f",
  },
  "tiny.en-q5_1": {
    size: 32166155,
    sha256: "c77c5766f1cef09b6b7d47f21b546cbddd4157886b3b5d6d4f709e91e66c7c2b",
  },
  tiny: {
    size: 77691713,
    sha256: "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
  },
  base: {
    size: 147951465,
    sha256: "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
  },
  "tiny.en": {
    size: 77704715,
    sha256: "921e4cf8686fdd993dcd081a5da5b6c365bfde1162e72b08d75ac75289920b1f",
  },
})) {
  models.set(
    id,
    Object.freeze({
      ...info,
      url:
        "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-" +
        id +
        ".bin",
    }),
  );
}
const languages = ["en", "es", "de", "pt", "fr", "zh", "ur", "hi", "auto"];
const profiles = ["fast", "balanced", "eco"];
function preferences(data) {
  if (
    !data ||
    !models.has(data.model) ||
    !languages.includes(data.language) ||
    !profiles.includes(data.profile) ||
    (data.model.includes(".en") && data.language !== "en")
  )
    return null;
  return { model: data.model, language: data.language, profile: data.profile };
}
async function download(signal, request = fetch, modelSpec = model) {
  let url = new URL(modelSpec.url);
  for (let hop = 0; hop < 4; hop++) {
    const response = await request(url, {
      redirect: "manual",
      credentials: "omit",
      signal,
    });
    if (response.status === 200) return response.body;
    await response.body?.cancel();
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    url = new URL(response.headers.get("location"), url);
    if (
      !(
        modelSpec !== model
          ? [
              "https://huggingface.co",
              "https://cas-bridge.xethub.hf.co",
              "https://us.aws.cdn.hf.co",
            ]
          : [
              "https://github.com",
              "https://release-assets.githubusercontent.com",
              "https://objects.githubusercontent.com",
            ]
      ).includes(url.origin) ||
      url.username ||
      url.password
    )
      break;
  }
  throw Error("Download failed");
}
async function verified(path, spec = model) {
  try {
    if ((await fs.promises.lstat(path)).size !== spec.size) return false;
    const hash = createHash("sha256");
    for await (const chunk of fs.createReadStream(path)) hash.update(chunk);
    return hash.digest("hex") === spec.sha256;
  } catch {
    return false;
  }
}

async function install(path, source, signal, progress, spec = model) {
  const temp = path + "." + randomUUID() + ".part";
  const hash = createHash("sha256");
  let size = 0,
    last = -1;
  const inspect = new Transform({
    transform(chunk, encoding, done) {
      size += chunk.length;
      if (size > spec.size) return done(Error("Unexpected model size"));
      hash.update(chunk);
      const percent = Math.floor((size * 100) / spec.size);
      if (last !== percent) progress((last = percent));
      done(null, chunk);
    },
  });
  try {
    await pipeline(
      source,
      inspect,
      fs.createWriteStream(temp, { flags: "wx", mode: 0o600 }),
      { signal },
    );
    if (size !== spec.size || hash.digest("hex") !== spec.sha256)
      throw Error("Invalid model");
    signal.throwIfAborted();
    await fs.promises.rename(temp, path);
  } finally {
    await fs.promises.rm(temp, { force: true });
  }
}
module.exports = {
  model,
  models,
  languages,
  profiles,
  preferences,
  download,
  verified,
  install,
};
