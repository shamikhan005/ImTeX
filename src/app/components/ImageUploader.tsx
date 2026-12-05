"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { imageTypes, maxImageBytes } from "../lib/ocr/image";

interface ConversionResult {
  latexDocument: string;
  structureMetadata: Record<string, unknown>;
  documentType: string;
  reviewNotes?: string[];
  processingDetails?: { processingTime: string };
}

const example = String.raw`% Quadratic formula
\documentclass{article}
\usepackage{amsmath}

\begin{document}
\[
  x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}
\]
\end{document}`;

function CodeView({ value }: { value: string }) {
  return <pre className="code-view" tabIndex={0} aria-label="LaTeX source"><code>{value.split(/\r?\n/).map((line, index) =>
    <span className="code-line" key={index}><span aria-hidden="true" className="line-number">{index + 1}</span><span className={line.startsWith("%") ? "comment" : undefined}>{line.split(/(\\[a-zA-Z]+|\\[\[\]]|[{}])/g).map((part, i) =>
      <span key={i} className={part.startsWith("\\") ? "command" : /^[{}]$/.test(part) ? "brace" : undefined}>{part}</span>)}</span></span>
  )}</code></pre>;
}

export default function ImageUploader() {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [type, setType] = useState("auto");
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editedLatex, setEditedLatex] = useState<string | null>(null);
  const showExample = !file && !result;
  const source = result?.latexDocument ?? (showExample ? example : "");
  const output = editedLatex ?? source;
  const canExport = Boolean(output.trim());

  function resetEditor() {
    setEditedLatex(null);
    setEditing(false);
    setCopied(false);
  }

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  function selectFile(next: File | null) {
    if (busy) return;
    if (next && !imageTypes.includes(next.type)) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }
    if (next && next.size > maxImageBytes) {
      setError("Choose an image of 14 MiB or smaller.");
      return;
    }
    setFile(next);
    setPreview(next ? URL.createObjectURL(next) : "");
    setDemo(false);
    setResult(null);
    setError("");
    resetEditor();
  }

  function tryExample() {
    selectFile(null);
    setDemo(true);
  }

  async function convert() {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    const data = new FormData();
    data.append("image", file);
    data.append("documentType", type);
    try {
      const response = await fetch("/api/convert", { method: "POST", body: data });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        setError(typeof problem?.error === "string" ? problem.error : "Conversion failed. Please try again.");
        return;
      }
      const converted: ConversionResult = await response.json();
      setResult(converted);
      resetEditor();
    } catch {
      setError("Conversion failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try { await navigator.clipboard.writeText(output); setCopied(true); }
    catch { setError("Clipboard access is unavailable. Select the LaTeX source to copy it."); }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([output], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = showExample ? "quadratic-formula.tex" : "document.tex";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section id="workspace" className="workspace" aria-labelledby="workspace-title">
    <div className="workspace-heading">
      <h1 id="workspace-title">Image to LaTeX</h1>
      <p>Turn a photo of your equations, tables, or notes into editable LaTeX.</p>
    </div>
    <input type="file" hidden accept={imageTypes.join(",")} ref={input} onChange={e => { const next = e.target.files?.[0]; e.target.value = ""; if (next) selectFile(next); }} />
    <div className="panels">
      <section className="source panel" aria-labelledby="source-title">
        <div className="panel-head">
          <h2 id="source-title"><Icon name="image" />Source image</h2>
          <label className="type-select"><Icon name="sliders" size={16} /><span className="sr-only">Document type</span>
            <select value={type} disabled={busy || demo} onChange={e => setType(e.target.value)}>
              <option value="auto">Auto-detect</option><option value="equation">Equation</option><option value="table">Table</option><option value="resume">Résumé</option><option value="general">General document</option>
            </select><Icon name="down" size={13} />
          </label>
        </div>
        <div className="source-body" onDragOver={e => { e.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }} onDrop={e => { e.preventDefault(); setDragging(false); const next = e.dataTransfer.files[0]; if(next) selectFile(next); }}>
          {demo ? <div className="sample-paper"><span>Quadratic formula</span><div className="formula"><i>x</i> = <span className="fraction"><i>−b ± √(b² − 4ac)</i><i>2a</i></span></div></div>
          : file ? <div className="preview">{preview && <img src={preview} alt="Selected image for conversion" />}</div>
          : <button className={"drop-zone" + (dragging ? " dragging" : "")} onClick={() => input.current?.click()}>
            <span className="paper-stack" aria-hidden="true"><span className="paper-back" /><span className="paper-front"><i>ƒ(x)</i><b /><b /></span></span>
            <strong>Drop your image here</strong>
            <span className="choose-file"><Icon name="upload" size={16} />Choose image</span>
          </button>}
        </div>
        <div className="panel-foot source-footer">
          <div className="file-info">{(file || demo) && <button className="icon-button" onClick={() => selectFile(null)} disabled={busy} aria-label="Remove source image"><Icon name="close" size={14} /></button>}
            <span>{file?.name || (demo ? "Quadratic formula" : "PNG, JPG, WebP")}</span>
          </div>
          {file ? <button className="btn primary" disabled={busy} onClick={convert}>{busy ? "Converting…" : "Convert to LaTeX"}<Icon name="arrow" size={15} /></button>
            : demo ? <button className="text-button" onClick={() => input.current?.click()}>Use your image <Icon name="arrow" size={14} /></button>
            : <button className="text-button example-button" onClick={tryExample}><Icon name="play" size={15} />Try an example</button>}
        </div>
      </section>
      <section className="output panel" aria-labelledby="output-title">
        <div className="panel-head">
          <h2 id="output-title"><Icon name="code" />LaTeX output</h2>
          <div className="output-actions">
            {showExample && <span className="sample-label">Example</span>}
            {source && <button className="edit-button" disabled={busy} onClick={() => setEditing(!editing)}>
              {editing ? "Done" : "Edit"}
            </button>}
          </div>
        </div>
        {editing ? (
          <textarea
            className="latex-editor"
            aria-label="Edit LaTeX source"
            autoFocus
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            readOnly={busy}
            value={output}
            onChange={event => { setEditedLatex(event.target.value); setCopied(false); }}
          />
        ) : source ? <CodeView value={output} /> : <div className="waiting" role="status"><Icon name={busy ? "scan" : "code"} size={26} /><span>{busy ? "Converting your image…" : "Your LaTeX will appear here after conversion."}</span></div>}
        <div className="panel-foot editor-footer"><span className="filename">{showExample ? "example.tex" : "document.tex"}</span><div>
          <button disabled={!canExport} onClick={copy}><Icon name={copied ? "check" : "copy"} size={14} />{copied ? "Copied" : "Copy"}</button>
          <button disabled={!canExport} onClick={download}><Icon name="download" size={14} />Download</button>
        </div></div>
      </section>
    </div>
    {error && <p role="alert" className="error">{error}</p>}
    {!!result?.reviewNotes?.length && <div className="details" role="note" aria-label="OCR review notes">
      <strong>Check these marks against your image</strong>
      <ul>{result.reviewNotes.map((note, index) => <li key={index}>{note}</li>)}</ul>
    </div>}
    {result && <details className="details">
      <summary>Conversion details</summary>
      <p>Detected type: {result.documentType}{result.processingDetails && " · " + new Date(result.processingDetails.processingTime).toLocaleString()}</p>
      <pre>{JSON.stringify(result.structureMetadata, null, 2)}</pre>
    </details>}
  </section>;
}
