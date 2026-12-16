// Explicit text-only requests. These replies never enter the command parser.
const endpoints = new Map([
  ["ollama", "http://127.0.0.1:11434/v1/chat/completions"],
  ["openai", "https://api.openai.com/v1/chat/completions"],
]);
async function ask(
  { provider, model, text, key },
  signal,
  confirm,
  request = fetch,
) {
  const url = endpoints.get(provider);
  if (
    !url ||
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 1000 ||
    /[\p{Cc}\p{Cf}]/u.test(text) ||
    typeof model !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,95}$/.test(model) ||
    typeof key !== "string" ||
    (provider === "ollama"
      ? key !== ""
      : !/^sk-[A-Za-z0-9_-]{10,400}$/.test(key))
  )
    throw Error("Invalid settings");
  signal.throwIfAborted();
  if ((await confirm(url, model, text, signal)) !== true) return null;
  signal.throwIfAborted();
  const headers = { "Content-Type": "application/json" };
  if (key) headers.Authorization = "Bearer " + key;
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(30000)]);
  const response = await request(url, {
    method: "POST",
    redirect: "error",
    credentials: "omit",
    signal: deadline,
    headers,
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: text }],
      stream: false,
    }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw Error("Request failed");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    deadline.throwIfAborted();
    size += chunk.byteLength;
    if (size > 65536) throw Error("Reply too long");
    chunks.push(chunk);
  }
  deadline.throwIfAborted();
  const answer = JSON.parse(Buffer.concat(chunks).toString()).choices?.[0]
    ?.message?.content;
  if (
    typeof answer !== "string" ||
    !answer.trim() ||
    (key && answer.includes(key))
  )
    throw Error("Invalid response");
  return answer.slice(0, 4000);
}
module.exports = { ask };
