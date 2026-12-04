const assert = require("node:assert/strict");

// Exercise the model fallback too. The two benchmark tables now use the
// local renderer, so by themselves they cannot catch regressions here.
module.exports = function checkFormatter({ filterCaptions, protectMath, completePreamble }) {
  const mixed = "Cost \\$5, then \\[a &= b \\\\ c &= d\\] and \\begin{align}e &= f \\\\ g &= h\\end{align}";
  const math = protectMath(mixed);
  assert.equal(math.mathOnly, false);
  assert.equal(math.restore(math.masked), mixed);
  assert.throws(() => math.restore(math.masked.replace("IMTEXMATH0END", "")), /number of equations/);
  assert.equal(filterCaptions("A\\caption[Short]{Invented \\textbf{nested} title}B", "Data"), "AB");
  assert.equal(filterCaptions("A\\captionof{table}{Fake}B", "Data"), "AB");
  assert.equal(filterCaptions("\\caption{Loss \\& gain}", "Table 2. Loss & gain"), "Table 2. Loss \\& gain");

  const doc = "\\usepackage{array,booktabs}\n\\begin{document}\\midrule\\multirow{2}{*}{A}\\end{document}";
  const filled = completePreamble(doc);
  assert.ok(filled.includes("\\usepackage{multirow}\n\\begin{document}"));
  assert.equal(completePreamble(filled), filled);
};
