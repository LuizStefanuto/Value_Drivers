"""
Local data server for yfinance.
Run this on your home machine where yfinance works.
Render will call this server instead of using yfinance directly.

SECURE: Requires API token to access.
"""
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
import yfinance as yf
import uvicorn
import os

app = FastAPI(title="Local YFinance Server")

# Get API token from environment or use default
API_TOKEN = os.getenv("DATA_SERVER_TOKEN", "change-this-secret-token")

# Allow CORS from your Render app
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def verify_token(x_token: str = Header(...)):
    """Verify the API token."""
    if x_token != API_TOKEN:
        raise HTTPException(status_code=403, detail="Invalid token")
    return True


@app.get("/")
def home():
    return {"message": "Local YFinance Data Server", "status": "running"}


@app.get("/health")
def health():
    """Health check endpoint (no token required)."""
    return {"status": "healthy"}


@app.get("/data/{ticker}")
def get_stock_data(
    ticker: str,
    interval: str = "1d",
    period: str = "max",
    x_token: str = Header(...)
):
    """Fetch stock data using yfinance and return as JSON."""
    verify_token(x_token)

    try:
        print(f"Fetching {ticker} | {interval} | {period}")
        ticker_obj = yf.Ticker(ticker)
        df = ticker_obj.history(period=period, interval=interval)

        if df.empty:
            return {"error": "No data found", "data": None}

        # Convert DataFrame to dict for JSON serialization
        return {
            "error": None,
            "data": df.reset_index().to_dict(orient="records")
        }
    except Exception as e:
        return {"error": str(e), "data": None}


@app.get("/info/{ticker}")
def get_company_info(ticker: str, x_token: str = Header(...)):
    """Get company name from yfinance."""
    verify_token(x_token)

    try:
        stock = yf.Ticker(ticker)
        info = stock.info
        name = info.get('longName') or info.get('shortName') or ticker
        return {"ticker": ticker, "name": name, "error": None}
    except Exception as e:
        return {"ticker": ticker, "name": ticker, "error": str(e)}


if __name__ == "__main__":
    print("=" * 60)
    print("LOCAL DATA SERVER RUNNING")
    print("=" * 60)
    print("This server provides yfinance data to your Render app.")
    print()
    print("SETUP:")
    print("1. Install cloudflared:")
    print("   - Download: https://github.com/cloudflare/cloudflared/releases")
    print("   - Or: winget install cloudflare.cloudflared")
    print()
    print("2. Create tunnel (run this command):")
    print("   cloudflared tunnel --url http://localhost:8001")
    print()
    print("3. Copy the HTTPS URL shown")
    print("4. In Render dashboard, add Environment Variables:")
    print(f"   LOCAL_DATA_URL = <your-tunnel-url>")
    print(f"   DATA_SERVER_TOKEN = {API_TOKEN}")
    print()
    print("5. Keep this window open while using the app")
    print("=" * 60)
    print()

    uvicorn.run(app, host="127.0.0.1", port=8001)
