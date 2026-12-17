// Only the two seeded files can be read. Directory descriptors pin all parents.
const fs = require("node:fs");
const { O_DIRECTORY, O_NOFOLLOW, O_NONBLOCK, O_CREAT, O_EXCL, O_RDWR } =
  fs.constants;
const { randomUUID } = require("node:crypto");
const { endpoint, localModel } = require("./local-services");
const folders = ["Calculus", "Statistics"];
const names = ["Week-01.pdf", "Week-02.pdf"];
const pathOf = (fd) => "/proc/self/fd/" + fd;
function check(ok) {
  if (!ok) throw Error("Fixture changed or unsafe. Use demo reset.");
}
function identity(stat) {
  return [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join(":");
}
function pdf(n) {
  let s = "%PDF-1.4\n% Week " + n + "\n",
    offsets = [];
  for (const obj of [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources <<>> >>",
  ]) {
    offsets.push(String(s.length).padStart(10, "0") + " 00000 n \n");
    s += offsets.length + " 0 obj\n" + obj + "\nendobj\n";
  }
  return Buffer.from(
    s +
      "xref\n0 4\n0000000000 65535 f \n" +
      offsets.join("") +
      "trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n" +
      s.length +
      "\n%%EOF\n",
  );
}
function parse(input) {
  const text = input
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, "");
  const m =
    /^(?:copy (?:(?:the|my) )?latest pdf (?:in)?to (calculus|statistics)|latest pdf (calculus|statistics) mein copy karo|actually[.,]? (calculus|statistics)|nahi,? (calculus|statistics) mein)$/.exec(
      text,
    );
  if (m)
    return {
      to: folders.find((f) => m.includes(f.toLowerCase())),
      correction: !!(m[3] || m[4]),
    };
}
const reserved = (text) =>
  /^(?:demo\b|actually\b|nahi\b|latest pdf\b|copy\b.*\bpdf\b)/i.test(
    text.trim(),
  );
async function plan(text, model, signal, request = fetch) {
  check(localModel(model) && text.length > 0 && text.length <= 300);
  const timeout = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
  async function post(route, body) {
    const res = await request(endpoint("ollama") + "/api/" + route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, ...body }),
      redirect: "error",
      signal: timeout,
    });
    check(res.ok);
    let data = Buffer.alloc(0);
    for await (const bytes of res.body) {
      check(data.length + bytes.length <= 262144);
      data = Buffer.concat([data, bytes]);
    }
    timeout.throwIfAborted();
    return JSON.parse(data.toString());
  }
  const info = await post("show", {});
  check(
    !info.remote_host &&
      !info.remote_model &&
      Array.isArray(info.capabilities) &&
      info.capabilities.includes("completion"),
  );
  const result = await post("generate", {
    system:
      'Only interpret requests to copy the latest PDF. Return {"action":"copy_latest_pdf","to":"Calculus"} or the same with Statistics. Otherwise return {}.',
    prompt: text,
    format: "json",
    stream: false,
    options: { temperature: 0, num_predict: 64 },
  });
  check(typeof result.response === "string");
  const intent = JSON.parse(result.response);
  check(
    intent &&
      Object.keys(intent).length === 2 &&
      intent.action === "copy_latest_pdf" &&
      folders.includes(intent.to),
  );
  return intent.to;
}
class Fixture {
  constructor() {
    this.root = fs.mkdtempSync("/tmp/voice-kit-");
    this.dirs = new Map();
    this.seed = new Map();
    try {
      for (const name of ["", "Inbox", ...folders]) {
        const path = name ? pathOf(this.dirs.get("")) + "/" + name : this.root;
        if (name) fs.mkdirSync(path, { mode: 0o700 });
        this.dirs.set(name, fs.openSync(path, O_DIRECTORY | O_NOFOLLOW));
      }
      const inbox = this.dir("Inbox");
      for (const [i, name] of names.entries()) {
        const file = inbox + "/" + name;
        const fd = fs.openSync(
          file,
          O_RDWR | O_CREAT | O_EXCL | O_NOFOLLOW,
          0o600,
        );
        try {
          const data = pdf(i + 1);
          fs.writeFileSync(fd, data);
          fs.futimesSync(fd, 100 + i, 100 + i);
          this.seed.set(name, { data, ino: fs.fstatSync(fd).ino });
        } finally {
          fs.closeSync(fd);
        }
      }
      fs.writeFileSync(inbox + "/newer.txt", "Sample", {
        flag: "wx",
        mode: 0o600,
      });
    } catch (e) {
      this.close();
      throw e;
    }
  }
  dir(name) {
    const fd = this.dirs.get(name);
    const current = fs.lstatSync(name ? this.dir("") + "/" + name : this.root);
    const pinned = fs.fstatSync(fd);
    check(
      current.isDirectory() &&
        current.uid === process.getuid() &&
        !(current.mode & 0o077) &&
        pinned.dev === current.dev &&
        pinned.ino === current.ino,
    );
    return pathOf(fd);
  }
  counts() {
    return folders
      .map((name) => name + " " + fs.readdirSync(this.dir(name)).length)
      .join(" · ");
  }
  latest(selection) {
    const inbox = this.dir("Inbox");
    const files = [];
    for (const name of fs.readdirSync(inbox)) {
      if (!/\.pdf$/i.test(name)) continue;
      const s = fs.lstatSync(inbox + "/" + name, { bigint: true });
      if (!s.isFile()) continue;
      check(
        this.seed.has(name) &&
          s.nlink === 1n &&
          s.ino === BigInt(this.seed.get(name).ino),
      );
      files.push({ name, key: identity(s), time: s.mtimeNs });
    }
    if (!files.length) throw Error("No regular PDFs. Use demo reset.");
    const top = files.filter((f) =>
      files.every((other) => other.time <= f.time),
    );
    if (top.length > 1 && !selection)
      throw Error("Tie. Use demo pick 1 Calculus or demo pick 2 Statistics.");
    const item = selection ? top.find((f) => f.name === selection) : top[0];
    check(item);
    return item;
  }
  stop() {
    this.pending = null;
  }
  close() {
    this.stop();
    for (const fd of this.dirs.values()) fs.closeSync(fd);
    this.dirs.clear();
  }
  preview(text, previous = this.pending) {
    this.stop();
    const intent = parse(text);
    if (!intent || (intent.correction && !previous))
      throw Error("Specify the latest PDF and Calculus or Statistics.");
    return this.propose(intent.to, intent.correction ? previous : null);
  }
  propose(to, previous, selection = previous?.selection) {
    this.stop();
    check(folders.includes(to));
    this.dir(to);
    const item = this.latest(selection);
    check(
      !previous ||
        (item.key === previous.key && performance.now() < previous.expires),
    );
    return (this.pending = Object.freeze({
      ...item,
      to,
      selection,
      id: randomUUID(),
      expires: performance.now() + 24000,
    }));
  }
  confirm(id) {
    const p = this.pending;
    check(p && p.id === id);
    this.stop();
    check(
      performance.now() < p.expires && this.latest(p.selection).key === p.key,
    );
    const src = fs.openSync(
      this.dir("Inbox") + "/" + p.name,
      O_NOFOLLOW | O_NONBLOCK,
    );
    try {
      const valid = () =>
        identity(fs.fstatSync(src, { bigint: true })) === p.key;
      check(valid());
      const data = this.seed.get(p.name).data;
      const same = (fd) => {
        const buf = Buffer.alloc(data.length + 1);
        return (
          fs.readSync(fd, buf, 0, buf.length, 0) === data.length &&
          buf.subarray(0, -1).equals(data)
        );
      };
      check(same(src) && valid() && this.latest(p.selection).key === p.key);
      const path = this.dir(p.to) + "/" + p.name;
      const dest = fs.openSync(
        path,
        O_EXCL | O_CREAT | O_NOFOLLOW | O_RDWR,
        0o600,
      );
      try {
        fs.writeFileSync(dest, data);
        fs.fsyncSync(dest);
        check(
          same(dest) &&
            valid() &&
            fs.lstatSync(this.dir(p.to) + "/" + p.name).ino ===
              fs.fstatSync(dest).ino,
        );
        return p.name;
      } finally {
        fs.closeSync(dest);
      }
    } finally {
      fs.closeSync(src);
    }
  }
}
module.exports = { Fixture, parse, reserved, plan };
