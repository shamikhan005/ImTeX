# ImTeX — Image to LaTeX

ImTeX turns an image of equations, tables, or notes into editable LaTeX. The workspace displays the source image alongside syntax-highlighted LaTeX you can copy or download as a `.tex` file.

![ImTeX workspace showing the built-in quadratic formula example beside its LaTeX source](docs/screenshots/workspace.png)

## How it works

![Conversion diagram showing image upload, Qwen vision, the Groq and Pandoc routes, and the LaTeX response](docs/screenshots/conversion-flow.png)

Each conversion runs within one request to the Next.js API.

1. **Upload the image.** The browser sends the image and a document type hint to `POST /api/convert` as multipart form data. The server passes the image bytes directly to Groq. ImTeX accepts PNG, JPEG, and WebP files up to 14 MiB, subject to the hosting platform's upload limit.
2. **Read the document structure.** Qwen checks the positions of handwritten marks and reads each matrix and its label together before returning Markdown. If the model flags ambiguous symbols, the workspace shows its notes beside the result. ImTeX analyzes the transcription alongside the user's hint to identify equations, tables, lists, and résumé layouts.
3. **Generate LaTeX.** ImTeX copies transcribed math directly into equation-only documents and renders supported standalone pipe tables locally. Groq formats mixed layouts, with placeholders that preserve the original math. General text tries Pandoc locally and falls back to Groq. Serverless deployments skip Pandoc.
4. **Return the source.** The API responds with JSON containing the LaTeX document, detected structure and document type. The browser displays the source and creates the `.tex` download.

Follow a request through the [API handler](src/app/api/convert/route.ts), [OCR and structure detection](src/app/lib/ocr/processImage.ts), and [LaTeX converter](src/app/lib/latex/converter.ts).

The frontend uses Next.js, React, TypeScript, and Tailwind CSS.

## getting started

### prerequisites

- Node.js 20.9 or higher
- npm or yarn
- Pandoc (optional for local Markdown-to-LaTeX conversion)
- A GroqCloud Free plan API key. ImTeX uses `qwen/qwen3.8-27b` for image transcription and model-based LaTeX formatting. A conversion normally uses one or two requests. If Groq rejects the estimated OCR output as too large for the account's per-minute allowance, ImTeX retries once with a smaller token budget and reasoning disabled. [Create a key](https://console.groq.com/keys) · [Groq limits](https://console.groq.com/docs/rate-limits) · [Groq API settings](https://console.groq.com/docs/api-reference)

### installation

1. clone the repository

```bash
git clone https://github.com/shamikhan005/ImTeX.git
cd ImTeX
```

2. install dependencies

```bash
npm install
# or
yarn install
```

3. create a `.env.local` file in the root directory with the following variables:

```
GROQ_API_KEY=your_groq_api_key
# Optional override for both image recognition and LaTeX generation
GROQ_MODEL=qwen/qwen3.8-27b
```

4. start the development server

```bash
npm run dev
# or
yarn dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser

## Usage

Select **Try an example** to explore the built-in quadratic formula shown above. To convert your own image:

1. Drop it into **Source image** or select **Choose image**.
2. Leave **Auto-detect** selected or choose a document type, then select **Convert to LaTeX**.
3. Compare the output with the image. To correct a symbol, select **Edit**, change the LaTeX, and select **Done** to return to the highlighted view. Edits stay in the browser for the current result.
4. Use **Copy** or **Download** to export the current text, including your edits. Expand **Conversion details** to inspect the document type and detected structure.

## License

ImTeX’s source code is licensed under the [MIT License](LICENSE).

Two benchmark images, [reciprocal.png](benchmarks/accuracy/images/reciprocal.png) and [nested-fraction.png](benchmarks/accuracy/images/nested-fraction.png), are licensed separately under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). They were rendered from handwriting samples in Google LLC’s MathWriting dataset. See the [benchmark attribution](benchmarks/accuracy/README.md) for credits and source details.
