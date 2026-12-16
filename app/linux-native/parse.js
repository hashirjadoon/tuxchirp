// Only whole utterances match. Captured text never names an executable.
const phrases = new Map();
function register(intent, ...aliases) {
  for (const alias of aliases) phrases.set(alias, Object.freeze(intent));
}

register(
  { kind: "cancel" },
  "cancel",
  "stop",
  "stop command",
  "cancel command",
  "never mind",
  "cancel karo",
  "rehne do",
  "ruk jao",
);
register(
  { kind: "battery" },
  "battery",
  "battery status",
  "check battery",
  "what is my battery level",
  "battery level",
  "how much battery is left",
  "is my laptop charging",
  "battery kitni hai",
  "battery batao",
  "charging ho rahi hai",
);
register(
  { kind: "profile" },
  "power profile",
  "current power profile",
  "power mode batao",
);
for (const profile of ["power-saver", "balanced", "performance"]) {
  const name = profile.replace("-", " ");
  register(
    { kind: "profile", profile },
    name + " mode",
    "set power profile to " + name,
    "set power profile to " + profile,
    "switch to " + name + " mode",
    name + " mode lagao",
    name + " mode chalao",
  );
}

for (const [action, ...aliases] of [
  [
    "play",
    "resume",
    "play music",
    "music chalao",
    "gana chalao",
    "gaana chalao",
  ],
  ["pause", "pause music", "music roko", "gana roko", "gaana roko"],
  ["play-pause", "toggle playback", "toggle music"],
  ["stop", "stop music", "music band karo"],
  ["next", "next track", "next song", "agla gana", "agla gaana"],
  [
    "previous",
    "previous track",
    "previous song",
    "pichla gana",
    "pichla gaana",
  ],
  ["status", "playback status", "music status batao"],
])
  register(
    { kind: "media", action },
    ...(action === "stop" ? [] : [action]),
    ...aliases,
  );

for (const [app, ...names] of [
  ["firefox", "browser"],
  ["files", "file manager"],
  ["calculator", "calculator app"],
  ["settings", "system settings"],
  ["terminal", "console"],
]) {
  for (const name of [app, ...names])
    register(
      { kind: "launch", app },
      "open " + name,
      "launch " + name,
      "start " + name,
      name + " kholo",
      name + " chalao",
    );
}

const levels = {
  volume: ["volume", "sound", "awaaz", "awaz"],
  microphone: ["microphone", "mic"],
  brightness: ["brightness", "screen brightness", "roshni"],
};

const levelNames = new Map();
for (const [kind, names] of Object.entries(levels)) {
  for (const name of names) {
    levelNames.set(name, kind);
    register(
      { kind, action: "get" },
      name,
      name + " level",
      "check " + name,
      name + " kitni hai",
      name + " batao",
    );
    if (kind !== "brightness") {
      register(
        { kind, action: "mute" },
        "mute " + name,
        "mute the " + name,
        name + " mute karo",
        name + " band karo",
      );
      register(
        { kind, action: "unmute" },
        "unmute " + name,
        "unmute the " + name,
        name + " unmute karo",
        name + " on karo",
      );
    }
    for (const [action, verb, urdu] of [
      ["up", "increase", "barhao"],
      ["down", "decrease", "kam"],
    ]) {
      register(
        { kind, action, value: 5 },
        name + " " + action,
        "turn " + name + " " + action,
        "turn " + action + " the " + name,
        "turn " + action + " " + name,
        verb + " " + name,
        name + " " + urdu + " karo",
        name + (action === "up" ? " badhao" : " ghatao"),
        name + " " + urdu,
        name + (action === "up" ? " barha do" : " kam kar do"),
      );
    }
  }
}
register({ kind: "volume", action: "mute" }, "mute");
register({ kind: "volume", action: "unmute" }, "unmute");

function parse(text) {
  if (
    typeof text !== "string" ||
    text.length > 160 ||
    /[^a-zA-Z0-9 %?!.\-]/.test(text)
  )
    return null;
  const normalized = text
    .toLowerCase()
    .trim()
    .replace(/ +/g, " ")
    .replace(/[?!.]$/, "")
    .replace(/^(?:please |can you |could you |zara )/, "")
    .replace(/ please$/, "");
  const exact = phrases.get(normalized);
  if (exact) return exact;

  const match = normalized.match(
    /^(?:(set|increase|decrease) (?:the )?)?([a-z]+(?: [a-z]+)??) (?:(to|by) )?(0|[1-9][0-9]{0,2})(?: ?%| percent)?(?: (kar do|karo|pe set karo|barhao|kam karo))?$/,
  );
  if (!match) return null;
  const [, verb, name, prep, digits, end] = match;
  const kind = levelNames.get(name);
  if (!kind) return null;
  const value = Number(digits);
  const relative = verb === "increase" || verb === "decrease";
  if (
    value > 100 ||
    (relative && prep === "to") ||
    (!relative && prep === "by") ||
    ((verb || prep) && end)
  )
    return null;
  let action = "set";
  if (verb === "increase" || end === "barhao") action = "up";
  if (verb === "decrease" || end === "kam karo") action = "down";
  if (!value && (kind === "brightness" || action !== "set")) return null;
  return { kind, action, value };
}
module.exports = { parse };
