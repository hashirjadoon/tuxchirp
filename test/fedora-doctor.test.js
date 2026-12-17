const { test } = require("node:test");
const assert = require("node:assert/strict");
const { report } = require("../scripts/fedora-doctor");
const env = {
  XDG_SESSION_TYPE: "wayland",
  XDG_CURRENT_DESKTOP: "GNOME",
  SECRET: "private",
};
const ok = () => ({
  gstreamer: true,
  pipewirePlugin: true,
  screenCast: true,
  remoteDesktop: true,
});
test("offline by default and only fixed fields", async () => {
  let calls = 0;
  const r = await report([], env, ok, () => {
    calls++;
  });
  assert.equal(calls, 0);
  assert.equal(r.desktopPrerequisites, true);
  assert.equal(r.whisper, null);
  assert.ok(!JSON.stringify(r).includes("private"));
});
test("missing portal or wrong session cannot pass", async () => {
  for (const k of Object.keys(ok()))
    assert.equal(
      (await report([], env, () => ({ ...ok(), [k]: false })))
        .desktopPrerequisites,
      false,
    );
  assert.equal(
    (await report([], { ...env, XDG_SESSION_TYPE: "x11" }, ok))
      .desktopPrerequisites,
    false,
  );
  await assert.rejects(report(["--bad"], env, ok));
});
test("optional checks use loopback metadata only and never follow redirects", async () => {
  const paths = [];
  const r = await report(["--ollama", "sample"], env, ok, async (url, opts) => {
    const u = new URL(url);
    assert.equal(u.hostname, "127.0.0.1");
    assert.equal(opts.redirect, "error");
    paths.push(u.pathname);
    return {
      ok: true,
      json: async () => ({ status: "ok", capabilities: ["vision"] }),
    };
  });
  assert.deepEqual(paths.sort(), ["/api/show", "/health"]);
  assert.ok(r.ollamaVision && r.whisper);
});
test("remote and text models fail, errors and names stay private", async () => {
  for (const data of [
    { remote_host: "private", capabilities: ["vision"] },
    { capabilities: ["completion"] },
  ]) {
    const r = await report(["--ollama", "private"], env, ok, async (url) => {
      if (url.endsWith("/health")) throw Error("private");
      return { ok: true, json: async () => data };
    });
    assert.equal(r.ollamaVision, false);
    assert.equal(r.whisper, false);
    assert.ok(!JSON.stringify(r).includes("private"));
  }
});
