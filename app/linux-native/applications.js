const { readFile } = require("node:fs/promises");
const { join } = require("node:path");
const { homedir } = require("node:os");

const ids = {
  brave: ["brave-browser", "com.brave.Browser"],
  firefox: ["firefox", "org.mozilla.firefox"],
  files: ["org.gnome.Nautilus"],
  calculator: ["org.gnome.Calculator"],
  terminal: ["org.gnome.Terminal", "org.gnome.Console", "org.gnome.Ptyxis"],
  settings: ["org.gnome.Settings"],
  code: ["code", "com.visualstudio.code"],
};

async function installed(id, signal) {
  // Resolve the first matching desktop ID, including hidden overrides.
  for (const root of [
    process.env.XDG_DATA_HOME || join(homedir(), ".local/share"),
    join(homedir(), ".local/share/flatpak/exports/share"),
    "/var/lib/flatpak/exports/share",
    "/usr/local/share",
    "/usr/share",
  ]) {
    const file = join(root, "applications", id + ".desktop");
    try {
      const entry = (await readFile(file, { encoding: "utf8", signal }))
        .split(/^\[Desktop Entry\]\s*$/m)[1]
        ?.split(/^\[/m)[0];
      if (
        !entry ||
        !/^Type=Application\s*$/m.test(entry) ||
        /^Hidden=true\s*$/im.test(entry) ||
        !/^Exec=\S/m.test(entry)
      )
        return null;
      return file;
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  return null;
}

async function launch(app, call, signal, lookup, choose, ServiceError) {
  let candidates = ids[app];
  if (app === "browser") {
    const desktop = await call("xdg-settings", "get", "default-web-browser");
    if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,180}\.desktop$/.test(desktop))
      throw new ServiceError("unavailable");
    candidates = [desktop.slice(0, -8)];
  }
  const found = [];
  for (const id of candidates) {
    signal.throwIfAborted();
    const file = await lookup(id, signal);
    if (file) found.push({ id, file });
  }
  signal.throwIfAborted();
  if (!found.length) throw new ServiceError("unavailable");
  let selected = found[0];
  if (found.length > 1) {
    if (!choose) throw new ServiceError("ambiguous");
    const id = await choose(
      found.map((x) => x.id),
      signal,
    );
    signal.throwIfAborted();
    selected = found.find((x) => x.id === id);
    if (!selected) throw new ServiceError("cancelled");
    if ((await lookup(id, signal)) !== selected.file)
      throw new ServiceError("unavailable");
  }
  await call("gio", "launch", selected.file);
  return { requested: selected.id };
}
module.exports = { installed, launch };
