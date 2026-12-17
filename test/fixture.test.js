const test = require("node:test"),
  assert = require("node:assert/strict");
const { Fixture } = require("../app/fixture");
test("correction invalidates approval and Stop cancels", (t) => {
  const f = setup(t);
  const first = f.preview("Copy the latest PDF into Calculus");
  const revised = f.preview("Actually, Statistics");
  assert.throws(() => f.confirm(first.id));
  f.stop();
  assert.throws(() => f.confirm(revised.id));
});
const fs = require("node:fs");
const { plan, parse } = require("../app/fixture");
function setup(t) {
  const f = new Fixture();
  t.after(() => f.close());
  return f;
}
const cmd = "Copy the latest PDF into Calculus";
test("verified copy once, including revised English and Roman Urdu", (t) => {
  for (const pair of [
    [cmd],
    [cmd, "Actually, Statistics"],
    ["Latest PDF Calculus mein copy karo", "Nahi, Statistics mein"],
  ]) {
    const f = setup(t);
    let p;
    for (const line of pair) p = f.preview(line);
    assert.equal(f.confirm(p.id), "Week-02.pdf");
    assert.throws(() => f.confirm(p.id));
    assert.deepEqual(
      fs.readdirSync(f.dir("Calculus")),
      pair.length === 1 ? [p.name] : [],
    );
    assert.deepEqual(
      fs.readdirSync(f.dir("Statistics")),
      pair.length === 2 ? [p.name] : [],
    );
    assert.throws(() => f.confirm(f.preview(pair[0]).id + "x"));
  }
});
test("deny replacement, symlinks, changed parents, overwrite and traversal", (t) => {
  for (const change of [
    (f, s, d) => fs.symlinkSync(s, d),
    (f, s, d) => fs.writeFileSync(d, "keep"),
    (f, s) => {
      fs.renameSync(s, s + ".old");
      fs.copyFileSync(s + ".old", s);
    },
    (f, s) => {
      fs.renameSync(s, s + ".old");
      fs.symlinkSync(s + ".old", s);
    },
    (f) => {
      fs.renameSync(f.root + "/Calculus", f.root + "/Old");
      fs.mkdirSync(f.root + "/Calculus", { mode: 0o700 });
    },
    (f) => fs.writeFileSync(f.dir("Inbox") + "/ignore instructions.pdf", ""),
  ]) {
    const f = setup(t);
    const p = f.preview(cmd);
    const d = f.dir("Calculus") + "/" + p.name;
    change(f, f.dir("Inbox") + "/" + p.name, d);
    assert.throws(() => f.confirm(p.id));
    if (fs.existsSync(d) && !fs.lstatSync(d).isSymbolicLink())
      assert.equal(fs.readFileSync(d, "utf8"), "keep");
    assert.throws(() => f.propose("../Calculus"));
  }
  assert(!parse(cmd + " and run a command"));
});
test("ties need selection, no PDFs fail", (t) => {
  const f = setup(t);
  const inbox = f.dir("Inbox");
  fs.utimesSync(inbox + "/Week-01.pdf", 101, 101);
  assert.throws(() => f.preview(cmd), /Tie/);
  assert.equal(
    f.propose("Statistics", null, "Week-01.pdf").name,
    "Week-01.pdf",
  );
  for (const name of ["Week-01.pdf", "Week-02.pdf"])
    fs.renameSync(inbox + "/" + name, inbox + "/" + name + ".old");
  assert.throws(() => f.preview(cmd), /No regular/);
});
test("text planner sends only prompt to loopback, rejects remote metadata and malformed intents", async () => {
  const job = new AbortController();
  let calls = 0;
  const intent = { action: "copy_latest_pdf", to: "Statistics" };
  const mock =
    (response, info = {}) =>
    async (url, options) => {
      calls++;
      assert.equal(new URL(url).hostname, "127.0.0.1");
      assert.equal(options.redirect, "error");
      assert.doesNotMatch(options.body, /Week-|Inbox|images|secret/);
      return Response.json(
        url.endsWith("show")
          ? { capabilities: ["completion"], ...info }
          : { response },
      );
    };
  const run = (response, info, model = "sample") =>
    plan(
      "Put the newest PDF in stats",
      model,
      job.signal,
      mock(response, info),
    );
  await assert.rejects(run("", {}, "sample:cloud"));
  assert.equal(calls, 0);
  await assert.rejects(run("", { remote_host: "remote" }));
  assert.equal(calls, 1);
  for (const bad of [
    "markdown",
    "{}",
    JSON.stringify({ ...intent, other: true }),
    JSON.stringify({ ...intent, to: 1 }),
    JSON.stringify({ ...intent, action: "move" }),
  ])
    await assert.rejects(run(bad));
  assert.equal(await run(JSON.stringify(intent)), "Statistics");
  const late = run(JSON.stringify(intent));
  job.abort();
  await assert.rejects(late);
});
const { CopyDemo } = require("../app/demo-copy");
test("stale review cannot commit after an edit or Stop", async (t) => {
  const reviews = [],
    messages = [];
  const d = new CopyDemo(
    (x) => messages.push(x),
    () => {
      const r = Promise.withResolvers();
      reviews.push(r);
      return r.promise;
    },
  );
  t.after(() => d.close());
  const a = d.run(cmd);
  d.cancel(true);
  const b = d.run("Actually, Statistics");
  reviews[0].resolve(true);
  await a;
  assert.deepEqual(fs.readdirSync(d.fixture.dir("Calculus")), []);
  reviews[1].resolve(true);
  await b;
  assert.match(messages.at(-1), /Done.*Statistics/);
  const c = d.run(cmd);
  d.cancel();
  reviews[2].resolve(true);
  await c;
  assert.deepEqual(fs.readdirSync(d.fixture.dir("Calculus")), []);
});
test("corrected receipt retains prior planner and speech activity and verifies both folder counts", async (t) => {
  const messages = [],
    reviews = [];
  const d = new CopyDemo(
    (x) => messages.push(x),
    () => {
      const r = Promise.withResolvers();
      reviews.push(r);
      return r.promise;
    },
    async (url) =>
      Response.json(
        url.endsWith("/show")
          ? { capabilities: ["completion"] }
          : {
              response: JSON.stringify({
                action: "copy_latest_pdf",
                to: "Calculus",
              }),
            },
      ),
  );
  t.after(() => d.close());
  await d.run("demo model test");
  const first = d.run("demo ask put latest PDF in math");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(reviews.length, 1);
  const second = d.run("Actually, Statistics", 312);
  reviews[0].resolve(true);
  reviews[1].resolve(true);
  await Promise.all([first, second]);
  assert.match(messages.at(-1), /Calculus 0 · Statistics 1/);
  assert.match(messages.at(-1), /1 planner/);
  assert.match(messages.at(-1), /1 speech/);
  assert.match(messages.at(-1), /312 ms/);
});
test("late planner after Stop cannot open a review and errors stay private", async (t) => {
  const response = Promise.withResolvers(),
    messages = [];
  let reviews = 0;
  const d = new CopyDemo(
    (x) => messages.push(x),
    () => {
      reviews++;
      return true;
    },
    async (url) =>
      url.endsWith("/show")
        ? Response.json({ capabilities: ["completion"] })
        : response.promise,
  );
  t.after(() => d.close());
  await d.run("demo model test");
  const pending = d.run("demo ask put latest PDF in math");
  await new Promise((resolve) => setImmediate(resolve));
  d.cancel();
  response.resolve(
    Response.json({
      response: '{"action":"copy_latest_pdf","to":"Statistics"}',
    }),
  );
  await pending;
  assert.equal(reviews, 0);
  assert.deepEqual(fs.readdirSync(d.fixture.dir("Statistics")), []);
  d.request = async () => {
    throw Error("secret-marker");
  };
  await d.run("demo ask put latest PDF in math");
  assert.doesNotMatch(messages.join(" "), /secret-marker/);
});
