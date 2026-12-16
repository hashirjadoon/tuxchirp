const { app, BrowserWindow, dialog } = require("electron");
const { mkdtempSync } = require("node:fs");
const { join } = require("node:path");
const assert = require("node:assert/strict");
const child = require("node:child_process");
const { setTimeout: wait } = require("node:timers/promises");
app.setPath(
  "userData",
  mkdtempSync(join(require("node:os").tmpdir(), "tux-test-")),
);
app.commandLine.appendSwitch("use-fake-device-for-media-stream");
const calls = [];
child.execFile = (file, args, options, done) => {
  calls.push(file);
  done(null, "battery\n present: yes\n percentage: 70%\n state: charging");
};
const model = process.env.TUXCHIRP_SMOKE_MODEL;
dialog.showOpenDialog = async () => ({
  canceled: !model,
  filePaths: model ? [model] : [],
});
let reviewed = 0;
dialog.showMessageBox = async () => {
  reviewed++;
  return { response: 0 };
};
setTimeout(() => app.exit(1), 20000).unref();
app.once("browser-window-created", (_, win) => {
  win.webContents.on("console-message", (_, detail) => {
    if (detail.level === "error") console.error(detail.message);
  });
  win.webContents.once("did-finish-load", async () => {
    const run = (code) => win.webContents.executeJavaScript(code, true);
    async function until(condition) {
      for (let i = 0; i < 200; i++) {
        if (await run(condition)) return;
        await wait(40);
      }
      throw Error(await run("document.body.innerText"));
    }
    try {
      assert.equal(BrowserWindow.getAllWindows().length, 1);
      await until('document.querySelector("#model").textContent.length>0');
      await run(
        'el("text").value="بیٹری کتنی ہے؟"; document.querySelector("form").requestSubmit()',
      );
      await until('el("message").textContent.includes("70%")');
      await run('chirp.command("mute mic")');
      await until('el("state").textContent==="Cancelled"');
      assert.equal(reviewed, 1);
      assert.deepEqual(calls, ["/usr/bin/upower"]);
      await run('el("language").value="es";el("language").onchange()');
      await until('el("variant").options[4].disabled');
      await run('el("profile").value="eco";el("profile").onchange()');
      await until('(async()=> (await chirp.setup()).prefs.profile==="eco")()');
      await run('el("calibration").open=true;el("calibrate").click()');
      await until('el("state").textContent==="Calibration"&&!stream&&!context');
      assert.deepEqual(calls, ["/usr/bin/upower"]);
      if (model) {
        await run('el("import").click()');
        await until(
          'el("model").textContent==="Speech model verified"&&!el("speak").disabled',
        );
        await run('el("remove").click()');
        await until(
          'el("speak").disabled&&el("message").textContent==="Model removed"',
        );
        console.log("PASS verified model import and removal");
      }
      await run('el("test").click()');
      await until('el("message").textContent.includes("detected sound")');
      await run('el("test").click();el("stop").click()');
      await until('el("state").textContent==="Cancelled"&&!stream&&!context');
      console.log(
        "PASS TuxChirp setup, Urdu query, cancelled approval, synthetic PCM and Stop",
      );
      app.exit(0);
    } catch (error) {
      console.error(error);
      app.exit(1);
    }
  });
});
require("../app/tuxchirp/main");
