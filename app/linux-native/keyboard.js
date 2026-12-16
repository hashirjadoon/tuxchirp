// A portal session identifies a monitor, never the receiving window.
// Reject the entire batch before any side effect, including workflow steps.
async function blockKeyboard(steps, signal, review, copy) {
  signal.throwIfAborted();
  const keyboard = steps.find((s) =>
    ["type", "press", "paste"].includes(s.action),
  );
  if (!keyboard) return;
  if (
    steps.length === 1 &&
    keyboard.action === "type" &&
    typeof keyboard.text === "string" &&
    keyboard.text
  ) {
    const accepted = await review(keyboard.text);
    signal.throwIfAborted();
    if (accepted === true) {
      copy(keyboard.text);
      throw Error("Copied for manual insertion. Automatic typing is disabled.");
    }
  }
  throw Error(
    "Paused · Cannot verify the focused window. Use the keyboard manually.",
  );
}
module.exports = { blockKeyboard };
