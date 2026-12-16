const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("chirp", {
  panel: (mode) => ipcRenderer.send("panel", mode),
  close: () => ipcRenderer.send("close-bar"),
  setup: (selection) => ipcRenderer.invoke("setup", selection),
  model: (action) => ipcRenderer.invoke("model", action),
  listen: (language, test) => ipcRenderer.invoke("listen", language, test),
  audio: (id, data) => ipcRenderer.send("audio", id, data),
  question: (data) => ipcRenderer.send("question", data),
  command: (text) => ipcRenderer.send("command", text),
  stop: () => ipcRenderer.send("stop"),
  onState: (fn) =>
    ipcRenderer.on("state", (_, state, message) => fn(state, message)),
});
