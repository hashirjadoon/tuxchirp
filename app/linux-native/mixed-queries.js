// Only fixed read-only queries or cancel. Never pass arbitrary transliteration to the executor.
const queries = new Map();
function add(intent, aliases) {
  const frozen = Object.freeze(intent);
  for (const alias of aliases) {
    const key = alias.normalize("NFC");
    if (queries.has(key)) throw new Error("Duplicate query alias");
    queries.set(key, frozen);
  }
}
add({ kind: "battery" }, [
  "بیٹری کتنی ہے",
  "بیٹری کتنی باقی ہے",
  "بیٹری بتاؤ",
  "battery کتنی ہے",
  "बैटरी कितनी है",
  "बैटरी कितनी बची है",
  "battery कितनी है",
  "बैटरी बताओ",
  "battery kitni bachi hai",
  "battery kitni baqi hai",
  "battery kitnee hai",
  "battery kitni hai",
  "battery ka status batao",
  "بیٹری کا status بتاؤ",
]);
add({ kind: "volume", action: "get" }, [
  "آواز کتنی ہے",
  "والیوم کتنا ہے",
  "volume کتنا ہے",
  "آواز کا لیول بتاؤ",
  "आवाज़ कितनी है",
  "आवाज कितनी है",
  "वॉल्यूम कितना है",
  "volume कितना है",
  "volume kitna hai",
  "volume level batao",
  "awaaz kitni hai",
]);
add({ kind: "brightness", action: "get" }, [
  "روشنی کتنی ہے",
  "brightness کتنی ہے",
  "برائٹنس کتنی ہے",
  "ब्राइटनेस कितनी है",
  "brightness कितनी है",
  "रोशनी कितनी है",
  "screen ki brightness kitni hai",
  "brightness kitni hai",
]);
add({ kind: "cancel" }, [
  "رک جاؤ",
  "رہنے دو",
  "کینسل کرو",
  "cancel کرو",
  "रुक जाओ",
  "रहने दो",
  "cancel करो",
  "ruk jao",
]);
function mixedQuery(text) {
  if (typeof text !== "string" || text.length > 160) return null;
  const key = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/ +/g, " ")
    .replace(/^ | $/g, "")
    .replace(/[.?!؟۔।]$/u, "");
  return queries.get(key) || null;
}
module.exports = { mixedQuery };
