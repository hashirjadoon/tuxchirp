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

test("same-looking windows cannot authorize a delayed key, paste or chunk after focus changes", async () => {
  const windows = [
    { title: "Untitled", frame: "identical", input: [] },
    { title: "Untitled", frame: "identical", input: [] },
  ];
  let focused = windows[0];
  const pending = Promise.withResolvers();
  const copied = [];
  const submit = async (steps) => {
    await blockKeyboard(
      steps,
      new AbortController().signal,
      () => pending.promise,
      (text) => copied.push(text),
    );
    for (const step of steps) focused.input.push(step);
  };
  const delayed = submit([{ action: "type", text: "x".repeat(500) + " اردو" }]);
  focused = windows[1];
  pending.resolve(false);
  await assert.rejects(delayed, /Cannot verify/);
  for (const action of ["press", "paste"])
    await assert.rejects(submit([{ action, text: "enter" }]), /Cannot verify/);
  assert.deepEqual(
    windows.map((window) => window.input),
    [[], []],
  );
  assert.deepEqual(copied, []);
});

test("desktop file lookup honors hidden overrides and ignores secondary action metadata", async (t) => {
  const { installed } = require("../app/linux-native/applications");
  const fs = require("node:fs/promises");
  const { join } = require("node:path");
  const root = await fs.mkdtemp(
    join(require("node:os").tmpdir(), "tux-desktop-"),
  );
  const old = process.env.XDG_DATA_HOME;
  t.after(async () => {
    if (old === undefined) delete process.env.XDG_DATA_HOME;
    else process.env.XDG_DATA_HOME = old;
    await fs.rm(root, { recursive: true, force: true });
  });
  process.env.XDG_DATA_HOME = root;
  await fs.mkdir(join(root, "applications"));
  const file = join(root, "applications", "com.brave.Browser.desktop");
  const lookup = () =>
    installed("com.brave.Browser", new AbortController().signal);
  const entry = "[Desktop Entry]\nType=Application\n";
  for (const body of [
    "Hidden=true\nExec=fake",
    "[Desktop Action Other]\nExec=fake",
    "Name=Missing",
  ]) {
    await fs.writeFile(file, entry + body);
    assert.equal(await lookup(), null);
  }
  await fs.writeFile(
    file,
    entry + "Exec=/usr/bin/flatpak run com.brave.Browser %U\n",
  );
  assert.equal(await lookup(), file);
});
