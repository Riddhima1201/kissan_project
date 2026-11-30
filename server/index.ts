import "dotenv/config";
import cors from "cors";
import express from "express";
import { generateReply, isGeminiConfigured } from "./ai.js";
import { GeminiServiceError } from "./providers/gemini.js";

const app = express();
const port = Number(process.env.PORT || 3001);
const supportedLanguages = new Set(["English", "हिन्दी", "ਪੰਜਾਬੀ", "বাংলা", "मराठी", "தமிழ்", "తెలుగు", "ಕನ್ನಡ", "മലയാളം", "ગુજરાતી"]);

app.use(cors());
app.use(express.json({ limit: "8mb" }));

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    aiConfigured: isGeminiConfigured(),
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash",
  });
});

app.post("/api/chat", async (request, response) => {
  const body = request.body as {
    messages?: { role: "user" | "assistant"; text: string }[];
    language?: string;
    mode?: "chat" | "crop";
    image?: { mimeType: string; data: string };
  };
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 20) {
    response.status(400).json({ error: "Send between 1 and 20 conversation messages." });
    return;
  }
  if (!body.messages.every((message) =>
    message && (message.role === "user" || message.role === "assistant") &&
    typeof message.text === "string" && message.text.length <= 4000,
  )) {
    response.status(400).json({ error: "One or more messages are invalid or too long." });
    return;
  }
  if (body.language !== undefined && (typeof body.language !== "string" || !supportedLanguages.has(body.language))) {
    response.status(400).json({ error: "Choose a supported KisanVoice language." });
    return;
  }
  if (body.mode === "crop" && !body.image) {
    response.status(400).json({ error: "Attach a crop photo to start a disease check." });
    return;
  }
  if (body.image && (
    typeof body.image.mimeType !== "string" ||
    !/^image\/(jpeg|png|webp)$/.test(body.image.mimeType) ||
    typeof body.image.data !== "string" ||
    body.image.data.length > 7_000_000
  )) {
    response.status(400).json({ error: "Upload a JPG, PNG, or WebP image smaller than 5 MB." });
    return;
  }

  try {
    const result = await generateReply({
      messages: body.messages,
      language: typeof body.language === "string" ? body.language : "English",
      mode: body.mode === "crop" ? "crop" : "chat",
      image: body.image,
    });
    response.json(result);
  } catch (error) {
    console.error("AI request failed:", error);
    const status = error instanceof GeminiServiceError ? error.status : 502;
    response.status(status).json({ error: error instanceof Error ? error.message : "The AI service failed. Please try again." });
  }
});

app.get("/api/weather", async (request, response) => {
  const city = typeof request.query.city === "string" ? request.query.city.trim() : "";
  if (!city) {
    response.status(400).json({ error: "Add a location to check the weather." });
    return;
  }
  const apiKey = process.env.OPENWEATHER_API_KEY;
  if (!apiKey) {
    response.json({
      demo: true,
      location: city,
      note: "Illustrative demo only. Live weather is unavailable until an OpenWeather API key is configured.",
    });
    return;
  }
  try {
    const url = new URL("https://api.openweathermap.org/data/2.5/weather");
    url.searchParams.set("q", city);
    url.searchParams.set("appid", apiKey);
    url.searchParams.set("units", "metric");
    const weatherResponse = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    const data = await weatherResponse.json() as {
      message?: string;
      name?: string;
      main?: { temp?: number; humidity?: number };
      weather?: { description?: string; icon?: string }[];
      wind?: { speed?: number };
    };
    if (!weatherResponse.ok) {
      response.status(weatherResponse.status === 404 ? 404 : 502).json({ error: data.message || "Weather provider request failed." });
      return;
    }
    response.json({
      demo: false,
      location: data.name || city,
      temperature: data.main?.temp,
      humidity: data.main?.humidity,
      windSpeed: data.wind?.speed,
      description: data.weather?.[0]?.description,
      icon: data.weather?.[0]?.icon,
    });
  } catch (error) {
    console.error("Weather request failed:", error);
    response.status(502).json({ error: "Could not reach the weather provider. Please try again." });
  }
});

app.get("/api/mandi", async (request, response) => {
  const commodity = typeof request.query.commodity === "string" ? request.query.commodity.trim() : "";
  const market = typeof request.query.market === "string" ? request.query.market.trim() : "";
  const endpoint = process.env.MANDI_API_URL;
  if (endpoint) {
    try {
      const url = new URL(endpoint);
      if (commodity) url.searchParams.set("commodity", commodity);
      if (market) url.searchParams.set("market", market);
      const headers = new Headers();
      if (process.env.MANDI_API_KEY) headers.set("Authorization", `Bearer ${process.env.MANDI_API_KEY}`);
      const priceResponse = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
      if (!priceResponse.ok) {
        response.status(502).json({ error: `Market data provider failed (${priceResponse.status}).` });
        return;
      }
      const data = await priceResponse.json() as {
        prices?: { commodity?: unknown; market?: unknown; min?: unknown; max?: unknown; modal?: unknown; unit?: unknown }[];
        source?: unknown;
        updatedAt?: unknown;
        note?: unknown;
      };
      if (!Array.isArray(data.prices) || !data.prices.every((price) =>
        price && typeof price.commodity === "string" && typeof price.market === "string" &&
        typeof price.min === "number" && typeof price.max === "number" &&
        typeof price.modal === "number" && typeof price.unit === "string",
      )) {
        response.status(502).json({ error: "Market data provider returned an unsupported response. It must include a prices array with commodity, market, min, max, modal, and unit fields." });
        return;
      }
      response.json({
        demo: false,
        source: typeof data.source === "string" ? data.source : "Configured market provider",
        updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : new Date().toISOString(),
        note: typeof data.note === "string" ? data.note : "Data from the configured market provider.",
        prices: data.prices,
      });
      return;
    } catch (error) {
      console.error("Mandi provider request failed:", error);
      response.status(502).json({ error: "Could not reach the market data provider." });
      return;
    }
  }
  response.json({
    demo: true,
    source: "Sample data",
    updatedAt: new Date().toISOString(),
    note: "Illustrative demo prices only—not live market quotes. Confirm today's rates with your local mandi before selling.",
    prices: [
      { commodity: "Wheat", market: "Example market · Demo", min: 2200, max: 2450, modal: 2325, unit: "₹ / quintal" },
      { commodity: "Mustard", market: "Example market · Demo", min: 5100, max: 5650, modal: 5400, unit: "₹ / quintal" },
      { commodity: "Cotton", market: "Example market · Demo", min: 6800, max: 7350, modal: 7100, unit: "₹ / quintal" },
    ],
    ...(commodity && !["wheat", "mustard", "cotton"].includes(commodity.toLowerCase())
      ? { note: `No sample prices are available for ${commodity}. ${"Live provider data is not configured; do not treat these examples as local rates."}` }
      : {}),
  });
});

app.get("/api/schemes", (_request, response) => {
  response.json({
    demo: true,
    note: "Examples for discovery only. This is not an official or live scheme listing, and no eligibility is implied. Check the official government portal or ask your agriculture office.",
    schemes: [
      { id: "pm-kisan", name: "PM-KISAN", description: "A central sector scheme supporting eligible landholding farmer families. Verify current rules through the official portal.", category: "Income support" },
      { id: "pmfby", name: "Pradhan Mantri Fasal Bima Yojana", description: "Crop insurance information and enrolment windows vary by crop, state, and season. Confirm with official sources.", category: "Crop insurance" },
      { id: "soil-health", name: "Soil Health Card", description: "Learn about soil testing and nutrient recommendations through your state agriculture department.", category: "Soil care" },
      { id: "kcc", name: "Kisan Credit Card", description: "Explore agricultural credit information with participating banks. Terms and eligibility are determined by the lender.", category: "Agricultural credit" },
    ],
  });
});

app.use(express.static("dist"));
app.listen(port, () => {
  console.log(`KisanVoice API listening on http://localhost:${port}`);
});
