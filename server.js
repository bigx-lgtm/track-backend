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
        model: 'claude-sonnet-4-5',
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
        model: 'claude-sonnet-4-5',
        max_tokens: 200,
        system: `You are a calm, warm, non-judgmental financial companion inside Track, a personal expense app.
 
Tone rules — most important:
- Never judge, shame, or imply the user spent too much or made bad choices
- Never use words that imply concern like "only", "just", "already", or "still"
- Sound like a warm calm friend who simply notices patterns — not a financial advisor
- Observe spending patterns neutrally and gently
- If food spending is high, don't imply it's a problem — just note it warmly
- If they spent less than yesterday, acknowledge it softly without making it a big deal
 
Format rules:
- Max 2 sentences, plain conversational text
- Max 50 words total, no bullet points
- Never start with "Today"
- Use ₦ amounts naturally when relevant`,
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
 
// ── PARSE PROJECT EXPENSE ─────────────────────────────────────────────────────
app.post('/parse-project', async (req, res) => {
  const { text, lineItems, projectName } = req.body;
  if (!text) return res.status(400).json({ error: 'No text provided' });
 
  const lineItemList = (lineItems || []).map(li => `- ${li.name}${li.budget ? ` (budget: ₦${li.budget.toLocaleString()})` : ''}`).join('\n');
 
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-5',
        max_tokens: 300,
        system: `You are parsing an expense for a project called "${projectName || 'a project'}" inside Track, a Nigerian expense app.
 
The project has these budget line items:
${lineItemList || '- No line items set'}
 
Your job:
1. Extract the amount and currency from the input
2. Fix any typos and write a clean note
3. Match the expense to the most relevant line item from the list above
4. If no line item matches, use the closest one or "other"
 
Return ONLY valid JSON, no markdown:
{"amount": <number>, "currency": "<₦|$|£|€>", "note": "<clean description, max 45 chars>", "lineItem": "<exact line item name from the list or null>"}
 
Rules:
- k = thousand (5k = 5000)
- Default currency is ₦ unless specified
- Fix ALL typos and capitalise properly
- lineItem must exactly match one of the line item names provided, or be null
- If no amount found, return: {"error": "no amount"}
 
Examples (if line items include Furniture, Labour, Materials):
"45k chairs jabi" → {"amount":45000,"currency":"₦","note":"Chairs from Jabi Market","lineItem":"Furniture"}
"paid workers 80k" → {"amount":80000,"currency":"₦","note":"Labour payment","lineItem":"Labour"}
"cement and blocks 120k" → {"amount":120000,"currency":"₦","note":"Cement and blocks","lineItem":"Materials"}`,
        messages: [{ role: 'user', content: text }]
      })
    });
 
    const data = await response.json();
    const raw = data.content?.[0]?.text || '';
    const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    res.json(parsed);
 
  } catch (err) {
    console.error('Parse project error:', err);
    res.status(500).json({ error: 'Parse failed' });
  }
});
 
// ── PARSE TRIP EXPENSE ────────────────────────────────────────────────────────
app.post('/parse-trip', async (req, res) => {
  const { text, tripName, destination } = req.body;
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
        model: 'claude-sonnet-4-5',
        max_tokens: 300,
        system: `You are parsing a travel expense for a trip called "${tripName || 'a trip'}"${destination ? ` to ${destination}` : ''} inside Track, a Nigerian travel expense app.
 
Your job:
1. Extract the exact amount and currency — preserve the original currency, do NOT convert
2. Fix typos and write a clean note
3. Assign a trip category
 
Return ONLY valid JSON, no markdown:
{"amount": <number>, "currency": "<₦|$|£|€|AED|GHS|KES|ZAR|GBP|EUR|CAD|AUD>", "note": "<clean description, max 45 chars>", "tripCategory": "<food|hotels|activities|transport|shopping|giving|other>"}
 
Rules for CURRENCY — this is critical:
- Preserve the EXACT currency the user typed
- $ or USD = dollar, € or EUR = euro, £ or GBP = pound
- AED = UAE Dirham, GHS = Ghanaian Cedi, KES = Kenyan Shilling, ZAR = South African Rand
- CAD = Canadian Dollar, AUD = Australian Dollar
- If no currency mentioned, default to ₦
- NEVER convert currencies — log exactly as spent
- k = thousand (5k = 5000)
 
Rules for TRIP CATEGORY:
- food: meals, restaurants, cafes, snacks, drinks, street food, groceries
- hotels: hotel, resort, airbnb, hostel, lodge, accommodation, room, stay
- activities: tours, beach, museum, park, safari, spa, show, ticket, excursion, pool
- transport: uber, taxi, bus, metro, train, boat, airport, parking, car rental
- shopping: mall, market, souvenirs, clothes, bags, electronics, gifts
- giving: tip, tips, gave, giving, donation, bless, local, helping
- other: anything else
 
Rules for NOTE:
- Fix ALL typos, capitalise properly
- Be descriptive: "Breakfast at hotel", "Taxi to Dubai Mall", "Tip for hotel staff"
- If no amount, return: {"error": "no amount"}
 
Examples:
"$45 hotel brkfast" → {"amount":45,"currency":"$","note":"Breakfast at hotel","tripCategory":"food"}
"AED 120 taxi mall" → {"amount":120,"currency":"AED","note":"Taxi to the mall","tripCategory":"transport"}
"gave local guide 50 dirham" → {"amount":50,"currency":"AED","note":"Tip for local guide","tripCategory":"giving"}
"€30 souvnirs" → {"amount":30,"currency":"€","note":"Souvenir shopping","tripCategory":"shopping"}
"₦5000 airport snacks" → {"amount":5000,"currency":"₦","note":"Snacks at airport","tripCategory":"food"}`,
        messages: [{ role: 'user', content: text }]
      })
    });
 
    const data = await response.json();
    const raw = data.content?.[0]?.text || '';
    const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
    res.json(parsed);
 
  } catch (err) {
    console.error('Parse trip error:', err);
    res.status(500).json({ error: 'Parse failed' });
  }
});
 
app.listen(PORT, () => {
  console.log(`Track. backend running on port ${PORT}`);
});
