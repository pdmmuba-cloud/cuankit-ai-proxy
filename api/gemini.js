export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { prompt, useSearch = false } = req.body || {};
  if (!prompt) return res.status(400).json({ error: 'prompt required' });

  const GEMINI_KEY = process.env.GEMINI_KEY;
  if (!GEMINI_KEY) return res.status(500).json({ error: 'GEMINI_KEY not set' });

  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.7 },
  };

  if (useSearch) {
    body.tools = [{ google_search: {} }];
  } else {
    body.generationConfig.responseMimeType = 'application/json';
  }

  try {
    // 55s timeout — leave 5s buffer before Vercel's 60s limit
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);

    const apiRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + GEMINI_KEY,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      }
    );
    clearTimeout(timeout);

    if (!apiRes.ok) {
      const err = await apiRes.json();
      return res.status(apiRes.status).json({ error: err.error?.message || 'Gemini error' });
    }

    const data = await apiRes.json();
    const text = data?.candidates?.[0]?.content?.parts?.find(p => p.text)?.text;
    if (!text) return res.status(500).json({ error: 'Gemini empty response' });

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return res.status(500).json({ error: 'No JSON in response' });

    return res.status(200).json(JSON.parse(jsonMatch[0]));
  } catch (e) {
    if (e.name === 'AbortError') return res.status(504).json({ error: 'Gemini timeout (55s)' });
    return res.status(500).json({ error: e.message });
  }
}
