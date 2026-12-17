// Linux entry point. Upstream tests can still exercise the original setup flow.
const { app } = require("electron");
const path = require("node:path");
if (process.platform !== "linux") throw Error("Linux only");
if (app.commandLine.hasSwitch("no-sandbox"))
  throw Error("This alpha requires the Chromium sandbox.");
app.enableSandbox();
app.fedoraAlpha = true;
app.setName("Voice Kit Alpha");
app.setPath("userData", path.join(app.getPath("appData"), "voice-kit-alpha"));
require("./main");
