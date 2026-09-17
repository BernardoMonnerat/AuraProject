// Checks that every openRouterId in lib/models.catalog.json exists on OpenRouter.
// Usage: npm run models:check   (no API key needed; the model list is public)
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync(new URL("../lib/models.catalog.json", import.meta.url), "utf8"));
const res = await fetch("https://openrouter.ai/api/v1/models");
if (!res.ok) {
  console.error(`Could not fetch the model list (${res.status}).`);
  process.exit(1);
}
const { data } = await res.json();
const ids = new Set(data.map((m) => m.id));

let missing = 0;
for (const m of catalog.models) {
  const ok = ids.has(m.openRouterId);
  if (!ok) missing++;
  console.log(`${ok ? "OK      " : "MISSING "} ${m.id.padEnd(14)} ${m.openRouterId}`);
}
console.log(ids.has(catalog.fallbackAuto) ? `OK       fallback       ${catalog.fallbackAuto}` : `MISSING  fallback       ${catalog.fallbackAuto}`);

if (missing) {
  console.log(`\n${missing} id(s) not found. Search the current id at https://openrouter.ai/models and update lib/models.catalog.json.`);
  const wanted = ["openai/", "anthropic/", "google/", "x-ai/", "meta-llama/", "mistralai/"];
  for (const prefix of wanted) {
    const list = [...ids].filter((id) => id.startsWith(prefix) && !id.includes(":free")).sort().slice(-8);
    console.log(`\nRecent ${prefix} ids:\n  ${list.join("\n  ")}`);
  }
  process.exit(2);
}
console.log("\nAll catalog ids are available.");
