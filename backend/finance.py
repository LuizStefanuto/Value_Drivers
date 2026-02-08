import yfinance as yf
import pandas as pd
import numpy as np
import os
import requests

# Set user agent to avoid being blocked by Yahoo Finance
yf.utils.pandas_query_maximum = 2000

# Cloudflare tunnel URL (set on Render to proxy to local machine)
LOCAL_DATA_URL = os.getenv("LOCAL_DATA_URL")
DATA_PROXY_TOKEN = os.getenv("DATA_PROXY_TOKEN", "change-this-secret-token")


def fetch_data(ticker: str, interval: str, period: str = "max") -> pd.DataFrame:
    """
    Fetch historical market data for a given instrument using yfinance.

    Parameters
    ----------
    ticker : str
        The instrument symbol (e.g., "AAPL", "BTC-USD", "EURUSD=X").
    interval : str
        The time frame for each candle (e.g., "1d", "1h", "15m", "1wk").
    period : str, optional
        How much history to retrieve ("1y", "6mo", "60d", "max"), default is "max".

    Returns
    -------
    pd.DataFrame
        A DataFrame with columns like: Open, High, Low, Close, Volume, etc.
    """
    print(f"Fetching data for {ticker} | Interval: {interval} | Period: {period}")

    # If LOCAL_DATA_URL is set, proxy to local machine via Cloudflare tunnel
    if LOCAL_DATA_URL:
        return _fetch_from_local_server(ticker, interval, period)

    # Otherwise, fetch directly from yfinance (local mode)
    try:
        ticker_obj = yf.Ticker(ticker)
        df = ticker_obj.history(period=period, interval=interval)

        if df.empty:
            print("WARNING: No data returned. Check ticker or interval validity.")
        else:
            print(f"Retrieved {len(df)} rows")

        return df
    except Exception as e:
        print(f"Error fetching data: {e}")
        return pd.DataFrame()


def _fetch_from_local_server(ticker: str, interval: str, period: str) -> pd.DataFrame:
    """Fetch data from local machine via Cloudflare tunnel."""
    try:
        url = f"{LOCAL_DATA_URL}/proxy/data/{ticker}"
        headers = {"X-Token": DATA_PROXY_TOKEN}
        params = {"interval": interval, "period": period}

        print(f"Proxying to local server: {LOCAL_DATA_URL}")
        response = requests.get(url, headers=headers, params=params, timeout=30)
        response.raise_for_status()
        result = response.json()

        if result.get("error"):
            print(f"Local server error: {result['error']}")
            return pd.DataFrame()

        if not result.get("data"):
            print("No data returned from local server")
            return pd.DataFrame()

        df = pd.DataFrame(result["data"])

        # Parse the Date column if it exists
        if "Date" in df.columns:
            df["Date"] = pd.to_datetime(df["Date"], utc=True)
            df.set_index("Date", inplace=True)

        print(f"Retrieved {len(df)} rows from local server")
        return df

    except Exception as e:
        print(f"Error fetching from local server: {e}")
        return pd.DataFrame()



def calculate_log_returns(df: pd.DataFrame, price_column: str = "Close") -> pd.DataFrame:
    """
    Calculate logarithmic returns from price data.
    Log returns: ln(price_t / price_t-1)
    
    Parameters
    ----------
    df : pd.DataFrame
        DataFrame with price data
    price_column : str
        Column name to use (default: "Close")
    
    Returns
    -------
    pd.DataFrame
        Same DataFrame with added 'Log_Returns' column
    """
    
    if df.empty or price_column not in df.columns:
        return df
    

    df["Log_Returns"] = np.log(df[price_column] / df[price_column].shift(1))
    df["Log_Returns_%"] = df["Log_Returns"] * 100 
    return df



def get_company_name(ticker: str) -> str:
    """
    Get company name from ticker using yfinance.

    Parameters
    ----------
    ticker : str
        The ticker symbol (e.g., "AAPL", "PETR4.SA")

    Returns
    -------
    str
        Company name or ticker if not found
    """
    # If LOCAL_DATA_URL is set, proxy to local machine
    if LOCAL_DATA_URL:
        try:
            url = f"{LOCAL_DATA_URL}/proxy/info/{ticker}"
            headers = {"X-Token": DATA_PROXY_TOKEN}
            response = requests.get(url, headers=headers, timeout=10)
            response.raise_for_status()
            result = response.json()
            return result.get("name", ticker)
        except:
            pass  # Fall through to direct yfinance

    # Direct yfinance call (local mode or fallback)
    try:
        stock = yf.Ticker(ticker)
        info = stock.info
        # Try different keys that might contain the company name
        name = info.get('longName') or info.get('shortName') or info.get('quoteType', {}).get('shortName') or ticker
        return name
    except:
        return ticker


def rank_returns(df: pd.DataFrame, return_column: str = "Log_Returns") -> pd.DataFrame:
    """
    Rank log returns (ascending: lowest to highest).
    
    Parameters
    ----------
    df : pd.DataFrame
        DataFrame with returns
    return_column : str
        Column name with returns to rank (default: "Log_Returns")
    
    Returns
    -------
    pd.DataFrame
        DataFrame with added 'Return_Rank' column (1 = lowest, N = highest)
    """
    if df.empty or return_column not in df.columns:
        return df
  
    # Rank in ascending order (1 = smallest return, N = largest)
    df["Return_Rank"] = df[return_column].rank(method='average')

    return df


