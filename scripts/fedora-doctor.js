// Metadata only. Never opens a portal session, captures input or runs inference.
const { spawnSync } = require("node:child_process");
const { ready, verifyOllama } = require("../app/local-services");
const probe = `
import json
result = dict(gstreamer=False, pipewirePlugin=False, screenCast=False, remoteDesktop=False)
try:
    import gi
    from gi.repository import Gio, GLib
    bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
    for name, key in [('ScreenCast','screenCast'),('RemoteDesktop','remoteDesktop')]:
        try:
            reply = bus.call_sync('org.freedesktop.portal.Desktop',
                '/org/freedesktop/portal/desktop','org.freedesktop.DBus.Properties',
                'Get',GLib.Variant('(ss)',('org.freedesktop.portal.'+name,'version')),
                None,Gio.DBusCallFlags.NONE,1600,None)
            result[key] = reply.unpack()[0] > 0
        except Exception:
            pass
except Exception:
    pass
try:
    import gi
    gi.require_version('Gst','1.0')
    gi.require_version('GstVideo','1.0')
    from gi.repository import Gst, GstVideo
    Gst.init(None)
    result['gstreamer'] = True
    result['pipewirePlugin'] = Gst.ElementFactory.find('pipewiresrc') is not None
except Exception:
    pass
print(json.dumps(result))
`;
function systemProbe() {
  const p = spawnSync("/usr/bin/python3", ["-I", "-c", probe], {
    env: Object.fromEntries(
      Object.entries(process.env).filter(([key]) =>
        /^(HOME|LANG|USER|DISPLAY|WAYLAND_DISPLAY|XDG_RUNTIME_DIR|DBUS_SESSION_BUS_ADDRESS)$/.test(
          key,
        ),
      ),
    ),
    encoding: "utf8",
    timeout: 6500,
    maxBuffer: 8192,
  });
  try {
    if (p.status === 0) return JSON.parse(p.stdout);
  } catch {}
  return {};
}
async function report(
  args,
  env = process.env,
  inspect = systemProbe,
  request = fetch,
) {
  if (args.length && (args.length !== 2 || args[0] !== "--ollama"))
    throw Error("usage");
  const info = inspect();
  const checks = {
    gnome: (env.XDG_CURRENT_DESKTOP || "")
      .toLowerCase()
      .split(":")
      .includes("gnome"),
    wayland: env.XDG_SESSION_TYPE === "wayland",
  };
  for (const key of [
    "gstreamer",
    "pipewirePlugin",
    "screenCast",
    "remoteDesktop",
  ])
    checks[key] = info?.[key] === true;
  const result = {
    desktopPrerequisites: Object.values(checks).every(Boolean),
    checks,
    ollamaVision: null,
    whisper: null,
  };
  if (args.length) {
    const [vision, speech] = await Promise.allSettled([
      verifyOllama(args[1], request),
      ready("whisper", request),
    ]);
    result.ollamaVision = vision.status === "fulfilled";
    result.whisper = speech.status === "fulfilled";
  }
  return result;
}
if (require.main === module)
  report(process.argv.slice(2))
    .then((r) => {
      console.log(JSON.stringify(r, null, 2));
      if (
        !r.desktopPrerequisites ||
        r.ollamaVision === false ||
        r.whisper === false
      )
        process.exitCode = 1;
    })
    .catch(() => {
      console.error("Usage: node scripts/fedora-doctor.js [--ollama MODEL]");
      process.exitCode = 2;
    });
module.exports = { report };
