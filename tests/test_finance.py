from backend.finance import fetch_data
import pandas as pd

ticker = "AAPL"
period = "max"

df = fetch_data(ticker, "1d", period)  

df = df.reset_index()
df.columns = df.columns.get_level_values(0)
print(df.head())
print(df.info())
df['Date'] = pd.to_datetime(df['Date'])

# Convert date for JSON
df['Date'] = df['Date'].dt.strftime('%Y-%m-%d')
df.to_dict(orient="records")


from pygooglenews import GoogleNews
gn = GoogleNews()
gn = GoogleNews(lang='pt', country='BR')
gn.search('PETR4', helper = True, when = None, from_ = '2025-11-06', to_ = '2025-11-08', proxies=None, scraping_bee=None)

