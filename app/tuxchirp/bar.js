const el = (id) => document.getElementById(id);
let micId,
  generation = 0,
  stream,
  context,
  testing = false,
  installing = false;
function release() {
  micId = undefined;
  generation++;
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  context?.close().catch(() => {});
  context = null;
}
function status(state, message) {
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
let refreshId = 0;
async function refresh(selection) {
  const id = ++refreshId;
  el("speak").disabled = el("preview").disabled = true;
  const info = await chirp.setup(selection);
  if (id !== refreshId) return;
  if (!info) return status("Failed", "Settings unavailable. Try again.");
  const { language, profile, model } = info.prefs;
  el("language").value = language;
  el("profile").value = profile;
  el("variant").value = model;
  for (const option of el("variant").options)
    option.disabled = language !== "en" && option.value.includes(".en");
  el("source").textContent =
    model === "base-q5_1"
      ? "Download from trustedlake/speech-assets on GitHub."
      : "Download from ggerganov/whisper.cpp on Hugging Face.";

  el("tools").textContent = info.missing.length
    ? "Missing tools · " + info.missing.join(", ")
    : "Desktop tools found. Hardware support varies.";
  el("model").textContent = !info.worker
    ? "Speech worker missing. Reinstall TuxChirp."
    : info.ready
      ? "Speech model verified"
      : "Download or import ggml-" + model + ".bin for speech.";
  el("remove").disabled = !info.ready;
  el("preview").disabled = el("speak").disabled = !info.ready || !info.worker;
}
const settings = ["language", "variant", "profile"];
for (const name of settings)
  el(name).onchange = () => {
    release();
    chirp.stop();
    status("Ready", "Speech settings updated");
    const language = el("language").value;
    let model = el("variant").value;
    if (language !== "en" && model.includes(".en")) model = "base-q5_1";
    refresh({ language, profile: el("profile").value, model });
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
  const id = await chirp.listen(el("language").value, test);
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
    chirp.audio(id, "ready");
    await context.audioWorklet.addModule("../audio.js");
    if (version !== generation) return;
    const node = new AudioWorkletNode(context, "pcm");
    node.onprocessorerror = fail;
    node.port.onmessage = (e) => {
      if (version === generation) chirp.audio(id, e.data);
    };
    context
      .createMediaStreamSource(stream)
      .connect(node)
      .connect(context.destination);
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
