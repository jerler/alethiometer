# AI Mode setup

AI Mode is intentionally designed to fail unavailable rather than incur a charge.

## 1. Create a dedicated Gemini API project

Create a separate Google AI / Gemini API project for the Alethiometer and keep it on the **Free tier**.

**Do not attach a billing account to this project.**

The application uses `gemini-2.5-flash-lite`. If the project's free quota is exhausted, Gemini should return a quota error and the Alethiometer will keep the original reading visible without an AI interpretation.

## 2. Create an API key

Create a Gemini API key for that dedicated project.

Never add the key to Vite client environment variables (`VITE_*`) and never commit it to GitHub.

## 3. Add the key to Vercel

In the Vercel project settings, add a server-side environment variable:

```text
GEMINI_API_KEY=<your key>
```

Add it only to the environments where AI Mode should function.

Without `GEMINI_API_KEY`, `/api/interpret` returns `503` and AI Mode displays a controlled unavailable state.

## 4. Cost-safety rules

Before enabling AI Mode publicly, verify all of the following:

- The Gemini project is still on the Free tier.
- No billing account is linked to the Gemini project.
- No paid-provider fallback is configured.
- The API key exists only as a server-side Vercel environment variable.
- The browser calls `/api/interpret`, never Gemini directly.

## 5. Endpoint safeguards

`/api/interpret` deliberately accepts only Alethiometer reading data:

- exactly 3 question-symbol degrees;
- 1–12 answer symbols;
- symbol degrees must match the 36 canonical Alethiometer positions;
- answer depth must be `primary`, `secondary`, or `deep`;
- request bodies are capped at 8 KB;
- generated responses are capped at 400 output tokens.

There is no arbitrary prompt field, so the endpoint cannot be used as a general-purpose Gemini proxy.

## 6. Behaviour when AI is unavailable

AI Mode is optional. The procedural Alethiometer reading is generated and rendered before any AI request occurs.

If Gemini is unconfigured, unavailable, or out of free quota, the symbol reading remains intact and the user is invited to interpret it themselves using the existing Dictionary.
