import { ConversionError } from "../groq/client";

// Keep math opaque to the prose formatter. Each marker represents a
// complete math span, including delimiters, alignment tabs and row breaks.
export function protectMath(markdown: string) {
  let prefix = "IMTEXMATH";
  while (markdown.includes(prefix)) prefix += "X";
  const spans: string[] = [];
  const markers: string[] = [];
  const math = /(?<!\\)\$\$(?:\\[\s\S]|(?!\$\$)[^\\])*?\$\$|(?<!\\)\\\[[\s\S]*?\\\]|(?<!\\)\\\([\s\S]*?\\\)|(?<![\\$])\$(?![\s$])(?:\\.|[^\n\\$])+?(?<!\s)\$(?!\$)|\\begin\{((?:alignat|align|equation|gather|multline|flalign)\*?)\}[\s\S]*?\\end\{\1\}/g;
  const masked = markdown.replace(math, span => {
    const marker = prefix + spans.length + "END";
    markers.push(marker);
    spans.push(span);
    return marker;
  });
  const markerPattern = new RegExp(prefix + "\\d+END", "g");
  const mathOnly = spans.length > 0 && !masked.replace(markerPattern, "").trim();
  function restore(body: string) {
    const found = body.match(markerPattern) ?? [];
    if (found.length !== markers.length || found.some((token, i) => token !== markers[i])) {
      throw new ConversionError("The formatter changed the order or number of equations. Please retry.", 502);
    }
    let i = 0;
    return body.replace(markerPattern, () => spans[i++]);
  }
  return { masked, mathOnly, restore };
}

// Read an argument as a balanced group so a caption containing math, a style
// command or an escaped brace cannot leave fragments in the document.
function groupEnd(text: string, start: number, open: string, close: string) {
  if (text[start] !== open) return -1;
  let depth = 1;
  for (let i = start + 1; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === open) depth++;
    else if (text[i] === close && --depth === 0) return i + 1;
  }
  return -1;
}

export function filterCaptions(body: string, source: string) {
  const comparable = (text: string) => text.replace(/\\([%&#_])/g, "$1")
    .replace(/\\(?:textbf|textit|emph)\{([^{}]*)\}/g, "$1")
    .replace(/[*_]/g, "").replace(/\s+/g, " ").trim();
  const lines = source.split(/\r?\n/).map(comparable);
  const command = /\\caption(of)?\*?(?![a-zA-Z])\s*/g;
  let output = "";
  let last = 0;
  let match;
  while ((match = command.exec(body))) {
    let start = command.lastIndex;
    if (match[1]) {
      start = groupEnd(body, start, "{", "}");
      if (start < 0) continue;
      while (/\s/.test(body[start] ?? "")) start++;
    }
    if (body[start] === "[") {
      start = groupEnd(body, start, "[", "]");
      if (start < 0) continue;
      while (/\s/.test(body[start] ?? "")) start++;
    }
    const end = groupEnd(body, start, "{", "}");
    if (end < 0) continue;
    const caption = body.slice(start + 1, end - 1);
    const title = comparable(caption);
    output += body.slice(last, match.index);
    // Drop a model-supplied short caption too. Keep source titles as visible
    // text, without introducing a numbered label that was absent in the image.
    const line = lines.find(line => line === title || line.replace(/^(?:Table|Figure)\s+\d+[.:]\s+/i, "") === title);
    if (title && line) output += line.slice(0, line.length - title.length) + caption;
    command.lastIndex = last = end;
  }
  return output + body.slice(last);
}

// Packages used by the supported formatter vocabulary, including tables
// embedded in documents whose top-level type is equation, general or resume.
export function completePreamble(document: string) {
  const start = document.indexOf("\\begin{document}");
  if (start < 0) return document;
  const preamble = document.slice(0, start);
  const body = document.slice(start);
  const loaded = new Set<string>();
  for (const match of preamble.matchAll(/\\(?:usepackage|RequirePackage)(?:\[[^\]]*\])?\{([^}]+)\}/g)) {
    for (const name of match[1].split(",")) loaded.add(name.trim());
  }
  const rules: [string, RegExp][] = [
    ["amsmath", /\\(?:frac|dfrac|tfrac|text|operatorname)\b|\\begin\{(?:[bpvVB]?matrix|cases|aligned?|gathered|split|align\*?)\}/],
    ["amssymb", /\\(?:mathbb|leqslant|geqslant|varnothing|therefore|nexists)\b/],
    ["mathtools", /\\(?:coloneqq|colonequals|mathclap|xleftrightarrow|shortintertext)\b|\\begin\{(?:dcases|rcases|multlined)\}/],
    ["bm", /\\bm\b/],
    ["booktabs", /\\(?:toprule|midrule|bottomrule|cmidrule|addlinespace|specialrule)\b/],
    ["multirow", /\\multirow\b/],
    ["array", /\\(?:arraybackslash|newcolumntype|extrarowheight)\b|\\begin\{(?:array|tabular)\}\{[^}\n]*(?:[mb]\{|[<>=!]\{)/],
    ["tabularx", /\\begin\{tabularx\}/],
    ["longtable", /\\begin\{longtable\}/],
    ["multicol", /\\begin\{multicols\*?\}/],
    ["xcolor", /\\(?:color|textcolor|colorbox|definecolor|fcolorbox)\b/],
    ["colortbl", /\\(?:rowcolor|columncolor|cellcolor)\b/],
    ["siunitx", /\\(?:SI|si|qty|unit|num|numrange|qtyrange)\b/],
    ["enumitem", /\\begin\{(?:itemize|enumerate|description)\}\s*\[/],
  ];
  const additions = rules.filter(([name, usage]) => !loaded.has(name) && usage.test(body))
    .map(([name]) => "\\usepackage{" + name + "}\n").join("");
  return preamble + additions + body;
}
