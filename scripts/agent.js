// DIAMOND Baseball Culture Agent — Daily Digest Script
// Runs via GitHub Actions every day at 7:30 AM

const https = require('https');

// ─── CONFIG ──────────────────────────────────────────────────────────────────
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const RESEND_API_KEY    = process.env.RESEND_API_KEY;
const EMAIL_TO          = process.env.EMAIL_TO;
const EMAIL_FROM        = process.env.EMAIL_FROM;
const QUERY             = 'International Baseball Culture Players Style Society Music Business';

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function httpsPost(hostname, path, headers, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const req = https.request(
      { hostname, path, method: 'POST', headers: { ...headers, 'Content-Length': Buffer.byteLength(data) } },
      (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          try { resolve({ status: res.statusCode, body: JSON.parse(raw) }); }
          catch { resolve({ status: res.statusCode, body: raw }); }
        });
      }
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function repairAndParseJSON(raw) {
  let text = raw.replace(/```json|```/g, '').trim();
  try { return JSON.parse(text); } catch {}
  const start = text.indexOf('[');
  if (start === -1) return null;
  text = text.slice(start);
  try { return JSON.parse(text); } catch {}
  let depth = 0, lastGoodEnd = -1, inString = false, escape = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (escape) { escape = false; continue; }
    if (c === '\\' && inString) { escape = true; continue; }
    if (c === '"') { inString = !inString; continue; }
    if (inString) continue;
    if (c === '{') depth++;
    if (c === '}') { depth--; if (depth === 0) lastGoodEnd = i; }
  }
  if (lastGoodEnd !== -1) {
    try { return JSON.parse(text.slice(0, lastGoodEnd + 1) + ']'); } catch {}
  }
  return null;
}

function formatDateDE(dateStr) {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.round((now - d) / 86400000);
    if (diffDays === 0) return 'Heute';
    if (diffDays === 1) return 'Gestern';
    if (diffDays <= 10) return `vor ${diffDays} Tagen`;
    return dateStr;
  } catch { return dateStr; }
}

function isWithinTenDays(dateStr) {
  if (!dateStr) return true;
  try {
    const diffDays = (new Date() - new Date(dateStr)) / 86400000;
    return diffDays >= 0 && diffDays <= 10;
  } catch { return true; }
}

// ─── CATEGORY CONFIG ─────────────────────────────────────────────────────────
const catConfig = {
  spieler:      { label: 'Spieler & Persönlichkeiten', emoji: '⚾', color: '#3498db' },
  mode:         { label: 'Mode & Stil',                emoji: '🎽', color: '#9b59b6' },
  gesellschaft: { label: 'Gesellschaft & Politik',     emoji: '🌍', color: '#c0392b' },
  musik:        { label: 'Musik & Pop-Kultur',         emoji: '🎵', color: '#2ecc71' },
  business:     { label: 'Business & Sponsoring',      emoji: '💼', color: '#e8c547' },
};

// ─── STEP 1: FETCH ARTICLES FROM CLAUDE ──────────────────────────────────────
async function fetchArticles() {
  const today = new Date().toISOString().slice(0, 10);
  const systemPrompt = `Du bist DIAMOND, ein hochspezialisierter KI-Agent für internationale Baseball-Kultur-Nachrichten.

Deine Aufgabe:
1. Suche und analysiere aktuelle internationale Nachrichten/Themen über Baseball-Kultur
2. Fokus NICHT auf Spielergebnisse, sondern auf: Spielerpersönlichkeiten, Mode & Style, gesellschaftliche Aspekte, Musik & Pop-Kultur, Business & Sponsoring
3. Berücksichtige AUSSCHLIESSLICH Nachrichten und Ereignisse der letzten 10 Tage (ab heute: ${today}). Ältere Inhalte dürfen nicht verwendet werden. Füge im Feld "date" das geschätzte Erscheinungsdatum im Format YYYY-MM-DD ein.
4. Erstelle genau 5 Artikel-Einträge als JSON-Array

Antworte NUR mit einem gültigen JSON-Array, ohne Markdown, ohne Backticks, ohne Preamble. Halte "summary" kurz (max. 2 Sätze):
[
  {
    "id": 1,
    "title_en": "Englischer Titel (originaler Stil, wie ein Magazin-Headline)",
    "title_de": "Deutscher Titel (gut übersetzt, journalistisch)",
    "category": "spieler|mode|gesellschaft|musik|business",
    "source": "z.B. The Athletic / ESPN / Bleacher Report / AP Sports / etc.",
    "region": "z.B. USA / Japan / Korea / Dominican Republic / Cuba",
    "summary": "Englische Zusammenfassung in max. 2 prägnanten Sätzen.",
    "tags": ["tag1", "tag2", "tag3"],
    "relevance_score": 85,
    "date": "YYYY-MM-DD"
  }
]

Kategorien:
- spieler: Persönlichkeit, Lifestyle, Story, Aussehen, Interview, Mindset
- mode: Outfits, Sneakers, Accessoires, Fashion Collabs, Style
- gesellschaft: Soziale Themen, Diversität, Politik, Geschichte, Community
- musik: Hip-Hop/Baseball, Walkup Songs, Musiker-Spieler-Kollaborationen
- business: Endorsements, Brand-Deals, Team-Wirtschaft, Sponsoring, Merchandise

Thema: "${QUERY}"
Variiere Regionen und Kategorien.`;

  console.log('🔍 Fetching articles from Claude API...');
  const result = await httpsPost(
    'api.anthropic.com',
    '/v1/messages',
    {
      'Content-Type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    {
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4000,
      system: systemPrompt,
      messages: [{ role: 'user', content: `Generiere Baseball-Culture-Artikel für: "${QUERY}"` }],
    }
  );

  if (result.status !== 200) throw new Error(`Claude API error: ${JSON.stringify(result.body)}`);

  const raw = result.body.content.map(b => b.text || '').join('');
  const articles = repairAndParseJSON(raw);
  if (!articles || articles.length === 0) throw new Error('No articles returned from Claude.');

  const fresh = articles.filter(a => isWithinTenDays(a.date));
  console.log(`✅ Got ${fresh.length} fresh articles (within 10 days)`);
  return fresh;
}

// ─── STEP 2: BUILD HTML EMAIL ─────────────────────────────────────────────────
function buildEmailHTML(articles) {
  const today = new Date().toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const articleCards = articles.map(a => {
    const cfg = catConfig[a.category] || catConfig.spieler;
    const tags = (a.tags || []).map(t => `
      <span style="display:inline-block;background:#1e1e1e;border:1px solid #333;color:#888;font-family:monospace;font-size:11px;padding:2px 8px;margin:2px 2px 0 0;">#${t}</span>
    `).join('');

    return `
    <div style="border:1px solid #2a2a2a;margin-bottom:20px;background:#111;font-family:'Georgia',serif;">
      <!-- Category Bar -->
      <div style="display:flex;align-items:center;border-bottom:1px solid #2a2a2a;padding:8px 14px;background:#0d0d0d;">
        <span style="display:inline-block;width:4px;height:20px;background:${cfg.color};margin-right:10px;flex-shrink:0;"></span>
        <span style="font-family:monospace;font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${cfg.color};">${cfg.emoji} ${cfg.label}</span>
        <span style="margin-left:auto;font-family:monospace;font-size:11px;color:#555;">${a.region} · ${formatDateDE(a.date)}</span>
      </div>
      <!-- Body -->
      <div style="padding:16px 18px;">
        <div style="font-size:17px;font-weight:bold;color:#e8e6df;line-height:1.4;margin-bottom:4px;">${a.title_en}</div>
        <div style="font-size:13px;font-style:italic;color:#666;line-height:1.4;margin-bottom:12px;">${a.title_de}</div>
        <div style="font-size:13px;color:#999;line-height:1.7;margin-bottom:12px;">${a.summary}</div>
        <div style="display:flex;justify-content:space-between;align-items:flex-end;">
          <div>${tags}</div>
          <span style="font-family:monospace;font-size:11px;color:#444;">Score ${a.relevance_score} · ${a.source}</span>
        </div>
      </div>
    </div>`;
  }).join('');

  // Category counts for summary bar
  const counts = {};
  articles.forEach(a => { counts[a.category] = (counts[a.category] || 0) + 1; });
  const summaryItems = Object.entries(catConfig).map(([key, cfg]) =>
    `<span style="margin-right:16px;font-family:monospace;font-size:11px;color:#666;">${cfg.emoji} ${counts[key] || 0}</span>`
  ).join('');

  return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#0a0a08;color:#e8e6df;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a08;">
  <tr><td align="center" style="padding:30px 20px;">
    <table width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;">

      <!-- HEADER -->
      <tr><td style="border-bottom:1px solid #2a2a2a;padding-bottom:20px;margin-bottom:20px;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td>
              <div style="display:inline-flex;align-items:center;gap:12px;">
                <div style="width:24px;height:24px;background:#e8c547;transform:rotate(45deg);display:inline-block;"></div>
                <span style="font-family:Impact,sans-serif;font-size:28px;letter-spacing:0.15em;color:#e8e6df;margin-left:10px;">DIAMOND</span>
              </div>
              <div style="font-family:monospace;font-size:10px;letter-spacing:0.2em;color:#555;text-transform:uppercase;margin-top:4px;margin-left:36px;">Baseball Culture Intelligence · Daily Digest</div>
            </td>
            <td align="right" style="vertical-align:top;">
              <span style="font-family:monospace;font-size:10px;color:#e8c547;border:1px solid #e8c547;padding:3px 8px;">DE / EN</span>
            </td>
          </tr>
        </table>
      </td></tr>

      <!-- DATE BAR -->
      <tr><td style="padding:16px 0;border-bottom:1px solid #1a1a1a;">
        <table width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="font-family:monospace;font-size:11px;color:#555;letter-spacing:0.1em;text-transform:uppercase;">${today}</td>
            <td align="right">${summaryItems}</td>
          </tr>
        </table>
      </td></tr>

      <!-- INTRO -->
      <tr><td style="padding:20px 0 10px;">
        <p style="font-family:monospace;font-size:12px;color:#555;letter-spacing:0.08em;margin:0;">
          Dein täglicher Baseball-Culture-Report — kuratiert und analysiert von DIAMOND AI.<br>
          Nur Meldungen der letzten 10 Tage · Keine Spielergebnisse · Fokus auf Kultur, Menschen & Gesellschaft.
        </p>
      </td></tr>

      <!-- ARTICLES -->
      <tr><td style="padding-top:10px;">
        ${articleCards}
      </td></tr>

      <!-- FOOTER -->
      <tr><td style="border-top:1px solid #1a1a1a;padding-top:20px;margin-top:10px;">
        <p style="font-family:monospace;font-size:10px;color:#333;letter-spacing:0.1em;text-transform:uppercase;margin:0;">
          DIAMOND Baseball Culture Intelligence · Automatisch generiert um 7:30 Uhr<br>
          Powered by Claude AI · GitHub Actions · Resend
        </p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`;
}

// ─── STEP 3: SEND EMAIL VIA RESEND ───────────────────────────────────────────
async function sendEmail(articles) {
  const html = buildEmailHTML(articles);
  const today = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const subject = `⚾ DIAMOND Daily Digest · ${today} · ${articles.length} neue Baseball-Culture-Meldungen`;

  console.log('📧 Sending email via Resend...');
  const result = await httpsPost(
    'api.resend.com',
    '/emails',
    {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${RESEND_API_KEY}`,
    },
    {
      from: EMAIL_FROM,
      to: EMAIL_TO,
      subject,
      html,
    }
  );

  if (result.status !== 200 && result.status !== 201) {
    throw new Error(`Resend API error (${result.status}): ${JSON.stringify(result.body)}`);
  }
  console.log(`✅ Email sent successfully! ID: ${result.body.id}`);
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────
(async () => {
  try {
    if (!ANTHROPIC_API_KEY) throw new Error('Missing ANTHROPIC_API_KEY');
    if (!RESEND_API_KEY)    throw new Error('Missing RESEND_API_KEY');
    if (!EMAIL_TO)          throw new Error('Missing EMAIL_TO');
    if (!EMAIL_FROM)        throw new Error('Missing EMAIL_FROM');

    const articles = await fetchArticles();
    await sendEmail(articles);
    console.log('🎉 DIAMOND Digest complete!');
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
})();
