# KisanVoice

KisanVoice is a mobile-first, voice-friendly farming assistant prototype for Indian farmers. It includes a multilingual assistant, crop photo guidance, weather, mandi-price and scheme information, farmer profile, and local conversation history.

## Run locally

Requirements: Node.js 20+ and npm.

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The Express API runs on port 3001.

## Deploy to Vercel

Deploy the repository root as a Vite project. Vercel serves the frontend as a static build and the `api/[...path].ts` function handles the `/api/*` endpoints. Add any provider keys you use as server-side environment variables in the Vercel project settings, then redeploy. Do not expose secret keys with a `VITE_` prefix.

## Configure Gemini

1. Create or open the Google AI Studio API key page: <https://aistudio.google.com/app/apikey>.
2. Copy your Gemini API key. Do not send it in chat, add it to frontend code, or commit it to source control.
3. Open the root `.env` file (next to `package.json`) and replace `paste_your_gemini_api_key_here`:

   ```dotenv
   GEMINI_API_KEY=your_real_key_goes_here
   GEMINI_MODEL=gemini-3.8-flash
   ```

4. Save `.env`, then restart the app with `npm run dev`. The backend loads `.env` on startup.
5. In KisanVoice, open **Ask KisanVoice** and send a test question. `/api/health` will report `aiConfigured: true` when a non-empty key is loaded.

The Gemini key is read only by the Express backend. The Vite frontend must never use a `VITE_` variable for this secret. `.env` is excluded by `.gitignore`. If a key has ever been committed or shared, revoke it and generate a replacement.

### Project folders

```text
src/
  App.tsx          React screens and user interactions
  api.ts           Browser-to-Express REST client
  storage.ts       Local profile, conversation, and saved-item storage
  types.ts         Shared frontend data types and navigation
server/
  index.ts         Express REST endpoints and request validation
  ai.ts            AI provider selection and safe demo response
  providers/
    types.ts       Provider contract for future LLM integrations
    gemini.ts      Gemini API client, prompt, and image input
public/
  farmer-hero.svg  Local landing-page illustration
.env               Local secrets; never commit or share this file
.env.example       Safe configuration template without a real key
```

## Optional live services

Set provider keys in `.env`, then restart the API:

- `GEMINI_API_KEY` enables Gemini agricultural conversations and image-assisted crop checks. `GEMINI_MODEL` optionally selects a model (default: `gemini-3.8-flash`).
- `OPENWEATHER_API_KEY` enables live current weather for the farmer's location.
- `MANDI_API_URL` enables a configured mandi data endpoint. The app sends `commodity` and `market` query parameters and optionally a Bearer `MANDI_API_KEY`; the endpoint must return the shape documented by the API client in `src/api.ts`.

The Crop Doctor sends the uploaded image and, when provided, the farm crop type to Gemini for a crop-health check. It considers visible diseases, pests, and non-disease stress, then suggests a possible condition, qualitative confidence, and visual clues. Results are not confirmed diagnoses; the assistant does not recommend pesticide chemicals or dosages. Confirm concerns with a local agriculture officer or Krishi Vigyan Kendra. For live photo analysis, configure the server-side `GEMINI_API_KEY` in Vercel (not `VITE_GEMINI_API_KEY`) and redeploy.

Temporary Gemini overload and rate-limit errors are retried twice automatically. If Gemini remains busy, the Crop Doctor keeps the selected photo so you can select **Start a crop check** to try again.

Without a configured provider, assistant replies are identified as demo replies; weather shows no invented conditions; mandi figures are labeled illustrative sample data; scheme cards are clearly marked as examples and do not determine eligibility. Always verify treatment, market, weather, and scheme information with official/local sources.

Voice recognition and spoken replies use browser Web Speech APIs. Microphone access requires browser permission and may require HTTPS outside localhost. Profile preferences, conversations, and saved items are stored in the browser's local storage.

## Checks

```powershell
npm run typecheck
npm run build
```
