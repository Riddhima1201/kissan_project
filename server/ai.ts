import { generateGeminiReply } from "./providers/gemini.js";
import type { ChatInput } from "./providers/types.js";

const demoReply = (input: ChatInput): string => {
  if (input.mode === "crop") {
    return "This is a demo crop check, not an image diagnosis. I can't reliably identify a disease without the AI service configured. For now, take clear photos of both sides of the leaf and the whole plant, note when symptoms began, and ask your nearest Krishi Vigyan Kendra or agriculture officer before applying any treatment.";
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
    model: process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
  });
  return { ...result, demo: false };
}
