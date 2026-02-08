from fastapi import FastAPI, Query, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from backend.finance import fetch_data, calculate_log_returns, rank_returns, get_company_name
from backend.ai_summarizer import summarize_news
from typing import Optional
import pandas as pd
import numpy as np
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime, timedelta
import os
import feedparser
import requests
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

app = FastAPI()

# Mount static files directory
app.mount("/static", StaticFiles(directory="frontend"), name="static")

@app.get("/")
def read_root():
    index_path = os.path.join("frontend", "index.html")
    if os.path.exists(index_path):
        return FileResponse(index_path)
    return {"message": "Frontend not found"}

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/data")
def get_financial_data(
    ticker: str = Query("AAPL", description="Ticker symbol (e.g., AAPL, BTC-USD)"),
    interval: str = Query("1d", description="Timeframe (e.g., 1d, 1wk, 15m)"),
    num_results: int = Query(10, description="Number of results to return"),
    start: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end: Optional[str] = Query(None, description="End date (YYYY-MM-DD)")
):
    """Fetch and process financial data based on query parameters."""
    try:
        period = "max"
        df = fetch_data(ticker, interval, period)
        df = calculate_log_returns(df)
        df = rank_returns(df)
        days = len(df)

        # Get full dataset date range BEFORE filtering
        if not df.empty:
            full_first_date = df.index.min()
            full_last_date = df.index.max()
            print(f"Full date range: {full_first_date} to {full_last_date}")
            # Format dates based on interval
            if interval in ['1m', '2m', '5m', '15m', '30m', '60m', '90m', '1h']:
                full_date_range_start = full_first_date.strftime('%Y-%m-%d %H:%M')
                full_date_range_end = full_last_date.strftime('%Y-%m-%d %H:%M')
            else:
                full_date_range_start = full_first_date.strftime('%Y-%m-%d')
                full_date_range_end = full_last_date.strftime('%Y-%m-%d')
            print(f"Formatted full range: {full_date_range_start} to {full_date_range_end}")
        else:
            full_date_range_start = ''
            full_date_range_end = ''
            print("DataFrame is empty!")

        avg_log_return_all = df['Log_Returns'].mean() * 100

        # Calculate histogram for ALL data before filtering
        all_returns_pct = df['Log_Returns_%'].dropna()

        # Split into positive and negative returns
        all_positive = all_returns_pct[all_returns_pct >= 0]
        all_negative = all_returns_pct[all_returns_pct < 0]

        # Calculate averages for up and down days
        all_positive_avg = all_positive.mean() if len(all_positive) > 0 else 0
        all_negative_avg = all_negative.mean() if len(all_negative) > 0 else 0

        # Use reasonable bin ranges based on data percentiles
        if len(all_positive) > 0:
            pos_95th = np.percentile(all_positive, 95) if len(all_positive) > 20 else all_positive.max()
            pos_max = max(5, pos_95th * 1.2)  # At least 5%, or 95th percentile + 20%
        else:
            pos_max = 5

        if len(all_negative) > 0:
            neg_5th = np.percentile(all_negative, 5) if len(all_negative) > 20 else all_negative.min()
            neg_min = min(-5, neg_5th * 1.2)  # At least -5%, or 5th percentile - 20%
        else:
            neg_min = -5

        # Calculate histograms for positive and negative separately
        pos_hist, pos_bin_edges = np.histogram(all_positive, bins=20, range=(0, pos_max))
        pos_bin_centers = (pos_bin_edges[:-1] + pos_bin_edges[1:]) / 2

        neg_hist, neg_bin_edges = np.histogram(all_negative, bins=20, range=(neg_min, 0))
        neg_bin_centers = (neg_bin_edges[:-1] + neg_bin_edges[1:]) / 2

        # Count positive and negative days
        all_positive_count = len(all_positive)
        all_negative_count = len(all_negative)
        all_total_count = all_positive_count + all_negative_count

        # Default end date to today if not provided
        if not end:
            end = datetime.now().strftime('%Y-%m-%d %H:%M' if interval in ['1m', '2m', '5m', '15m', '30m', '60m', '90m', '1h'] else '%Y-%m-%d')

        # Filter by date range - handle timezone-aware indices
        if start or end:
            # Check if index is timezone-aware (only for DatetimeIndex)
            index_tz = None
            if hasattr(df.index, 'tz'):
                index_tz = df.index.tz

            if start:
                start_dt = pd.to_datetime(start, utc=True)
                if index_tz and start_dt.tz is None:
                    start_dt = start_dt.tz_localize(index_tz)

            if end:
                end_dt = pd.to_datetime(end, utc=True)
                if index_tz and end_dt.tz is None:
                    end_dt = end_dt.tz_localize(index_tz)

            if start and end:
                df = df.loc[start_dt:end_dt]
            elif start:
                df = df.loc[start_dt:]
            elif end:
                df = df.loc[:end_dt]

            print(f"Filtered: {len(df)} rows (start={start}, end={end}, tz={index_tz})")

        selected_days = len(df)

        # Get selected date range AFTER filtering
        if not df.empty:
            selected_first_date = df.index.min()
            selected_last_date = df.index.max()
            print(f"Selected date range: {selected_first_date} to {selected_last_date}")
            # Format dates based on interval
            if interval in ['1m', '2m', '5m', '15m', '30m', '60m', '90m', '1h']:
                selected_date_range_start = selected_first_date.strftime('%Y-%m-%d %H:%M')
                selected_date_range_end = selected_last_date.strftime('%Y-%m-%d %H:%M')
            else:
                selected_date_range_start = selected_first_date.strftime('%Y-%m-%d')
                selected_date_range_end = selected_last_date.strftime('%Y-%m-%d')
            print(f"Formatted selected range: {selected_date_range_start} to {selected_date_range_end}")
        else:
            selected_date_range_start = ''
            selected_date_range_end = ''
            print("Selected DataFrame is empty!")

        avg_log_return_selected = df['Log_Returns'].mean() * 100

        df.columns = df.columns.get_level_values(0)
        df_reset = df.reset_index()
        df_reset['Ticker'] = ticker

        # Rename the index column to 'Date' - handle different index names from yfinance
        for col in df_reset.columns:
            if col.lower() in ['date', 'datetime', 'index']:
                df_reset = df_reset.rename(columns={col: 'Date'})
                break

        # Convert Date column to string format for proper JSON serialization
        # For intraday: include time, for daily: just date
        if interval in ['1m', '2m', '5m', '15m', '30m', '60m', '90m', '1h']:
            df_reset['Date'] = df_reset['Date'].dt.strftime('%Y-%m-%d %H:%M')
        else:
            df_reset['Date'] = df_reset['Date'].dt.strftime('%Y-%m-%d')

        print(f"Columns after reset: {list(df_reset.columns)}")
        print(f"Sample Date values: {df_reset['Date'].head(2).tolist()}")

        top_results = df_reset.sort_values(by="Log_Returns", ascending=False).head(num_results)
        bottom_results = df_reset.sort_values(by="Log_Returns", ascending=True).head(num_results)

        top_results_json = top_results.to_json(orient="records")
        bottom_results_json = bottom_results.to_json(orient="records")

        # Get company name
        company_name = get_company_name(ticker)

        # Detect if Brazilian stock
        is_brazilian = ticker.upper().endswith('.SA')
        default_lang = 'pt' if is_brazilian else 'en'
        default_country = 'BR' if is_brazilian else 'US'

        # Calculate histogram for selected range
        selected_returns_pct = df_reset['Log_Returns_%'].dropna()

        # Split selected range into positive and negative
        selected_positive = selected_returns_pct[selected_returns_pct >= 0]
        selected_negative = selected_returns_pct[selected_returns_pct < 0]

        # Calculate averages for up and down days in selected range
        selected_positive_avg = selected_positive.mean() if len(selected_positive) > 0 else 0
        selected_negative_avg = selected_negative.mean() if len(selected_negative) > 0 else 0

        # Calculate histograms for selected range
        selected_pos_hist, _ = np.histogram(selected_positive, bins=pos_bin_edges)
        selected_neg_hist, _ = np.histogram(selected_negative, bins=neg_bin_edges)

        # Count positive and negative days in selected range
        selected_positive_count = len(selected_positive)
        selected_negative_count = len(selected_negative)
        selected_total_count = selected_positive_count + selected_negative_count

        return {
            "original_row_count": days,
            "selected_row_count": selected_days,
            "top_results": top_results_json,
            "bottom_results": bottom_results_json,
            "avg_log_return_all_pct": avg_log_return_all,
            "avg_log_return_selected_pct": avg_log_return_selected,
            "full_date_range_start": full_date_range_start,
            "full_date_range_end": full_date_range_end,
            "selected_date_range_start": selected_date_range_start,
            "selected_date_range_end": selected_date_range_end,
            "company_name": company_name,
            "default_lang": default_lang,
            "default_country": default_country,
            "distribution": {
                "positive": {
                    "bins": pos_bin_centers.tolist(),
                    "all_counts": pos_hist.tolist(),
                    "selected_counts": selected_pos_hist.tolist()
                },
                "negative": {
                    "bins": neg_bin_centers.tolist(),
                    "all_counts": neg_hist.tolist(),
                    "selected_counts": selected_neg_hist.tolist()
                },
                "counts": {
                    "all_positive": all_positive_count,
                    "all_negative": all_negative_count,
                    "all_total": all_total_count,
                    "selected_positive": selected_positive_count,
                    "selected_negative": selected_negative_count,
                    "selected_total": selected_total_count
                },
                "averages": {
                    "all_positive": float(all_positive_avg),
                    "all_negative": float(all_negative_avg),
                    "selected_positive": float(selected_positive_avg),
                    "selected_negative": float(selected_negative_avg)
                }
            }
        }
    except Exception as e:
        return {"error": str(e)}


@app.get("/news")
def get_news(
    ticker: str = Query(...),
    start: str = Query(..., description="Start date YYYY-MM-DD"),
    end: str = Query(..., description="End date YYYY-MM-DD"),
    lang: str = Query("en", description="Language code (e.g., en, pt, es)"),
    country: str = Query("US", description="Country code (e.g., US, BR, GB)"),
    term: Optional[str] = Query(None, description="Custom search term (overrides ticker)")
):
    """
    Search news for ticker between start and end dates using Google News RSS.
    """
    try:
        # Validate dates
        datetime.strptime(start, "%Y-%m-%d")
        datetime.strptime(end, "%Y-%m-%d")
    except ValueError:
        return {"error": "Invalid date format. Use YYYY-MM-DD."}

    # Strip .SA suffix for news search
    search_ticker = ticker.upper()
    if search_ticker.endswith('.SA'):
        search_ticker = search_ticker[:-3]

    # Use custom term if provided, otherwise use ticker
    search_query = term or search_ticker

    # Build Google News RSS URL
    # Format: https://news.google.com/rss/search?q=AAPL+after:2025-01-01+before:2025-01-31
    rss_url = f"https://news.google.com/rss/search?q={search_query}+after:{start}+before:{end}&hl={lang}-{country.lower()}&gl={country.lower()}&ceid={country.lower()}:{lang.lower()}"

    articles = []
    try:
        # Fetch RSS feed
        response = requests.get(rss_url, timeout=10)
        response.raise_for_status()

        # Parse RSS
        feed = feedparser.parse(response.content)

        for entry in feed.entries[:20]:  # Limit to 20 articles
            # Get published date
            published = entry.get('published', '')

            # Get source from link if available
            link = entry.get('link', '')
            source = None
            if link:
                try:
                    source = link.split('/')[2].replace('www.', '')
                except:
                    pass

            articles.append({
                "title": entry.get('title', ''),
                "published": published,
                "summary": entry.get('summary', ''),
                "link": link,
                "source": source
            })

    except Exception as e:
        print(f"Error fetching news: {e}")
        return {
            "ticker": ticker,
            "start_date": start,
            "end_date": end,
            "language": lang,
            "country": country,
            "articles": [],
            "error": f"Failed to fetch news: {str(e)}"
        }

    return {
        "ticker": ticker,
        "start_date": start,
        "end_date": end,
        "language": lang,
        "country": country,
        "articles": articles
    }


@app.get("/summarize")
def get_ai_summary(
    ticker: str = Query(...),
    start: str = Query(...),
    end: str = Query(...),
    price_change: float = Query(...),
    company_name: str = Query(""),
    lang: str = Query("en"),
    country: str = Query("US"),
    term: Optional[str] = Query(None)
):
    """
    Get AI summary of news for a specific date range.

    Analyzes news snippets to identify catalyst, sentiment, and themes.
    """
    # First fetch the news (reusing the existing logic)
    search_ticker = ticker.upper()
    if search_ticker.endswith('.SA'):
        search_ticker = search_ticker[:-3]

    search_query = term or search_ticker
    rss_url = f"https://news.google.com/rss/search?q={search_query}+after:{start}+before:{end}&hl={lang}-{country.lower()}&gl={country.lower()}&ceid={country.lower()}:{lang.lower()}"

    articles = []
    try:
        response = requests.get(rss_url, timeout=10)
        response.raise_for_status()
        feed = feedparser.parse(response.content)

        for entry in feed.entries[:20]:
            link = entry.get('link', '')
            source = None
            if link:
                try:
                    source = link.split('/')[2].replace('www.', '')
                except:
                    pass

            articles.append({
                "title": entry.get('title', ''),
                "published": entry.get('published', ''),
                "summary": entry.get('summary', ''),
                "link": link,
                "source": source
            })
    except Exception as e:
        return {
            "error": f"Failed to fetch news: {str(e)}",
            "ticker": ticker,
            "start_date": start,
            "end_date": end
        }

    # Get AI summary
    summary = summarize_news(
        ticker=ticker,
        articles=articles,
        price_change=price_change,
        company_name=company_name,
        lang=lang
    )

    return {
        "ticker": ticker,
        "company_name": company_name,
        "start_date": start,
        "end_date": end,
        "price_change_pct": price_change,
        "article_count": len(articles),
        "articles": articles,
        "analysis": summary
    }


# REMOVED /ask endpoint - replaced with export functionality (2025-02-07)
# See frontend/script.js.chat_backup.md for original chat implementation

# REMOVED /chart endpoint - chart data should come from /data response instead


# =============================================================================
# YFINANCE PROXY ENDPOINT (for self-hosted setup)
# Allows Render app to fetch data through this local server
# =============================================================================

from fastapi import Header

PROXY_TOKEN = os.getenv("DATA_PROXY_TOKEN", "change-this-secret-token")


@app.get("/proxy/data/{ticker}")
def proxy_stock_data(
    ticker: str,
    interval: str = "1d",
    period: str = "max",
    x_token: str = Header(...)
):
    """
    Proxy endpoint for yfinance data.
    This runs on LOCAL machine and receives requests FROM Render via Cloudflare tunnel.
    Requires DATA_PROXY_TOKEN header for security.
    """
    # Verify token
    if x_token != PROXY_TOKEN:
        raise HTTPException(status_code=403, detail="Invalid proxy token")

    try:
        # Use the existing fetch_data function which uses yfinance
        df = fetch_data(ticker, interval, period)

        if df.empty:
            return {"error": "No data found", "data": None}

        # Convert DataFrame to dict for JSON serialization
        return {
            "error": None,
            "data": df.reset_index().to_dict(orient="records")
        }
    except Exception as e:
        return {"error": str(e), "data": None}


@app.get("/proxy/info/{ticker}")
def proxy_company_info(ticker: str, x_token: str = Header(...)):
    """Proxy endpoint for company info."""
    if x_token != PROXY_TOKEN:
        raise HTTPException(status_code=403, detail="Invalid proxy token")

    try:
        name = get_company_name(ticker)
        return {"ticker": ticker, "name": name, "error": None}
    except Exception as e:
        return {"ticker": ticker, "name": ticker, "error": str(e)}
