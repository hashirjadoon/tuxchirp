// Build a Linux-only allowlisted ASAR. Never invoke a publisher or package scripts.
const fs = require("node:fs");
const { resolve, join, dirname } = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const asar = require("@electron/asar");
const { flipFuses, FuseVersion, FuseV1Options: F } = require("@electron/fuses");
const assert = require("node:assert/strict");

async function build() {
  if (process.platform !== "linux" || process.arch !== "x64")
    throw Error("Linux x86_64 required");
  process.umask(0o022);
  const root = resolve("dist");
  const stage = fs.mkdtempSync(join(root, "stage-"));
  const dir = join(stage, "TuxChirp.AppDir");
  const runtime = join(dir, "opt/tuxchirp");
  const source = join(stage, "source");
  const archive = join(runtime, "resources/app.asar");
  const exe = join(runtime, "tuxchirp");
  const pack = resolve("packaging/tuxchirp");
  const copy = (from, to, mode = 0o644) => {
    fs.mkdirSync(dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    fs.chmodSync(to, mode);
  };
  fs.cpSync("node_modules/electron/dist", runtime, {
    recursive: true,
    filter: (path) => !path.endsWith("default_app.asar"),
  });
  // npm may have extracted the runtime under an owner-only umask.
  for (const folder of [
    runtime,
    join(runtime, "locales"),
    join(runtime, "resources"),
  ])
    fs.chmodSync(folder, 0o755);
  fs.renameSync(join(runtime, "electron"), exe);
  await flipFuses(exe, {
    version: FuseVersion.V1,
    [F.RunAsNode]: false,
    [F.EnableNodeOptionsEnvironmentVariable]: false,
    [F.EnableNodeCliInspectArguments]: false,
    [F.OnlyLoadAppFromAsar]: true,
  });
  const files = [
    "audio.js",
    "speech.js",
    "linux-native/index.js",
    "linux-native/aliases.js",
    "linux-native/applications.js",
    "linux-native/mixed-queries.js",
    "linux-native/parse.js",
    "linux-native/packs.js",
    "linux-native/numbers.js",
    "tuxchirp/main.js",
    "tuxchirp/questions.js",
    "tuxchirp/bar.html",
    "tuxchirp/bar.css",
    "tuxchirp/bar.js",
    "tuxchirp/preload.js",
    "tuxchirp/session.js",
    "tuxchirp/model.js",
    "tuxchirp/speech-worker.js",
  ];
  for (const file of files) copy(join("app", file), join(source, file));
  fs.writeFileSync(
    join(source, "package.json"),
    JSON.stringify({
      name: "tuxchirp",
      productName: "TuxChirp",
      version: "0.8.0-alpha.1",
      main: "tuxchirp/main.js",
    }),
  );
  await asar.createPackage(source, archive);
  for (const file of [...files, "package.json"])
    assert.deepEqual(
      asar.extractFile(archive, file),
      fs.readFileSync(join(source, file)),
    );
  copy("LICENSE", join(runtime, "resources/LICENSE"));
  const { verified, models } = require("../app/tuxchirp/model");
  const english = "tiny.en-q5_1";
  const bundled = join(runtime, "resources", english + ".bin");
  copy(join("dist/speech", english + ".bin"), bundled);
  assert.ok(
    await verified(bundled, models.get(english)),
    "Incorrect bundled English weights",
  );
  copy(
    join(pack, "WHISPER-MODEL-LICENSE"),
    join(runtime, "resources/WHISPER-MODEL-LICENSE"),
  );
  copy(
    "dist/speech/WHISPER-LICENSE",
    join(runtime, "resources/WHISPER-LICENSE"),
  );
  copy(
    "dist/speech/tuxchirp-speech",
    join(runtime, "resources/tuxchirp-speech"),
    0o755,
  );
  copy(join(pack, "tuxchirp.desktop"), join(dir, "tuxchirp.desktop"));
  copy("assets/icon.png", join(dir, "tuxchirp.png"));
  fs.symlinkSync("opt/tuxchirp/tuxchirp", join(dir, "AppRun"));
  const rpm = join(root, "tuxchirp-alpha.x86_64.rpm");
  const image = join(root, "TuxChirp-alpha-x86_64.AppImage");
  const options = { cwd: dir, stdio: "inherit" };
  execFileSync(
    "nfpm",
    [
      "package",
      "--config",
      join(pack, "nfpm.yaml"),
      "--packager",
      "rpm",
      "--target",
      rpm,
    ],
    options,
  );
  const loader = resolve(process.argv[2]);
  const digest = (file) =>
    createHash("sha256").update(fs.readFileSync(file)).digest("hex");
  assert.equal(
    digest(loader),
    "617aa77314d57c8b8e4fae9c3f0b35af7b30d5529cb69e98f64f92510ed98a46",
  );
  execFileSync(
    "appimagetool",
    ["--appimage-extract-and-run", "--runtime-file", loader, dir, image],
    { stdio: "inherit", env: { ...process.env, ARCH: "x86_64" } },
  );
  for (const file of [rpm, image]) console.log(digest(file), file);
}
build().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
