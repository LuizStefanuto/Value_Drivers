# Value Drivers - Project Status

**Last Updated:** 2025-02-07

## Overview
Trading analysis platform that identifies significant price movements (value drivers) and fetches related news to understand market catalysts.

## Current Features

### Data Analysis
- Fetch historical stock data via yfinance (any ticker: AAPL, BTC-USD, PETR4.SA, etc.)
- Calculate logarithmic returns
- Rank best/worst performing days
- Support for multiple timeframes (daily, weekly, monthly)
- Date range filtering

### Web Interface (http://127.0.0.1:8000)
- Professional trading UI with dark theme
- Company name auto-fetch from yfinance
- Click any row to see detailed candle information
- Inline news search with filters:
  - Custom search term
  - Language selection (en, pt, es, fr, de)
  - Country selection (US, BR, GB, CA, AU)
- Price range visualization

### News Integration
- Google News RSS integration (no API key needed)
- Automatically detects Brazilian stocks (.SA suffix)
  - Strips `.SA` for news search
  - Defaults to Portuguese/Brazil region
- Searches news ±1 day around selected candle
- **Export to Markdown** - Download news with context for external AI analysis (ChatGPT, Claude, etc.)

### AI Analysis
- **AI Summary** - One-click analysis of news catalysts
  - Identifies the catalyst (what caused price movement)
  - Sentiment analysis (bullish/bearish/neutral/mixed)
  - Confidence level (high/medium/low)
  - Key themes extraction
  - Requires PERPLEXITY_API_KEY or OPENAI_API_KEY in .env file

## Tech Stack

### Backend
- **Python 3.11** with FastAPI
- **yfinance** - market data
- **feedparser** - RSS parsing
- **pandas/numpy** - data analysis

### Frontend
- **Tailwind CSS** - styling
- **Vanilla JavaScript** - no frameworks
- **IBM Plex Mono** - monospace font for trading feel
- **Inter** - general text font

## Project Structure
```
Value_Drivers/
├── app/
│   ├── api.py          # FastAPI endpoints
│   └── main.py         # CLI interface (working but rarely used)
├── backend/
│   └── finance.py      # Data fetching & analysis functions
├── frontend/
│   ├── index.html      # Main page
│   ├── script.js       # Main JavaScript
│   ├── details.html    # Legacy details page (unused, news now inline)
│   └── details.js      # Legacy details JS (unused)
└── requirements.txt
```

## How to Run

### Start the Server
```powershell
# Activate venv
.venv\Scripts\Activate.ps1

# Set PYTHONPATH and run
$env:PYTHONPATH="$PWD"
uvicorn app.api:app --reload
```

Then open http://127.0.0.1:8000

### Run the CLI (optional)
```powershell
$env:PYTHONPATH="$PWD"
python app\main.py
```

## Known Issues/Notes

### Fixed Issues
- ✅ Emoji encoding error on Windows - removed emojis from code
- ✅ pygooglenews dependency issues - switched to Google News RSS + feedparser
- ✅ Static files not serving - mounted /static directory
- ✅ News endpoint 404 - needed to install feedparser

### Current Limitations
- News only searches ±1 day around the selected candle
- Google News RSS doesn't support very old historical news well
- No caching of yfinance company name lookups
- No authentication/API keys for anything yet

### Brazilian Stocks (.SA)
- Yahoo Finance uses `.SA` suffix for Brazilian stocks (e.g., `PETR4.SA`)
- News search automatically strips `.SA` suffix
- Defaults to Portuguese language and Brazil country for news

## Files Modified Recently
- `app/api.py` - Added company name fetch, news filters, .SA handling
- `backend/finance.py` - Added `get_company_name()` function
- `frontend/script.js` - News filters, company name display
- `frontend/index.html` - IBM Plex Mono font for title

## Next Steps / Ideas

### AI News Summarization ✅ (Implemented 2025-02-06)
- Uses Perplexity or OpenAI API
- Provides catalyst, sentiment, confidence, themes, and summary
- Requires `PERPLEXITY_API_KEY` or `OPENAI_API_KEY` in .env file

### Other Potential Improvements
- Add back the "Avg Return (all data)" statistic that was removed
- Charts showing price history
- Export data to CSV
- Save watchlists
- Historical news archiving

## API Endpoints

### GET /data
Fetch stock data and calculate returns.

**Parameters:**
- `ticker` - Stock symbol
- `interval` - 1d, 1wk, 1mo
- `num_results` - Number of top/bottom results
- `start`, `end` - Date range filters (YYYY-MM-DD)

**Returns:**
```json
{
  "company_name": "Apple Inc.",
  "default_lang": "en",
  "default_country": "US",
  "top_results": "[...]",
  "bottom_results": "[...]",
  ...
}
```

### GET /news
Search Google News for articles.

**Parameters:**
- `ticker` - Stock symbol
- `start`, `end` - Date range (YYYY-MM-DD)
- `lang` - Language code (en, pt, es, fr, de)
- `country` - Country code (US, BR, GB, CA, AU)
- `term` - Optional custom search term (overrides ticker)

### GET /summarize
Get AI summary of news for a specific date range.

**Parameters:**
- `ticker` - Stock symbol
- `start`, `end` - Date range (YYYY-MM-DD)
- `price_change` - Price movement percentage
- `company_name` - Company name for context
- `lang` - Language code (en, pt, es, fr, de)
- `country` - Country code (US, BR, GB, CA, AU)
- `term` - Optional custom search term (overrides ticker)

**Returns:** AI analysis with catalyst, sentiment, confidence, themes, and summary

### Static Files
- `/static/*` - Serves files from `frontend/` directory
- `/` - Serves `frontend/index.html`

## Dependencies
- FastAPI + Uvicorn
- yfinance
- pandas, numpy
- feedparser
- requests

Install with: `pip install -r requirements.txt`
