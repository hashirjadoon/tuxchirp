const test = require("node:test");
const assert = require("node:assert/strict");
const { parse, createEngine } = require("../app/linux-native");
const { blockKeyboard } = require("../app/linux-native/keyboard");

test("unidentifiable windows block every keyboard path and mixed workflows", async () => {
  for (const action of ["press", "paste", "type"]) {
    const step = { action, text: "é اردو 🦊" };
    for (const batch of [[step], [{ action: "click" }, step]]) {
      let effects = 0;
      await assert.rejects(async () => {
        await blockKeyboard(
          batch,
          new AbortController().signal,
          async () => false,
          () => effects++,
        );
        effects++;
      });
      assert.equal(effects, 0);
    }
  }
});
test("explicit manual copy preserves Unicode and Stop invalidates late review", async () => {
  const text = "اردو नमस्ते é 🐧";
  for (const cancel of [true, false]) {
    const ctrl = new AbortController(),
      copies = [];
    const pending = blockKeyboard(
      [{ action: "type", text }],
      ctrl.signal,
      async () => true,
      (x) => copies.push(x),
    );
    if (cancel) ctrl.abort();
    await assert.rejects(pending);
    assert.deepEqual(copies, cancel ? [] : [text]);
  }
});

test("mixed commands remain anchored", () => {
  for (const [input, canonical] of [
    ["Brightness thori kam karo", "brightness down"],
    ["Volume forty percent kar do", "volume 40"],
    ["Brave kholo", "open brave"],
    ["Music band karo", "stop music"],
    ["مائیک بند کرو", "mute mic"],
    ["म्यूजिक बंद करो", "stop music"],
    ["brave کھولو", "open brave"],
  ]) {
    assert.ok(parse(input));
    assert.deepEqual(parse(input), parse(canonical));
    assert.equal(parse(input + " and mute"), null);
    assert.equal(parse("mat " + input), null);
  }
});

function desktop(ids, defaultApp, choose) {
  const calls = [];
  const engine = createEngine({
    platform: "linux",
    choose,
    lookup: async (id) =>
      ids.includes(id) ? "/apps/" + id + ".desktop" : null,
    driver: async (tool, args) => {
      calls.push([tool, ...args]);
      return defaultApp;
    },
  });
  return { ...engine, calls };
}
test("RPM, Flatpak and the system browser resolve once without fallback", async () => {
  for (const id of ["brave-browser", "com.brave.Browser"]) {
    const e = desktop([id]);
    assert.equal((await e.execute("Brave kholo")).data.requested, id);
    assert.deepEqual(e.calls, [["gio", "launch", "/apps/" + id + ".desktop"]]);
  }
  const browser = desktop(["chromium", "firefox"], "chromium.desktop");
  assert.equal(
    (await browser.execute("open browser")).data.requested,
    "chromium",
  );
  for (const bad of [
    "../firefox.desktop",
    "missing.desktop",
    "--flag.desktop",
  ]) {
    const e = desktop(["firefox"], bad);
    assert.equal((await e.execute("open browser")).status, "unavailable");
    assert.equal(e.calls.length, 1);
  }
});
test("ambiguous app selection is explicit, cancellable and bound to discovered IDs", async () => {
  const ids = ["brave-browser", "com.brave.Browser"];
  for (const [choose, status] of [
    [undefined, "ambiguous"],
    [async () => "firefox", "cancelled"],
    [async () => ids[1], "ok"],
  ]) {
    const e = desktop(ids, null, choose);
    assert.equal((await e.execute("open brave")).status, status);
    assert.equal(e.calls.length, status === "ok" ? 1 : 0);
  }
  const entered = Promise.withResolvers(),
    selection = Promise.withResolvers();
  const e = desktop(ids, null, () => {
    entered.resolve();
    return selection.promise;
  });
  const pending = e.execute("open brave");
  await entered.promise;
  e.cancel();
  selection.resolve(ids[0]);
  assert.equal((await pending).status, "cancelled");
  assert.equal(e.calls.length, 0);
});
