export const config = { maxDuration: 15 };

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { query } = req.body || {};
  if (!query) return res.status(400).json({ error: 'query required' });

  const YT_KEY = process.env.YOUTUBE_KEY || process.env.GEMINI_KEY;
  if (!YT_KEY) return res.status(500).json({ error: 'API key not set' });

  try {
    const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(query + ' tutorial UMKM')}&type=video&maxResults=1&relevanceLanguage=id&regionCode=ID&key=${YT_KEY}`;
    
    const apiRes = await fetch(searchUrl);
    if (!apiRes.ok) {
      const err = await apiRes.json();
      return res.status(apiRes.status).json({ error: err.error?.message || 'YouTube error' });
    }

    const data = await apiRes.json();
    const item = data.items?.[0];
    if (!item) return res.status(200).json({ found: false });

    return res.status(200).json({
      found: true,
      videoId: item.id?.videoId,
      title: item.snippet?.title,
      thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url,
      channel: item.snippet?.channelTitle,
    });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
