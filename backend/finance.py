import yfinance as yf
import pandas as pd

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
    df = yf.download(ticker, interval=interval, period=period, progress=False)

    if df.empty:
        print("⚠️ No data returned. Check ticker or interval validity.")
    else:
        print(f"✅ Retrieved {len(df)} rows")

    return df
