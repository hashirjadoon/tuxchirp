const {
  app,
  BrowserWindow,
  ipcMain,
  dialog,
  session,
  screen,
} = require("electron");
const fs = require("node:fs");
const { join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { createEngine } = require("../linux-native");
const { createSession } = require("./session");
const { SpeechWorker } = require("./speech-worker");
const { download, verified, install, models, preferences } = require("./model");
app.setName("TuxChirp");
app.enableSandbox();
const page = join(__dirname, "bar.html");
const folder = app.getPath("userData");
const config = join(folder, "speech.json");
let prefs;
try {
  prefs = preferences(JSON.parse(fs.readFileSync(config, "utf8")));
} catch {}
const assets = app.isPackaged
  ? process.resourcesPath
  : join(__dirname, "../../dist/speech");
const english = "tiny.en-q5_1";
// Ignore legacy language choices for this English build, without deleting installed files.
prefs = {
  language: "en",
  model: prefs?.model === "tiny.en" ? "tiny.en" : english,
  profile: prefs?.profile ?? "fast",
};
function modelPath(id) {
  return join(id === english ? assets : folder, id + ".bin");
}
let model = modelPath(prefs.model);
const binary = join(assets, "tuxchirp-speech");
const worker = new SpeechWorker(binary, model, prefs.profile);
let bar,
  mic,
  operation,
  turn = 0;
function notify(state, message) {
  if (state === "Release") {
    if (!mic) return;
    mic = null;
    message = turn;
  }
  if (bar && !bar.isDestroyed()) bar.webContents.send("state", state, message);
}
async function question(message, detail, buttons, signal) {
  const result = await dialog.showMessageBox(bar, {
    type: "question",
    buttons: ["Cancel", ...buttons],
    defaultId: 0,
    cancelId: 0,
    message,
    detail,
    signal,
  });
  signal.throwIfAborted();
  return buttons[result.response - 1];
}
const commands = createSession({
  worker,
  notify,
  engine: createEngine({
    choose: (ids, signal) =>
      question(
        "Choose one installed application",
        "Only the selected desktop entry will be requested.",
        ids,
        signal,
      ),
  }),
  approve: async (text, intent, signal) =>
    (await question(
      "Allow this command once?",
      text +
        "\n" +
        [intent.kind, intent.action, intent.value, intent.profile, intent.app]
          .filter((x) => x !== undefined)
          .join(" "),
      ["Allow once"],
      signal,
    )) === "Allow once",
});
function stop() {
  commands.stop();
  turn++;
  mic = null;
  operation?.abort();
  operation = null;
}
function allowed(event) {
  return (
    !bar.isDestroyed() &&
    event.sender === bar.webContents &&
    event.senderFrame === bar.webContents.mainFrame &&
    event.senderFrame.url === pathToFileURL(page).href
  );
}
function dependencies() {
  const tools = {
    Audio: "wpctl",
    Music: "playerctl",
    Battery: "upower",
    Brightness: "brightnessctl",
    Power: "powerprofilesctl",
    Apps: "gio",
    Browser: "xdg-settings",
  };
  const missing = [];
  for (const [feature, tool] of Object.entries(tools)) {
    try {
      fs.accessSync("/usr/bin/" + tool, fs.constants.X_OK);
    } catch {
      missing.push(feature + " (" + tool + ")");
    }
  }
  return missing;
}
ipcMain.handle("setup", async (event, selection) => {
  if (!allowed(event)) return;
  if (selection !== undefined) {
    const next = preferences(selection);
    if (
      !next ||
      operation ||
      next.language !== "en" ||
      ![english, "tiny.en"].includes(next.model)
    )
      return;
    stop();
    worker.close();
    prefs = next;
    model = worker.model = modelPath(prefs.model);
    worker.profile = prefs.profile;
    try {
      fs.writeFileSync(config, JSON.stringify(prefs), { mode: 0o600 });
    } catch {
      notify("Failed", "Settings apply for this session only.");
    }
  }
  return {
    prefs,
    missing: dependencies(),
    ready: await verified(model, models.get(prefs.model)),
    worker: fs.existsSync(binary),
  };
});
ipcMain.handle("model", async (event, action) => {
  if (
    !allowed(event) ||
    operation ||
    prefs.model === english ||
    !["install", "import", "remove"].includes(action)
  )
    return false;
  stop();
  worker.close();
  const controller = (operation = new AbortController());
  const signal = AbortSignal.any([
    controller.signal,
    AbortSignal.timeout(900000),
  ]);
  try {
    const spec = models.get(prefs.model);
    if (action === "remove") await fs.promises.rm(model, { force: true });
    else {
      let source;
      if (action === "import") {
        const selected = await dialog.showOpenDialog(bar, {
          properties: ["openFile"],
          filters: [{ name: "Whisper " + prefs.model, extensions: ["bin"] }],
        });
        if (selected.canceled) return false;
        signal.throwIfAborted();
        const file = selected.filePaths[0];
        if (!(await fs.promises.stat(file)).isFile()) return false;
        source = fs.createReadStream(file);
      } else source = await download(signal, undefined, spec);
      await install(
        model,
        source,
        signal,
        (p) => {
          if (!signal.aborted)
            notify("Installing", p + "% · verifying SHA-256");
        },
        spec,
      );
    }
    return true;
  } catch {
    return false;
  } finally {
    if (operation === controller) operation = null;
  }
});
ipcMain.on("question", async (event, data) => {
  if (!allowed(event) || operation) return;
  stop();
  const controller = (operation = new AbortController());
  const { signal } = controller;
  try {
    const answer = await require("./questions").ask(
      data,
      signal,
      async (url, model, text, signal) => {
        notify("Awaiting approval", "Review the destination and text.");
        const allowed = await question(
          "Send one text question?",
          url +
            "\nModel: " +
            model +
            "\n" +
            text +
            "\n" +
            (data.provider === "openai"
              ? "Includes your API key. Your provider may charge you."
              : "Your local server may forward data. Only use a trusted server."),
          ["Send once"],
          signal,
        );
        if (!allowed) return false;
        notify("Processing", "Waiting for a text reply…");
        return true;
      },
    );
    if (!signal.aborted)
      notify(answer ? "Completed" : "Cancelled", answer || "Nothing sent.");
  } catch {
    if (!signal.aborted)
      notify(
        "Failed",
        "Check the model, connection and credentials. No fallback was used.",
      );
  } finally {
    if (operation === controller) operation = null;
  }
});
ipcMain.on("command", (event, text) => {
  if (!allowed(event) || typeof text !== "string" || text.length > 160) return;
  stop();
  commands.command(text);
});
ipcMain.on("stop", (event) => {
  if (allowed(event)) {
    stop();
    worker.close();
    notify("Cancelled", "Stopped");
  }
});
ipcMain.handle("listen", async (event, lang, test) => {
  if (
    !allowed(event) ||
    lang !== prefs.language ||
    ![true, false, "preview", "calibrate"].includes(test) ||
    operation
  )
    return;
  stop();
  const id = turn;
  if (
    test !== true &&
    test !== "calibrate" &&
    (!fs.existsSync(binary) ||
      !(await verified(model, models.get(prefs.model))))
  ) {
    if (id === turn)
      notify("Failed", "Install the verified speech model in Setup.");
    return;
  }
  if (id !== turn) return;
  mic = commands.mic(lang, test);
  return id;
});
ipcMain.on("audio", (event, id, block) => {
  if (!allowed(event) || id !== turn || !mic) return;
  if (block === "ready") mic.ready();
  else if (block === "failed") mic.fail();
  else mic.push(block);
});
const width = 414,
  compactHeight = 84;
ipcMain.on("panel", (event, mode) => {
  if (!allowed(event) || !["compact", "status", "settings"].includes(mode))
    return;
  const bounds = bar.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const height = Math.min(
    area.height,
    mode === "compact" ? compactHeight : mode === "status" ? 156 : 474,
  );
  const y = Math.max(
    area.y,
    Math.min(bounds.y + bounds.height - height, area.y + area.height - height),
  );
  bar.setBounds({ ...bounds, y, height });
});
ipcMain.on("close-bar", (event) => {
  if (allowed(event)) {
    stop();
    bar.close();
  }
});
app.whenReady().then(() => {
  const local = session.defaultSession;
  local.setPermissionRequestHandler((contents, permission, callback, details) =>
    callback(
      contents === bar?.webContents &&
        !!mic &&
        permission === "media" &&
        details.mediaTypes?.length === 1 &&
        details.mediaTypes[0] === "audio",
    ),
  );
  local.setPermissionCheckHandler(
    (contents, permission, origin, details) =>
      contents === bar?.webContents &&
      !!mic &&
      permission === "media" &&
      details.mediaType === "audio",
  );
  local.webRequest.onBeforeRequest(
    { urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] },
    (_, done) => done({ cancel: true }),
  );
  const area = screen.getPrimaryDisplay().workArea;
  bar = new BrowserWindow({
    width,
    height: compactHeight,
    x: Math.round(area.x + (area.width - width) / 2),
    y: area.y + area.height - compactHeight - 38,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    autoHideMenuBar: true,
    backgroundColor: "#00000000",
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: join(__dirname, "preload.js"),
    },
  });
  bar.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  bar.webContents.on("will-navigate", (e) => e.preventDefault());
  bar.webContents.on("render-process-gone", () => {
    stop();
    worker.close();
  });
  bar.webContents.on("did-start-navigation", stop);
  bar.on("closed", () => {
    stop();
    worker.close();
    app.quit();
  });
  bar.loadFile(page);
});
