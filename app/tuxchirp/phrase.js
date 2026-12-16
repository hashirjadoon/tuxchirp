// Used only for a single local English turn. Keep provider audio unchanged.
function completePhrase(speech) {
  speech.preRoll = 750;
  speech.onsetBlocks = 2;
  speech.pauseBlocks = 28;
  speech.earlyBlocks = Infinity;
  let quiet = 0;
  speech.detect = (data) => {
    let power = 0;
    for (let i = 0; i < data.length; i += 2) power += data.readInt16LE(i) ** 2;
    const rms = Math.sqrt(power / (data.length / 2));
    // Require a quiet background before lowering the ordinary gate.
    if (!speech.active && rms < 35) quiet++;
    return rms > (quiet >= 3 ? 65 : 380);
  };
}
function normalize(pcm) {
  let peak = 0;
  for (let i = 0; i < pcm.length; i += 2)
    peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  if (peak >= 8192 || !peak) return pcm;
  const gain = Math.min(16, 8192 / peak);
  const out = Buffer.alloc(pcm.length);
  for (let i = 0; i < pcm.length; i += 2)
    out.writeInt16LE(Math.round(pcm.readInt16LE(i) * gain), i);
  return out;
}
module.exports = { completePhrase, normalize };
