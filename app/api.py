from fastapi import FastAPI, Query
from backend.finance import fetch_data, calculate_log_returns, rank_returns
from typing import Optional
import pandas as pd
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],      # For development - allows any frontend origin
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
    """
    Fetch and process financial data based on query parameters.
    """
    try:
        # Fetch and process data
        period = "max"
        df= fetch_data(ticker, interval, period)
        df = calculate_log_returns(df)
        df = rank_returns(df)
        days = len(df)
            
        # Compute average daily log return for all data
        avg_log_return_all = df['Log_Returns'].mean()*100
        print(avg_log_return_all)


        # Filter by date if specified
        
        df = df.loc[start:end]
        selected_days = len(df)
        
        
        # Compute average daily log return for selected date range
        avg_log_return_selected = df['Log_Returns'].mean() * 100  # percent
        print(avg_log_return_selected)

        # treat the data 
        df.columns = df.columns.get_level_values(0)
        df_reset = df.reset_index()
        df_reset['Ticker'] = ticker

        #print(df_reset.head())


        # Sort and prepare results
        top_results = df_reset.sort_values(by="Log_Returns", ascending=False).head(num_results)
        print(top_results)
        bottom_results = df_reset.sort_values(by="Log_Returns", ascending=True).head(num_results)
        print(bottom_results)
   

        # Convert to JSON 
        top_results_json = top_results.to_json(orient="records")
        bottom_results_json = bottom_results.to_json(orient="records")  
        
     

        return {
            "original_row_count": days,
            "selected_row_count": selected_days,
            "top_results": top_results_json,
            "bottom_results": bottom_results_json,
            "avg_log_return_all_pct": avg_log_return_all,
            "avg_log_return_selected_pct": avg_log_return_selected

        }
    except Exception as e:
        return {"error": str(e)}


"""
@app.get("/chart-data")
def get_chart_data(
    ticker: str = Query(..., description="Ticker symbol (e.g., AAPL)"),
):
    
    #Returns all available daily close price data for the ticker 
    
    try:
        period = "max"
        df = fetch_data(ticker, "1d", period)  
        df = df.reset_index()
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)
        df['Date'] = pd.to_datetime(df['Date'])

        # Convert date for JSON
        df['Date'] = df['Date'].dt.strftime('%Y-%m-%d')

        return df.to_dict(orient="records")
    except Exception as e:
        return {"error": str(e)}

"""



