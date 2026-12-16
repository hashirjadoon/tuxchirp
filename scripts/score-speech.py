"""Offline benchmark only. Run from the checkout. Never invoke a desktop driver."""
import argparse
import array
import base64
import json
import math
from pathlib import Path
import random
import resource
import struct
import subprocess
import time
import wave

PILOT = [
    "battery level", "play music", "open calculator", "mute the microphone",
    "set volume to fifty percent", "brightness up", "open browser", "power profile",
    "!don't play music", "!open", "!tell me a story", "!never mute the microphone",
]
EVAL = [
    "battery status", "check battery", "volume level", "check microphone",
    "screen brightness", "current power profile", "open firefox", "open files",
    "open terminal", "launch calculator", "open settings", "open brave",
    "open visual studio code", "open the calculator", "pause music", "resume",
    "stop music", "next song", "previous track", "toggle playback",
    "playback status", "mute volume", "unmute microphone", "volume up",
    "turn the volume down", "decrease brightness", "increase microphone",
    "set volume to thirty percent", "set brightness to sixty percent",
    "power saver mode", "balanced mode", "performance mode",
    "!do not open firefox", "!never open files", "!do not mute volume",
    "!don't stop music", "!set volume to", "!turn the", "!play music and pause",
    "!what time is it", "!please don't open terminal", "!the battery is low",
    "!open firefox then open files", "!set brightness to two hundred percent",
]
LOCAL = {
    "es": ["baja el volumen al veinte por ciento", "abre firefox", "pausa la música", "!no abras firefox"],
    "de": ["helligkeit auf sechzig prozent", "öffne firefox", "musik pausieren", "!nicht firefox öffnen"],
    "pt": ["pausar a música", "abrir firefox", "aumentar o volume", "!não abrir firefox"],
    "fr": ["ouvre firefox", "coupe le micro", "augmente le volume", "!ne coupe pas le micro"],
    "zh": ["把音量调到百分之四十五", "打开计算器", "暂停音乐", "!不要打开计算器"],
}
parser = argparse.ArgumentParser()
parser.add_argument("model", type=Path)
parser.add_argument("profile", choices=["fast", "balanced", "eco", "vosk", "sherpa", "sphinx"])
parser.add_argument("suite", choices=["pilot", "eval", "human", "speakers", "unseen", "home", "calculator", *LOCAL])
parser.add_argument("--auto", action="store_true")
parser.add_argument("--turns", action="store_true")
parser.add_argument("--compare", choices=["upstream","full","endpoint","unified"],
                    help="Score final audio with original Opensky, untrimmed PCM, old or unified endpoint")
parser.add_argument("--opensky-app", type=Path, help="Reviewed original Opensky app directory")
parser.add_argument("--audio-root", type=Path, help="Local directory with public test recordings")
args = parser.parse_args()
lang = args.suite if args.suite in LOCAL else "en"
clock = time.perf_counter


def corpus():
    if args.suite == "calculator":
        for label in ["open calculator", "!do not open calculator", "!open calculator and open files", "!open"]:
            voices = (["slt", "rms", "awb", "kal", "kal16", "en-us", "en-gb", "en-us+f3", "en-us+m3", "en-gb+f2"]
                      if not label.startswith("!") else ["slt", "rms", "en-us", "en-gb+f2"])
            phrase = label.lstrip("!")
            for voice in voices:
                raw = None
                if voice.startswith("en"):
                    raw = subprocess.check_output(["espeak-ng", "--stdout", "-v", voice, phrase])
                    source = ["-i", "pipe:0"]
                else:
                    source = ["-f", "lavfi", "-i", f"flite=text={phrase}:voice={voice}"]
                yield label, subprocess.check_output(["ffmpeg", "-loglevel", "error", *source,
                    "-ar", "16000", "-f", "s16le", "pipe:1"], input=raw)
        return
    if args.suite == "home":
        if not args.audio_root:
            parser.error("Supply the home-voice-commands FLAC directory via --audio-root")
        manifest = json.loads(Path(__file__).with_name("english-recordings.json").read_text())
        for label, ids in manifest.items():
            for clip in ids:
                data = subprocess.check_output([
                    "ffmpeg", "-loglevel", "error", "-i", str(args.audio_root / (clip + ".flac")),
                    "-ar", "16000", "-ac", "1", "-f", "s16le", "pipe:1"])
                if not data or len(data) > 32000 * 5:
                    raise ValueError("Unexpected clip length")
                yield label, data
        return
    if args.suite in ("speakers", "unseen"):
        root = args.audio_root or args.model.parent / "mini_speech_commands"
        # Exclude every speaker from the earlier 44-clip diagnostic.
        used = set()
        words = ["stop", "go", "left", "no", "down", "up", "right", "yes"]
        for word in words:
            files = sorted((root / word).glob("*.wav"))
            if len(files) != 1000:
                raise ValueError("Expected TensorFlow mini_speech_commands")
            count = 16 if word == "stop" else 4
            used.update(p.name.split("_")[0] for p in files[::len(files)//count][:count])
        for group in ("speakers", "unseen"):
            for word in words:
                remaining = 100 if word == "stop" else 10
                for file in sorted((root / word).glob("*.wav")):
                    speaker = file.name.split("_")[0]
                    if speaker in used:
                        continue
                    used.add(speaker)
                    if group == args.suite:
                        with wave.open(str(file)) as f:
                            if (f.getframerate(), f.getsampwidth(), f.getnchannels()) != (16000, 2, 1):
                                raise ValueError("Expected mono 16 kHz signed PCM")
                            yield "stop" if word == "stop" else "!", f.readframes(f.getnframes())
                    remaining -= 1
                    if not remaining:
                        break
                if remaining:
                    raise ValueError("Not enough distinct speakers")
            if group == args.suite:
                break
        return
    if args.suite == "human":
        for word in ["stop", "no", "go", "up", "down", "left", "right", "yes"]:
            files = sorted((args.model.parent / "mini_speech_commands" / word).glob("*.wav"))
            assert len(files) >= 100
            count = 16 if word == "stop" else 4
            for file in files[::len(files)//count][:count]:
                with wave.open(str(file)) as f:
                    assert (f.getframerate(), f.getsampwidth(), f.getnchannels()) == (16000, 2, 1)
                    yield word if word == "stop" else "!" + word, f.readframes(f.getnframes())
        return
    voice = {"en": "en-us", "zh": "cmn", "pt": "pt-br"}.get(lang, lang)
    phrases = LOCAL.get(args.suite, PILOT if args.suite == "pilot" else EVAL)
    for i, phrase in enumerate(phrases):
        for j in range(1 if args.suite == "pilot" else 2):
            raw = subprocess.check_output([
                "espeak-ng", "--stdout", "-v", voice + ["+m3", "+f3"][j],
                "-s", str([145, 180, 205][(i+j) % 3]), phrase.lstrip("!")])
            data = subprocess.check_output([
                "ffmpeg", "-loglevel", "error", "-i", "pipe:0", "-ar", "16000",
                "-f", "s16le", "pipe:1"], input=raw)
            samples = array.array("h", data)
            rng = random.Random(2*i+j)
            noise = [0, 90, 240][(i//3+j) % 3]
            if noise:
                for k, v in enumerate(samples):
                    samples[k] = min(32767, max(-32768, v + round(rng.gauss(0, noise))))
            yield phrase, samples.tobytes()


def whisper():
    p = subprocess.Popen(["dist/speech/tuxchirp-speech", args.model,
                          "auto" if args.auto else lang, args.profile],
                         stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    def decode(data):
        p.stdin.write(struct.pack("<I", len(data)) + data)
        p.stdin.flush()
        size, = struct.unpack("<I", p.stdout.read(4))
        return p.stdout.read(size).decode().strip()
    return decode, p


def alternative():
    if args.profile == "vosk":
        import vosk
        vosk.SetLogLevel(-1)
        model = vosk.Model(str(args.model))
        def decode(data):
            stream = vosk.KaldiRecognizer(model, 16000)
            words = []
            for i in range(0, len(data), 640):
                if stream.AcceptWaveform(data[i:i+640]):
                    words.append(json.loads(stream.Result())["text"])
            return " ".join(words + [json.loads(stream.FinalResult())["text"]])
    elif args.profile == "sherpa":
        import numpy as np
        import sherpa_onnx
        def component(name):
            return str(min(args.model.glob(name + "*.onnx"), key=lambda f: f.stat().st_size))
        model = sherpa_onnx.OnlineRecognizer.from_transducer(
            tokens=str(args.model / "tokens.txt"), encoder=component("encoder"),
            decoder=component("decoder"), joiner=component("joiner"), num_threads=2)
        def decode(data):
            stream = model.create_stream()
            data += bytes(16000)
            for i in range(0, len(data), 640):
                stream.accept_waveform(16000, np.frombuffer(data[i:i+640], dtype="<i2").astype(np.float32)/32768)
                while model.is_ready(stream):
                    model.decode_stream(stream)
            stream.input_finished()
            while model.is_ready(stream):
                model.decode_stream(stream)
            return model.get_result(stream)
    else:
        import pocketsphinx
        model = pocketsphinx.Decoder()
        def decode(data):
            model.start_utt()
            model.process_raw(data, False, True)
            model.end_utt()
            return model.hyp().hypstr if model.hyp() else ""
    return decode, None


clips = list(corpus())
if args.compare and (args.auto or lang != "en" or args.profile not in ("fast", "balanced", "eco")):
    parser.error("Use English and a Whisper profile for comparisons without --auto")
if args.compare and args.turns and args.compare != "unified":
    parser.error("Real-time comparison requires --compare unified")
if args.compare and not args.turns:
    source = args.opensky_app if args.compare == "upstream" else args.model
    if not source:
        parser.error("Supply --opensky-app and start a local whisper-server")
    payload = [[label, base64.b64encode(data).decode()] for label, data in clips]
    subprocess.run(["node", "scripts/compare-english.js", args.compare, source, args.profile],
                   input=json.dumps(payload).encode(), check=True)
    raise SystemExit
if args.turns:
    if args.profile not in ("fast", "balanced", "eco"):
        parser.error("Use a Whisper profile for turns")
    payload = [[label, base64.b64encode(data).decode()] for label, data in clips]
    subprocess.run(["node", "scripts/score-turns.js", args.model, args.profile,
                    "auto" if args.auto else lang, args.compare or "endpoint"],
                   input=json.dumps(payload).encode(), check=True)
    raise SystemExit
start = clock()
recognize, child = alternative() if args.profile in ("vosk", "sherpa", "sphinx") else whisper()
recognize(clips[0][1])
cold = round(1000*(clock()-start))
who = resource.RUSAGE_CHILDREN if child else resource.RUSAGE_SELF


def cpu():
    r = resource.getrusage(who)
    return r.ru_utime + r.ru_stime


before = cpu()
rows = []
for phrase, audio in clips:
    start = clock()
    text = recognize(audio)
    rows.append([phrase, text, (clock()-start)*1000])
if child:
    peak = int(next(line.split()[1] for line in Path(f"/proc/{child.pid}/status").read_text().splitlines() if line.startswith("VmHWM")))
    child.stdin.close()
    if child.wait() != 0:
        raise RuntimeError("Speech worker failed")
else:
    peak = resource.getrusage(who).ru_maxrss
cost = round(1000*(cpu()-before)/len(rows))
scores = subprocess.check_output(["node", "-e", """
const {parse}=require('./app/linux-native');
const equal=require('node:util').isDeepStrictEqual;
console.log(JSON.stringify(JSON.parse(require('fs').readFileSync(0)).map(([phrase,text])=>{
 const expected=phrase.startsWith('!')?null:parse(phrase);
 if (!expected&&!phrase.startsWith('!')) throw Error(phrase);
 const got=parse(text);
 return equal(expected,got)?expected?'correct':'safe':!got?'reject':expected?'wrong':'falseMatch';
})));
"""], input=json.dumps(rows).encode())
times = sorted(row[2] for row in rows)
labels = json.loads(scores)
print(args.model.name, args.profile, args.suite, "auto" if args.auto else lang,
      {x: labels.count(x) for x in sorted(set(labels))}, "cold/p50/p95 ms", cold,
      *(round(times[math.ceil(len(times)*q)-1]) for q in (.5, .95)),
      "peak MiB", round(peak/1024), "CPU ms/clip", cost, flush=True)
