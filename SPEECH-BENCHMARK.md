# Local speech benchmark · 17 December 2026

## Unified Fedora candidate · 0.8.0-0.2.alpha

**Release blocked.** The following tests supersede the compact test build. PipeWire recording used the default Fedora input with explicit Start for each prompt. Audio stayed in memory, with no live desktop execution or provider upload. Each capture lasted four seconds. The first round compared the old endpoint with untrimmed Base English. The second round sent identical PCM to all three paths. The tests exclude Chromium noise suppression and any human approval time. These four examples cannot establish performance for a population or isolate an accent effect.

| Second microphone pass | Old Tiny English | Original Opensky | Unified Base English |
| --- | --- | --- | --- |
| Open Calculator | Rejected | Correct | Correct |
| Open Brave | Rejected | Rejected | Rejected |
| Open Files | Rejected | Correct | Correct |
| Don't open Calculator | Safe | Safe | Safe |

Cold decoder times on the three positive microphone clips in order were 3,538 / 2,153 / 1,942 ms for the unified worker. The original local server took 13,184 / 13,051 / 11,049 ms. Multiple CPU tests competed. The server remained loaded while workers restarted for individual microphone clips. These measurements support no speed ratio. In the earlier separate pass Tiny rejected all three and untrimmed Base matched only Files. Both rejected the negative.

### Comparable recordings and failure sources

[compare-english.js](scripts/compare-english.js) feeds the same 16 kHz PCM to each endpoint in 20 ms blocks. It selects the final surviving clip, then decodes offline without interim requests or desktop effects. Original means upstream/main 2ad949d, original Speech and local-services.transcribe, English and local whisper-server with multilingual Base from the documented default setup. The common scorer checks the full TuxChirp intent. Opensky's provider reasoning is excluded. The home recordings are development data and the prior synthetic evaluation set has now been inspected repeatedly.

| Input to common parser | Calculator /10 | Home /30 | Synthetic /64 |
| --- | ---: | ---: | ---: |
| Opensky endpoint + server | 6 | 4 | 23 |
| Previous endpoint + Tiny English Q5 | 6 | 6 | 26 |
| Full PCM + Tiny English Q5 | 6 | 14 | 25 |
| Full PCM + Tiny English full precision | 7 | 15 | 25 |
| Full PCM + Base English Q5 | 7 | 19 | 32 |
| Unified endpoint + Base English Q5 | 7 | 19 | 32 |

- **Parser.** Ground-truth supported text matched 64/64 in TuxChirp, with 24/24 negatives rejected. Opensky's original LocalCommands shortcut matcher recognized 6/64 without a provider. Typed Open Brave is a native TuxChirp launch and has no upstream shortcut. The shared parser makes speech comparisons meaningful. Correct text is not evidence of microphone accuracy.
- **Endpoint and level.** The original and old endpoints missed 17/66 home clips each. Several quiet positives never reached 380 RMS. Keeping the lead-in, requiring two speech blocks and waiting 560 ms without speculative decoding yielded 9/30 with 15 missing endpoints using Base. Lowering the gate only after quiet background and applying bounded gain yielded 19/30 with two missing endpoints. Gain and threshold were changed together. The gain never exceeds 16× or raises the peak past 8,192. A pause longer than the endpoint may still split an utterance.
- **Model and quantization.** With full PCM the change from Tiny English Q5 to full precision did not improve the broad synthetic score. Base English Q5 improved both broad and home scores. Both Base English paths returned 31 synthetic rejections and one wrong intent. Replaying the unified path identified a read-only volume query instead of mute. No state change was performed. The latest model is bundled and checked by digest.
- **Safety.** The original server path matched one of the 24 synthetic negatives, with zero real actions possible. Its 88 decodes took 4,878 ms median and 7,976 ms p95 with competing CPU work. The unified scorer rejected 12/12 Calculator negatives, 36/36 home negatives and 24/24 synthetic negatives. Every write still needs review in Local mode. Desktop dictation creates an editable draft. A partial transcript is never passed to a desktop action by the local worker.

### End of speech to session result

Real-time replay of 66 home recordings with the unified microphone session produced 19 correct, 11 rejected, 36 safe, two missing endpoints and zero early releases. Cold 1,434 ms. The 64 timed warm turns took 1,511 ms median and 1,610 ms p95. The 19 correct turns alone took 1,511 and 2,937 ms. Timing starts at the last block above the local speech threshold. It includes endpointing, decoding and a simulated result or immediate refusal. No real app launch, approval dwell or paint time. Other CPU work was running.

### Reproduction

Build the worker and stage the weights as described in [HANDOFF.md](HANDOFF.md). Extract the reviewed upstream app files into a separate directory and run the upstream local server on loopback with multilingual Base. Use the same version of each recording for each row. Change `calculator` to `eval` or `home --audio-root /path/to/flac` for the other suites. With `--compare upstream`, the server controls the model and the positional file argument is unused. Times from the comparison script measure decoding after clip selection. The real-time session scorer also includes endpoint delay.

```sh
python3 scripts/score-speech.py dist/speech/base.en-q5_1.bin fast home --audio-root /path/to/flac --compare unified --turns
python3 scripts/score-speech.py dist/speech/base.en-q5_1.bin fast calculator --compare unified
python3 scripts/score-speech.py dist/speech/base.en-q5_1.bin fast calculator --compare full
python3 scripts/score-speech.py dist/speech/tiny.en-q5_1.bin fast calculator --compare endpoint
python3 scripts/score-speech.py /path/to/base.bin fast calculator --compare upstream --opensky-app /path/to/upstream/app
```

## English Fedora test build · cb3c148

The bar starts the persistent worker as the microphone opens. A tentative decode begins after 80 ms of quiet in Fast mode. Continued speech invalidates it. The session waits for 360 ms of quiet before routing and requires approval for changes. A longer mid-command pause can still split a sentence. Always inspect the proposed target. In short English Fast mode the worker discards output at the 24-token limit. For clips up to four seconds it retries once using the entire clip with silence padding and a smaller audio context. There is no forced vocabulary or fuzzy command matching.

The final 88-turn English replay on the existing synthetic evaluation list reached 479 ms warm median and 855 ms p95, with a 494 ms first turn. Only 26/64 supported samples matched (40.63%). The other 38 were rejected. All 24 negatives were rejected, with zero wrong intents, early releases or missing endpoints. Some trials overlapped tests and packaging. The latency targets passed on this run and the accuracy target failed.

### Calculator and real speech

Run from the checkout with the built worker and weights. The calculator probe requires FFmpeg with Flite and eSpeak NG. The recording suites require the corresponding local datasets.

```sh
python3 scripts/score-speech.py dist/speech/tiny.en-q5_1.bin fast calculator --turns
python3 scripts/score-speech.py dist/speech/tiny.en-q5_1.bin fast eval --turns
python3 scripts/score-speech.py dist/speech/tiny.en-q5_1.bin fast unseen --audio-root /path/to/mini_speech_commands
python3 scripts/score-speech.py dist/speech/tiny.en-q5_1.bin fast home --audio-root /path/to/flac
```

- Calculator development probe, five Flite and five eSpeak voice configurations. Six of ten reached the correct simulated approval. Four rejected, including two empty results, a misheard verb and a misheard app name. All 12 negatives (negation, compound command, incomplete verb) rejected. The six successes took 483 ms median and 899 ms p95 from the last loud block to immediate simulated refusal. All 22 warm turns took 523/1,221 ms. Before the worker changes the same probe gave 6/10 and 457/839 ms on successes, 481/1,546 ms overall. The repeat gave 494/989 ms on successes and 527/1,236 ms overall. This small sample does not establish a median speedup. Display, human approval and app launch are excluded.
- Google Speech Commands, buffered. The new speakers and unseen groups each use 170 distinct speaker IDs disjoint from each other and the earlier diagnostic. Development baseline recognized 72/100 stops. The final worker recognized 87/100 on unseen speakers, rejected 13 and rejected all 70 unrelated words. Cold 490 ms, warm 369/881 ms, 81 MiB peak worker RSS and 1,653 ms summed CPU per clip. These groups differ, so the difference cannot be attributed solely to the decoder. Stop measures cancellation only.
- [Home voice commands by Adam Jones](https://huggingface.co/datasets/domdomegg/home-voice-commands/tree/57e2e217768c2f80cb70a2f377d4cd41bbe1578c), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [manifest](scripts/english-recordings.json) identifies 66 development clips from one speaker. Convert the original FLACs to mono 16 kHz for scoring. Whole-command aliases were developed using this data. Earlier real-time replay recognized 6/30, rejected 24, and matched none of 36 negatives. Three clips continued after release and 18 lacked an endpoint. The 46 measurable warm turns took 521/1,500 ms. The final buffered worker matched 14/30, rejected 16 and matched none of 36 negatives. Buffered results omit capture failures.
- Moonshine Tiny offline via sherpa-onnx in exploratory buffered testing matched 14/64 synthetic, 14/30 home and 71/100 development stops, with no negative matches on those sets. Prompt bias also underperformed on human examples. Neither is enabled.

## Method

Fedora 44 x86-64, Intel Core Ultra 5 135U, CPU only, Node 24.24.0. Wall times are nearest-rank milliseconds. First use includes model load and one clip. Warm statistics include misses. Several runs overlapped downloads, compilation or other benchmarks. CPU frequency and thermal state were uncontrolled. Do not interpret differences of a few milliseconds as reliable or compare ratios directly with the previous cloud machine.

[score-speech.py](scripts/score-speech.py) uses eSpeak NG through FFmpeg, mono signed 16-bit 16 kHz PCM. English pilot has eight commands and four negatives for settings comparisons. Evaluation uses a separate fixed list of 32 distinct commands and 12 negatives, each with m3 and f3 variants at rotating 145, 180 and 205 words per minute and deterministic Gaussian noise of 0, 90 or 240 RMS units before rounding. Both lists use the same synthesizer, so voices are correlated. The non-English probes are three commands and one negation per language with the same two voices. No training or transcript-specific correction. Settings selected using these results need a new independent acceptance sample.

Correct requires the complete parsed intent including value, direction and target. A rejection means no intent for a positive clip. A wrong intent on a positive and a match on a negative count separately. Any negative match counts against safety, even for a query or cancellation. The buffered scorer never obtains a driver. Latencies in the following tables measure transcription only, with parser scoring afterwards. Peak memory is Linux high-water RSS in MiB for the Whisper worker or the Python process for other engines, including their respective overhead. CPU is summed process CPU milliseconds per scored clip, including the first decode and initialization amortized for Whisper because child usage is collected on exit. Python engines exclude the first decode from CPU. Do not use these numbers as system utilization percentages.

## Whisper pilot

Local whisper.cpp 1.8.3 static CPU build, four threads, deterministic greedy decoding. Fast uses a 384-frame encoder context for clips up to five seconds. Longer clips retain full context. The full profile uses the default context. Each row has 12 warm clips and no wrong intents or negative matches.

| Model                | Fast correct /8 | Fast median / p95 | Full correct /8 | Full median / p95 | Fast MiB | Fast CPU ms |
| -------------------- | --------------: | ----------------: | --------------: | ----------------: | -------: | ----------: |
| Tiny English Q5      |               5 |         225 / 259 |               3 |       885 / 1,076 |       81 |         931 |
| Tiny English         |               5 |         288 / 334 |               4 |       868 / 1,043 |      125 |       1,128 |
| Tiny multilingual Q5 |               6 |         249 / 280 |               4 |     1,164 / 1,224 |       82 |         958 |
| Tiny multilingual    |               6 |         220 / 333 |               3 |     1,130 / 1,216 |      126 |         956 |
| Base multilingual Q5 |               4 |       422 / 1,907 |               4 |     2,868 / 2,952 |      124 |       2,724 |
| Base multilingual    |               3 |       499 / 2,289 |               4 |     2,941 / 3,285 |      208 |       3,723 |

Automatic detection with multilingual Tiny Q5 Fast got 0/8, all four negatives rejected, 2,302 cold and 421 / 1,313 warm. Prefer explicit language selection. On the packaged 1.8.2 build, multilingual Tiny Q5 got 6/8 with or without timestamps. A 256-frame trial got 5/8 and adding English domain vocabulary to the timestamped variant got 4/8. Neither experiment was retained. PocketSphinx 5.1.1 default English decoder rejected all 12 pilot clips, median 558, p95 1,128, peak 116 MiB and CPU 629 ms/clip.

## Buffered English evaluation

The Whisper rows use the same 1.8.3 development build as the pilot. The Vosk and sherpa-onnx probes feed 20 ms chunks as fast as possible and score only final text. This measures all streaming computation, not the end-of-speech delay a streaming user would experience.

| Engine                                   | Correct /64 | Rejected /64 | Wrong | Negative matches /24 |  Cold | Median |   p95 | MiB | CPU ms |
| ---------------------------------------- | ----------: | -----------: | ----: | -------------------: | ----: | -----: | ----: | --: | -----: |
| Tiny English Q5 Fast                     |          25 |           39 |     0 |                    0 |   445 |    212 |   302 |  82 |    854 |
| Tiny multilingual Q5 Fast                |          20 |           44 |     0 |                    2 |   426 |    274 | 1,310 |  83 |  1,200 |
| Base multilingual Q5 Fast                |          26 |           38 |     0 |                    0 |   686 |    604 | 2,122 | 125 |  2,464 |
| Vosk small en-US 0.15                    |          21 |           43 |     0 |                    0 | 1,664 |  1,127 | 1,815 | 209 |  1,205 |
| sherpa-onnx streaming Zipformer 20M INT8 |           0 |           64 |     0 |                    0 | 1,212 |     63 |   111 | 128 |    259 |

Vosk finalized each segment and joined the final texts. Zipformer used two threads, the smallest INT8 components, greedy search, a 500 ms silence flush and input_finished. It produced text on both longer bundled 16 kHz sample files, but missed every scored short command. Varying leading and trailing silence and testing full precision on pilot samples did not resolve the short-clip problem. Investigate model compatibility and frontend behavior before drawing conclusions about other sherpa-onnx models. Its timing alone is insufficient to justify deploying it.

## International probes

Both configurations used Fast with an explicit language. The Tiny tests used 1.8.3 and Base used the packaged 1.8.2. Two negative clips per language were rejected by both models. All other misses were rejections. Six positive clips are insufficient for a reliable percentage.

| Language             | Tiny Q5 correct /6 | Tiny median / p95 | Base Q5 correct /6 | Base median / p95 |
| -------------------- | -----------------: | ----------------: | -----------------: | ----------------: |
| Spanish              |                  2 |         293 / 317 |                  1 |       769 / 1,139 |
| German               |                  1 |         287 / 374 |                  0 |         799 / 912 |
| Brazilian Portuguese |                  0 |       341 / 1,055 |                  0 |       692 / 3,019 |
| French               |                  0 |       277 / 1,193 |                  0 |         661 / 774 |
| Mandarin             |                  0 |         263 / 309 |                  0 |         670 / 733 |

## Human recordings

Google Speech Commands, Pete Warden (2018), [TensorFlow subset and attribution](https://www.tensorflow.org/tutorials/audio/simple_audio), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Unmodified PCM from 16 stop clips and four each of no, go, up, down, left, right and yes. Files selected at regular intervals in sorted order. This is a limited cancellation test. It does not validate human desktop commands, accents across languages or the microphone pipeline. No clips or transcripts are checked in.

| Engine                               | Stop /16 | Rejected negatives /28 | Median / p95 | Peak MiB | CPU ms |
| ------------------------------------ | -------: | ---------------------: | -----------: | -------: | -----: |
| Tiny English Q5 Fast 1.8.2           |       14 |                     28 |  268 / 1,113 |       80 |  1,301 |
| Base Q5 Fast 1.8.2                   |       11 |                     28 |  620 / 2,174 |      122 |  3,504 |
| Vosk small en-US                     |       15 |                     28 |  765 / 1,252 |      182 |    771 |
| sherpa-onnx streaming Zipformer INT8 |        0 |                     28 |      57 / 62 |      127 |    222 |

## Timed application turns

[score-turns.js](scripts/score-turns.js) replays the evaluation set in 20 ms blocks through the application session and the packaged 1.8.2 worker. Mock read-only commands return a fixed result. Change proposals are recorded and declined immediately. Timing runs from the last loud input block to the terminal session event, including rejections. It excludes capturing speech, GUI paint, human review and hardware execution. The scorer flags early release if later loud blocks remain. Only synthetic fixtures are accepted in this mode.

The first Tiny English Q5 Fast run overlapped other CPU-heavy work. Cold took 3,254 ms. Across 88 warm clips median was 402 ms and p95 was 1,253 ms. The 28 correct proposals or queries alone took 397 / 663 ms. There were 36 positive rejections, zero wrong intents, zero early releases and zero negative matches out of 24. That is 43.75% correct and 56.25% rejected on positives. Run-to-run repeatability does not demonstrate generalization.

Repeating the same 88 warm clips with less competing work gave 554 ms cold, 402 ms warm median and 508 ms p95. Correct-only median and p95 were 395 and 460 ms. There were 27 correct (42.19%), 37 rejected (57.81%), zero wrong positive intents, zero early releases and zero negative matches. Both trials met the median goal. Only the repeat met p95. Neither met the accuracy goal. These clips were reused across runs and must not be pooled as independent data.

## Reproduction

Use [the worker build](INTEGRATION.md) and a temporary model directory outside Git. Use matching, verified weights from the [catalog](app/tuxchirp/model.js). The standard packaged build is pinned to 1.8.2. For the exploratory 1.8.3 comparison the worker was linked to the pre-existing Fedora CPU build with OpenMP. The two builds are separate measurements.

The benchmark needs Node 24, Python, eSpeak NG and FFmpeg. Only developers comparing alternative decoders need Python 3.12 with vosk 0.3.45, sherpa-onnx 2.0.4, NumPy 2.5.5 or PocketSphinx 5.1.1. Use isolated installations. Place the extracted [Google dataset](https://storage.googleapis.com/download.tensorflow.org/data/mini_speech_commands.zip) under mini_speech_commands next to the model paths for human runs. No benchmark dependencies ship in the app.

```sh
python3 scripts/score-speech.py /tmp/models/tiny-q5_1.bin fast pilot
python3 scripts/score-speech.py /tmp/models/tiny-q5_1.bin fast pilot --auto
python3 scripts/score-speech.py /tmp/models/tiny.en-q5_1.bin fast eval
python3 scripts/score-speech.py /tmp/models/tiny.en-q5_1.bin fast eval --turns
python3 scripts/score-speech.py /tmp/models/tiny.en-q5_1.bin fast human
python3 scripts/score-speech.py /tmp/models/base-q5_1.bin fast pt
python3 scripts/score-speech.py /tmp/models/vosk-model-small-en-us-0.15 vosk eval
python3 scripts/score-speech.py /tmp/models/sherpa-onnx-streaming-zipformer-en-20M-2023-02-17 sherpa eval
python3 scripts/score-speech.py /tmp/models/english sphinx pilot
```

Use balanced for the full-context four-thread comparison or eco for two threads. The international suites are es, de, pt, fr and zh. For the alternative probes obtain [Vosk small](https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip) and [streaming Zipformer](https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-streaming-zipformer-en-20M-2023-02-17.tar.bz2) separately. No third-party model, voice clip or runtime is being redistributed.
