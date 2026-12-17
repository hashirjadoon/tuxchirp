// Live, opt-in only. Never retry input or persist a display frame.
const { app, BrowserWindow, screen } = require("electron");
const { setTimeout: wait } = require("node:timers/promises");
const assert = require("node:assert/strict");
const { gnome, portalDisplay, isGnomeWayland } = require("../app/gnome");
const driver = gnome();
app.setPath("userData", require("node:fs").mkdtempSync("/tmp/voice-input-"));
require("../app/providers").takeProviderEnvironment(process.env);
const finish = (code) => {
  driver.close();
  app.exit(code);
};
setTimeout(() => finish(1), 90000).unref();
app
  .whenReady()
  .then(async () => {
    assert(isGnomeWayland(process.env));
    await driver.open();
    const monitor = await driver.monitor();
    assert(
      portalDisplay(screen.getAllDisplays(), monitor),
      "Cannot verify selected monitor",
    );
    const w = new BrowserWindow({
      width: 520,
      height: 320,
      show: false,
      frame: false,
      alwaysOnTop: true,
      webPreferences: { sandbox: true, contextIsolation: true },
    });
    const html =
      '<style>body{margin:0;background:#101a36;color:white;text-align:center;font:18px system-ui}button{display:block;width:100%;height:160px;background:#1da681;border:0;color:white;font-size:24px}input{font-size:20px}</style><p>Linux input check · Escape to stop</p><input><button style="position:absolute;top:100px" onclick="this.dataset.hit=1;document.querySelector(\'input\').focus()">Test target</button>';
    await w.loadURL("data:text/html," + encodeURIComponent(html));
    w.setPosition(
      Math.round(monitor.x + monitor.width / 2 - 260),
      Math.round(monitor.y + monitor.height / 2 - 160),
    );
    w.show();
    w.focus();
    w.webContents.on("before-input-event", (_, e) => {
      if (e.key === "Escape") finish(1);
    });
    w.once("closed", () => finish(1));
    await wait(550);
    w.once("blur", () => finish(1));
    const bounds = w.getContentBounds();
    const point = {
      x: Math.round((bounds.x + 90) / 8) * 8,
      y: Math.round((bounds.y + 155) / 8) * 8,
    };
    const check = () => {
      assert(w.isFocused());
      assert.deepEqual(w.getContentBounds(), bounds);
      assert(driver.ready());
    };
    const run = (code) => w.webContents.executeJavaScript(code);
    const verify = async () => {
      const { width, height, image } = await driver.screenshot();
      console.log(
        "Frame scale",
        width / monitor.width,
        height / monitor.height,
      );
      const i =
        4 *
        (Math.floor(((point.y - monitor.y) * height) / monitor.height) * width +
          Math.floor(((point.x - monitor.x) * width) / monitor.width));
      assert(
        [129, 166, 29].every((c, j) => Math.abs(image[i + j] - c) < 7),
        "Test target not visible",
      );
      check();
    };
    await driver.release();
    await wait(350);
    await verify();
    await driver.cursor();
    assert(!driver.typing());
    check();
    await run(
      "window.onmousemove=e=>window.observed=[e.screenX,e.screenY];void 0",
    );
    try {
      await driver.move(point);
    } catch (error) {
      const pos = await driver.cursor();
      const xy = await run("window.observed");
      console.log(
        "Relative error in portal and test window",
        pos.x - point.x,
        pos.y - point.y,
        xy?.[0] - point.x,
        xy?.[1] - point.y,
      );
      throw error;
    }
    await verify();
    assert.deepEqual(await driver.cursor(), point);
    assert(!driver.typing());
    check();
    await driver.click(point, "left", 1);
    await wait(160);
    assert(
      await run(
        'document.querySelector("button").dataset.hit==="1" && document.activeElement.tagName==="INPUT"',
      ),
    );
    console.log("Verified screen color, pointer and click");
    for (const c of "hello") {
      await driver.cursor();
      assert(!driver.typing());
      assert(await run('document.activeElement.tagName==="INPUT"'));
      check();
      await driver.type(c);
    }
    await wait(120);
    assert(await run('document.querySelector("input").value==="hello"'));
    console.log("Verified keyboard input");
    driver.close();
    await wait(300);
    app.exit(0);
  })
  .catch((e) => {
    console.error(e.message);
    finish(1);
  });
