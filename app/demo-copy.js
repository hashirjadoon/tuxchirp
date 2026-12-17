const { Fixture, parse, plan, reserved } = require("./fixture");
const { localModel, endpoint } = require("./local-services");
class CopyDemo {
  constructor(status, review, request = fetch) {
    this.request = request;
    this.status = status;
    this.review = review;
  }
  handles(text) {
    return reserved(text) || !!this.context || !!this.job;
  }
  cancel(keep = false) {
    this.job?.abort();
    this.job = null;
    this.fixture?.stop();
    if (!keep) this.context = null;
  }
  close() {
    this.cancel();
    this.fixture?.close();
  }
  async run(input, speechMs) {
    const previous = this.context;
    this.cancel();
    const job = (this.job = new AbortController());
    const { signal } = job;
    const routeStats = {
      ...(previous?.routeStats ?? { speech: 0, ms: 0, planner: 0 }),
    };
    if (speechMs !== undefined) {
      routeStats.speech++;
      routeStats.ms += speechMs;
    }
    const text = input.trim();
    const speech =
      speechMs === undefined ? "Typed" : "Whisper · " + speechMs + " ms";
    let route = "Local rule";
    try {
      if (/^demo reset$/i.test(text)) {
        this.fixture?.close();
        this.fixture = new Fixture();
        this.model = null;
        return this.status("Fresh sample folders · " + this.fixture.root);
      }
      const select = /^demo model (\S+)$/i.exec(text);
      if (select) {
        this.model = localModel(select[1]) ? select[1] : null;
        return this.status(
          this.model
            ? "Demo planner · " +
                this.model +
                " · " +
                endpoint("ollama") +
                " · demo ask sends text only"
            : "Choose a local Ollama text model.",
        );
      }
      const f = (this.fixture ??= new Fixture());
      if (/^demo status$/i.test(text))
        return this.status("Sample folders · " + f.counts() + "\n" + f.root);
      const pick = /^demo pick ([12]) (Calculus|Statistics)$/i.exec(text);
      const ask = /^demo ask (.+)$/i.exec(text);
      const phrase = ask?.[1] || text;
      let p;
      if (pick)
        p = f.propose(
          /^c/i.test(pick[2]) ? "Calculus" : "Statistics",
          null,
          "Week-0" + pick[1] + ".pdf",
        );
      else if (parse(phrase)) p = f.preview(phrase, previous);
      else if (ask && this.model && speechMs === undefined) {
        this.status(
          "Planning locally · " + this.model + " · command text only",
        );
        const to = await plan(phrase, this.model, signal, (url, opts) => {
          if (url.endsWith("/generate")) routeStats.planner++;
          return this.request(url, opts);
        });
        signal.throwIfAborted();
        route = "Ollama " + this.model + " · text only";
        p = f.propose(to);
      } else
        return this.status(
          "Demo · Try “Copy latest PDF to Calculus”, “Actually, Statistics” or Stop.",
        );
      this.context = { ...p, routeStats };
      const calls =
        routeStats.planner +
        " planner · " +
        routeStats.speech +
        " speech" +
        (routeStats.speech ? " (" + routeStats.ms + " ms)" : "");
      const state = previous ? "Changed" : "Preview";
      const details =
        "Inbox/" +
        p.name +
        " → " +
        p.to +
        "\n" +
        speech +
        " · " +
        route +
        "\n" +
        calls +
        "\nLocal copy · no screen shared";
      this.status(state + " · " + details);
      const reviewStart = performance.now();
      const allowed = await this.review({
        step: { action: "fixture", text: details },
        signal,
      });
      if (signal.aborted) return;
      if (!allowed) return this.status("Stopped · no copy");
      const approved = performance.now();
      const name = f.confirm(p.id);
      const elapsed = performance.now() - approved;
      this.status(
        "Done · verified " +
          name +
          " → " +
          p.to +
          "\n" +
          f.counts() +
          "\n" +
          calls +
          " · " +
          elapsed.toFixed(1) +
          " ms copy · " +
          Math.round(approved - reviewStart) +
          " ms review",
      );
    } catch (error) {
      if (!signal.aborted)
        this.status(
          error.code === "EEXIST"
            ? "Already exists · no overwrite. Use demo reset."
            : error.message.startsWith("Tie.") ||
                error.message.startsWith("No regular")
              ? error.message
              : "Could not verify this request. Check the model or use demo reset.",
        );
    } finally {
      if (this.job === job) {
        this.job = null;
        this.context = null;
        this.fixture?.stop();
      }
    }
  }
}
module.exports = { CopyDemo };
