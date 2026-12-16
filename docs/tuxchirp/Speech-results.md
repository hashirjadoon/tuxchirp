## What was measured
400 scored synthetic recognitions using 30 distinct positive clips and 50 distinct negative clips, with clips reused across configurations. 15 English phrases and 25 negative phrases, two FFmpeg Flite voices (slt and rms), mono 16 kHz PCM. Negatives were tested only with Vosk. The scorer runs the unpatched parse function at 033031173550a9ce89f4c7ea96cc3cc981b93092, never any OS actions. For “forty” the intended result is the same as typed “40”. All other positive references use parse on the intended phrase. Thus this score tests speech-to-intent agreement with the current parser, not whether an OS change happened. A miss returned null. Wrong means the text matched a different intent. No voice result below is a benchmark of the shipped alpha.

| CSV / configuration | Correct / 30 | Miss | Wrong | Median ms | p95 ms |
|---|---:|---:|---:|---:|---:|
| speech.csv · tiny.en | 14 | 11 | 5 | 1110 | 1336 |
| speech.csv · base.en | 26 | 4 | 0 | 2392 | 2687 |
| isolated.csv · tiny.en without prior context | 21 | 9 | 0 | 1203 | 1481 |
| isolated.csv · base.en without prior context | 23 | 7 | 0 | 2471 | 2692 |
| no-context.csv · tiny.en repeat | 21 | 9 | 0 | 1175 | 1415 |
| no-context.csv · base.en repeat | 23 | 7 | 0 | 2654 | 2909 |
| short.csv · tiny.en without prior context, audio context 256 | 12 | 18 | 0 | 289 | 12434 |
| short.csv · base.en without prior context, audio context 256 | 20 | 10 | 0 | 406 | 479 |
| vosk.csv · open vocabulary | 21 | 9 | 0 | 121 | 236 |
| vosk.csv · restricted vocabulary | 26 | 3 | 1 | 42 | 66 |

Vosk rejected all 50 negatives in both modes. Restricted mode knew the exact test vocabulary and included [unk]. Its loader warned that “unmute” was missing. Once it transcribed “unmute microphone” as “mute microphone”. The same two mic commands accounted for all four baseline base.en misses. Default tiny.en produced “Open settings” for “Battery status”. Removing previous context prevented all five observed wrong tiny.en intents on this small set. This is a reason to investigate, not proof of causation in the desktop product. Do not ship the reduced audio context just for its median. Check the long tail.

The CPU reported Intel Xeon Platinum 8573C on a shared Linux environment. Some runs overlapped other work, especially both no-context repeats. Whisper timings use a resident whisper.cpp v1.8.2 CPU server, four threads, English, best-of 1, one warmup, whole WAV sent over loopback through JSON response. Vosk 0.3.45 times in-process decoding and finalization of an already captured PCM buffer, after resetting a warm recognizer. No audio duration, endpoint wait, model download, cold start, intent parsing, app dispatch or rendering in either. No real microphones, human accents, background noise or Urdu. Nearest-rank percentiles over all 30 positives including failures. These are exploratory comparisons between different interfaces. Do not advertise these times as voice response times.
