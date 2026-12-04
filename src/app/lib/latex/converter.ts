import { execFile } from "child_process";
import { ConversionError, generateText } from "../groq/client";
import { completePreamble, filterCaptions, protectMath } from "./fidelity";
import { renderPipeTable } from "./pipeTable";

export interface DocumentStructure {
  hasTables: boolean;
  hasEquations: boolean;
  hasLists: boolean;
  tables?: any[];
  equations?: any[];
  lists?: any[];
  layout?: string;
  documentType?: string;
}

function removeImageReferences(latex: string): string {
  latex = latex.replace(
    /\\includegraphics\s*(?:\[[^\]]*\])?\s*\{[^}]*\}/g,
    "\\textit{[Figure: See problem description]}"
  );

  latex = latex.replace(
    /\\begin\{figure\}[\s\S]*?\\includegraphics[\s\S]*?\\end\{figure\}/g,
    "\\textit{[Figure: See problem description]}"
  );

  latex = latex.replace(/\\usepackage\{ctex\}/g, "");
  latex = latex.replace(/\\usepackage\{xeCJK\}/g, "");
  latex = latex.replace(/\\usepackage\{fontspec\}/g, "");
  latex = latex.replace(/\\usepackage\{luatexja-fontspec\}/g, "");

  latex = latex.replace(/\\begin\{CJK\}\{[^}]*\}\{[^}]*\}/g, "");
  latex = latex.replace(/\\end\{CJK\}/g, "");

  latex = latex.replace(/\\graphicspath\s*\{[^}]*\}/g, "");

  latex = latex.replace(
    /\{[^}]*\.(jpg|jpeg|png|gif|bmp|svg|pdf)\}/gi,
    "{image-placeholder}"
  );

  latex = latex.replace(/\\usepackage\{graphicx\}/g, "");

  return latex;
}

const isServerless = !!(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY);

export async function convertMarkdownToLatex(
  markdown: string,
  structureMetadata: DocumentStructure = {
    hasTables: false,
    hasEquations: false,
    hasLists: false,
    layout: "simple",
  }
): Promise<string> {
  const documentType = structureMetadata.documentType || "general";
  const math = protectMath(markdown);
  if (math.mathOnly && documentType !== "resume") {
    return generateLatexDocument(removeImageReferences(markdown), structureMetadata);
  }
  if (documentType === "table") {
    const table = renderPipeTable(math.masked);
    if (table) return generateLatexDocument(removeImageReferences(math.restore(table)), structureMetadata);
  }
  if (documentType === "general" && !isServerless) {
    try {
      return await convertWithPandoc(markdown);
    } catch {
      // A missing or failed local Pandoc binary uses the same model route as serverless.
    }
  }
  const response = await generateText(createConversionPrompt(math.masked, documentType));
  const latex = removeImageReferences(extractLatexFromResponse(response));
  const documentBody = latex.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/)?.[1] ?? latex;
  if (!documentBody.trim()) throw new ConversionError("Groq returned empty LaTeX.", 502);
  const body = removeImageReferences(math.restore(filterCaptions(documentBody, math.masked))).trim();
  if (!body) throw new ConversionError("Groq returned empty LaTeX.", 502);
  return documentType === "resume"
    ? applyResumeTemplate(body)
    : generateLatexDocument(body, structureMetadata);
}

function createConversionPrompt(markdown: string, documentType: string): string {
  let prompt = "";

  const commonInstructions = `
  CRITICAL OUTPUT FORMAT:
  - DO NOT include \\documentclass, \\usepackage commands, or \\begin{document}/\\end{document}
  - Return ONLY the document content (text and equations)
  - The document structure will be handled automatically
  - DO NOT add English translations or explanations if the original is in Chinese
  - Keep the language exactly as it appears in the original image
  - Copy every IMTEXMATH...END token exactly once and in order as plain text. Each token contains its own math delimiters. Do not wrap a token in math delimiters or a math environment.
  - Retain visible source captions in place as ordinary text. Never invent a caption, title, or label. Do not generate \\caption commands.
  - Use standard LaTeX and the amsmath, amssymb, mathtools, bm, booktabs, multirow, array, tabularx, longtable, multicol, xcolor, colortbl, siunitx and enumitem packages for math and tables.
  
  CRITICAL DOCUMENT STRUCTURE:
  - DO NOT use \\includegraphics or any image references in the LaTeX output
  - Replace any figure references with simple text placeholders like [Figure: See problem description]
  - For Chinese text, ensure proper encoding and formatting
  - Never reference external image files as they won't be available when compiling
  
  DOCUMENT ORDER:
  1. Problem statement and text content
  2. Mathematical equations and expressions`;

  if (documentType === "resume") {
    prompt = `
    I need you to convert the following resume markdown to professional LaTeX code.
    
    REQUIREMENTS:
    1. Use a modern, professional layout with clean typography
    2. Format section headers with blue color and horizontal rules
    3. Use bold for company/organization names and job titles
    4. Use italics for dates
    5. Format bullet points with proper indentation
    6. Include hyperlinks for email and websites
    7. Format skills and technologies appropriately
    8. Remove page numbers
    9. Use appropriate spacing between sections
    10. Ensure consistent alignment throughout the document
    
    ${commonInstructions}
    
    IMPORTANT: Return ONLY the complete LaTeX code without any explanation or markdown formatting.
    
    Here's the markdown content to convert:
    
    ${markdown}
    `;
  } else if (documentType === "equation") {
    prompt = `
    I need you to convert the following markdown with mathematical equations to LaTeX code.
    
    REQUIREMENTS:
    1. Ensure all equations are properly formatted with the correct math environments
    2. Use amsmath and other necessary packages
    3. Maintain proper alignment in multi-line equations
    4. Use the appropriate environment for each equation type (inline, display, aligned, etc.)
    5. Ensure proper spacing around operators
    6. Use proper mathematical notation and symbols
    7. Handle Chinese text properly with correct LaTeX encoding
    
    CHINESE TEXT HANDLING:
    - Preserve all Chinese characters exactly as they appear - DO NOT translate to English
    - NEVER add English translations or explanations that weren't in the original
    - This document will be compiled with standard LaTeX and CJK support
    - DO NOT include \\documentclass, \\usepackage commands, or \\begin{document}/\\end{document}
    - DO NOT include \\begin{CJK} or \\end{CJK} environments - these will be added automatically
    - Chinese text will be handled automatically by the CJK package
    - Use proper LaTeX formatting for Chinese text
    - Maintain mathematical expressions within Chinese text correctly
    - Return ONLY the document content (text and equations) without preamble
    - If the original is purely in Chinese, keep it purely in Chinese - no English additions
    
    ${commonInstructions}
    
    IMPORTANT: Return ONLY the document content without \\documentclass, packages, or document environment. No explanations or markdown formatting.
    
    Here's the markdown content to convert:
    
    ${markdown}
    `;
  } else if (documentType === "table") {
    prompt = `
    I need you to convert the following markdown with tables to LaTeX code.
    
    REQUIREMENTS:
    1. Use proper table environments like tabular, booktabs, etc.
    2. Ensure tables are well-formatted with appropriate column alignment
    3. Add proper spacing between rows and columns
    4. Use horizontal rules appropriately (\\toprule, \\midrule, \\bottomrule)
    5. Handle multi-row and multi-column cells if present
    6. Ensure consistent formatting across all tables
    7. Preserve empty cells, merged headers, units, signs and printed precision
    
    ${commonInstructions}
    
    IMPORTANT: Return ONLY the document content without \\documentclass, packages, or document environment. No explanations or markdown formatting.
    
    Here's the markdown content to convert:
    
    ${markdown}
    `;
  } else {
    prompt = `
    I need you to convert the following markdown to LaTeX code.
    
    REQUIREMENTS:
    1. Use appropriate LaTeX environments and formatting
    2. Ensure proper document structure
    3. Format headings, lists, and paragraphs appropriately
    4. Include necessary packages
    5. Maintain proper spacing and indentation
    6. For mathematical content, use proper math environments
    
    ${commonInstructions}
    
    IMPORTANT: Return ONLY the document content without \\documentclass, packages, or document environment. No explanations or markdown formatting.
    
    Here's the markdown content to convert:
    
    ${markdown}
    `;
  }

  return prompt;
}

function extractLatexFromResponse(response: string): string {
  const codeBlockRegex = /```(?:latex)?\n([\s\S]*?)\n```/;
  const codeBlockMatch = response.match(codeBlockRegex);

  if (codeBlockMatch && codeBlockMatch[1]) {
    return codeBlockMatch[1].trim();
  }

  if (response.trim().startsWith("\\documentclass")) {
    return response.trim();
  }

  return response.trim();
}

function applyResumeTemplate(content: string): string {
  return completePreamble(`\\documentclass[11pt,a4paper]{article}
\\usepackage[utf8]{inputenc}
\\usepackage[margin=0.75in]{geometry}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{hyperref}
\\usepackage{xcolor}
\\usepackage{array}
\\usepackage{booktabs}
\\usepackage{fontawesome5}

% Resume styling
\\pagestyle{empty}
\\setlength{\\parindent}{0pt}
\\titleformat{\\section}{\\Large\\bfseries}{}{0em}{\\color{blue}}[\\titlerule]
\\titlespacing*{\\section}{0pt}{12pt}{8pt}
\\setlist[itemize]{leftmargin=*,nosep,topsep=0pt}
\\hypersetup{colorlinks=true, linkcolor=blue, urlcolor=blue}

\\begin{document}

${content}

\\end{document}`);
}

function convertWithPandoc(markdown: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile("pandoc", ["-f", "markdown", "-t", "latex", "--standalone"],
      { timeout: 5000, maxBuffer: 2 * 1024 * 1024 }, (error, stdout) => {
        if (error || !stdout.trim()) reject(error || new Error("Pandoc returned empty output."));
        else resolve(completePreamble(removeImageReferences(stdout)));
      });
    child.stdin?.on("error", reject);
    child.stdin?.end(markdown);
  });
}

function generateLatexDocument(
  latexContent: string,
  structureMetadata: DocumentStructure
): string {
  let content = latexContent;

  content = content.replace(/\\documentclass[^}]*\{[^}]*\}/g, "");
  content = content.replace(/\\usepackage[^}]*\{[^}]*\}/g, "");
  content = content.replace(/\\geometry[^}]*\{[^}]*\}/g, "");

  const documentMatch = content.match(
    /\\begin\{document\}([\s\S]*)\\end\{document\}/
  );
  if (documentMatch && documentMatch[1]) {
    content = documentMatch[1];
  }

  content = content.replace(/\\begin\{CJK\}[^}]*\{[^}]*\}/g, "");
  content = content.replace(/\\end\{CJK\}/g, "");

  content = content.trim();

  let documentClass = "\\documentclass{article}";

  let preamble = `${documentClass}\n`;
  preamble += "\\usepackage[utf8]{inputenc}\n";
  const hasChinese = /[\u4e00-\u9fff]/.test(content);
  if (hasChinese) preamble += "\\usepackage{CJKutf8}\n";
  preamble += "\\usepackage{hyperref}\n";
  preamble += "\\usepackage{amsmath}\n";
  preamble += "\\usepackage{amsfonts}\n";
  preamble += "\\usepackage{amssymb}\n";
  preamble += "\\usepackage{geometry}\n";
  preamble += "\\geometry{margin=1in}\n";

  if (structureMetadata.hasTables) {
    preamble += "\\usepackage{booktabs}\n";
    preamble += "\\usepackage{tabularx}\n";
    preamble += "\\usepackage{longtable}\n";
  }

  if (structureMetadata.hasLists) {
    preamble += "\\usepackage{enumitem}\n";
  }

  if (
    structureMetadata.layout === "complex" ||
    structureMetadata.layout === "multi-column"
  ) {
    preamble += "\\usepackage{multicol}\n";
  }

  return completePreamble(`${preamble}
\\begin{document}
${hasChinese ? "\\begin{CJK}{UTF8}{gbsn}\n" : ""}${content}${hasChinese ? "\n\\end{CJK}" : ""}
\\end{document}`);
}
