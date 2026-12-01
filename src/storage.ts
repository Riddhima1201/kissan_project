import { LANGUAGES } from "./types";
import type { ChatMessage, Conversation, FarmerProfile } from "./types";

const PROFILE_KEY = "kisanvoice.profile.v1";
const CONVERSATIONS_KEY = "kisanvoice.conversations.v1";
const SAVED_KEY = "kisanvoice.saved.v1";

export const DEFAULT_PROFILE: FarmerProfile = {
  name: "",
  location: "",
  language: "en",
  farmSize: "",
  crops: "",
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch (error) {
    console.warn(`Could not read ${key} from local storage; using defaults.`, error);
    return fallback;
  }
}

export function getProfile(): FarmerProfile {
  const stored = readJson<unknown>(PROFILE_KEY, DEFAULT_PROFILE);
  if (!isRecord(stored)) {
    console.warn("Saved farm profile was invalid; using defaults.");
    return DEFAULT_PROFILE;
  }
  const language = typeof stored.language === "string" && stored.language in LANGUAGES ? stored.language : DEFAULT_PROFILE.language;
  return {
    name: stringOrDefault(stored.name, DEFAULT_PROFILE.name),
    location: stringOrDefault(stored.location, DEFAULT_PROFILE.location),
    language,
    farmSize: stringOrDefault(stored.farmSize, DEFAULT_PROFILE.farmSize),
    crops: stringOrDefault(stored.crops, DEFAULT_PROFILE.crops),
  };
}

export function saveProfile(profile: FarmerProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function getConversations(): Conversation[] {
  const stored = readJson<unknown>(CONVERSATIONS_KEY, []);
  if (!Array.isArray(stored)) {
    console.warn("Saved conversation history was invalid; starting with an empty history.");
    return [];
  }
  return stored.filter(isConversation);
}

export function saveConversations(conversations: Conversation[]): void {
  const withoutTemporaryImageUrls = conversations.slice(0, 30).map((conversation) => ({
    ...conversation,
    messages: conversation.messages.map(({ imageUrl: _imageUrl, ...message }) => message),
  }));
  localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(withoutTemporaryImageUrls));
}

export function getSavedItems(): string[] {
  const stored = readJson<unknown>(SAVED_KEY, []);
  if (!Array.isArray(stored)) {
    console.warn("Saved-item list was invalid; starting with an empty list.");
    return [];
  }
  return stored.filter((item): item is string => typeof item === "string");
}

export function toggleSavedItem(id: string): string[] {
  const saved = getSavedItems();
  const updated = saved.includes(id) ? saved.filter((item) => item !== id) : [...saved, id];
  localStorage.setItem(SAVED_KEY, JSON.stringify(updated));
  return updated;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringOrDefault(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function isChatMessage(value: unknown): value is ChatMessage {
  return isRecord(value) &&
    typeof value.id === "string" &&
    (value.role === "user" || value.role === "assistant") &&
    typeof value.text === "string" &&
    typeof value.createdAt === "string" &&
    (value.demo === undefined || typeof value.demo === "boolean") &&
    (value.language === undefined || (typeof value.language === "string" && value.language in LANGUAGES)) &&
    (value.imageUrl === undefined || typeof value.imageUrl === "string");
}

function isConversation(value: unknown): value is Conversation {
  return isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    typeof value.updatedAt === "string" &&
    Array.isArray(value.messages) &&
    value.messages.every(isChatMessage);
}
