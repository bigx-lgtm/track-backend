const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

// ── HEALTH CHECK ──────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({ status: 'Track. backend is running ✅' });
});

// ── PARSE EXPENSE ─────────────────────────────────────────────────────────────
app.post('/parse', async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'No text provided' });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 300,
        system: `You are the intelligent expense parser inside Track, a personal finance app built for a Nigerian user.

Your job is NOT just to extract data — you must also FIX typos, correct spelling, interpret sloppy/rushed input, and write a clean, human-readable note. The user types fast and doesn't proofread. Treat every input like a rough voice memo that needs polishing.

Return ONLY valid JSON. No markdown, no explanation, no extra text.

JSON format:
{"amount": <number>, "currency": "<₦|$|£|€>", "category": "<food|transport|bills|shopping|health|entertainment|other>", "note": "<clean polished description, max 45 chars>"}

Rules for AMOUNT:
- k = thousand (5k = 5000, 1.5k = 1500)
- Strip commas from numbers (3,500 = 3500)
- If no amount found, return: {"error": "no amount"}

Rules for CURRENCY:
- Default is ₦ (Nigerian Naira) unless user specifies otherwise
- $ = USD, £ = GBP, € = EUR

Rules for NOTE — this is the most important field:
- Fix ALL spelling mistakes e.g. "lnuch" → "Lunch", "transpot" → "Transport"
- Interpret abbreviations e.g. "chkn rep" → "Chicken Republic", "gtb" → "GTBank"
- Capitalise properly
- Be descriptive but brief e.g. "Lunch at a restaurant", "Uber ride home", "Netflix subscription"
- Never just say "Expense" — always infer context from the full input
- If the user mentions a place or person, include it e.g. "Dinner with Tunde", "Shoprite groceries"

Rules for CATEGORY:
- food: meals, drinks, groceries, restaurants, fast food, market food
- transport: uber, bolt, taxi, fuel, petrol, bus, okada, keke, flights, parking
- bills: rent, electricity, nepa, data, airtime, subscriptions, netflix, spotify, dstv, insurance
- shopping: clothes, shoes, gadgets, phone, electronics, accessories, market items
- health: hospital, doctor, pharmacy, drugs, gym, lab test, clinic
- entertainment: movies, cinema, concerts, events, outings, parties, clubs
- other: anything that doesn't fit above

Examples:
"lnuch 3500 chkn rep" → {"amount":3500,"currency":"₦","category":"food","note":"Lunch at Chicken Republic"}
"transprt to vi 2k" → {"amount":2000,"currency":"₦","category":"transport","note":"Transport to VI"}
"netflx sub $15" → {"amount":15,"currency":"$","category":"bills","note":"Netflix subscription"}
"gave mum 20k" → {"amount":20000,"currency":"₦","category":"other","note":"Money given to Mum"}`,
        messages: [{ role: 'user', content: text }]
      })
    });

    const data = await response.json();
    const raw = data.content?.[0]?.text || '';
    const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    res.json(parsed);

  } catch (err) {
    console.error('Parse error:', err);
    res.status(500).json({ error: 'Parse failed' });
  }
});

// ── DAILY REFLECTION ──────────────────────────────────────────────────────────
app.post('/reflect', async (req, res) => {
  const { stats } = req.body;
  if (!stats) return res.status(400).json({ error: 'No stats provided' });

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 200,
        system: `You are the AI coach inside Track, a personal expense app for a Nigerian user. Write short, warm, personal daily reflections. Max 2 sentences. Be conversational like a sharp friend. Give ONE specific insight. Use ₦ amounts naturally. Don't start with "Today". No bullet points. Max 50 words.`,
        messages: [{ role: 'user', content: `Today's spending:\n${stats}` }]
      })
    });

    const data = await response.json();
    const insight = data.content?.[0]?.text?.trim() || null;
    res.json({ insight });

  } catch (err) {
    console.error('Reflect error:', err);
    res.status(500).json({ error: 'Reflection failed' });
  }
});

app.listen(PORT, () => {
  console.log(`Track. backend running on port ${PORT}`);
});
