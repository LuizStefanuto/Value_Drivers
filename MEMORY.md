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

## Deployment Architecture (2026-02-08)

### Hybrid Setup: Render + Local PC via Cloudflare Tunnel

**Why this setup:** yfinance may have issues when called from Render's servers. The solution is to proxy yfinance calls through the user's local machine.

**Data Flow:**
```
User → Render App → Cloudflare Tunnel → Local PC (localhost:8000) → yfinance
```

### How It Works

**On Render (production):**
- Environment variable `LOCAL_DATA_URL` is set to the Cloudflare tunnel URL
- Environment variable `DATA_PROXY_TOKEN` is set for authentication
- When `fetch_data()` or `get_company_name()` is called, they detect `LOCAL_DATA_URL` is set
- They proxy the request to the local machine via HTTP with the token in headers

**On Local PC (development):**
- No `LOCAL_DATA_URL` set
- Functions call yfinance directly
- Also runs the proxy endpoints (`/proxy/data/{ticker}`, `/proxy/info/{ticker}`) that receive requests FROM Render

### Key Code Logic (`backend/finance.py`)

```python
# At top of file
LOCAL_DATA_URL = os.getenv("LOCAL_DATA_URL")  # Only set on Render
DATA_PROXY_TOKEN = os.getenv("DATA_PROXY_TOKEN")

def fetch_data(ticker, interval, period):
    # If LOCAL_DATA_URL is set, proxy to local machine
    if LOCAL_DATA_URL:
        return _fetch_from_local_server(ticker, interval, period)

    # Otherwise, call yfinance directly (local dev mode)
    return yf.Ticker(ticker).history(...)
```

### Starting the Setup

**Local Server (port 8000):**
```powershell
cd C:\Users\luizs\Trading\Value_Drivers
.venv\Scripts\Activate.ps1
$env:PYTHONPATH="$PWD"
uvicorn app.api:app --reload --port 8000
```

**Cloudflare Tunnel:**
```powershell
.\cloudflared.exe tunnel --url http://localhost:8000
```
→ Outputs a URL like `https://something.trycloudflare.com`

**Update Render:**
- Go to Render dashboard → value-drivers service → Environment
- Update `LOCAL_DATA_URL` to the new tunnel URL
- Render auto-deploys with new env var

### Important Notes

- **trycloudflare.com URLs are temporary** - they change each time you restart the tunnel
- For a permanent setup, create a named tunnel on Cloudflare Zero Trust dashboard
- The proxy endpoints in `app/api.py` (`/proxy/data/{ticker}`, `/proxy/info/{ticker}`) run on the LOCAL machine, NOT Render
- Render acts as the frontend/proxy client, local machine is the data server
- Both must share the same `DATA_PROXY_TOKEN` for security
