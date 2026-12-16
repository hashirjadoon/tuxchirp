const childProcess = require("node:child_process");

const { parse } = require("./parse");

const { installed, launch } = require("./applications");

async function run(tool, args, signal) {
  const env = { PATH: "/usr/bin:/bin", LC_ALL: "C" };
  for (const key of [
    "HOME",
    "USER",
    "DISPLAY",
    "WAYLAND_DISPLAY",
    "XAUTHORITY",
    "XDG_RUNTIME_DIR",
    "XDG_CURRENT_DESKTOP",
    "DBUS_SESSION_BUS_ADDRESS",
  ]) {
    if (process.env[key]) env[key] = process.env[key];
  }
  const options = {
    env,
    signal,
    shell: false,
    maxBuffer: 32768,
    killSignal: "SIGKILL",
  };
  return new Promise((resolve, reject) => {
    childProcess.execFile(
      "/usr/bin/" + tool,
      args,
      options,
      (error, stdout) => {
        if (error) reject(error);
        else resolve(stdout.trim());
      },
    );
  });
}

class ServiceError extends Error {}
function requireOutput(valid) {
  if (!valid) throw new ServiceError("invalid-output");
}

function battery(output) {
  if (!/^\s*battery\s*$/m.test(output) || !/^\s*present:\s+yes$/m.test(output))
    throw new ServiceError("unavailable");
  const level = output.match(/^\s*percentage:\s+(\d{1,3}(?:\.\d+)?)%$/m);
  const state = output.match(
    /^\s*state:\s+(charging|discharging|fully-charged|empty|pending-charge|pending-discharge|unknown)$/m,
  );
  requireOutput(level && Number(level[1]) <= 100 && state);
  return { percent: Number(level[1]), state: state[1] };
}

async function dispatch({ kind, action, value, profile, app }, call, context) {
  const percent = value + "%";
  if (kind === "volume" || kind === "microphone") {
    const device =
      kind === "volume" ? "@DEFAULT_AUDIO_SINK@" : "@DEFAULT_AUDIO_SOURCE@";
    if (action === "get") {
      const output = await call("wpctl", "get-volume", device);
      const match = output.match(/^Volume: (\d{1,2}(?:\.\d+)?)( \[MUTED\])?$/);
      requireOutput(match);
      return { percent: Math.round(Number(match[1]) * 100), muted: !!match[2] };
    }
    if (action === "mute" || action === "unmute")
      await call("wpctl", "set-mute", device, action === "mute" ? "1" : "0");
    else
      await call(
        "wpctl",
        "set-volume",
        "-l",
        "1.0",
        device,
        percent + (action === "up" ? "+" : action === "down" ? "-" : ""),
      );
  } else if (kind === "media") {
    const players = (await call("playerctl", "--list-all")).split("\n");
    if (!players[0]) throw new ServiceError("unavailable");
    if (players.length !== 1) throw new ServiceError("ambiguous");
    requireOutput(/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,254}$/.test(players[0]));
    const output = await call("playerctl", "--player=" + players[0], action);
    if (action === "status") {
      requireOutput(["Playing", "Paused", "Stopped"].includes(output));
      return { state: output };
    }
  } else if (kind === "battery") {
    return battery(
      await call(
        "upower",
        "-i",
        "/org/freedesktop/UPower/devices/DisplayDevice",
      ),
    );
  } else if (kind === "brightness") {
    const args = ["-c", "backlight"];
    if (action === "get") {
      const output = await call("brightnessctl", ...args, "-m", "info");
      const match = output.match(/^[^,\n]+,backlight,\d+,(\d{1,3})%,[1-9]\d*$/);
      requireOutput(match && Number(match[1]) <= 100);
      return { percent: Number(match[1]) };
    }
    const amount =
      action === "up"
        ? "+" + percent
        : action === "down"
          ? percent + "-"
          : percent;
    await call("brightnessctl", ...args, "--min-value=1", "set", amount);
  } else if (kind === "profile") {
    if (!profile) {
      const current = await call("powerprofilesctl", "get");
      requireOutput(
        ["balanced", "performance", "power-saver"].includes(current),
      );
      return { profile: current };
    }
    await call("powerprofilesctl", "set", profile);
  } else if (kind === "launch") {
    return launch(
      app,
      call,
      context.signal,
      context.lookup,
      context.choose,
      ServiceError,
    );
  } else throw new ServiceError("unsupported");
}

function createEngine({
  driver = run,
  lookup = installed,
  choose,
  platform = process.platform,
} = {}) {
  let active;
  function cancel() {
    if (!active || active.signal.aborted) return false;
    active.abort();
    return true;
  }

  async function execute(text, signal) {
    const start = performance.now();
    const intent = parse(text);
    const finish = (status, data) => ({
      status,
      intent,
      data,
      latencyMs: performance.now() - start,
    });
    if (signal !== undefined && !(signal instanceof AbortSignal))
      return finish("invalid");
    if (signal?.aborted) return finish("cancelled");
    if (!intent) return finish("unrecognized");
    if (intent.kind === "cancel")
      return finish("ok", { interrupted: cancel() });
    if (platform !== "linux") return finish("unsupported");
    if (active) return finish("busy");

    const controller = new AbortController();
    // An ambiguous application opens a human chooser. Keep the driver budget separate.
    const deadline = AbortSignal.timeout(
      intent.kind === "launch" && choose ? 120000 : 4000,
    );
    const combined = AbortSignal.any([
      controller.signal,
      deadline,
      ...(signal ? [signal] : []),
    ]);
    active = controller;
    async function call(tool, ...args) {
      combined.throwIfAborted();
      const execution =
        intent.kind === "launch" && choose
          ? AbortSignal.any([combined, AbortSignal.timeout(4000)])
          : combined;
      try {
        const output = await driver(tool, args, execution);
        execution.throwIfAborted();
        return output;
      } catch (error) {
        if (execution.aborted && !combined.aborted)
          throw new ServiceError("timeout");
        throw error;
      }
    }
    try {
      const data = await dispatch(intent, call, {
        signal: combined,
        lookup,
        choose,
      });
      combined.throwIfAborted();
      return finish("ok", data);
    } catch (error) {
      if (combined.aborted)
        return finish(
          combined.reason === deadline.reason && deadline.aborted
            ? "timeout"
            : "cancelled",
        );
      if (error instanceof ServiceError) return finish(error.message);
      return finish(
        ["ENOENT", "EACCES"].includes(error?.code) ? "unavailable" : "failed",
      );
    } finally {
      active = undefined;
    }
  }
  return { execute, cancel };
}

module.exports = { createEngine, parse };
