const test = require("node:test");
const assert = require("node:assert/strict");
const { parse } = require("../app/linux-native");
test("English voice variations map to a single canonical intent", () => {
  for (const [text, canonical] of [
    ["Wait, stop.", "cancel"],
    ["Actually stop!", "cancel"],
    ["cancel that", "cancel"],
    ["Actually, cancel that", "cancel"],
    ["No, cancel that.", "cancel"],
    ["wait stop", "cancel"],
    ["Pause the music.", "pause music"],
    ["Resume the video.", "play music"],
    ["Skip this song.", "next track"],
    ["Can we skip this track?", "next track"],
    ["Louder.", "volume up"],
    ["Quieter.", "volume down"],
    ["Set the volume to thirty-five percent.", "volume 35"],
    ["set brightness to forty five percent", "brightness 45"],
    ["set the microphone to ten percent", "microphone 10"],
  ]) {
    assert.deepEqual(parse(text), parse(canonical), text);
    assert.equal(parse("don't " + text), null);
    assert.equal(parse(text + " then open firefox"), null);
  }
});
test("never strip a device, application, negative, correction or repeated fragment", () => {
  for (const text of [
    "cancel the vacuum",
    "open the microphone page",
    "pause spotify",
    "stop the kitchen speaker",
    "skip this song on spotify",
    "don't pause the video",
    "don't stop",
    "no, pause the current page",
    "mute, no unmute",
    "play music. play music.",
    "wait, stop music",
    "louder in the bedroom",
    "open",
    "set the volume to twenty-",
    "volume up two steps",
    "don't turn down the volume",
    "pause the music on my phone",
    "pause. actually don't",
  ])
    assert.equal(parse(text), null, text);
});

test("only recognition preloads English and Stop discards late microphone frames", () => {
  const { createSession } = require("../app/tuxchirp/session");
  const loads = [];
  const session = createSession({
    engine: { cancel() {}, execute: assert.fail },
    worker: {
      warm: (language) => loads.push(language),
      recognize: assert.fail,
    },
    notify() {},
    approve: assert.fail,
  });
  for (const mode of [true, "calibrate", false, "preview"]) {
    const mic = session.mic("en", mode);
    mic.ready();
    session.stop();
    for (let i = 0; i < 40; i++)
      mic.push(new Int16Array(320).fill(i < 10 ? 5000 : 0).buffer);
  }
  assert.deepEqual(loads, ["en", "en"]);
});
