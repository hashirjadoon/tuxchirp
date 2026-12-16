const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { Readable } = require("node:stream");
const { createHash } = require("node:crypto");
const { setImmediate: tick } = require("node:timers/promises");
const { createSession } = require("../app/tuxchirp/session");
const { install, verified, download } = require("../app/tuxchirp/model");
const { SpeechWorker } = require("../app/tuxchirp/speech-worker");

test("installer verifies bytes, rejects corruption and preserves the previous file", async (t) => {
  const dir = await fs.mkdtemp(join(tmpdir(), "tux-model-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = join(dir, "model");
  const spec = {
    size: 4,
    sha256: createHash("sha256").update("good").digest("hex"),
  };
  const progress = [];
  const write = (bytes, signal = new AbortController().signal) =>
    install(
      file,
      Readable.from([Buffer.from(bytes)]),
      signal,
      (p) => progress.push(p),
      spec,
    );
  await write("good");
  assert.equal(await verified(file, spec), true);
  assert.equal((await fs.stat(file)).mode & 0o777, 0o600);
  assert.deepEqual(progress, [100]);
  for (const corrupt of ["evil", "goo", "goodbye"])
    await assert.rejects(write(corrupt));
  await assert.rejects(write("good", AbortSignal.abort()));
  assert.deepEqual(await fs.readdir(dir), ["model"]);
  assert.equal(await fs.readFile(file, "utf8"), "good");
});
test("model fetch rejects off-site redirects, HTTP, credential-bearing URLs and loops", async () => {
  for (const location of [
    "https://github.com.bad.test/file",
    "http://github.com/file",
    "https://user@github.com/file",
    "/loop",
  ]) {
    let calls = 0;
    await assert.rejects(
      download(new AbortController().signal, async (url, options) => {
        calls++;
        assert.equal(options.credentials, "omit");
        assert.equal(options.redirect, "manual");
        return new Response("", { status: 302, headers: { location } });
      }),
    );
    assert.equal(calls, location === "/loop" ? 4 : 1);
  }
});
function fixture(
  recognize = async () => "battery status",
  approve = async () => false,
) {
  const events = [],
    calls = [];
  const session = createSession({
    worker: { recognize },
    notify: (...args) => events.push(args),
    approve,
    engine: {
      cancel() {},
      async execute(text) {
        calls.push(text);
        return { status: "ok", data: { percent: 61 }, latencyMs: 4 };
      },
    },
  });
  return { events, calls, ...session };
}
function send(mic, loud, count) {
  for (let i = 0; i < count; i++)
    mic.push(new Int16Array(320).fill(loud ? 1500 : 0).buffer);
}

test("early speech has no side effects until confirmed silence", async () => {
  const e = fixture();
  const mic = e.mic("en");
  mic.ready();
  send(mic, true, 10);
  send(mic, false, 6);
  await tick();
  assert.deepEqual(e.calls, []);
  send(mic, false, 7);
  await tick();
  assert.deepEqual(e.calls, ["battery status"]);
  assert.equal(e.events.at(-1)[0], "Completed");
  assert.match(e.events.at(-1)[1], /61%/);
});
test("resuming speech discards a tentative action and unknown text stays local", async () => {
  let count = 0;
  const e = fixture(
    async () => (++count === 1 ? "mute" : "do not mute"),
    async () => true,
  );
  const mic = e.mic("hi");
  mic.ready();
  send(mic, true, 10);
  send(mic, false, 6);
  send(mic, true, 8);
  send(mic, false, 13);
  await tick();
  assert.equal(count, 2);
  assert.deepEqual(e.calls, []);
  assert.equal(e.events.at(-1)[0], "Failed");
});
test("Stop during transcription or approval invalidates even late success", async () => {
  for (const reviewing of [true, false]) {
    const deferred = Promise.withResolvers();
    const e = fixture(
      async () => (reviewing ? "mute mic" : deferred.promise),
      () => deferred.promise,
    );
    const mic = e.mic("ur");
    mic.ready();
    send(mic, true, 10);
    send(mic, false, 13);
    await tick();
    e.stop();
    deferred.resolve(reviewing ? true : "battery");
    await tick();
    assert.deepEqual(e.calls, []);
    assert.equal(e.events.at(-1)[0], "Cancelled");
    await e.command("battery");
    assert.deepEqual(e.calls, ["battery"]);
  }
});
test("missing PCM, silence, failed device and test mic release capture", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const mode of ["stall", "silence", "failed", "test"]) {
    const e = fixture();
    const mic = e.mic("auto", mode === "test");
    mic.ready();
    if (mode === "failed") mic.fail();
    if (mode === "test") send(mic, true, 1);
    if (mode === "stall") t.mock.timers.tick(5000);
    if (mode === "silence")
      for (let i = 0; i < 16; i++) {
        send(mic, false, 1);
        t.mock.timers.tick(1000);
      }
    assert.equal(e.events.at(-2)[0], "Release");
    assert.equal(e.events.at(-1)[0], mode === "test" ? "Completed" : "Failed");
    assert.deepEqual(e.calls, []);
  }
});
test("worker rejects untrusted language and invalid PCM before spawning", async () => {
  const worker = new SpeechWorker("/missing", "/missing");
  for (const [bytes, language] of [
    [Buffer.alloc(0), "en"],
    [Buffer.alloc(1), "hi"],
    [Buffer.alloc(960002), "ur"],
    [Buffer.alloc(2), "--help"],
  ]) {
    await assert.rejects(
      worker.recognize(bytes, language, new AbortController().signal),
      /Invalid audio/,
    );
  }
  assert.equal(worker.child, undefined);
  await assert.rejects(
    worker.recognize(Buffer.alloc(640), "en", new AbortController().signal),
    /unavailable/,
  );
});

test("optional questions require separate consent, isolate credentials and never interpret reply text", async () => {
  const { ask } = require("../app/tuxchirp/questions");
  const signal = new AbortController().signal;
  const data = {
    provider: "openai",
    key: "sk-synthetic-canary",
    model: "test",
    text: "hello",
  };
  const calls = [];
  const request = async (url, options) => {
    calls.push([url, options]);
    return Response.json({ choices: [{ message: { content: "open brave" } }] });
  };
  assert.equal(await ask(data, signal, async () => false, request), null);
  for (const provider of ["ollama", "https://bad.test"])
    await assert.rejects(
      ask({ ...data, provider }, signal, async () => true, request),
    );
  assert.equal(calls.length, 0);
  assert.equal(
    await ask(data, signal, async () => true, request),
    "open brave",
  );
  assert.equal(calls[0][0], "https://api.openai.com/v1/chat/completions");
  assert.equal(calls[0][1].redirect, "error");
  assert.equal(calls[0][1].headers.Authorization, "Bearer " + data.key);
  assert.ok(!calls[0][1].body.includes(data.key));
  await ask(
    { ...data, key: "", provider: "ollama" },
    signal,
    async () => true,
    request,
  );
  assert.equal(calls[1][1].headers.Authorization, undefined);
  await assert.rejects(
    ask(
      data,
      signal,
      async () => true,
      async () =>
        Response.json({ choices: [{ message: { content: data.key } }] }),
    ),
  );
});

test("hosted errors, redirect responses and oversized answers cause no fallback", async () => {
  const { ask } = require("../app/tuxchirp/questions");
  const data = {
    provider: "openai",
    key: "sk-synthetic-canary",
    model: "test",
    text: "hello",
  };
  for (const response of [
    new Response("error", { status: 401 }),
    new Response("", {
      status: 307,
      headers: { location: "https://elsewhere.invalid" },
    }),
    new Response("x".repeat(65537)),
  ]) {
    let calls = 0;
    await assert.rejects(
      ask(
        data,
        new AbortController().signal,
        async () => true,
        async () => {
          calls++;
          return response;
        },
      ),
    );
    assert.equal(calls, 1);
  }
  const ctrl = new AbortController();
  let called = false;
  await assert.rejects(
    ask(
      data,
      ctrl.signal,
      async () => {
        ctrl.abort();
        return true;
      },
      async () => {
        called = true;
      },
    ),
  );
  assert.equal(called, false);
});

test("preferences permit only compatible local models and discard other fields", () => {
  const { preferences, models, languages } = require("../app/tuxchirp/model");
  const preset = { language: "en", model: "tiny.en-q5_1", profile: "fast" };
  assert.deepEqual(preferences({ ...preset, key: "discard" }), preset);
  for (const invalid of [
    { language: "auto" },
    { language: "es" },
    { model: "../bad" },
    { profile: "--threads" },
    { language: "__proto__" },
  ])
    assert.equal(preferences({ ...preset, ...invalid }), null);
  for (const language of languages)
    for (const model of models.keys()) {
      if (language !== "en" && model.includes(".en")) continue;
      assert.ok(preferences({ ...preset, model, language }));
    }
});

test("recognition preview cannot approve or execute any command", async () => {
  for (const phrase of [
    "Ouvre Firefox",
    "battery status",
    "no abras firefox",
    "cancel",
  ]) {
    let reviews = 0;
    const e = fixture(
      async () => phrase,
      async () => {
        reviews++;
        return true;
      },
    );
    const mic = e.mic("fr", "preview");
    mic.ready();
    send(mic, true, 10);
    send(mic, false, 13);
    await tick();
    assert.equal(e.events.at(-1)[0], "Test only");
    assert.ok(e.events.at(-1)[1].includes(phrase));
    assert.equal(reviews, 0);
    assert.deepEqual(e.calls, []);
  }
});

test("calibration measures ambient noise and speech without transcription", () => {
  let decoded = 0;
  const e = fixture(async () => {
    decoded++;
    return "mute";
  });
  const mic = e.mic("en", "calibrate");
  mic.ready();
  send(mic, false, 50);
  send(mic, true, 150);
  assert.deepEqual(e.events.at(-1), [
    "Calibration",
    "Good speech level · room 0 · speech 1500 RMS",
  ]);
  assert.equal(e.events.filter(([s]) => s === "Level").length, 40);
  assert.equal(decoded, 0);
  assert.deepEqual(e.calls, []);
});

test("fast worker never routes provisional or truncated speech", async () => {
  const commands = [];
  let decoded = 0;
  const e = createSession({
    worker: {
      profile: "fast",
      async recognize() {
        return ++decoded === 1 ? "open files" : "do not open files";
      },
    },
    approve: async () => {
      commands.push("review");
      return true;
    },
    engine: {
      cancel() {},
      execute() {
        commands.push("run");
      },
    },
    notify() {},
  });
  let mic = e.mic("en");
  mic.ready();
  send(mic, true, 12);
  send(mic, false, 17);
  await tick();
  assert.equal(decoded, 1);
  send(mic, true, 6);
  send(mic, false, 18);
  await tick();
  assert.equal(decoded, 2);
  mic = e.mic("en");
  mic.ready();
  send(mic, true, 751);
  send(mic, false, 20);
  await tick();
  assert.equal(decoded, 2);
  assert.deepEqual(commands, []);
});

test("Hugging Face downloads allow the model CDN only and reject cross-provider redirects", async () => {
  const { models } = require("../app/tuxchirp/model");
  const spec = models.get("tiny.en-q5_1");
  const signal = new AbortController().signal;
  for (const target of [
    "https://github.com/example",
    "https://us.aws.cdn.hf.co.invalid/model",
    "https://user@huggingface.co/file",
    "http://us.aws.cdn.hf.co/model",
  ]) {
    await assert.rejects(
      download(
        signal,
        async () =>
          new Response("", { status: 302, headers: { location: target } }),
        spec,
      ),
    );
  }
  const urls = [];
  const body = await download(
    signal,
    async (url, options) => {
      urls.push(url.origin);
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "manual");
      return urls.length === 1
        ? new Response("", {
            status: 302,
            headers: { location: "https://us.aws.cdn.hf.co/data" },
          })
        : new Response("ok");
    },
    spec,
  );
  assert.equal(await new Response(body).text(), "ok");
  assert.deepEqual(urls, [
    "https://huggingface.co",
    "https://us.aws.cdn.hf.co",
  ]);
});
