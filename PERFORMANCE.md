# Linux performance and recognition

## Unified Fedora 0.8.0-0.2.alpha

**Do not ship.** The updated local command recognizer matched 32/64 supported synthetic samples (50%), rejected 31 and routed one mute request to a volume query. It rejected all 24 negative samples. In a four-prompt PipeWire check on this laptop, two out of three supported commands matched. Both the unified path and original Opensky missed Brave. The negation was rejected. See [the comparison and limitations](SPEECH-BENCHMARK.md).

The previous build could clip a quiet lead-in or finish too early. The new single-turn English path keeps the lead-in, waits 560 ms after speech and decodes once using a persistent Base English Q5 worker. The worker may retry the same complete audio when its token budget is exhausted. Stop aborts the operation. The local worker never receives screenshots. The app requires a separate user submission of Desktop dictation.

The 88-turn synthetic replay with preselected final audio took 1,492 ms median and 2,883 ms p95 for decoding under competing load. A repeat with fewer competing tasks measured 919 and 1,104 ms with identical intent counts. Neither includes the endpoint, UI, human review or application launch. A one-second response has not been established. The original 40.63% build had a faster response and lower accuracy.

A real-time run with 66 home-voice recordings measured 1,511 ms warm median and 1,610 ms p95 across 64 measurable turns. It matched 19/30 positives and rejected all 36 negatives. Two clips lacked an endpoint. Successful responses alone took 1,511 ms median and 2,937 ms p95. There were no early releases. Approval was simulated and declined immediately. This is a public development set from one speaker. The installed app still needs independent real-world validation.

## Compact English test build · cb3c148

The worker begins loading in parallel with microphone startup. Listening starts after the audio graph connects. Fast mode overlaps recognition with the quiet interval and discards decoder loops. The 360 ms endpoint and separate user review remain deliberate. Instant execution would lose the opportunity to hear a continuation or cancel a proposal.

Six of ten synthetic “Open Calculator” trials reached the correct simulated review in 483 ms median and 899 ms p95. Four were rejected. All 12 negative examples were rejected. Across all 22 turns the warm median was 523 ms and p95 was 1,221 ms. The tail missed the target. No median speedup was demonstrated over the previous compact build. On real recordings the buffered model recognized 87/100 held-out stops and 14/30 development home commands. See [measurement details](SPEECH-BENCHMARK.md). This build is for testing only.

The final 88-turn English replay on the existing synthetic evaluation list reached 479 ms warm median and 855 ms p95, with a 494 ms first turn. Only 26/64 supported samples matched (40.63%). The other 38 were rejected. All 24 negatives were rejected, with zero wrong intents, early releases or missing endpoints. Some trials overlapped tests and packaging. The latency targets passed on this run and the accuracy target failed.

## Milestone 3 · 17 December 2026

**Speech accuracy blocks release.** On a Fedora 44 Intel Core Ultra 5 135U the first real-time English Tiny Q5 Fast replay achieved 402 ms warm median and 1,253 ms p95 over 88 trials. The median passed the 600 ms threshold and the tail missed 1,200 ms. Only 28/64 supported clips were correct (43.75% against 95%). The remaining 36 were rejected. No wrong positive intent or matching negative was seen on this path. A different model, multilingual Tiny Q5, matched two negatives in buffered testing. No real desktop effects were possible in the benchmark.

A repeat with less competing CPU work reached 402 ms median and 508 ms p95. It matched 27/64 (42.19%) and rejected 37, with zero wrong positive intents and all 24 negatives rejected. Both latency targets passed on this run. The p95 target is not yet consistent across loads.

See [the benchmark report](SPEECH-BENCHMARK.md) for the split, CPU, memory, warm and cold timings, alternatives, human recordings and limitations. These measurements include simulated command responses or immediate review refusal. Physical microphone, real speaker command accuracy, desktop dispatch and window paint are still open. The earlier 1,800 ms and 3,347 ms figures came from different hardware and protocols.

### Architecture and tradeoffs

- A persistent local child exchanges bounded PCM and complete transcripts over private pipes. Fast uses four CPU threads and reduced context for short utterances only. Full context uses four threads. Low CPU uses two. Language or model changes invalidate the previous turn. Stop terminates the worker and an idle worker unloads after two minutes.
- Fast begins speculative recognition after four quiet blocks (80 ms) and accepts only after eighteen (360 ms). A resumed utterance discards the pending transcript. Full-context and Low CPU retain 120/260 ms. Lost input, the 15-second limit and cancellation fail closed. A long natural pause or omitted word can still cause a mistaken proposal. Check the trusted dialog.
- The language selector controls recognition. Typed text and final transcripts share the same exact local grammar. The active launch set is English, Spanish, German, Brazilian Portuguese, French and Mandarin. Existing Urdu, Hindi and Roman Urdu text commands remain available. Automatic language detection is optional. No recognition result is forwarded to an assistant as a fallback.

### Verified native routing

The [session tests](test/language-packs.test.js) check denial and approval against fake Linux drivers. They do not establish acoustic accuracy.

| Command                | Approved intent                    |
| ---------------------- | ---------------------------------- |
| Set volume to 30%      | Set output volume to 30%           |
| Baja el volumen al 20% | Set output volume to 20%           |
| Helligkeit auf 60 %    | Set screen brightness to 60%       |
| Pausar a música        | Pause playback                     |
| Ouvre Firefox          | Launch the installed Firefox entry |
| 把音量调到45%          | Set output volume to 45%           |

## Milestone 2 · historical baseline

The 600 ms warm voice-to-result goal was missed. Speech accuracy also blocks release. These measurements are local synthetic experiments, with no actual microphone, Fedora desktop, network inference or human speech.

### Setup

Revision dd2e16c on a shared AMD EPYC 9V74 Cloud runner with a four-CPU quota. Node 24.22.3, whisper.cpp 1.8.2 CPU, ggml-base-q5_1 multilingual model, four threads, greedy best-of one, no previous context and no stochastic fallback. The model is loaded by a persistent child process on first recognition. Audio and transcripts pass through private pipes. The worker exits on Stop or after two minutes idle. No reduced audio context was enabled because the research trials showed accuracy losses. Model size is 59,707,625 bytes. Power profile and hardware thermals were uncontrolled.

### Real-time synthetic command loop

Run `node scripts/benchmark-turn.js /path/to/model.bin slt` and repeat with `rms`. FFmpeg Flite generates “battery status” once per voice. The script feeds 20 ms mono blocks in real time through the same speech session and parser as the bar. It measures from the last block above the speech threshold to a completed application result containing the expected simulated UPower percentage. Each voice reuses one clip, so this tests repeatability, not generalization. Cold includes worker and model start. Timing excludes UI paint, real device and OS bus latency.

| Voice | Cold result | Warm results | Median    | p95       |
| ----- | ----------- | ------------ | --------- | --------- |
| rms   | 2,235 ms    | 10 of 10     | 1,800 ms  | 2,119 ms  |
| slt   | Miss        | 0 of 10      | No result | No result |

The slt diagnostic produced a different spelling of “battery”. Some runs overlapped other CPU work. The first worker with default temperature fallback returned 2 of 10 warm results for slt. Removing randomized retries made this failure repeatable. We retained strict parsing and declined to turn the erroneous transcript into a new alias. Any recognition change needs negative examples as well as positive examples.

### Decode and parse

Run `node scripts/benchmark-linux.js /path/to/model.bin`. Each setting starts a fresh worker with one cold trial followed by 20 scored clips. Two synthetic voices each read seven commands and three negatives. One phrase is Roman Urdu spoken by an English synthesizer. Both settings reuse the same clips. The clock covers already buffered PCM through recognition and parsing. It excludes endpoint detection, action dispatch and rendering. Nearest-rank timings include misses. An earlier overlapping run encountered a worker error during automatic language detection. The final harness counts errors instead of exiting on the first failure.

| Language setting | Cold     | Warm median | Warm p95 | Positive misses | Wrong intents | Worker errors |
| ---------------- | -------- | ----------- | -------- | --------------- | ------------- | ------------- |
| English          | 1,678 ms | 1,633 ms    | 1,912 ms | 4 of 14         | 0             | 0             |
| Automatic        | 3,957 ms | 3,347 ms    | 3,921 ms | 4 of 14         | 0             | 0             |

### Routing and next experiments

The bar starts local recognition after six quiet blocks (120 ms) and waits for thirteen (260 ms) before submitting. Resumed speech discards the early result. No speculative command, screenshot or provider request runs. A fresh Node process ran one cold and 1,000 warm battery queries cycling through “Battery kitni hai?”, “بیٹری کتنی ہے؟”, “बैटरी कितनी है?” and “battery status”. With a constant mocked UPower output, the engine's internal latency was 1.701 ms cold, 0.008 ms median and 0.056 ms p95. This measures parser and routing overhead only.

All seven requested text examples, including “Brightness thori kam karo”, “Volume forty percent kar do”, “Brave kholo” and “Music band karo”, map to tested intents. No speech accuracy claim is made for Urdu, Hindi, code-switching or real speakers. The prior 400-trial research results are separate. Next compare actual Fedora speakers, explicit language selection, model precision and endpoint thresholds against an identical negative set before reducing model size or context.
