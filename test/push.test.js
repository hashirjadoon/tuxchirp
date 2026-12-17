const test = require("node:test"),
  assert = require("node:assert/strict");
const { recognize } = require("../app/push");
const pcm = new Int16Array(3200).fill(800).buffer;
test("local PCM uses loopback Whisper only and drops late speech", async () => {
  const job = new AbortController();
  const mock = async (url, opts) => {
    assert.equal(new URL(url).hostname, "127.0.0.1");
    assert.equal(opts.redirect, "error");
    assert.equal(opts.body.get("file").size, 6444);
    return { ok: true, json: async () => ({ text: "Open calculator." }) };
  };
  assert.equal(await recognize(pcm, job.signal, "en", mock), "Open calculator");
  const late = recognize(pcm, job.signal, "en", mock);
  job.abort();
  await assert.rejects(late);
});
test("silence, unsupported language and disconnect do not fall back", async () => {
  const signal = new AbortController().signal;
  let calls = 0;
  const down = async () => {
    calls++;
    throw Error("fetch failed");
  };
  await assert.rejects(recognize(new ArrayBuffer(6400), signal, "en", down));
  await assert.rejects(recognize(pcm, signal, "en", down), /disconnected/);
  assert.equal(calls, 1);
});
test("English push uses a bounded context and exact app name whitespace repair", async () => {
  const mock = async (url, options) => {
    assert.equal(options.body.get("audio_ctx"), "384");
    assert.equal(options.body.get("beam_size"), "3");
    assert(!options.body.get("prompt").includes("Open"));
    return Response.json({ text: "OpenCalculator." });
  };
  assert.equal(
    await recognize(pcm, new AbortController().signal, "en", mock),
    "Open Calculator",
  );
});
