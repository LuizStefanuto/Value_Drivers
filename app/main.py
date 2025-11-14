from backend.finance import fetch_data, calculate_log_returns, rank_returns

def main():
    print("📈 Fetch Financial Data")
    ticker = input("Enter a ticker (e.g. AAPL, BTC-USD): ").strip() or "AAPL"
    interval = input("Enter a timeframe (e.g. 1d, 1wk, 15m): ").strip() or "1d"
    period = "max"
    num_results = int(input("How many results to show (default 10): ").strip() or "10")
    start = input("Start date (YYYY-MM-DD) or Enter to skip: ").strip() or None
    end   = input("End date (YYYY-MM-DD) or Enter to skip: ").strip() or None


    df = fetch_data(ticker, interval, period)
    df = calculate_log_returns(df)  
    df = rank_returns(df) 
    
    print("\n=== dtypes ===")
    print(df.dtypes)
    print("\nIndex dtype:", df.index.dtype)

    df = df.loc[start:end]

    # Sort so largest returns appear first
    df = df.sort_values(by="Log_Returns", ascending=False)
    
    print(df.head(num_results))

    # Sort so smallest returns appear first
    df = df.sort_values(by="Log_Returns", ascending=True)
    print(df.head(num_results))
    
 
if __name__ == "__main__":
    main()
