export type ApiReply = {
  text: string;
  demo: boolean;
};

type ApiError = { error?: string };

type WeatherReply = {
  demo: boolean;
  location: string;
  temperature?: number;
  description?: string;
  humidity?: number;
  windSpeed?: number;
  icon?: string;
  note?: string;
};

type MandiPriceReply = {
  demo: boolean;
  source: string;
  updatedAt: string;
  note: string;
  prices: { commodity: string; market: string; min: number; max: number; modal: number; unit: string }[];
};

type SchemesReply = {
  demo: boolean;
  note: string;
  schemes: { id: string; name: string; description: string; category: string }[];
};

async function readJson<T>(response: Response): Promise<T> {
  try {
    return JSON.parse(await response.text()) as T;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("The API returned an invalid response. Please refresh and try again.");
    }
    throw error;
  }
}

export async function askAssistant(input: {
  messages: { role: "user" | "assistant"; text: string }[];
  language: string;
  image?: { mimeType: string; data: string };
  mode?: "chat" | "crop";
}): Promise<ApiReply> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const result = await readJson<ApiReply & ApiError>(response);
  if (!response.ok) throw new Error(result.error || "The assistant could not respond. Please try again.");
  return result;
}

export async function getWeather(city: string): Promise<WeatherReply> {
  const response = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
  const result = await readJson<WeatherReply & ApiError>(response);
  if (!response.ok) throw new Error(result.error || "Weather could not be loaded.");
  return result;
}

export async function getMandiPrices(query: { commodity: string; market: string }): Promise<MandiPriceReply> {
  const params = new URLSearchParams(query);
  const response = await fetch(`/api/mandi?${params.toString()}`);
  const result = await readJson<MandiPriceReply & ApiError>(response);
  if (!response.ok) throw new Error(result.error || "Market prices could not be loaded.");
  return result;
}

export async function getSchemes(): Promise<SchemesReply> {
  const response = await fetch("/api/schemes");
  const result = await readJson<SchemesReply & ApiError>(response);
  if (!response.ok) throw new Error(result.error || "Schemes could not be loaded.");
  return result;
}
