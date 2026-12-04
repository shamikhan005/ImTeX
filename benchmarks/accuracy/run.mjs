import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

// Start ImTeX first. The OCR pass and optional formatter use the configured account.
const root = path.dirname(fileURLToPath(import.meta.url));
const [address = "http://127.0.0.1:3000", ...selection] = process.argv.slice(2);
const endpoint = new URL("/api/convert", address);
const cases = JSON.parse(await readFile(path.join(root, "cases.json"), "utf8"));
for (const id of selection) {
  if (!cases.some(test => test.id === id)) throw new Error("Unknown case: " + id);
}
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const output = path.join(root, "runs", timestamp);
await mkdir(output, { recursive: true });
console.log("Saving responses to", output);

const selected = cases.filter(test => !selection.length || selection.includes(test.id));
for (const test of selected) {
  const form = new FormData();
  const bytes = await readFile(path.join(root, test.image));
  form.set("image", new Blob([bytes], { type: "image/png" }), "input.png");
  form.set("documentType", "auto");
  let result;
  try {
    const start = Date.now();
    const response = await fetch(endpoint, {
      method: "POST", body: form, signal: AbortSignal.timeout(75000),
    });
    result = { status: response.status, elapsedMs: Date.now() - start, response: await response.json() };
  } catch (error) {
    result = { status: null, error: String(error) };
  }
  await writeFile(path.join(output, test.id + ".json"), JSON.stringify(result, null, 2) + "\n");
  console.log(test.id, result.status ?? result.error, result.response?.documentType ?? result.response?.error ?? "");
  if (!result.status || result.status !== 200) process.exitCode = 1;
  if (!result.status || [429, 503].includes(result.status)) break;
  if (test !== selected.at(-1)) await delay(30000);
}
