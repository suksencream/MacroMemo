/**
 * lib/groq.js
 * - normalizeMeal(mealDescription) => returns cleaned single-line string
 * - estimateNutrition(mealDescription) => returns nutrition JSON (existing)
 *
 * Both use GROQ_API_KEY and the same Groq chat completions endpoint.
 */

const GROQ_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';

if (!GROQ_KEY) {
  console.warn('Warning: GROQ_API_KEY not set. Groq calls will fail until you set it in .env.local');
}

async function callGroqChat(messages, options = {}) {
  const body = {
    model: GROQ_MODEL,
    temperature: options.temperature ?? 0,
    messages,
    max_tokens: options.max_tokens ?? 300
  };

  const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${GROQ_KEY}`
    },
    body: JSON.stringify(body)
  });

  if (!resp.ok) {
    const txt = await resp.text().catch(() => '');
    throw new Error(`Groq API error: ${resp.status} ${txt}`);
  }

  const data = await resp.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return text;
}

/**
 * normalizeMeal
 * Ask the model to correct spelling, expand abbreviations minimally, and return
 * a short single-line meal description. Return original input on failure.
 */
async function normalizeMeal(mealDescription) {
  try {
    const systemPrompt = `You are a helpful assistant specialized in cleaning short food/meal text. When given a meal description, correct spelling and punctuation, expand common abbreviations (e.g., 'stk' -> 'steak', 'chkn' -> 'chicken'), remove filler words, and return ONLY a single short meal phrase (4-8 words max) in plain English. Output must be a single line and nothing else. Example: "chkn rice" -> "chicken rice".`;
    const userPrompt = `Clean and normalize this meal text exactly (return only the cleaned string): "${mealDescription}"`;

    const text = await callGroqChat(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      { temperature: 0, max_tokens: 60 }
    );

    // model should return a single line, but robustly trim and strip quotes/newlines
    const cleaned = text.trim().replace(/^["'`]+|["'`]+$/g, '').split('\n')[0].trim();

    // Basic validation: if result is empty or same as original trimmed blank, fallback
    if (!cleaned || cleaned.length === 0) {
      return mealDescription;
    }
    return cleaned;
  } catch (err) {
    console.error('normalizeMeal error:', err?.message || err);
    return mealDescription; // fallback: return original
  }
}

/**
 * estimateNutrition - unchanged except uses callGroqChat helper now
 */
async function estimateNutrition(mealDescription) {
  if (!GROQ_KEY) throw new Error('GROQ_API_KEY required');

  const systemPrompt = `You are a nutrition assistant. When given a meal description, return only a single valid JSON object (no commentary) with keys: calories (integer, kcal), protein_g (number), carbs_g (number), fat_g (number), note (string). If you must assume serving size, state it briefly in note. Example: { "calories": 650, "protein_g": 28.5, "carbs_g": 72.0, "fat_g": 20.0, "note":"Assumed 1 cup rice + 100g chicken" }`;
  const userPrompt = `Estimate nutrition for: "${mealDescription}"`;

  const text = await callGroqChat(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    { temperature: 0, max_tokens: 300 }
  );

  // robust parse: try JSON.parse, else extract {...}
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Could not parse Groq response as JSON: ' + text);
    parsed = JSON.parse(match[0]);
  }

  return {
    calories: Math.round(parsed.calories || 0),
    protein_g: Number(parsed.protein_g || 0),
    carbs_g: Number(parsed.carbs_g || 0),
    fat_g: Number(parsed.fat_g || 0),
    note: parsed.note || ''
  };
}

module.exports = { normalizeMeal, estimateNutrition };