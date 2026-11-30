export type Page =
  | "home"
  | "dashboard"
  | "assistant"
  | "doctor"
  | "weather"
  | "mandi"
  | "schemes"
  | "profile"
  | "history";

export type Language = {
  label: string;
  speechCode: string;
};

export type FarmerProfile = {
  name: string;
  location: string;
  language: string;
  farmSize: string;
  crops: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  demo?: boolean;
  imageUrl?: string;
};

export type Conversation = {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
};

export const LANGUAGES: Record<string, Language> = {
  en: { label: "English", speechCode: "en-IN" },
  hi: { label: "हिन्दी", speechCode: "hi-IN" },
  pa: { label: "ਪੰਜਾਬੀ", speechCode: "pa-IN" },
  bn: { label: "বাংলা", speechCode: "bn-IN" },
  mr: { label: "मराठी", speechCode: "mr-IN" },
  ta: { label: "தமிழ்", speechCode: "ta-IN" },
  te: { label: "తెలుగు", speechCode: "te-IN" },
  kn: { label: "ಕನ್ನಡ", speechCode: "kn-IN" },
  ml: { label: "മലയാളം", speechCode: "ml-IN" },
  gu: { label: "ગુજરાતી", speechCode: "gu-IN" },
};

export const NAV_ITEMS: { id: Page; label: string; icon: string }[] = [
  { id: "dashboard", label: "My farm", icon: "home" },
  { id: "assistant", label: "Ask KisanVoice", icon: "mic" },
  { id: "doctor", label: "Crop doctor", icon: "scan" },
  { id: "weather", label: "Weather", icon: "cloud" },
  { id: "mandi", label: "Mandi prices", icon: "chart" },
  { id: "schemes", label: "Schemes", icon: "landmark" },
];
