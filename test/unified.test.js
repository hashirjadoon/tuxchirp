const test = require("node:test");
const assert = require("node:assert/strict");
const { createSession } = require("../app/tuxchirp/session");
test("a desktop dictation becomes a draft only and cannot request approval", async () => {
  const notices = [];
  const commands = createSession({
    worker: { recognize: async () => "Open Calculator." },
    engine: { execute: assert.fail, cancel() {} },
    approve: assert.fail,
    notify: (...args) => notices.push(args),
  });
  const mic = commands.mic("en", "draft");
  mic.ready();
  for (let i = 0; i < 60; i++)
    mic.push(new Int16Array(320).fill(i < 15 ? 3000 : 0).buffer);
  await new Promise((resolve) => setImmediate(resolve));
  commands.stop();
  assert.deepEqual(notices.at(-1), ["Draft", "Open Calculator."]);
});

test("quiet microphone keeps a low-level phrase and never commits a mid-sentence pause", async () => {
  const events = [];
  let captures = 0;
  const commands = createSession({
    worker: {
      completePhrase: true,
      profile: "fast",
      async recognize(pcm) {
        captures++;
        assert.equal(pcm.length, 640 * (12 + 10 + 20 + 10 + 28));
        return "don't open calculator";
      },
    },
    engine: { execute: assert.fail, cancel() {} },
    approve: assert.fail,
    notify: (...args) => events.push(args),
  });
  const mic = commands.mic("en");
  mic.ready();
  const blocks = (n, level) => {
    for (let i = 0; i < n; i++)
      mic.push(new Int16Array(320).fill(level).buffer);
  };
  blocks(12, 7);
  blocks(10, 180);
  blocks(20, 4);
  assert.equal(captures, 0);
  blocks(10, 210);
  blocks(28, 5);
  await new Promise((resolve) => setImmediate(resolve));
  commands.stop();
  assert.equal(captures, 1);
  assert.equal(events.at(-1)[0], "Failed");
  assert.match(events.at(-1)[1], /No match/);
});
