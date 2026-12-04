import { NextResponse } from "next/server";
import { ConversionError } from "@/app/lib/groq/client";
import { imageTypes, maxImageBytes } from "@/app/lib/ocr/image";
import { processImage } from "@/app/lib/ocr/processImage";

export const maxDuration = 60;

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected a multipart image upload." }, { status: 400 });
  }
  const file = form.get("image");
  if (!file || typeof file === "string" || !file.size) {
    return NextResponse.json({ error: "Choose a nonempty image." }, { status: 400 });
  }
  if (!imageTypes.includes(file.type)) {
    return NextResponse.json({ error: "Choose a PNG, JPEG, or WebP image." }, { status: 415 });
  }
  if (file.size > maxImageBytes) {
    return NextResponse.json({ error: "Choose an image of 14 MiB or smaller." }, { status: 413 });
  }
  const hint = form.get("documentType");
  const documentTypeHint = typeof hint === "string" && hint ? hint : "auto";
  try {
    const result = await processImage(file, documentTypeHint);
    return NextResponse.json({
      ...result,
      processingDetails: { documentTypeHint, processingTime: new Date().toISOString() },
    });
  } catch (error) {
    if (error instanceof ConversionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Image conversion failed." }, { status: 500 });
  }
}
