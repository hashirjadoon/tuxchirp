// Short, local-only push-to-talk. Release closes every track before inference.
const hold = $("hold");
let recording;
function discard() {
  const r = recording;
  if (!r) return;
  recording = null;
  clearTimeout(r.timer);
  r.stream?.getTracks().forEach((t) => t.stop());
  r.context?.close();
  hold.setAttribute("aria-pressed", "false");
}
function abortHold() {
  if (!recording) return;
  discard();
  sky.send("stop");
}
async function holdStart() {
  if (recording || voice || !$("settings").hidden) return;
  const r = (recording = { blocks: [] });
  hold.setAttribute("aria-pressed", "true");
  r.timer = setTimeout(abortHold, 15000);
  try {
    if (!(await sky.invoke("holdStart")) || recording !== r) {
      if (recording === r) discard();
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
    if (recording !== r) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    r.stream = stream;
    stream.getAudioTracks()[0].onended = () => {
      if (recording === r) abortHold();
    };
    const ctx = (r.context = new AudioContext({ sampleRate: 16000 }));
    await ctx.audioWorklet.addModule("audio.js");
    if (recording !== r) return;
    const node = new AudioWorkletNode(ctx, "pcm");
    node.port.onmessage = ({ data }) => {
      if (recording === r && r.blocks.length < 750)
        r.blocks.push(new Uint8Array(data));
    };
    ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination);
    await ctx.resume();
    if (recording === r) status("Listening · release to transcribe");
  } catch {
    if (recording === r) {
      discard();
      sky.send("micFailed");
    }
  }
}
function holdEnd() {
  if (!recording) return;
  const { blocks } = recording;
  discard();
  const pcm = new Uint8Array(blocks.length * 640);
  blocks.forEach((b, i) => pcm.set(b, i * 640));
  sky.send("holdEnd", pcm.buffer);
}
hold.onpointerdown = (e) => {
  if (e.isTrusted && e.button === 0) {
    hold.setPointerCapture(e.pointerId);
    holdStart();
  }
};
hold.onpointerup = holdEnd;
hold.onpointercancel = abortHold;
hold.onlostpointercapture = abortHold;
hold.onkeydown = (e) => {
  if (e.isTrusted && e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) holdStart();
  }
};
hold.onkeyup = (e) => {
  if (e.code === "Space") holdEnd();
};
hold.onblur = abortHold;
window.addEventListener("blur", abortHold);
