const test = require("node:test");
const assert = require("node:assert/strict");
const { parse, createEngine } = require("../app/linux-native");
const { createSession } = require("../app/tuxchirp/session");
const examples = [
  ["Set volume to 30%", "volume 30", "wpctl", "30%"],
  ["Baja el volumen al 20%", "volume 20", "wpctl", "20%"],
  ["Helligkeit auf 60 %", "brightness 60", "brightnessctl", "60%"],
  ["Pausar a música", "pause music", "playerctl", "pause"],
  ["Ouvre Firefox", "open firefox", "gio", "/apps/firefox.desktop"],
  ["把音量调到45%", "volume 45", "wpctl", "45%"],
];
for (const [text, canonical, tool, last] of examples)
  test(text + " requires approval and reaches native dispatch", async () => {
    const calls = [];
    const engine = createEngine({
      platform: "linux",
      lookup: async (id) => (id === "firefox" ? "/apps/firefox.desktop" : null),
      driver: async (name, args) => {
        calls.push([name, ...args]);
        return "vlc";
      },
    });
    let allow = false;
    const session = createSession({
      engine,
      notify() {},
      approve: async (_, intent) => {
        assert.deepEqual(intent, parse(canonical));
        return allow;
      },
    });
    await session.command(text);
    assert.deepEqual(calls, []);
    allow = true;
    await session.command(text);
    assert.equal(calls.at(-1)[0], tool);
    assert.equal(calls.at(-1).at(-1), last);
  });
const canonical = [
  "battery",
  "power profile",
  "balanced mode",
  "mute mic",
  "volume up",
  "brightness down",
  "next track",
  "open calculator",
  "cancel",
  "volume 45",
];
for (const [lang, no, ...inputs] of [
  [
    "es",
    "no ",
    "estado de la batería",
    "perfil de energía",
    "modo equilibrado",
    "silencia el micrófono",
    "sube el volumen",
    "baja el brillo",
    "siguiente canción",
    "abre la calculadora",
    "cancelar",
    "pon el volumen al cuarenta y cinco por ciento",
  ],
  [
    "de",
    "nicht ",
    "Akkustand",
    "Energieprofil",
    "ausgewogener Modus",
    "Mikrofon aus",
    "lauter",
    "Helligkeit verringern",
    "nächster Titel",
    "öffne den Taschenrechner",
    "abbrechen",
    "Lautstärke auf fünfundvierzig Prozent",
  ],
  [
    "pt",
    "não ",
    "nível da bateria",
    "perfil de energia",
    "modo equilibrado",
    "silenciar o microfone",
    "aumentar o volume",
    "baixar o brilho",
    "próxima faixa",
    "abrir a calculadora",
    "cancelar",
    "ajuste o volume para quarenta e cinco por cento",
  ],
  [
    "fr",
    "ne pas ",
    "état de la batterie",
    "profil énergétique",
    "mode équilibré",
    "coupe le micro",
    "augmente le volume",
    "baisse la luminosité",
    "piste suivante",
    "ouvre la calculatrice",
    "annuler",
    "règle le volume à quarante-cinq pour cent",
  ],
  [
    "zh",
    "不要",
    "电池状态",
    "电源模式",
    "平衡模式",
    "关闭麦克风",
    "调高音量",
    "降低亮度",
    "下一首",
    "打开计算器",
    "取消",
    "把音量调到百分之四十五",
  ],
])
  test(lang + " exact language pack, decomposed accents and negation", () => {
    assert.equal(inputs.length, canonical.length);
    inputs.forEach((text, i) => {
      assert.deepEqual(parse(text.normalize("NFD")), parse(canonical[i]), text);
      assert.equal(parse(no + text), null);
      assert.equal(parse(text + " " + inputs[0]), null);
    });
  });
test("cardinal bounds and ambiguous input", () => {
  for (const [text, value] of [
    ["把音量调到４５％。", 45],
    ["le volume à quatre-vingt-dix-neuf pour cent", 99],
    ["lautstärke auf einhundert", 100],
    ["el volumen al veintidós", 22],
    ["set microphone to fifty percent", 50],
  ])
    assert.equal(parse(text).value, value);
  for (const text of [
    "别打开计算器",
    "打开计算器不要",
    "ouvre pas firefox",
    "pausar não",
    "baja el volumen al",
    "Helligkeit auf 0 %",
    "把音量调到101%",
    "音量调到-1",
    "le volume à deux cents",
    "open\u200b firefox",
    "música",
    "öffne",
    "لا",
    "不要 静音",
    "no subas el volumen",
    "brightness 1.2",
    "打开终端；静音",
  ])
    assert.equal(parse(text), null, text);
});

test("relative percentages stay distinct from absolute targets", () => {
  for (const [text, canonical] of [
    ["baja el volumen un veinte por ciento", "decrease volume by 20"],
    ["Helligkeit um zehn Prozent erhöhen", "increase brightness by 10"],
    ["aumente o microfone em quinze por cento", "increase microphone by 15"],
    ["baisse la luminosité de trente pour cent", "decrease brightness by 30"],
    ["把音量调高百分之五", "increase volume by 5"],
  ])
    assert.deepEqual(parse(text), parse(canonical), text);
  for (const text of [
    "把音量调到4 5%",
    "baja el volumen un cero por ciento",
    "Helligkeit um 10 Prozent",
    "baisse la luminosité de moins cinq pour cent",
  ])
    assert.equal(parse(text), null, text);
});
