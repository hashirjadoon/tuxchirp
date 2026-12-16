const { numbers } = require("./numbers");
// Keys are fixed canonical commands in parse.js. Templates only capture a cardinal.
const packs = {
  es: {
    increase: "sube # un @",
    decrease: "baja # un @",
    percent: "por ciento",
    open: ["abre", "abrir", "inicia"],
    apps: [
      "el navegador",
      "los archivos",
      "la calculadora",
      "la configuración",
      "la terminal",
    ],
    levels: ["el volumen", "el micrófono", "el brillo"],
    up: ["sube #", "aumenta #"],
    down: ["baja #", "reduce #"],
    set: [
      "pon # al @",
      "ajusta # al @",
      "baja # al @",
      "sube # al @",
      "# al @",
    ],
    phrases: {
      cancel: "cancelar|cancela|detente",
      battery: "estado de la batería|cuánta batería queda|batería",
      "power profile": "perfil de energía|modo de energía",
      "balanced mode": "modo equilibrado",
      "power saver mode":
        "modo de ahorro de energía|activa el ahorro de energía",
      "performance mode": "modo de rendimiento",
      "mute volume": "silencia el volumen|silencia el sonido",
      "unmute volume": "activa el sonido",
      "mute mic": "silencia el micrófono|apaga el micrófono",
      "unmute mic": "activa el micrófono",
      "play music": "reproduce música|reanuda la música",
      "pause music": "pausa la música|pausar la música",
      "stop music": "detén la música",
      "toggle music": "alternar reproducción",
      "next track": "siguiente canción|pista siguiente",
      "previous track": "canción anterior",
      "playback status": "estado de reproducción",
    },
  },
  de: {
    increase: "# um @ erhöhen",
    decrease: "# um @ verringern",
    percent: "prozent",
    open: ["öffne", "starte"],
    apps: [
      "den browser",
      "dateien",
      "den taschenrechner",
      "die einstellungen",
      "das terminal",
    ],
    levels: ["lautstärke", "mikrofon", "helligkeit"],
    up: ["# erhöhen", "# hoch"],
    down: ["# verringern", "# runter"],
    set: ["# auf @", "stelle die # auf @", "stelle das # auf @"],
    phrases: {
      cancel: "abbrechen|stopp",
      battery: "akkustand|batteriestatus|wie voll ist der akku",
      "power profile": "energieprofil|energiemodus",
      "balanced mode": "ausgewogener modus",
      "power saver mode": "energiesparmodus",
      "performance mode": "leistungsmodus",
      "mute volume": "ton aus|ton stummschalten",
      "unmute volume": "ton an",
      "mute mic": "mikrofon stummschalten|mikrofon aus",
      "unmute mic": "mikrofon an",
      "play music": "musik abspielen|musik fortsetzen",
      "pause music": "musik pausieren|pausiere die musik",
      "stop music": "musik stoppen",
      "toggle music": "wiedergabe umschalten",
      "next track": "nächster titel|nächstes lied",
      "previous track": "vorheriger titel",
      "playback status": "wiedergabestatus",
      "volume up": "lauter",
      "volume down": "leiser",
      "open calculator": "rechner öffnen|öffne rechner",
    },
  },
  pt: {
    increase: "aumente # em @",
    decrease: "diminua # em @",
    percent: "por cento",
    open: ["abra", "abrir", "abre"],
    apps: [
      "o navegador",
      "os arquivos",
      "a calculadora",
      "as configurações",
      "o terminal",
    ],
    levels: ["o volume", "o microfone", "o brilho"],
    up: ["aumentar #", "aumente #"],
    down: ["baixar #", "diminua #"],
    set: ["ajuste # para @", "definir # para @", "coloque # em @", "# em @"],
    phrases: {
      cancel: "cancelar|cancele",
      battery: "estado da bateria|nível da bateria|quanta bateria resta",
      "power profile": "perfil de energia|modo de energia",
      "balanced mode": "modo equilibrado",
      "power saver mode": "modo de economia de energia",
      "performance mode": "modo de desempenho",
      "mute volume": "silenciar o som|silenciar o volume",
      "unmute volume": "ativar o som",
      "mute mic": "silenciar o microfone|desative o microfone",
      "unmute mic": "ativar o microfone",
      "play music": "tocar música|retomar a música",
      "pause music": "pausar a música|pause a música|pausa a música",
      "stop music": "parar a música",
      "toggle music": "alternar reprodução",
      "next track": "próxima faixa|próxima música",
      "previous track": "faixa anterior",
      "playback status": "estado da reprodução",
    },
  },
  fr: {
    increase: "augmente # de @",
    decrease: "baisse # de @",
    percent: "pour cent",
    open: ["ouvre", "ouvrir", "lance"],
    apps: [
      "le navigateur",
      "les fichiers",
      "la calculatrice",
      "les paramètres",
      "le terminal",
    ],
    levels: ["le volume", "le micro", "la luminosité"],
    up: ["augmente #", "monte #"],
    down: ["baisse #", "diminue #"],
    set: ["règle # à @", "mets # à @", "baisse # à @", "# à @"],
    phrases: {
      cancel: "annule|annuler",
      battery: "état de la batterie|niveau de batterie|batterie",
      "power profile": "profil énergétique|mode d'énergie",
      "balanced mode": "mode équilibré",
      "power saver mode": "mode économie d'énergie",
      "performance mode": "mode performance",
      "mute volume": "coupe le son",
      "unmute volume": "rétablis le son",
      "mute mic": "coupe le micro|désactive le microphone",
      "unmute mic": "active le micro|active le microphone",
      "play music": "joue de la musique|reprends la musique",
      "pause music": "mets la musique en pause|pause la musique",
      "stop music": "arrête la musique",
      "toggle music": "basculer la lecture",
      "next track": "piste suivante|chanson suivante",
      "previous track": "piste précédente",
      "playback status": "état de la lecture",
    },
  },
  zh: {
    increase: "把#调高@",
    decrease: "把#调低@",
    percent: "百分之",
    open: ["打开", "启动"],
    apps: ["浏览器", "文件管理器", "计算器", "设置", "终端"],
    levels: ["音量", "麦克风", "亮度"],
    up: ["调高#", "增大#"],
    down: ["调低#", "降低#"],
    set: ["把#调到@", "将#设置为@", "#调到@", "#设为@"],
    phrases: {
      cancel: "取消|停止|算了",
      battery: "电量|电池状态|还剩多少电",
      "power profile": "电源模式|查看电源模式",
      "balanced mode": "平衡模式",
      "power saver mode": "省电模式|开启省电模式",
      "performance mode": "性能模式",
      "mute volume": "静音|关闭声音",
      "unmute volume": "取消静音|打开声音",
      "mute mic": "麦克风静音|关闭麦克风",
      "unmute mic": "打开麦克风|取消麦克风静音",
      "play music": "播放音乐|继续播放",
      "pause music": "暂停音乐|暂停播放",
      "stop music": "停止音乐|停止播放",
      "toggle music": "切换播放状态",
      "next track": "下一首|下一首歌",
      "previous track": "上一首",
      "playback status": "播放状态",
      "open firefox": "打开火狐|打开火狐浏览器",
    },
  },
};
const exact = new Map(),
  settings = [];
for (const [lang, pack] of Object.entries(packs)) {
  const words = numbers(lang);
  for (const [canonical, phrases] of Object.entries(pack.phrases))
    for (const phrase of phrases.split("|")) exact.set(phrase, canonical);
  const apps = [
    "browser",
    "files",
    "calculator",
    "settings",
    "terminal",
    "firefox",
    "brave",
    "code",
    "vs code",
    "visual studio code",
  ];
  for (const verb of pack.open)
    for (const [i, app] of apps.entries())
      exact.set(
        verb + (lang === "zh" ? "" : " ") + (pack.apps[i] ?? app),
        "open " + app,
      );
  for (const [i, kind] of ["volume", "microphone", "brightness"].entries()) {
    const noun = pack.levels[i];
    exact.set(noun, kind);
    exact.set(noun.replace(/^(el|o|le|la) /, ""), kind);
    for (const direction of ["up", "down"])
      for (const pattern of pack[direction])
        exact.set(pattern.replace("#", noun), kind + " " + direction);
    for (const [verb, patterns] of [
      ["set", pack.set],
      ["increase", [pack.increase]],
      ["decrease", [pack.decrease]],
    ]) {
      for (const pattern of patterns) {
        const [prefix, suffix] = pattern.replace("#", noun).split("@");
        settings.push({
          prefix,
          suffix,
          kind,
          verb,
          words,
          percent: pack.percent,
          lang,
        });
      }
    }
  }
}
function localized(text) {
  if (/\p{Script=Han}/u.test(text)) {
    if (/\d \d/.test(text)) return null;
    text = text.replaceAll(" ", "");
  }
  const match = exact.get(text);
  if (match) return match;
  for (const { prefix, suffix, verb, kind, words, percent, lang } of settings) {
    if (!text.startsWith(prefix) || !text.endsWith(suffix)) continue;
    let value = text.slice(prefix.length, text.length - suffix.length);
    if (value.endsWith("%")) value = value.slice(0, -1).trimEnd();
    else if (lang === "zh" && value.startsWith(percent))
      value = value.slice(percent.length);
    else if (value.endsWith(" " + percent))
      value = value.slice(0, -percent.length - 1);
    if (words.has(value)) return verb + " " + kind + " " + words.get(value);
  }
  return null;
}
module.exports = { localized };
