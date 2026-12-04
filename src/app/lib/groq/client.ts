export class ConversionError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** The image pass returns JSON; the text-only formatting pass returns LaTeX. */
export async function generateText(prompt: string, image?: File): Promise<string> {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) throw new ConversionError("Set GROQ_API_KEY on the server to enable conversion.", 503);

  const stage = image ? "image transcription" : "LaTeX generation";
  const model = process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b";
  const verifyVisually = !!image && model === "qwen/qwen3.8-27b";
  const content = image ? [
    { type: "text", text: prompt },
    { type: "image_url", image_url: { url: `data:${image.type};base64,${Buffer.from(await image.arrayBuffer()).toString("base64")}` } },
  ] : prompt;

  try {
    const signal = AbortSignal.timeout(26000);
    const request = (verify: boolean, maxTokens: number) => fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      cache: "no-store",
      signal,
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content }],
        max_completion_tokens: maxTokens,
        ...(verify && { reasoning_effort: "medium", reasoning_format: "hidden" }),
        ...(image && { temperature: 0, response_format: { type: "json_object" } }),
      }),
    });
    let response = await request(verifyVisually, 4096);
    if (verifyVisually && response.status === 429) {
      // Groq can reject the estimated reasoning budget before inference. A
      // normal time-based quota error must still go back to the caller.
      const detail = await response.json().catch(() => null);
      const limit = /Request too large\b.*?on output tokens per minute \(OTPM\): Limit ([\d,]+)/i
        .exec(detail?.error?.message ?? "");
      if (limit) {
        const tokens = Number(limit[1].replace(/,/g, ""));
        if (tokens > 0) response = await request(false, Math.min(4096, tokens));
      }
    }
    if (!response.ok) {
      if (response.status === 429) throw new ConversionError(`Groq's usage limit was reached during ${stage}. Try again after the limit resets.`, 429);
      if ([401, 403].includes(response.status)) throw new ConversionError("Groq rejected the server key or its model permissions.", 503);
      if (response.status === 404) throw new ConversionError("Check that GROQ_MODEL is available to this project.", 503);
      if (response.status === 413) throw new ConversionError("The image or transcription exceeds Groq's input limit.", 413);
      throw new ConversionError(`Groq could not complete ${stage} (HTTP ${response.status}).`, 502);
    }
    const result = await response.json();
    const choice = result?.choices?.[0];
    if (choice?.finish_reason === "length") throw new ConversionError(`The document was too long for ${stage}. Try cropping the image.`, 422);
    if (choice?.finish_reason !== "stop" || typeof choice.message?.content !== "string" || !choice.message.content.trim()) {
      throw new ConversionError(`Groq returned incomplete output during ${stage}.`, 502);
    }
    return choice.message.content.trim();
  } catch (error) {
    if (error instanceof ConversionError) throw error;
    if (error instanceof Error && error.name === "TimeoutError") throw new ConversionError(`Groq timed out during ${stage}.`, 504);
    throw new ConversionError(`Could not read the Groq response during ${stage}.`, 502);
  }
}
