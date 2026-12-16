const { test } = require("node:test");
const assert = require("node:assert/strict");
const { parse } = require("../app/linux-native");
for (const [expected, examples] of [
  [
    { kind: "battery" },
    [
      "بیٹری کتنی ہے؟",
      "battery کتنی ہے",
      "बैटरी कितनी है।",
      "Battery कितनी है?",
      "battery kitnee hai",
      "battery kitni hai",
      "battery kitni baqi hai",
      "بیٹری کا status بتاؤ",
      "battery status",
    ],
  ],
  [
    { kind: "volume", action: "get" },
    [
      "آواز کتنی ہے؟",
      "volume کتنا ہے",
      "आवाज़ कितनी है",
      "volume कितना है",
      "volume kitna hai",
      "volume level batao",
      "check volume",
    ],
  ],
  [
    { kind: "brightness", action: "get" },
    [
      "روشنی کتنی ہے۔",
      "brightness کتنی ہے",
      "ब्राइटनेस कितनी है",
      "brightness कितनी है",
      "screen ki brightness kitni hai",
      "brightness kitni hai",
      "check brightness",
    ],
  ],
  [
    { kind: "cancel" },
    ["رک جاؤ", "cancel کرو", "रुक जाओ", "cancel करो", "ruk jao", "cancel"],
  ],
  [
    null,
    [
      "بیٹری مت بتاؤ",
      "बीच में बैटरी कितनी है",
      "don't cancel",
      "رک جاؤ اور کھولو",
      "volume کتنا ہے اور بند کرو",
      "volume कितना है और खोलो",
      "battery کتنی ہے\n",
      "battery کتنی ہے\u202e",
      "battery\u200b कितनी है",
      "battery kitni hai and stop",
      "volume kitna hai 50",
      "آواز کم کرو",
      "वॉल्यूम बढ़ाओ",
      "بیٹری کتنی ہے??",
      "بیٹری کتنی ہے".repeat(25),
      "ब्राइटनेस कितनी नहीं है",
      "'cancel کرو'",
      "رک\tجاؤ",
      "volume کتنی ہے;",
      "battery कितनी है/",
      "battery kitni hai mat batao",
    ],
  ],
]) {
  for (const text of examples)
    test("mixed query " + JSON.stringify(text), () =>
      assert.deepEqual(parse(text), expected),
    );
}
