// Replay just the production formatter. The classifier metadata and the OCR
// transcription are frozen at the baseline so changes are attributable.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const ts = require("typescript");
const { loadEnvConfig } = require("@next/env");

const root = path.resolve(__dirname, "../..");
const readJson = file => JSON.parse(fs.readFileSync(path.join(__dirname, file), "utf8"));

async function main() {
  loadEnvConfig(root);
  const build = fs.mkdtempSync(path.join(os.tmpdir(), "imtex-replay-"));
  const source = path.join(root, "src/app/lib");
  const compiler = ts.createProgram([path.join(source, "latex/converter.ts")], {
    target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS,
    rootDir: source, outDir: build, skipLibCheck: true, types: ["node"],
    noEmitOnError: true,
  });
  const emit = compiler.emit();
  if (emit.emitSkipped) throw new Error(ts.formatDiagnostics(emit.diagnostics, {
    getCurrentDirectory: () => root, getCanonicalFileName: f => f, getNewLine: () => "\n",
  }));
  const { convertMarkdownToLatex } = require(path.join(build, "latex/converter.js"));
  require("./check-formatter.cjs")(require(path.join(build, "latex/fidelity.js")));
  if (process.argv.includes("--check-only")) {
    console.log("Formatter regression checks passed.");
    return;
  }
  const baseline = readJson("stages.json");
  const run = path.join(__dirname, "replays", new Date().toISOString().replace(/[:.]/g, "-"));
  fs.mkdirSync(run, { recursive: true });
  const summary = { model: process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b", cases: [] };
  console.log("Writing replay to", run);
  for (const test of baseline.cases) {
    const { structureMetadata } = readJson(test.apiResult).response;
    const result = { id: test.id };
    try {
      const document = await convertMarkdownToLatex(test.transcription, structureMetadata);
      const name = test.id + ".tex";
      fs.writeFileSync(path.join(run, name), document);
      const tex = spawnSync("tectonic", ["--untrusted", "--outdir", build, name], {
        cwd: run, encoding: "utf8", timeout: 180000,
      });
      if (tex.error) throw tex.error;
      result.compiled = tex.status === 0;
      if (!result.compiled) result.error = tex.stderr;
    } catch (error) {
      result.error = error.message;
    }
    summary.cases.push(result);
    fs.writeFileSync(path.join(run, "results.json"), JSON.stringify(summary, null, 2) + "\n");
    console.log(test.id, result.compiled ? "compiled" : result.error);
    if (!result.compiled) process.exitCode = 1;
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
