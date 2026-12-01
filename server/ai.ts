import { generateGeminiReply } from "./providers/gemini.js";
import type { ChatInput } from "./providers/types.js";

const demoReply = (input: ChatInput): string => {
  if (input.mode === "crop") {
    return "This is a demo crop check, not an image prediction. To enable photo-based predictions, set the server-side GEMINI_API_KEY in Vercel Settings > Environment Variables (not VITE_GEMINI_API_KEY), then redeploy. When enabled, KisanVoice will suggest a possible condition and confidence from visible signs; it cannot confirm a diagnosis.";
  }
  return "KisanVoice is in demo mode because the AI service is not configured yet. Add a Gemini API key to get a personalized answer. For advice about pesticides or crop loss, confirm recommendations with your local agriculture officer or Krishi Vigyan Kendra.";
};

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== "paste_your_gemini_api_key_here");
}

export async function generateReply(input: ChatInput): Promise<{ text: string; demo: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!isGeminiConfigured() || !apiKey) return { text: demoReply(input), demo: true };

  const result = await generateGeminiReply(input, {
    apiKey,
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    fallbackModel: process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-flash-lite-latest",
  });
  return { ...result, demo: false };
}
