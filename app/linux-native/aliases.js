// Exact action phrases only. Never transliterate a substring or discard negation.
const aliases = new Map();
for (const [canonical, ...phrases] of [
  [
    "brightness down",
    "brightness thori kam karo",
    "brightness thodi kam karo",
    "روشنی کم کرو",
    "برائٹنس کم کرو",
    "ब्राइटनेस कम करो",
    "brightness कम करो",
  ],
  ["brightness up", "روشنی بڑھاؤ", "ब्राइटनेस बढ़ाओ"],
  ["volume down", "والیوم کم کرو", "वॉल्यूम कम करो"],
  ["volume up", "آواز بڑھاؤ", "आवाज़ बढ़ाओ"],
  ["mute mic", "مائیک بند کرو", "माइक बंद करो"],
  ["unmute mic", "مائیک آن کرو", "माइक चालू करो"],
  [
    "stop music",
    "میوزک بند کرو",
    "म्यूजिक बंद करो",
    "music بند کرو",
    "music बंद करो",
  ],
  ["play music", "گانا چلاؤ", "गाना चलाओ"],
  ["pause music", "گانا روکو", "गाना रोको"],
  ["open brave", "بریو کھولو", "ब्रेव खोलो", "brave کھولو", "brave खोलो"],
  ["open browser", "براؤزر کھولو", "ब्राउज़र खोलो"],
  ["open files", "فائلز کھولو", "फाइलें खोलो"],
  ["power profile", "پاور موڈ بتاؤ", "पावर मोड बताओ"],
])
  for (const phrase of phrases) aliases.set(phrase.normalize("NFC"), canonical);
function alias(text) {
  if (typeof text !== "string" || text.length > 160) return text;
  return (
    aliases.get(
      text
        .normalize("NFC")
        .toLowerCase()
        .replace(/ +/g, " ")
        .replace(/^ | $/g, "")
        .replace(/[.?!؟۔।]$/u, ""),
    ) ?? text
  );
}
module.exports = { alias };
