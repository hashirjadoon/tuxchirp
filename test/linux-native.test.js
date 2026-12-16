const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createEngine, parse } = require("../app/linux-native");

function fake(...responses) {
  const calls = [];
  const engine = createEngine({
    platform: "linux",
    lookup: async (id) =>
      ["firefox", "org.gnome.Calculator", "org.gnome.Nautilus"].includes(id)
        ? "/apps/" + id + ".desktop"
        : null,
    driver: async (tool, args, signal) => {
      calls.push([tool, ...args]);
      const next = responses.shift();
      if (typeof next === "function") return next(signal);
      if (next instanceof Error) throw next;
      return next ?? "";
    },
  });
  return { ...engine, calls };
}

const sink = "@DEFAULT_AUDIO_SINK@";
const source = "@DEFAULT_AUDIO_SOURCE@";
for (const [text, ...expected] of [
  [
    "Please set the volume to 42 percent.",
    "wpctl",
    "set-volume",
    "-l",
    "1.0",
    sink,
    "42%",
  ],
  ["awaaz barhao", "wpctl", "set-volume", "-l", "1.0", sink, "5%+"],
  ["decrease volume by 20%", "wpctl", "set-volume", "-l", "1.0", sink, "20%-"],
  ["volume 0", "wpctl", "set-volume", "-l", "1.0", sink, "0%"],
  ["mute", "wpctl", "set-mute", sink, "1"],
  ["mic band karo", "wpctl", "set-mute", source, "1"],
  ["unmute microphone", "wpctl", "set-mute", source, "0"],
  ["mic 100 pe set karo", "wpctl", "set-volume", "-l", "1.0", source, "100%"],
  [
    "brightness 75 kar do",
    "brightnessctl",
    "-c",
    "backlight",
    "--min-value=1",
    "set",
    "75%",
  ],
  [
    "roshni kam karo",
    "brightnessctl",
    "-c",
    "backlight",
    "--min-value=1",
    "set",
    "5%-",
  ],
  [
    "increase screen brightness by 10",
    "brightnessctl",
    "-c",
    "backlight",
    "--min-value=1",
    "set",
    "+10%",
  ],
  ["power saver mode lagao", "powerprofilesctl", "set", "power-saver"],
  ["set power profile to balanced", "powerprofilesctl", "set", "balanced"],
  ["switch to performance mode", "powerprofilesctl", "set", "performance"],
  ["Zara  Firefox kholo!", "gio", "launch", "/apps/firefox.desktop"],
  ["open calculator", "gio", "launch", "/apps/org.gnome.Calculator.desktop"],
]) {
  test(text, async () => {
    const engine = fake();
    const result = await engine.execute(text);
    assert.equal(result.status, "ok");
    assert.deepEqual(engine.calls, [expected]);
    assert.ok(Number.isFinite(result.latencyMs) && result.latencyMs >= 0);
  });
}

test("queries return structured data without raw service output", async () => {
  const engine = fake(
    "Volume: 0.53 [MUTED]",
    "Volume: 1.00",
    "intel_backlight,backlight,250,25%,1000",
    "performance",
  );
  assert.deepEqual((await engine.execute("volume")).data, {
    percent: 53,
    muted: true,
  });
  assert.deepEqual((await engine.execute("mic level")).data, {
    percent: 100,
    muted: false,
  });
  assert.deepEqual((await engine.execute("brightness")).data, { percent: 25 });
  assert.deepEqual((await engine.execute("power mode batao")).data, {
    profile: "performance",
  });
  assert.deepEqual(engine.calls, [
    ["wpctl", "get-volume", sink],
    ["wpctl", "get-volume", source],
    ["brightnessctl", "-c", "backlight", "-m", "info"],
    ["powerprofilesctl", "get"],
  ]);
});

test("reads composite battery state and rejects absent or corrupt readings", async () => {
  const info =
    "  battery\n    present: yes\n    state: charging\n    percentage: 62.5%";
  const engine = fake(
    info,
    info.replace("yes", "no"),
    info.replace("62.5", "200"),
    info.replace("charging", "discharging"),
  );
  assert.deepEqual((await engine.execute("battery kitni hai?")).data, {
    percent: 62.5,
    state: "charging",
  });
  assert.deepEqual(engine.calls[0], [
    "upower",
    "-i",
    "/org/freedesktop/UPower/devices/DisplayDevice",
  ]);
  assert.equal((await engine.execute("battery")).status, "unavailable");
  assert.equal((await engine.execute("battery")).status, "invalid-output");
  assert.equal((await engine.execute("battery")).data.state, "discharging");
});

test("MPRIS targets one validated instance", async () => {
  for (const [text, action] of Object.entries({
    "gaana chalao": "play",
    "music roko": "pause",
    "stop music": "stop",
    "toggle playback": "play-pause",
    "agla gana": "next",
    "previous track": "previous",
    "playback status": "status",
  })) {
    const engine = fake("vlc.instance123", "Playing");
    const result = await engine.execute(text);
    assert.equal(result.status, "ok");
    if (action === "status")
      assert.deepEqual(result.data, { state: "Playing" });
    assert.deepEqual(engine.calls, [
      ["playerctl", "--list-all"],
      ["playerctl", "--player=vlc.instance123", action],
    ]);
  }
  for (const [output, status] of [
    ["", "unavailable"],
    ["vlc\nspotify", "ambiguous"],
    ["--all-players", "invalid-output"],
    ["vlc,spotify", "invalid-output"],
  ]) {
    const engine = fake(output);
    assert.equal((await engine.execute("next")).status, status);
    assert.equal(engine.calls.length, 1);
  }
});

test("rejects malformed, compound and unapproved commands before dispatch", async () => {
  const engine = fake();
  for (const text of [
    undefined,
    null,
    42,
    {},
    ["mute"],
    "",
    " ".repeat(160) + "mute",
    "mute\nunmute",
    "volume -5",
    "volume 101%",
    "volume 1.5",
    "volume 00",
    "increase volume to 10",
    "volume by 10",
    "brightness 0",
    "mic 200",
    "open firefox; whoami",
    "open firefox && ls",
    "open terminal -e ls",
    "open $(id)",
    "open /bin/sh",
    "open unknown",
    "mute and open files",
    "do not mute",
    "set power profile to turbo",
  ]) {
    assert.equal(parse(text), null);
    assert.equal((await engine.execute(text)).status, "unrecognized");
  }
  assert.equal((await engine.execute("mute", {})).status, "invalid");
  assert.deepEqual(engine.calls, []);
  assert.equal(
    (await createEngine({ platform: "darwin" }).execute("mute")).status,
    "unsupported",
  );
});

test("Stop interrupts one in-flight request, prevents further actions and clears busy state", async () => {
  let observed;
  const engine = fake((signal) => {
    observed = signal;
    return "vlc";
  });
  const pending = engine.execute("play");
  assert.equal((await engine.execute("open files")).status, "busy");
  assert.equal((await engine.execute("cancel karo")).data.interrupted, true);
  assert.ok(observed.aborted);
  assert.equal((await pending).status, "cancelled");
  assert.equal(engine.calls.length, 1);
  assert.equal((await engine.execute("stop")).data.interrupted, false);
  assert.equal((await engine.execute("mute")).status, "ok");
});

test("external cancellation before and during execution", async () => {
  const controller = new AbortController();
  const engine = fake(() => {
    controller.abort();
    return "vlc";
  });
  assert.equal(
    (await engine.execute("next", controller.signal)).status,
    "cancelled",
  );
  assert.equal(
    (await engine.execute("mute", controller.signal)).status,
    "cancelled",
  );
  assert.equal(engine.calls.length, 1);
});

test("timeout aborts driver and allows a subsequent command", async (t) => {
  const deadline = new AbortController();
  t.mock.method(AbortSignal, "timeout", () => deadline.signal, { times: 1 });
  const engine = fake(
    (signal) =>
      new Promise((resolve, reject) =>
        signal.addEventListener("abort", () => reject(signal.reason)),
      ),
  );
  const pending = engine.execute("mute");
  deadline.abort();
  assert.equal((await pending).status, "timeout");
  assert.equal((await engine.execute("unmute")).status, "ok");
});

test("service failures do not leak diagnostics or trigger retries", async () => {
  const engine = fake(
    Object.assign(Error("private"), { code: "ENOENT" }),
    Error("private"),
    "private",
    "private",
    "private",
  );
  for (const [text, status] of [
    ["volume", "unavailable"],
    ["open files", "failed"],
    ["volume", "invalid-output"],
    ["brightness", "invalid-output"],
    ["power profile", "invalid-output"],
  ]) {
    const result = await engine.execute(text);
    assert.equal(result.status, status);
    assert.ok(!JSON.stringify(result).includes("private"));
  }
  assert.equal(engine.calls.length, 5);
});

test("production driver restricts executable, environment and arguments", async (t) => {
  const childProcess = require("node:child_process");
  const calls = [];
  t.mock.method(childProcess, "execFile", (file, args, options, callback) => {
    calls.push({ file, args, options });
    callback(null, "Volume: 0.40\n");
  });
  const engine = createEngine({ platform: "linux" });
  const result = await engine.execute("volume");
  assert.equal(result.data.percent, 40);
  const [{ file, args, options }] = calls;
  assert.equal(file, "/usr/bin/wpctl");
  assert.deepEqual(args, ["get-volume", sink]);
  assert.equal(options.shell, false);
  assert.ok(options.signal instanceof AbortSignal);
  assert.equal(options.env.LC_ALL, "C");
  assert.equal(options.env.PATH, "/usr/bin:/bin");
  assert.ok(
    !Object.keys(options.env).some((key) =>
      /KEY|TOKEN|SECRET|NODE_OPTIONS/.test(key),
    ),
  );
});

test("natural wording remains exact and respects level bounds", () => {
  for (const [input, canonical] of [
    ["open the calculator", "open calculator"],
    ["could you mute my mic", "mute mic"],
    ["mute my microphone", "mute microphone"],
    ["turn the volume down", "volume down"],
    ["set volume to forty percent", "volume 40"],
    ["set the volume to ninety nine percent", "volume 99"],
    ["set brightness to one hundred percent", "brightness 100"],
    ["set volume to zero percent", "volume 0"],
  ]) {
    assert.ok(parse(canonical));
    assert.deepEqual(parse(input), parse(canonical));
  }
  for (const unsafe of [
    "never mute my mic",
    "do not open the calculator",
    "set brightness to zero percent",
    "set volume to forty ten percent",
    "set volume to one hundred one percent",
    "set volume to ten or twenty percent",
    "set volume to ninety percent and open settings",
    "set volume to fourty percent",
    "do not unmute my microphone",
    "turn the microphone up then down",
  ])
    assert.equal(parse(unsafe), null);
});
