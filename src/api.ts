export type ApiReply = {
  text: string;
  demo: boolean;
};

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
  const result = (await response.json()) as ApiReply & { error?: string };
  if (!response.ok) throw new Error(result.error || "The assistant could not respond. Please try again.");
  return result;
}

export async function getWeather(city: string) {
  const response = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Weather could not be loaded.");
  return result as {
    demo: boolean;
    location: string;
    temperature?: number;
    description?: string;
    humidity?: number;
    windSpeed?: number;
    icon?: string;
    note?: string;
  };
}

export async function getMandiPrices(query: { commodity: string; market: string }) {
  const params = new URLSearchParams(query);
  const response = await fetch(`/api/mandi?${params.toString()}`);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Market prices could not be loaded.");
  return result as {
    demo: boolean;
    source: string;
    updatedAt: string;
    note: string;
    prices: { commodity: string; market: string; min: number; max: number; modal: number; unit: string }[];
  };
}

export async function getSchemes() {
  const response = await fetch("/api/schemes");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Schemes could not be loaded.");
  return result as { demo: boolean; note: string; schemes: { id: string; name: string; description: string; category: string }[] };
}
