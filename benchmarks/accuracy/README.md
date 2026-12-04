# ImTeX accuracy benchmark

Eight single-image cases exercise the same multipart conversion endpoint as the workspace. Each PNG contains only the source content. The runner uploads it as `input.png` with auto-detection enabled. Expected answers stay on the benchmark side.

The [case manifest](cases.json) records the expected equations, matrix entries, table cells, and header spans. The six typeset images were created for this benchmark. The two handwritten fractions are rasterizations of human pen traces from the MathWriting 2024 test split, shared under the same CC BY-NC-SA 4.0 license as the source data. The manifest includes their original sample IDs and normalized labels. Credit for the handwriting data belongs to Google LLC and the MathWriting contributors. [Dataset and attribution](https://github.com/google-research/google-research/tree/master/mathwriting) · [Data license](https://creativecommons.org/licenses/by-nc-sa/4.0/)

## Fresh image run after the OCR change

ImTeX converted the same eight original PNGs through the production API with auto-detection and the updated formatter.

| Measure | Original image baseline | Updated formatter with saved OCR | Updated OCR from images |
| --- | ---: | ---: | ---: |
| Compiled with Tectonic | 6/8 | 8/8 | 8/8 |
| Compiled and matched the source | 3/8 | 6/8 | 7/8 |

The **signed matrix** now contains one `A`, two rows and all six original entries. The finite sum, piecewise function, handwritten reciprocal, augmented matrix, decimal table and grouped table also passed. [Matrix response](runs/2026-12-04T15-08-13-990Z/signed-matrix.json)

The **handwritten nested fraction** still fails. The reference puts `1 + e^{…}` under one fraction bar. OCR produced `1 - 1/e^{…}`, dropped the prime, changed the relation, and read the indexed Greek letters as `w_i` and `\varepsilon`. The PNG itself shows only two distinct strokes where the label specifies `\equiv`. The label is still the scoring reference. [Source image](images/nested-fraction.png) · [Returned LaTeX](runs/2026-12-04T15-08-13-990Z/nested-fraction.json)

Each score uses the first completed conversion from the final configuration. The model received eight images, each in its own successful OCR request. Five initial reasoning requests exceeded the provider's estimated output allowance and used the smaller-budget fallback. Earlier diagnostic conversions and magnified views were excluded. After scoring, a local replay verified that the workspace flags handwritten expressions with multiple fractions for review even when the model gives no note. All eight replayed LaTeX documents matched the live outputs byte for byte. [OCR text, compile results and case scores](runs/2026-12-04T15-08-13-990Z/assessment.json)

## Saved OCR replay · December 4, 2026

| Measure | Original | Updated formatter |
| --- | ---: | ---: |
| Compiled with Tectonic | 6/8 | 8/8 |
| Compiled and matched the source image | 3/8 | 6/8 |

All eight inputs used the original OCR text and classification metadata. Five math-only inputs and two standalone tables were formatted locally. The signed matrix used one Groq text-formatting request. The replay made zero image requests.

| Changed case | Verified result |
| --- | --- |
| [Piecewise function](replays/2026-12-04T14-52-52-941Z/piecewise.tex) | The two branches retain their original row break and inequalities. Both rows compile. |
| [Decimal table](replays/2026-12-04T14-52-52-941Z/decimal-table.tex) | The invented caption is gone. All nine cells preserve their content, including units, signed values and trailing zeros. |
| [Grouped table](replays/2026-12-04T14-52-52-941Z/grouped-table.tex) | The preamble loads `multirow`. “Trial” spans two rows, “Voltage (V)” spans two columns, and A / After stays blank. |

The finite sum, reciprocal and augmented matrix still pass. The handwritten nested fraction still contains incorrect symbols, and the signed matrix still has an extra `A`. Both discrepancies are visible in the saved OCR. [Compiled results and all eight generated documents](replays/2026-12-04T14-52-52-941Z/)

To repeat the formatter-only run, install Tectonic on the command path and run `node benchmarks/accuracy/replay.cjs` from the repository root with the normal ImTeX environment. The script compiles the production formatter, reads the saved transcriptions, writes each generated document to a fresh replay directory, and tests it with Tectonic in untrusted mode. Review fidelity against the case manifest separately.

## Live baseline · December 4, 2026

**3 of 8** returned documents faithfully reproduced the source and compiled. **6 of 8** compiled without edits in Tectonic 0.17.0. All eight eventually returned HTTP 200 using `qwen/qwen3.8-27b`. One additional request for the reciprocal hit Groq's per-minute input-token limit during OCR. The retry succeeded. Each case was graded on its first completed conversion.

| Source image | Compiled | What the final document contained |
| --- | --- | --- |
| [Finite sum](images/finite-sum.png) | Yes | **Pass.** Preserved both bounds, the summand, and the squared exponent. |
| [Piecewise function](images/piecewise.png) | No | OCR got both rows right. Formatting changed the two backslashes between branches to one. Tectonic reported an extra alignment tab. |
| [Handwritten reciprocal](images/reciprocal.png) | Yes | **Pass.** Preserved the inverse superscript and the full denominator. |
| [Handwritten nested fraction](images/nested-fraction.png) | Yes | OCR lost the prime, changed the equivalence sign to equality, read a plus as a minus, capitalized the variable, and read the inner denominator as epsilon. The formatter carried those readings through. Several strokes are ambiguous on visual inspection. |
| [Signed matrix](images/signed-matrix.png) | Yes | All six entries and both rows were correct. OCR duplicated the matrix label, leaving a second standalone `A` below the matrix. |
| [Augmented matrix](images/augmented-matrix.png) | Yes | **Pass.** Preserved all 12 entries, the zero row, and the column divider. |
| [Decimal table](images/decimal-table.png) | Yes | All cells, signs, units, and trailing zeros survived. The formatter added the caption “Summary of run parameters and error,” which never appears in the image. |
| [Grouped table](images/grouped-table.png) | No | The final table body recovered both header spans and the empty cell. It used `\multirow`, but the generated preamble omitted the package. Tectonic stopped at the undefined command. |

The nested fraction shows why a successful compile is only one part of the check. The reference label and returned math are shown below, respectively.

~~~latex
x_{i}^{\prime}\equiv\frac{1}{1+e^{-\frac{x_{i}-\mu_{i}}{\sigma_{i}}}}
X_i = \frac{1}{1 - e^{-\frac{X_i - \mu_i}{\varepsilon}}}
~~~

The [stage outputs](stages.json) preserve the OCR transcription, the formatter's reply, and a path to the full API response for each case. Each of the eight deliberately selected cases has one completed conversion. They establish regression examples. Estimating accuracy across uploads would take a larger, representative sample.

## Rerun

Start ImTeX with its normal server configuration. From the repository root, run the full set or name individual cases after the server address.

~~~sh
node benchmarks/accuracy/run.mjs http://127.0.0.1:3000
node benchmarks/accuracy/run.mjs http://127.0.0.1:3000 piecewise grouped-table
~~~

The runner saves the HTTP status and unedited API response for each attempt under a new timestamped directory in `runs/`. It submits one image at a time with a 30-second pause between images. The OCR and optional formatter use the configured Groq account. A quota, configuration, or connection error returned by the API stops the batch. After recovery, specify the remaining case IDs to resume.

## Scoring

Review the final LaTeX against the image and its answer. Accept equivalent LaTeX commands, math environments, whitespace, fonts, and decorative table rules. Require the same symbols, signs, subscripts, bounds, rows, columns, header grouping, empty cells, and significant printed zeros. Added or missing visible content fails the strict case score. Record a failed request separately from recognition errors. A successful PDF build alone does not establish a match.
