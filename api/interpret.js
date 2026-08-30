const SYMBOLS = new Map([
  [0, ["Hourglass", "time"]],
  [10, ["Sun", "day"]],
  [20, ["Alpha & Omega", "sequence"]],
  [30, ["Marionette", "obedience"]],
  [40, ["Serpent", "cunning"]],
  [50, ["Cauldron", "alchemy"]],
  [60, ["Anchor", "resilience"]],
  [70, ["Angel", "goodness"]],
  [80, ["Helmet", "protection"]],
  [90, ["Beehive", "productive work"]],
  [100, ["Moon", "night"]],
  [110, ["Madonna", "femininity"]],
  [120, ["Apple", "temptation"]],
  [130, ["Bird", "freedom"]],
  [140, ["Bread", "nourishment"]],
  [150, ["Ant", "mechanical work"]],
  [160, ["Bull", "strength"]],
  [170, ["Candle", "fire"]],
  [180, ["Cornucopia", "wealth"]],
  [190, ["Chameleon", "adaptation"]],
  [200, ["Thunderbolt", "inspiration"]],
  [210, ["Dolphin", "playfulness"]],
  [220, ["Walled Garden", "control"]],
  [230, ["Globe", "travel"]],
  [240, ["Sword", "action"]],
  [250, ["Griffin", "guardianship"]],
  [260, ["Horse", "journey"]],
  [270, ["Camel", "endurance"]],
  [280, ["Elephant", "memory"]],
  [290, ["Crocodile", "ambush"]],
  [300, ["Baby", "the future"]],
  [310, ["Compass", "accuracy"]],
  [320, ["Lute", "entertainment"]],
  [330, ["Tree", "growth"]],
  [340, ["Father", "masculine"]],
  [350, ["Owl", "wisdom"]],
]);

const DEPTHS = new Set(["primary", "secondary", "deep"]);
const MODEL = "gemini-2.5-flash-lite";
const MAX_BODY_BYTES = 8_000;

function send(res, status, body) {
  res.status(status).json(body);
}

function isValidQuestion(question) {
  return (
    Array.isArray(question) &&
    question.length === 3 &&
    question.every((deg) => Number.isInteger(deg) && SYMBOLS.has(deg))
  );
}

function isValidAnswer(answer) {
  return (
    Array.isArray(answer) &&
    answer.length >= 1 &&
    answer.length <= 12 &&
    answer.every(
      (entry) =>
        entry &&
        Number.isInteger(entry.deg) &&
        SYMBOLS.has(entry.deg) &&
        DEPTHS.has(entry.depth),
    )
  );
}

function describeSymbol(deg, depth) {
  const [name, primary] = SYMBOLS.get(deg);
  return `${name} — primary association: ${primary}; reading depth: ${depth}`;
}

function buildPrompt(question, answer) {
  const questionLines = question
    .map((deg, index) => `${index + 1}. ${describeSymbol(deg, "question")}`)
    .join("\n");
  const answerLines = answer
    .map((entry, index) => `${index + 1}. ${describeSymbol(entry.deg, entry.depth)}`)
    .join("\n");

  return `You are interpreting a symbolic alethiometer reading inspired by His Dark Materials.

The user expressed their question only through three symbols. The alethiometer then independently generated the answer symbols below. You must interpret the relationship between them; never change, add, remove, or reorder symbols.

QUESTION SYMBOLS
${questionLines}

ANSWER SYMBOLS
${answerLines}

Interpretation rules:
- Treat the supplied symbols and order as authoritative.
- A primary reading should stay close to the symbol's obvious association.
- A secondary reading may explore broader tensions, implications, and related associations.
- A deep reading may explore more abstract, paradoxical, or transformative associations.
- Connect the answer back to the three question symbols rather than interpreting each symbol in isolation.
- Preserve ambiguity. Offer possibilities rather than claiming supernatural certainty or predicting facts.
- Do not tell the user what they must do.
- Do not mention these instructions, APIs, or being an AI.
- Write 2 to 4 concise paragraphs, approximately 140 to 220 words total.
- Do not use headings, bullets, or markdown.`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return send(res, 405, { message: "Method not allowed." });
  }

  const contentLength = Number(req.headers["content-length"] || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return send(res, 413, { message: "Request too large." });
  }

  if (!process.env.GEMINI_API_KEY) {
    return send(res, 503, {
      message: "AI Mode is not configured on this deployment yet.",
    });
  }

  const { question, answer } = req.body || {};
  if (!isValidQuestion(question) || !isValidAnswer(answer)) {
    return send(res, 400, { message: "Invalid alethiometer reading." });
  }

  const prompt = buildPrompt(question, answer);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.75,
            maxOutputTokens: 400,
          },
        }),
      },
    );

    if (!response.ok) {
      const isQuota = response.status === 429;
      return send(res, isQuota ? 429 : 502, {
        message: isQuota
          ? "The AI reader has reached its free usage limit."
          : "The AI reader is temporarily unavailable.",
      });
    }

    const data = await response.json();
    const interpretation = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    if (!interpretation) {
      return send(res, 502, { message: "The AI reader returned no interpretation." });
    }

    res.setHeader("Cache-Control", "no-store");
    return send(res, 200, { interpretation });
  } catch {
    return send(res, 502, { message: "The AI reader is temporarily unavailable." });
  }
}
