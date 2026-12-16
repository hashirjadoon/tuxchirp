const el = (id) => document.getElementById(id);
let micId,
  generation = 0,
  stream,
  context,
  testing = false,
  installing = false;
function release() {
  micId = undefined;
  el("signal").value = 0;
  generation++;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  context?.close().catch(() => {});
  context = null;
}
let clearStatus;
function resize() {
  chirp.panel(
    !el("drawer").hidden
      ? "settings"
      : el("feedback").hidden
        ? "compact"
        : "status",
  );
}
function status(state, message) {
  clearTimeout(clearStatus);
  el("feedback").hidden = false;
  resize();
  el("speak").disabled =
    !available ||
    ["Listening", "Awaiting approval", "Processing", "Installing"].includes(
      state,
    );
  if (
    [
      "Completed",
      "Cancelled",
      "Failed",
      "Ready",
      "Test only",
      "Calibration",
    ].includes(state)
  ) {
    clearStatus = setTimeout(
      () => {
        el("feedback").hidden = true;
        resize();
      },
      state === "Failed" ? 9500 : 5500,
    );
  }

  document.body.dataset.state = state;
  el("state").textContent = state;
  el("message").textContent = message;
}
chirp.onState((state, message) => {
  if (state === "Level") {
    el("level").value = message;
    return;
  }
  if (testing && state !== "Release") {
    el("result").textContent = message;
    if (!["Listening", "Processing"].includes(state)) testing = false;
  }
  if (state === "Release") {
    if (micId === message) release();
    return;
  }
  status(state, message);
});
let refreshId = 0,
  available = false;
el("close").onclick = () => {
  release();
  chirp.close();
};
el("settings").onclick = () => {
  el("drawer").hidden = !el("drawer").hidden;
  el("settings").setAttribute("aria-expanded", String(!el("drawer").hidden));
  if (el("drawer").hidden) el("key").value = "";
  resize();
};
el("text").oninput = () => {
  el("run").hidden = !el("text").value.trim();
};

async function refresh(selection) {
  const id = ++refreshId;
  el("speak").disabled = el("preview").disabled = true;
  const info = await chirp.setup(selection);
  if (id !== refreshId) return;
  if (!info) return status("Failed", "Settings unavailable. Try again.");
  const { profile, model } = info.prefs;
  el("profile").value = profile;
  el("variant").value = model;
  const bundled = model === "tiny.en-q5_1";
  el("downloads").hidden = bundled;
  el("tools").textContent = info.missing.length
    ? "Missing tools · " + info.missing.join(", ")
    : "";
  el("model").textContent = !info.worker
    ? "Missing speech worker"
    : info.ready
      ? bundled
        ? "Built-in model · Works offline"
        : "Speech model verified"
      : bundled
        ? "English model missing or damaged"
        : "Download or import ggml-tiny.en.bin";
  el("remove").disabled = !info.ready || bundled;
  available = info.worker && info.ready;
  el("preview").disabled = el("speak").disabled = !available;
  if (!available && el("message").textContent !== "Model removed")
    status("Setup", el("model").textContent);
}
const settings = ["variant", "profile"];
for (const name of settings)
  el(name).onchange = () => {
    release();
    chirp.stop();
    refresh({
      language: "en",
      model: el("variant").value,
      profile: el("profile").value,
    });
  };
for (const action of ["install", "import", "remove"])
  el(action).onclick = async () => {
    if (installing) return;
    release();
    installing = true;
    for (const id of settings) el(id).disabled = true;
    const id = generation;
    status(
      "Processing",
      action === "install" ? "Connecting to model host…" : "Checking model…",
    );
    try {
      const ok = await chirp.model(action);
      if (id === generation)
        status(
          ok ? "Completed" : "Failed",
          ok
            ? action === "remove"
              ? "Model removed"
              : "Model verified"
            : "Cancelled or verification failed. Try importing the matching file.",
        );
    } finally {
      installing = false;
      for (const id of settings) el(id).disabled = false;
      await refresh();
    }
  };
async function listen(test) {
  if (installing) return;
  release();
  testing = test === "calibrate" || test === "preview";
  const version = generation;
  status("Processing", "Starting microphone…");
  const id = await chirp.listen("en", test);
  if (id === undefined || version !== generation) return;
  micId = id;
  const fail = () => {
    if (version === generation) {
      release();
      chirp.audio(id, "failed");
    }
  };
  try {
    const grant = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, noiseSuppression: true },
    });
    if (version !== generation) {
      grant.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = grant;
    const track = stream.getAudioTracks()[0];
    if (!track || track.readyState === "ended") return fail();
    track.onended = fail;
    context = new AudioContext({ sampleRate: 16000 });
    await context.audioWorklet.addModule("../audio.js");
    if (version !== generation) return;
    const node = new AudioWorkletNode(context, "pcm");
    node.onprocessorerror = fail;
    node.port.onmessage = (e) => {
      if (version !== generation) return;
      chirp.audio(id, e.data);
      let energy = 0;
      const pcm = new Int16Array(e.data);
      for (const sample of pcm) energy += sample * sample;
      const meter = el("signal");
      meter.value = Math.max(
        meter.value * 0.88,
        Math.sqrt(energy / pcm.length),
      );
    };
    context
      .createMediaStreamSource(stream)
      .connect(node)
      .connect(context.destination);
    chirp.audio(id, "ready");
    await context.resume();
  } catch {
    fail();
  }
}
for (const mode of ["calibrate", "preview"])
  el(mode).onclick = () => {
    el("level").value = 0;
    el("result").textContent = "";
    listen(mode);
  };
el("test").onclick = () => listen(true);
el("speak").onclick = () => listen(false);
el("stop").onclick = () => {
  el("key").value = "";
  el("result").textContent = "";
  testing = false;
  el("level").value = 0;
  release();
  chirp.stop();
};
document.onkeydown = (e) => {
  if (e.key === "Escape") el("stop").click();
};
document.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  release();
  chirp.command(el("text").value);
  el("text").value = "";
  el("run").hidden = true;
};
window.addEventListener("pagehide", () => {
  release();
  chirp.stop();
});
el("speak").disabled = true;
refresh();
el("provider").onchange = () => {
  el("key").value = "";
  el("key").hidden = el("provider").value !== "openai";
};
el("optional").ontoggle = () => {
  if (!el("optional").open) el("key").value = "";
};
el("ask").onclick = () => {
  if (installing) return;
  release();
  chirp.question({
    provider: el("provider").value,
    model: el("modelName").value,
    text: el("question").value,
    key: el("key").value,
  });
  el("key").value = "";
};
