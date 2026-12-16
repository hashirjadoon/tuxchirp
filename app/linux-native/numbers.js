// Generate exact cardinal forms once. No partial number parsing or rounding.
const forms = {
  es: [
    "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve",
    "veinte treinta cuarenta cincuenta sesenta setenta ochenta noventa",
    "cien",
  ],
  pt: [
    "zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove",
    "vinte trinta quarenta cinquenta sessenta setenta oitenta noventa",
    "cem",
  ],
  de: [
    "null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn",
    "zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig",
    "einhundert",
  ],
  fr: [
    "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf",
    "vingt trente quarante cinquante soixante soixante quatre-vingt quatre-vingt",
    "cent",
  ],
};
function numbers(lang) {
  const map = new Map();
  for (let n = 0; n <= 100; n++) {
    map.set(String(n), n);
    let t = Math.floor(n / 10),
      u = n % 10;
    if (lang === "zh") {
      const digits = "零一二三四五六七八九";
      map.set(
        n === 100
          ? "一百"
          : n < 10
            ? digits[n]
            : (t === 1 ? "" : digits[t]) + "十" + (u ? digits[u] : ""),
        n,
      );
      continue;
    }
    const [small, tens, hundred] = forms[lang],
      units = small.split(" ");
    let word = units[n] ?? (n === 100 ? hundred : tens.split(" ")[t - 2]);
    if (!units[n] && n < 100) {
      if (lang === "fr") {
        if (t === 7 || t === 9) u += 10;
        if (n === 80) word += "s";
        if (u) word += ([1, 11].includes(u) && t < 8 ? " et " : "-") + units[u];
      } else if (u && lang === "de")
        word = (u === 1 ? "ein" : units[u]) + "und" + word;
      else if (u) word += (lang === "es" ? " y " : " e ") + units[u];
    }
    map.set(word, n);
    if (lang === "fr") map.set(word.replaceAll("-", " "), n);
  }
  if (lang === "de") map.set("hundert", 100);
  if (lang === "pt") map.set("catorze", 14);
  return map;
}
module.exports = { numbers };
