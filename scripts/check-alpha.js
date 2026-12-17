// Render the real alpha with no desktop access, human approvals or network.
const { app, BrowserWindow } = require("electron");
const { setTimeout: wait } = require("node:timers/promises");
const fs = require("node:fs");
const assert = require("node:assert/strict");
const start = performance.now();
app.setPath("appData", fs.mkdtempSync("/tmp/voice-bench-"));
let requests = 0;
global.fetch = async () => {
  requests++;
  throw Error("offline");
};
const linux = require("../app/linux");
let launches = 0;
linux.linux = () => ({
  launch: async (name) => {
    assert.equal(name, "calculator");
    launches++;
  },
});
require("../app/alpha");
const until = async (fn) => {
  for (let i = 0; i < 500; i++) {
    const value = await fn();
    if (value) return value;
    await wait(5);
  }
  throw Error("Timed out waiting for " + String(fn));
};
function stats(arr) {
  arr.sort((a, b) => a - b);
  return {
    n: arr.length,
    median: arr[Math.ceil(arr.length * 0.5) - 1],
    p95: arr[Math.ceil(arr.length * 0.95) - 1],
  };
}
app
  .whenReady()
  .then(async () => {
    const bar = await until(() =>
      BrowserWindow.getAllWindows().find(
        (w) => w.isVisible() && w.webContents.getURL().endsWith("bar.html"),
      ),
    );
    const run = (code) => bar.webContents.executeJavaScript(code);
    await until(() => run("!!prefs?.localBar && !$('hold').hidden"));
    console.log("Cold main to bar ready ms", performance.now() - start);
    const submit = (line, expected) =>
      run(`(async()=>{
 input.value=${JSON.stringify(line)}
 input.oninput()
 const t=performance.now()
 $("command").requestSubmit()
 for(let i=0;i<120;i++){
 await new Promise(requestAnimationFrame)
 if($("answer").textContent.startsWith(${JSON.stringify(expected)}) && !$("response").hidden){
 await new Promise(requestAnimationFrame)
 return performance.now()-t
 }
 }
 throw Error("Missing status "+$("answer").textContent.slice(0,50))
 })()`);
    const shown = () =>
      BrowserWindow.getAllWindows().find(
        (w) => w.isVisible() && w.webContents.getURL().endsWith("review.html"),
      );
    const samples = { launch: [], preview: [], changed: [], panel: [] };
    for (let i = 0; i < 31; i++) {
      const launch = await submit("open calculator", "Local · calculator");
      const start = performance.now();
      const preview = await submit("Copy latest PDF to Calculus", "Preview");
      await until(shown);
      const panel = performance.now() - start;
      const changed = await submit("Actually, Statistics", "Changed");
      const review = await until(shown);
      assert(
        await review.webContents.executeJavaScript(
          'document.querySelector("#details").textContent.includes("Statistics")',
        ),
      );
      await review.webContents.executeJavaScript(
        'document.querySelector("#allow").click()',
      );
      await wait(20);
      assert(shown(), "Synthetic approval must fail");
      await run('sky.send("stop")');
      await until(() => !shown());
      if (i)
        for (const [name, value] of Object.entries({
          launch,
          preview,
          changed,
          panel,
        }))
          samples[name].push(value);
      else console.log("First samples ms", { launch, preview, changed, panel });
    }
    assert.equal(launches, 31);
    assert.equal(requests, 0);
    console.log(
      "Warm ms",
      Object.fromEntries(
        Object.entries(samples).map(([k, v]) => [k, stats(v)]),
      ),
      "requests",
      requests,
      "main RSS MiB",
      Math.round(process.memoryUsage().rss / 1048576),
    );
    // Avoid depending on the window manager in this offline fixture.
    bar.isFocused = () => true;
    await run('sky.invoke("holdStart")');
    await until(() =>
      run('$("answer").textContent.includes("whisper-server")'),
    );
    assert.equal(requests, 1);
    console.log("Missing Whisper failed closed");
    const calls = [];
    global.fetch = async (url, opts) => {
      const u = new URL(url);
      assert.equal(u.hostname, "127.0.0.1");
      assert.equal(opts.redirect, "error");
      calls.push(u.pathname);
      return Response.json(
        u.pathname === "/health"
          ? { status: "ok" }
          : { text: "Open calculator." },
      );
    };
    assert(await run('sky.invoke("holdStart")'));
    await run('sky.send("holdEnd",new Int16Array(3200).fill(800).buffer)');
    await until(() => launches === 32);
    assert.deepEqual(calls, ["/health", "/inference"]);
    console.log("Simulated PCM crossed IPC and dispatched once");
    app.quit();
  })
  .catch((e) => {
    console.error(e);
    app.exit(1);
  });
