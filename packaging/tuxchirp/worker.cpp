// One private pipe pair, one utterance at a time. Linux x86_64 little endian.
#include "whisper.h"
#include <cstdint>
#include <iostream>
#include <string>
#include <vector>

int main(int argc, char **argv) {
    if (argc != 3 && argc != 4) return 1;
    auto settings = whisper_context_default_params();
    settings.use_gpu = false;
    auto *ctx = whisper_init_from_file_with_params(argv[1], settings);
    if (!ctx) return 2;
    auto params = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    params.no_context = true;
    const std::string profile = argc == 4 ? argv[3] : "balanced";
    if (profile != "balanced" && profile != "eco" && profile != "fast") return 6;
    params.n_threads = profile == "eco" ? 2 : 4;
    params.no_timestamps = true;
    params.language = argv[2];
    params.greedy.best_of = 1;
    params.temperature_inc = 0.0f; // Never retry an uncertain clip with random sampling.
    params.print_progress = params.print_realtime = params.print_timestamps = false;
    uint32_t size;
    while (std::cin.read(reinterpret_cast<char *>(&size), sizeof(size))) {
        if (size == 0 || size > 32000 * 30 || size % 2) return 3;
        std::vector<int16_t> pcm(size / 2);
        if (!std::cin.read(reinterpret_cast<char *>(pcm.data()), size)) return 4;
        std::vector<float> audio;
        audio.reserve(pcm.size());
        for (auto sample : pcm) audio.push_back(sample / 32768.f);
        // Short-command mode keeps the whole clip plus padding. Never truncate speech.
        params.audio_ctx = profile == "fast" && audio.size() <= 16000 * 5 ? 384 : 0;
        if (whisper_full(ctx, params, audio.data(), audio.size())) return 5;
        std::string result;
        for (int i = 0; i < whisper_full_n_segments(ctx); ++i)
            result += whisper_full_get_segment_text(ctx, i);
        size = result.size();
        std::cout.write(reinterpret_cast<char *>(&size), sizeof(size));
        std::cout << result << std::flush;
    }
    whisper_free(ctx);
}
