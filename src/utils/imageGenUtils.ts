import { Message, GeneratedImage } from "../types";

export interface GenerateImageResponse {
  success: boolean;
  imageUrl?: string;
  prompt?: string;
  aspectRatio?: string;
  resolution?: string;
  remainingToday?: number;
  totalLimit?: number;
  error?: string;
  limitReached?: boolean;
}

/**
 * Accurately determines if a user message is requesting an AI image generation.
 */
export function isImageGenerationQuery(
  rawText: string,
  messageHistory: Message[] = []
): boolean {
  if (!rawText || typeof rawText !== "string") return false;
  const text = rawText.trim();
  const lower = text.toLowerCase();

  // Exclude common informational/question words when not asking to generate/create
  const isAskingForExplanation =
    (lower.startsWith("how to") ||
     lower.startsWith("what is") ||
     lower.startsWith("why is") ||
     lower.startsWith("explain ") ||
     lower.startsWith("can you explain") ||
     lower.startsWith("difference between") ||
     lower.startsWith("define ") ||
     lower.startsWith("tell me about")) &&
    !lower.includes("generate an image") &&
    !lower.includes("create an image") &&
    !lower.includes("draw an image") &&
    !lower.includes("make an image") &&
    !lower.includes("create a diagram") &&
    !lower.includes("draw a diagram") &&
    !lower.includes("generate a diagram");

  if (isAskingForExplanation) {
    return false;
  }

  // 1. Direct explicit verbs + visual target
  // e.g. "create a realistic sunset", "make a 16:9 youtube thumbnail", "generate an image of a tiger", "draw a biology diagram", "Diwali greeting template banao"
  const visualNouns =
    /(?:image|picture|photo|photograph|wallpaper|thumbnail|poster|diagram|illustration|drawing|sketch|artwork|render|rendering|graphic|portrait|landscape|banner|avatar|icon|template|greeting|invitation|infographic|flashcard|status|tasveer|chitra)/i;

  const creationVerbs =
    /(?:generate|create|make|draw|design|render|paint|produce|craft|illustrate|build|banao|banado|bana do|generate karo|create karo|bana ke do)/i;

  // Pattern: [verb] ... [visual noun] OR [visual noun] ... [verb]
  if (
    (creationVerbs.test(lower) && visualNouns.test(lower)) ||
    (lower.includes("banao") && (visualNouns.test(lower) || lower.includes("ka") || lower.includes("ki") || lower.includes("mein")))
  ) {
    return true;
  }

  // Pattern: "create a realistic...", "make a cinematic...", "generate a 3d...", "create an educational...", "make a modern...", "ek futuristic...", "ek realistic..."
  if (
    /^(?:create|make|generate|draw|render|ek)\s+(?:a|an|the)?\s*(?:realistic|cinematic|photorealistic|3d|anime|cartoon|modern|beautiful|vintage|abstract|educational|vibrant|stunning|hd|4k|16:9|9:16|square|futuristic|nature)/i.test(
      lower
    )
  ) {
    return true;
  }

  // Pattern: "16:9 youtube thumbnail...", "youtube thumbnail for...", "festival template", "status template"
  if (
    lower.includes("youtube thumbnail") ||
    lower.includes("thumbnail about") ||
    lower.includes("thumbnail for") ||
    lower.includes("timetable poster") ||
    lower.includes("festival poster") ||
    lower.includes("greeting template") ||
    lower.includes("invitation template") ||
    lower.includes("status template") ||
    lower.includes("event template")
  ) {
    return true;
  }

  // Pattern: "photo of...", "image of...", "picture of...", "diagram showing...", "diagram of...", "illustration of..."
  if (
    /^(?:photo|image|picture|drawing|diagram|wallpaper|illustration|artwork|rendering|template)\s+(?:of|showing|depicting|for|ka|ki)\s+/i.test(
      lower
    )
  ) {
    return true;
  }

  // Pattern: Hinglish creation prompts
  // "ek photo banao", "image generate karo", "sunset ki image banao", "thumbnail bana do", "diagram banao", "city banao", "wallpaper banao"
  if (
    /(?:image|photo|picture|drawing|poster|thumbnail|diagram|tasveer|wallpaper|city|landscape|tiger|sunset|template|greeting)\s*(?:banao|banado|bana do|generate karo|create karo|bana ke do)/i.test(
      lower
    ) ||
    /(?:banao|generate karo|create karo)\s*(?:ek|a)?\s*(?:image|photo|picture|drawing|poster|thumbnail|diagram|wallpaper|template|greeting)/i.test(
      lower
    )
  ) {
    return true;
  }

  // Pattern: Follow-up variations when the previous message was an image generation
  // e.g. "make another one, but cinematic", "generate another one", "one more in 16:9", "make it realistic"
  const lastAssistantMessage = messageHistory
    .slice()
    .reverse()
    .find((m) => m.role === "assistant");

  if (
    lastAssistantMessage &&
    (lastAssistantMessage.generatedImage || lastAssistantMessage.isImageGeneration)
  ) {
    if (
      lower.includes("another one") ||
      lower.includes("one more") ||
      lower.includes("make another") ||
      lower.includes("generate another") ||
      lower.includes("different version") ||
      lower.includes("new variation") ||
      lower.includes("another version") ||
      lower.startsWith("make it ") ||
      lower.startsWith("change style to ") ||
      lower.startsWith("in 16:9") ||
      lower.startsWith("in 9:16") ||
      lower.startsWith("in cinematic") ||
      lower.startsWith("in anime") ||
      lower.startsWith("in photorealistic")
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Calls backend image generation API
 */
export async function generateAIImage(
  prompt: string,
  userId?: string | null,
  previousPrompt?: string,
  signal?: AbortSignal
): Promise<GenerateImageResponse> {
  try {
    const response = await fetch("/api/image/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt,
        userId: userId || undefined,
        previousPrompt: previousPrompt || undefined,
      }),
      signal,
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error:
          data.error ||
          "Image generation is temporarily unavailable. Please try again in a moment.",
        limitReached: Boolean(data.limitReached),
        remainingToday: data.remainingToday ?? 0,
      };
    }

    return {
      success: true,
      imageUrl: data.imageUrl,
      prompt: data.prompt || prompt,
      aspectRatio: data.aspectRatio,
      resolution: data.resolution,
      remainingToday: data.remainingToday,
      totalLimit: data.totalLimit || 10,
    };
  } catch (err: any) {
    if (err.name === "AbortError") {
      return {
        success: false,
        error: "Image generation was cancelled.",
      };
    }
    return {
      success: false,
      error: "Image generation is temporarily unavailable. Please try again later.",
    };
  }
}

/**
 * Checks remaining daily image generation quota
 */
export async function checkDailyImageQuota(
  userId?: string | null
): Promise<{ count: number; remaining: number; totalLimit: number }> {
  try {
    const query = userId ? `?userId=${encodeURIComponent(userId)}` : "";
    const res = await fetch(`/api/image/quota${query}`);
    if (res.ok) {
      const data = await res.json();
      return {
        count: data.count || 0,
        remaining: data.remaining ?? 10,
        totalLimit: data.totalLimit || 10,
      };
    }
  } catch {
    // ignore
  }
  return { count: 0, remaining: 10, totalLimit: 10 };
}
