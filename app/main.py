from backend.finance import fetch_data

def main():
    print("📈 Fetch Financial Data")
    ticker = input("Enter a ticker (e.g. AAPL, BTC-USD): ").strip() or "AAPL"
    interval = input("Enter a timeframe (e.g. 1d, 1wk, 15m): ").strip() or "1d"
    period = input("Enter a period (e.g. 1y, 6mo, max): ").strip() or "1y"

    df = fetch_data(ticker, interval, period)
    print(df.head())

if __name__ == "__main__":
    main()
