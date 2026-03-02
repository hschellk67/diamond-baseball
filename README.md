# ⚾ DIAMOND — Baseball Culture Intelligence

Täglicher Baseball-Culture-Digest per E-Mail · Powered by Claude AI + GitHub Actions + Resend

---

## 🚀 Einrichtung (einmalig, ~20 Minuten)

### Schritt 1 — GitHub Repository erstellen

1. Gehe zu [github.com](https://github.com) → **New repository**
2. Name: `diamond-baseball` → **Create repository**
3. Lade alle Dateien aus diesem Ordner hoch (drag & drop im Browser)

---

### Schritt 2 — GitHub Pages aktivieren

1. Im Repository: **Settings** → **Pages**
2. Source: **Deploy from a branch**
3. Branch: `main` / Ordner: `/ (root)` → **Save**
4. Deine Seite ist jetzt live unter:
   `https://DEIN-USERNAME.github.io/diamond-baseball`

---

### Schritt 3 — API Keys besorgen

#### Anthropic API Key
1. Gehe zu [console.anthropic.com](https://console.anthropic.com)
2. **API Keys** → **Create Key**
3. Kopiere den Key (beginnt mit `sk-ant-...`)

#### Resend API Key + Absender-Domain
1. Gehe zu [resend.com](https://resend.com) → kostenlos registrieren
2. **API Keys** → **Create API Key** → kopieren
3. **Domains** → Add Domain → deine Domain eintragen ODER
   für Tests: `onboarding@resend.dev` als Absender nutzen (kein Domain-Setup nötig)

---

### Schritt 4 — GitHub Secrets eintragen

Im Repository: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

Trage diese 4 Secrets ein:

| Secret Name         | Wert                                      |
|---------------------|-------------------------------------------|
| `ANTHROPIC_API_KEY` | `sk-ant-...` (dein Anthropic Key)         |
| `RESEND_API_KEY`    | `re_...` (dein Resend Key)                |
| `EMAIL_TO`          | `deine@email.de` (Empfänger)              |
| `EMAIL_FROM`        | `diamond@deine-domain.de` (Absender)      |

> **Tipp für schnellen Test:** Als `EMAIL_FROM` kannst du `onboarding@resend.dev` nutzen — dann brauchst du keine eigene Domain.

---

### Schritt 5 — Testen

1. Repository → **Actions** → **DIAMOND Daily Baseball Culture Digest**
2. **Run workflow** → **Run workflow** klicken
3. Nach ~30 Sekunden: E-Mail sollte ankommen ✅

Ab jetzt läuft der Agent jeden Tag automatisch um **7:30 Uhr MEZ**.

---

## ⏰ Uhrzeit ändern

In `.github/workflows/daily-digest.yml` die cron-Zeile anpassen:

```yaml
- cron: '30 6 * * *'   # 06:30 UTC = 07:30 MEZ (Winter)
- cron: '30 5 * * *'   # 05:30 UTC = 07:30 MESZ (Sommer)
```

[Cron-Zeiten berechnen](https://crontab.guru)

---

## 📁 Dateistruktur

```
diamond-baseball/
├── index.html                        # Die interaktive Web-App
├── package.json
├── scripts/
│   └── agent.js                      # Der tägliche E-Mail-Agent
└── .github/
    └── workflows/
        └── daily-digest.yml          # GitHub Actions Zeitplan
```

---

## 💰 Kosten

| Dienst          | Kosten                                      |
|-----------------|---------------------------------------------|
| GitHub Actions  | Kostenlos (2.000 Min/Monat im Free Plan)    |
| GitHub Pages    | Kostenlos                                   |
| Resend          | Kostenlos bis 3.000 Mails/Monat             |
| Anthropic API   | ~$0.01–0.05 pro Tag (Sonnet Modell)         |

**Gesamtkosten: ~$0.30–1.50 / Monat** (nur Anthropic API)
