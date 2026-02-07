# Value Drivers Project Memory

## Project Purpose
Trading analysis tool that identifies significant price movements ("value drivers") and finds related news to understand market catalysts.

## Key Technical Decisions

### News Source
- **Problem:** `pygooglenews` package had dependency conflicts with old `feedparser`
- **Solution:** Use Google News RSS directly with `feedparser` + `requests`
- **Benefits:** No API key needed, simpler dependencies

### Brazilian Stocks (.SA)
- Yahoo Finance suffix for Brazilian stocks: `PETR4.SA`
- Must strip `.SA` for Google News search
- Auto-detect: `.SA` → Portuguese language + Brazil country defaults

### Running the Project
```powershell
# PowerShell
$env:PYTHONPATH="$PWD"
uvicorn app.api:app --reload
```

### Font Choices
- **IBM Plex Mono** - Ticker symbols, numbers, logo (trading terminal feel)
- **Inter** - General text
- Gave it that Bloomberg/Robinhood professional trading look

### Encoding Issues on Windows
- Removed emojis from code (caused UnicodeEncodeError in Windows console)
- Used plain text instead

## API Structure
- `/data` - Returns stock analysis + company name + default lang/country
- `/news` - Google News RSS search with customizable filters
- `/summarize` - AI news summarization (Perplexity/OpenAI API)
- `/static/*` - Frontend files

## Chat Feature Removed (2025-02-07)
- Chat functionality was removed for simpler deployment
- Replaced with "Export News for AI Analysis" button
- Users can now export news as Markdown and paste into ChatGPT/Claude/etc.
- Backup of original chat code saved in `frontend/script.js.chat_backup.md`

## Known Gotchas
- Always set `PYTHONPATH=.` when running (app imports backend module)
- Server needs restart for Python code changes (watchfiles reloads but sometimes misses things)
- Google News RSS doesn't work well for very old historical news

## AI News Summarization (IMPLEMENTED - 2026-02-06)
**Status:** Complete, needs Perplexity API key

**Features:**
- Summarizes news articles into key points
- Identifies the catalyst (what caused price movement)
- Sentiment analysis (bullish/bearish/neutral/mixed)
- Confidence level (high/medium/low)
- Key themes extraction

**Setup Required:**
1. Create `.env` file with: `PERPLEXITY_API_KEY=your_key_here`
2. Get API key from: https://www.perplexity.ai/settings/api
3. Click "AI Summary" button in news panel to use

**Files:**
- `backend/ai_summarizer.py` - Perplexity API integration
- `app/api.py` - `/summarize` endpoint
- `frontend/script.js` - `loadAISummary()`, `renderAISummary()` functions
