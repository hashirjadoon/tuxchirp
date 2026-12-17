// Explicit live check. Only launch Calculator. No capture, input or provider.
const { app, BrowserWindow } = require("electron");
const { setTimeout: wait } = require("node:timers/promises");
const start = performance.now();
const linux = require("../app/linux");
const driver = linux.linux();
linux.linux = () => driver;
driver.open = async () => {
  throw Error("Unexpected portal request");
};
global.fetch = async () => {
  throw Error("Unexpected request");
};
app.setPath("appData", require("node:fs").mkdtempSync("/tmp/voice-launch-"));
require("../app/alpha");
app
  .whenReady()
  .then(async () => {
    for (let i = 0; i < 200; i++) {
      const bar = BrowserWindow.getAllWindows().find(
        (w) => w.isVisible() && w.webContents.getURL().endsWith("bar.html"),
      );
      if (
        bar &&
        (await bar.webContents.executeJavaScript("!!prefs?.localBar"))
      ) {
        console.log("Ready ms", Math.round(performance.now() - start));
        console.log(
          await bar.webContents.executeJavaScript(`(async()=>{
 input.value="open calculator"
 $("command").requestSubmit()
 for(let i=0;i<100;i++){
 await new Promise(requestAnimationFrame)
 if($("answer").textContent.startsWith("Local · calculator"))return $("answer").textContent
 }
 throw Error("Launch failed")
 })()`),
        );
        return app.quit();
      }
      await wait(25);
    }
    throw Error("Expected fresh alpha profile");
  })
  .catch(() => app.exit(1));
