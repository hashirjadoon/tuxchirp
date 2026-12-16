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
let simulateApproval = false;
dialog.showMessageBox = async () => {
  reviewed++;
  return { response: simulateApproval ? 1 : 0 };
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
      assert.ok(await run('innerHeight<100&&el("drawer").hidden'));
      if (process.env.TUXCHIRP_SMOKE_IMAGE) {
        await wait(180);
        require("node:fs").writeFileSync(
          process.env.TUXCHIRP_SMOKE_IMAGE,
          (await win.webContents.capturePage()).toPNG(),
          { flag: "wx" },
        );
      }
      await run(
        'el("text").value="بیٹری کتنی ہے؟"; document.querySelector("form").requestSubmit()',
      );
      await until('el("message").textContent.includes("70%")');
      await run('chirp.command("mute mic")');
      await until('el("state").textContent==="Cancelled"');
      assert.equal(reviewed, 1);
      assert.deepEqual(calls, ["/usr/bin/upower"]);
      assert.equal(await run('el("variant").value'), "tiny.en-q5_1");
      assert.equal(await run('chirp.model("remove")'), false);
      await run('el("settings").click()');
      await until('innerHeight>400&&!el("drawer").hidden');
      if (model) {
        await run('el("variant").value="tiny.en";el("variant").onchange()');
        await until(
          '(async()=> (await chirp.setup()).prefs.model==="tiny.en")()',
        );
      }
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
        // A real worker receives only generated PCM. Preview must never enter review.
        await run(`(async()=>{
          const id=await chirp.listen("en","preview");
          if(id===undefined)throw Error("Preview failed to start");
          chirp.audio(id,"ready");
          for(let i=0;i<70;i++){
            const samples=new Int16Array(320);
            if(i<50)for(let j=0;j<320;j++)samples[j]=2000*Math.sin((i*320+j)*0.1);
            chirp.audio(id,samples.buffer);
          }
        })()`);
        await until('["Test only","Failed"].includes(el("state").textContent)');
        assert.ok(
          await run(
            'el("state").textContent==="Test only"||el("message").textContent.includes("No words")',
          ),
        );
        assert.equal(reviewed, 1);
        assert.deepEqual(calls, ["/usr/bin/upower"]);
        await run('el("remove").click()');
        await until(
          'el("speak").disabled&&el("message").textContent==="Model removed"',
        );
        console.log("PASS verified model import and removal");
      }
      await run('el("settings").click()');
      await until('innerHeight<180&&el("drawer").hidden');
      await run('el("test").click()');
      await until('el("message").textContent.includes("detected sound")');
      await run('el("test").click();el("stop").click()');
      await until('el("state").textContent==="Cancelled"&&!stream&&!context');
      if (process.env.TUXCHIRP_SMOKE_CALCULATOR) {
        simulateApproval = true;
        await run('chirp.command("open calculator")');
        await until(
          'el("message").textContent.includes("org.gnome.Calculator")',
        );
        assert.deepEqual(calls, ["/usr/bin/upower", "/usr/bin/gio"]);
        console.log("PASS installed Calculator dispatch intercepted");
      }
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
