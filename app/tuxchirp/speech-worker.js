const { languages, profiles } = require("./model");
const { spawn } = require("node:child_process");
class SpeechWorker {
  constructor(binary, model, profile = "balanced") {
    this.profile = profile;
    this.binary = binary;
    this.model = model;
  }
  close(reason = "Cancelled") {
    clearTimeout(this.idle);
    const child = this.child;
    this.child = null;
    child?.kill("SIGKILL");
    this.pending?.reject(
      Error(
        reason,
        reason === "Speech timed out"
          ? { cause: new DOMException(reason, "TimeoutError") }
          : undefined,
      ),
    );
  }
  // Load weights while the microphone opens. No audio or request is sent here.
  warm(language) {
    if (
      this.pending ||
      !languages.includes(language) ||
      !profiles.includes(this.profile)
    )
      return;
    clearTimeout(this.idle);
    if (language !== this.language) this.close();
    if (!this.child) {
      this.language = language;
      const child = (this.child = spawn(
        this.binary,
        [this.model, language, this.profile],
        {
          stdio: ["pipe", "pipe", "ignore"],
          env: { LC_ALL: "C" },
        },
      ));
      const fail = () => {
        if (this.child === child) this.close("Speech worker unavailable");
      };
      child.on("error", fail);
      child.on("exit", fail);
      child.stdin.on("error", fail);
      child.stdout.on("error", fail);
      child.stdout.on("data", (chunk) => {
        if (child !== this.child) return;
        const current = this.pending;
        if (!current || current.bytes.length + chunk.length > 4100)
          return fail();
        const bytes = (current.bytes = Buffer.concat([current.bytes, chunk]));
        if (bytes.length < 4) return;
        const size = bytes.readUInt32LE();
        if (size > 4096 || bytes.length > size + 4) return fail();
        if (bytes.length === size + 4)
          current.resolve(bytes.subarray(4).toString().trim());
      });
    }
    this.idle = setTimeout(() => this.close(), 120000).unref();
  }
  async recognize(pcm, language, signal) {
    signal.throwIfAborted();
    if (
      this.pending ||
      !Buffer.isBuffer(pcm) ||
      !pcm.length ||
      pcm.length % 2 ||
      pcm.length > 960000 ||
      !languages.includes(language) ||
      !profiles.includes(this.profile)
    )
      throw Error("Invalid audio");
    this.warm(language);
    clearTimeout(this.idle);
    const request = (this.pending = {
      ...Promise.withResolvers(),
      bytes: Buffer.alloc(0),
    });
    const cancel = () => this.close();
    signal.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(() => this.close("Speech timed out"), 15000);
    try {
      const header = Buffer.alloc(4);
      header.writeUInt32LE(pcm.length);
      this.child.stdin.write(Buffer.concat([header, pcm]));
      return await request.promise;
    } finally {
      signal.removeEventListener("abort", cancel);
      clearTimeout(timer);
      this.pending = null;
      if (this.child)
        this.idle = setTimeout(() => this.close(), 120000).unref();
    }
  }
}
module.exports = { SpeechWorker };
