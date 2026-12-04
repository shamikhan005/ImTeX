// Accept standalone pipe tables with one header row or a two-level header.
// Other Markdown (mixed prose, links, complex formatting) stays on the
// existing formatter route. Math spans have already been replaced by tokens.
export function renderPipeTable(markdown: string): string | undefined {
  const lines = markdown.trim().split(/\r?\n/).map(line => line.trim());
  if (!lines.every(line => line.startsWith("|") && line.endsWith("|"))) return;
  const rows = lines.map(line => line.slice(1, -1).split(/(?<!\\)\|/).map(cell => cell.trim()));
  const rule = /^:?-{3,}:?$/;
  const divider = rows.findIndex(row => row.every(cell => rule.test(cell)));
  if (divider !== 1 && divider !== 2) return;
  const alignment = rows[divider];
  const count = alignment.length;
  if (count < 2 || rows.slice(1).some(row => row.length !== count)) return;
  const upper = rows[0].slice();
  // OCR can append stray Markdown separator cells to a spanning header.
  // Use the alignment row for width and never discard text or numbers.
  if (divider === 2 && upper.length > count && upper.slice(count).every(cell => !cell || rule.test(cell))) {
    upper.length = count;
  }
  if (upper.length !== count) return;
  const columns = alignment.map(cell => cell.endsWith(":") ? (cell.startsWith(":") ? "c" : "r") : "l").join("");

  const escaped: Record<string, string> = {
    "&": "\\&", "%": "\\%", "$": "\\$", "#": "\\#", "_": "\\_", "{": "\\{", "}": "\\}",
    "~": "\\textasciitilde{}", "^": "\\textasciicircum{}", "\\": "\\textbackslash{}",
    "|": "\\textbar{}",
  };
  function cellText(cell: string): string {
    const bold = cell.match(/^\*\*(.+)\*\*$/);
    const text = (bold?.[1] ?? cell).replace(/\\([\\|$%&#_{}])/g, "$1")
      .replace(/[&%$#_{}~^\\|]/g, ch => escaped[ch]);
    return bold ? "\\textbf{" + text + "}" : text;
  }
  if (rows.flat().some(cell => /[\x60[\]<>]|(?<!\*)\*(?!\*)|__|^_.+_$|\\[A-Za-z]/.test(cell))) return;

  const header: string[] = [];
  for (let i = 0; i < count; i++) {
    let title = cellText(upper[i]);
    if (divider === 2) {
      const lower = rows[1];
      if (!title) return; // Ambiguous two-level header.
      if (!lower[i]) {
        title = "\\multirow{2}{*}{" + title + "}";
      } else {
        let end = i + 1;
        while (end < count && !upper[end] && lower[end]) end++;
        if (end > i + 1) title = "\\multicolumn{" + (end - i) + "}{c}{" + title + "}";
        i = end - 1;
      }
    }
    header.push(title);
  }
  const rowEnd = " \\\\";
  const output = ["\\begin{center}", "\\begin{tabular}{" + columns + "}", "\\toprule", header.join(" & ") + rowEnd];
  if (divider === 2) output.push(rows[1].map(cellText).join(" & ") + rowEnd);
  output.push("\\midrule");
  for (const row of rows.slice(divider + 1)) output.push(row.map(cellText).join(" & ") + rowEnd);
  return [...output, "\\bottomrule", "\\end{tabular}", "\\end{center}"].join("\n");
}
