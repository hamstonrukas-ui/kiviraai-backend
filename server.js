const express  = require('express');
const cors     = require('cors');
const Anthropic = require('@anthropic-ai/sdk');

const app = express();

// ── CORS — autoriser ton app frontend ─────────────────────
app.use(cors({
  origin: '*', // En production : mets l'URL de ton GitHub Pages
  methods: ['POST','GET'],
}));
app.use(express.json({ limit: '50kb' }));

// ── Clé Claude (stockée côté serveur — jamais exposée) ────
const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// ── Route santé ───────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'KiviraAI Backend',
    model: 'claude-haiku-4-5-20251001',
    message: 'Serveur de traduction Kivira opérationnel'
  });
});

// ── Route de traduction ───────────────────────────────────
app.post('/traduire', async (req, res) => {
  const { phrase, prompt_systeme } = req.body;

  // Validation
  if (!phrase || typeof phrase !== 'string') {
    return res.status(400).json({ erreur: 'Phrase manquante ou invalide' });
  }
  if (phrase.length > 500) {
    return res.status(400).json({ erreur: 'Phrase trop longue (max 500 caractères)' });
  }
  if (!prompt_systeme || typeof prompt_systeme !== 'string') {
    return res.status(400).json({ erreur: 'Prompt système manquant' });
  }

  try {
    const message = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      system: prompt_systeme,
      messages: [
        { role: 'user', content: `Traduis en Kivira: "${phrase}"` }
      ],
    });

    const traduction = message.content[0].text.trim();
    res.json({ traduction, tokens: message.usage });

  } catch (err) {
    console.error('Erreur Claude:', err.message);

    if (err.status === 401) {
      return res.status(401).json({ erreur: 'Clé API invalide' });
    }
    if (err.status === 429) {
      return res.status(429).json({ erreur: 'Limite de requêtes atteinte, réessaie dans quelques secondes' });
    }
    res.status(500).json({ erreur: 'Erreur serveur: ' + err.message });
  }
});

// ── Lancer le serveur ─────────────────────────────────────
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`✅ KiviraAI Backend lancé sur le port ${PORT}`);
  console.log(`   Claude Haiku prêt à traduire`);
});
