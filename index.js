require('dotenv').config();
const express = require('express');
const app = express();
app.use(express.json());

const PROXY_SECRET = process.env.PROXY_SECRET;
const GROQ_KEY = process.env.GROQ_API_KEY;
const OR_KEY = process.env.OPENROUTER_API_KEY;

// Route de test pour UptimeRobot
app.get('/', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

app.post('/v1/chat', async (req, res) => {
  // 🔒 Vérification du mot de passe secret
  if (req.headers['x-proxy-secret'] !== PROXY_SECRET) {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const { provider, model, messages } = req.body;
  const isGroq = provider?.toLowerCase() === 'groq';
  
  const apiKey = isGroq ? GROQ_KEY : OR_KEY;
  if (!apiKey) return res.status(500).json({ error: 'Provider API key missing' });

  const endpoint = isGroq 
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://openrouter.ai/api/v1/chat/completions';

  const headers = {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json'
  };

  // OpenRouter exige ces headers supplémentaires
  if (!isGroq) {
    headers['HTTP-Referer'] = 'https://roblox.com';
    headers['X-Title'] = 'Roblox AI Chat';
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({ model, messages, max_tokens: 150, temperature: 0.7 })
    });

    const data = await response.json();
    
    if (!response.ok) {
      console.error(`AI Error [${provider}]:`, data.error);
      return res.status(response.status).json(data);
    }

    res.json(data);
  } catch (err) {
    console.error('Proxy fetch error:', err);
    res.status(502).json({ error: 'Proxy connection failed' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Proxy running on port ${PORT}`));