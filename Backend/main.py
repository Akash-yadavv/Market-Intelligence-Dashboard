from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import yfinance as yf
import requests
from textblob import TextBlob
import xml.etree.ElementTree as ET # To parse Google News

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"status": "Server is running", "project": "Market Dashboard"}

# --- STOCK ENDPOINT (With BSE Backup) ---
@app.get("/stock/{ticker}")
def get_stock(ticker: str):
    try:
        clean_ticker = ticker.upper().strip()
        stock = yf.Ticker(clean_ticker)
        
        # 1. Try fetching data (e.g., TATAMOTORS.NS)
        data = stock.history(period="5d")
        
        # 2. FAILOVER: If NSE is empty, try BSE (.BO)
        if data.empty and ".NS" in clean_ticker:
            print(f"⚠️ NSE empty for {clean_ticker}. Switching to BSE...")
            clean_ticker = clean_ticker.replace(".NS", ".BO") 
            stock = yf.Ticker(clean_ticker)
            data = stock.history(period="5d")
        
        if not data.empty:
            latest_price = float(data['Close'].iloc[-1])
            return {
                "ticker": clean_ticker, 
                "price": round(latest_price, 2),
                "currency": "INR" if ".NS" in clean_ticker or ".BO" in clean_ticker else "USD",
                "type": "Stock"
            }
        else:
            return {"error": f"Yahoo has no data for {ticker} (NSE or BSE)."}
            
    except Exception as e:
        return {"error": str(e)}

# --- NEWS ENDPOINT (Google News Fix) ---
@app.get("/news/{ticker}")
def get_news(ticker: str):
    try:
        # Remove .NS/.BO so Google searches just the company name
        search_query = ticker.replace(".NS", "").replace(".BO", "")
        
        # Fetch RSS Feed from Google News India
        url = f"https://news.google.com/rss/search?q={search_query}+stock+news&hl=en-IN&gl=IN&ceid=IN:en"
        response = requests.get(url)
        root = ET.fromstring(response.content)
        
        cleaned_news = []
        # Get top 5 stories
        for item in root.findall('./channel/item')[:5]:
            title = item.find('title').text
            link = item.find('link').text
            pubDate = item.find('pubDate').text
            source = item.find('source').text if item.find('source') is not None else "Google News"
            
            cleaned_news.append({
                "title": title,
                "publisher": source,
                "link": link,
                "thumbnail": "" # Google RSS is text-only
            })
            
        return cleaned_news

    except Exception as e:
        print(f"News Error: {e}")
        return []

# --- CRYPTO, SENTIMENT, HISTORY (Keep Standard) ---
@app.get("/crypto/{coin_id}")
def get_crypto(coin_id: str):
    url = f"https://api.coingecko.com/api/v3/simple/price?ids={coin_id}&vs_currencies=usd&include_24hr_change=true"
    try:
        response = requests.get(url)
        data = response.json()
        if coin_id in data:
            return {
                "coin": coin_id, 
                "price": data[coin_id]['usd'], 
                "change_24h": round(data[coin_id]['usd_24h_change'], 2),
                "type": "Crypto", "currency": "USD"
            }
        return {"error": "Invalid Coin ID"}
    except Exception as e: return {"error": str(e)}

@app.get("/sentiment/{query}")
def get_sentiment(query: str):
    headlines = [f"{query} is showing strong signals.", f"Analysts review {query} trends.", f"Market volatility impacts {query}."]
    total_score = 0
    results = []
    for line in headlines:
        blob = TextBlob(line)
        score = blob.sentiment.polarity
        results.append({"headline": line, "score": score})
        total_score += score
    avg_score = total_score / len(headlines)
    label = "Bullish" if avg_score > 0.1 else "Bearish" if avg_score < -0.1 else "Neutral"
    return {"query": query, "average_sentiment": round(avg_score, 2), "sentiment_label": label, "analysis_details": results}

@app.get("/history/{ticker}")
def get_history(ticker: str):
    try:
        yf_ticker = ticker
        if "." not in ticker and "usd" not in ticker.lower() and len(ticker) > 3: yf_ticker = f"{ticker}-USD"
        stock = yf.Ticker(yf_ticker)
        hist = stock.history(period="1mo")
        data = []
        for date, row in hist.iterrows():
            data.append({"date": date.strftime('%b %d'), "price": round(row['Close'], 2), "volume": row['Volume'] / 1000000})
        return data
    except Exception as e: return []