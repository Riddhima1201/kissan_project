export type ChatInput = {
  messages: { role: "user" | "assistant"; text: string }[];
  language: string;
  image?: { mimeType: string; data: string };
  mode?: "chat" | "crop";
};

export type AIProviderConfig = {
  apiKey: string;
  model: string;
  fallbackModel?: string;
};

export type AIProviderReply = {
  text: string;
};

export interface AIProvider {
  generateReply(input: ChatInput): Promise<AIProviderReply>;
}
