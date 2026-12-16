// Stage the verified full desktop application and its local English worker.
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

  const archive = join(runtime, "resources/app.asar");
  const exe = join(runtime, "tuxchirp");
  const pack = resolve("packaging/tuxchirp");
  const copy = (from, to, mode = 0o644) => {
    fs.mkdirSync(dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    fs.chmodSync(to, mode);
  };
  execFileSync(
    resolve("node_modules/.bin/electron-builder"),
    [
      "--dir",
      "--linux",
      "--x64",
      "--publish",
      "never",
      "--config.productName=TuxChirp",
      "--config.electronDist=" + resolve("node_modules/electron/dist"),
      "--config.extraMetadata.productName=TuxChirp",
      "--config.extraMetadata.name=tuxchirp",
      "--config.appId=app.tuxchirp.desktop",
      "--config.linux.executableName=tuxchirp",
      "--config.directories.output=" + join(stage, "build"),
    ],
    {
      stdio: "inherit",
      env: { ...process.env, CSC_IDENTITY_AUTO_DISCOVERY: "false" },
    },
  );
  fs.mkdirSync(dirname(runtime), { recursive: true });
  fs.renameSync(join(stage, "build/linux-unpacked"), runtime);
  const metadata = JSON.parse(asar.extractFile(archive, "package.json"));
  assert.equal(metadata.productName, "TuxChirp");
  assert.equal(metadata.main, "app/main.js");
  // Only the staged build is touched. The upstream update feed is not ours.
  for (const file of ["app-update.yml", "default_app.asar"])
    fs.rmSync(join(runtime, "resources", file), { force: true });
  await flipFuses(exe, {
    version: FuseVersion.V1,
    [F.RunAsNode]: false,
    [F.EnableNodeOptionsEnvironmentVariable]: false,
    [F.EnableNodeCliInspectArguments]: false,
    [F.OnlyLoadAppFromAsar]: true,
  });
  const { verified, models } = require("../app/tuxchirp/model");
  const english = "base.en-q5_1";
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
  const rpm = join(root, "TuxChirp-0.8.0-0.2.alpha.x86_64.rpm");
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
  execFileSync("rpm", ["-K", rpm], { stdio: "inherit" });
  console.log(
    createHash("sha256").update(fs.readFileSync(rpm)).digest("hex"),
    rpm,
  );
  console.log("Portable test executable", exe);
}
build().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
