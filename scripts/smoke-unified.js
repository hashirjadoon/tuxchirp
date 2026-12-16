// Run with scripts/start.js. No real input, launch, provider or screen capture.
const { app, dialog } = require("electron");
const { mkdtempSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const assert = require("node:assert/strict");
app.setName("TuxChirp");
app.setPath("userData", mkdtempSync(join(tmpdir(), "unified-")));
app.commandLine.appendSwitch("use-fake-device-for-media-stream");
app.commandLine.appendSwitch("use-fake-ui-for-media-stream");
let reviews = 0;
dialog.showMessageBox = async (_, options) => {
  assert.equal(options.message, "Allow this command once?");
  assert.equal(options.defaultId, 0);
  reviews++;
  return { response: 0 };
};
setTimeout(() => app.exit(1), 45000).unref();
app.on("browser-window-created", (_, win) => {
  win.webContents.on("did-finish-load", async () => {
    if (!win.webContents.getURL().endsWith("/bar.html")) return;
    const run = (source) => win.webContents.executeJavaScript(source, true);
    const until = async (source) => {
      for (let i = 0; i < 150; i++) {
        if (await run(source)) return;
        await wait(70);
      }
      throw Error(source);
    };
    try {
      await until(
        'prefs?.unified && !$("mode").hidden && $("settings").hidden',
      );
      assert.equal(await run("commandMode()"), "local");
      if (process.env.TUXCHIRP_SMOKE_IMAGE) {
        await wait(500);
        writeFileSync(
          process.env.TUXCHIRP_SMOKE_IMAGE,
          (await win.webContents.capturePage()).toPNG(),
          { flag: "wx" },
        );
      }
      await run('input.value="open calculator"; $("command").requestSubmit()');
      await until('$("answer").textContent==="No command sent"');
      assert.equal(reviews, 1);
      await run(
        'input.value="do not open calculator"; $("command").requestSubmit()',
      );
      await until('$("answer").textContent.includes("No match")');
      assert.equal(reviews, 1);
      await run('$("go").click()');
      await until("voice && audioReady");
      await run('$("stop").click()');
      await until("!voice && !stream && !busy");
      await run('$("mode").value="desktop";$("mode").onchange()');
      await wait(200);
      await run('input.value="open brave"; $("command").requestSubmit()');
      await until('$("answer").textContent==="No command sent"');
      assert.equal(reviews, 2);
      await run('$("gear").click()');
      await until(
        '!$("settings").hidden && $("title").textContent==="TuxChirp settings"',
      );
      await run('$("back").click()');
      assert.equal(await run("commandMode()"), "desktop");
      console.log(
        "PASS unified default, cancellation, negation, fake microphone, Stop, desktop and provider settings",
      );
      app.exit(0);
    } catch (e) {
      console.error(e);
      app.exit(1);
    }
  });
});
require("../app/main");
