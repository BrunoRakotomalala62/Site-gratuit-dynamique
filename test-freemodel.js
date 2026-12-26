// Test unitaire de l'integration FreeModel du site (app.js)
// — groupe fm-*, mapping vers les ids reels, vision, routage via le wrapper
//   (/api/freemodel, provider=freemodel dans le corps), mode decoupe.
"use strict";
global.window = { addEventListener: () => {} };
global.localStorage = { getItem: () => null, setItem: () => {} };
global.document = {
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  createElement: () => ({ className: "", appendChild() {} }),
  body: { appendChild: () => {} },
};

// fetch simule : capture les appels, repond comme le wrapper (simple + chunked NDJSON)
const calls = [];
global.fetch = async (url, opts = {}) => {
  const u = String(url);
  calls.push({ url: u, method: opts.method || "GET", body: opts.body ? JSON.parse(opts.body) : null });
  if (u.includes("/api/freemodel/chunked")) {
    const lines = [
      { type: "meta", provider: "freemodel", parts: 2 },
      { type: "part", index: 0, total: 2, reply: "red" },
      { type: "part", index: 1, total: 2, reply: "blue" },
      { type: "merged", provider: "freemodel", reply: "red\nblue",
        usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }, history_turns: 1 },
    ].map((o) => JSON.stringify(o)).join("\n") + "\n";
    const bytes = new TextEncoder().encode(lines);
    let sent = false;
    return {
      ok: true, status: 200,
      body: { getReader: () => ({ read: async () => (sent ? { done: true } : (sent = true, { done: false, value: bytes })) }) },
    };
  }
  const body = opts.body ? JSON.parse(opts.body) : {};
  return {
    ok: true, status: 200,
    json: async () => ({
      success: true, provider: "freemodel", model: body.model, reply: "ok",
      usage: { prompt_tokens: 5, completion_tokens: 1, total_tokens: 6 },
    }),
  };
};

require("./app.js");
const L = global.window.Lumina;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ FAIL: " + name + (extra ? "  → " + extra : "")); }
}
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log("--- catalogue FreeModel (menu fm-*) ---");
t("6 modèles FreeModel dans le menu", eq(L.freemodelModels, [
  "fm-claude-haiku-5.5", "fm-gpt-6.2-astra", "fm-gpt-6-luna",
  "fm-grok-4.7", "fm-glm-5.3-flash", "fm-deepseek-v4.1-flash-1017",
]), JSON.stringify(L.freemodelModels));
t("mapping fm-deepseek → id réel (pas de collision Bansos)",
  L.freemodelModelMap["fm-deepseek-v4.1-flash-1017"] === "deepseek-v4.1-flash-1017");
t("mapping fm-gpt-6-luna → id réel (pas de collision ChatiPro)",
  L.freemodelModelMap["fm-gpt-6-luna"] === "gpt-6-luna");
t("vision : fm-deepseek inclus", L.visionModels.includes("fm-deepseek-v4.1-flash-1017"));
t("vision : fm-claude-haiku inclus", L.visionModels.includes("fm-claude-haiku-5.5"));
t("vision : fm-glm-5.3-flash exclu (texte seul)", !L.visionModels.includes("fm-glm-5.3-flash"));

console.log("--- normalisation des réponses wrapper ---");
const okFm = L.normalizeBansosResult(
  { success: true, reply: "ok", model: "deepseek-v4.1-flash-1017",
    usage: { prompt_tokens: 5, completion_tokens: 1, total_tokens: 6 } },
  200, "deepseek-v4.1-flash-1017", "FreeModel");
t("succès FreeModel adapté (source freemodel-api)",
  okFm.success === true && okFm.reply === "ok" && okFm.source === "freemodel-api");
const r429fm = L.normalizeBansosResult({ success: false, error: "rate limit" }, 429, "x", "FreeModel");
t("429 FreeModel → message 30 req/min", /30 requêtes\/min/.test(r429fm.error), r429fm.error);
const r429ba = L.normalizeBansosResult({ success: false, error: "rate limit" }, 429, "x");
t("429 Bansos inchangé → 20 req/min", /20 requêtes\/min/.test(r429ba.error), r429ba.error);
const r403 = L.normalizeBansosResult(
  { success: false, error: "Claude Opus 5.5 is a paid model. Plans start at $1.49" }, 403, "claude-opus-5-5", "FreeModel");
t("403 modèle payant transmis tel quel", r403.success === false && /paid model/.test(r403.error), r403.error);

(async () => {
  console.log("--- routage callFreeModelApi (fetch simulé) ---");
  calls.length = 0;
  const simple = await L.callFreeModelApi("Bonjour", [], "fm-deepseek-v4.1-flash-1017", null);
  t("appel simple réussit", simple.success === true && simple.reply === "ok", JSON.stringify(simple));
  t("URL = alias wrapper /api/freemodel", calls[0] && calls[0].url.endsWith("/api/freemodel"), calls[0] && calls[0].url);
  t("corps : provider=freemodel + id réel", calls[0] && calls[0].body.provider === "freemodel"
    && calls[0].body.model === "deepseek-v4.1-flash-1017", JSON.stringify(calls[0] && calls[0].body));
  t("uid de conversation envoyé (mémoire serveur)", calls[0] && String(calls[0].body.uid).startsWith("lumina-"));
  t("modèle restauré en clé de menu fm-*", simple.model === "fm-deepseek-v4.1-flash-1017", simple.model);

  calls.length = 0;
  const chunked = await L.callFreeModelApi("Couleurs ?",
    [{ value: "data:image/png;base64,AAA" }, { value: "data:image/png;base64,BBB" }],
    "fm-gpt-6-luna", null);
  t("multi-images → mode découpé FreeModel", chunked.success === true
    && chunked.source === "freemodel-chunked" && /red/.test(chunked.reply) && /blue/.test(chunked.reply),
    JSON.stringify(chunked));
  t("URL chunked = /api/freemodel/chunked", calls[0] && calls[0].url.endsWith("/api/freemodel/chunked"),
    calls[0] && calls[0].url);
  t("chunked : id réel gpt-6-luna + 2 images", calls[0] && calls[0].body.model === "gpt-6-luna"
    && Array.isArray(calls[0].body.images) && calls[0].body.images.length === 2);

  console.log(`\n${pass} pass, ${fail} fail`);
  process.exit(fail ? 1 : 0);
})();
