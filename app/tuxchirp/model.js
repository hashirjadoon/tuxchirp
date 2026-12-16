const fs = require("node:fs");
const { createHash, randomUUID } = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { Transform } = require("node:stream");

const model = Object.freeze({
  url: "https://github.com/trustedlake/speech-assets/releases/download/speech-b5454/ggml-base-q5_1.bin",
  size: 59707625,
  sha256: "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898",
});
async function download(signal, request = fetch) {
  let url = new URL(model.url);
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
      ![
        "https://github.com",
        "https://release-assets.githubusercontent.com",
        "https://objects.githubusercontent.com",
      ].includes(url.origin) ||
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
module.exports = { model, download, verified, install };
