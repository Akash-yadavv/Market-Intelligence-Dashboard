import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer 
} from 'recharts';

const Dashboard = () => {
  const [stockData, setStockData] = useState(null);
  const [sentimentData, setSentimentData] = useState(null);
  const [historyData, setHistoryData] = useState([]);
  const [newsData, setNewsData] = useState([]);
  const [loading, setLoading] = useState(false); // Changed init to false
  
  const [inputValue, setInputValue] = useState(""); 
  const [activeSearch, setActiveSearch] = useState("bitcoin"); 
  const [assetType, setAssetType] = useState("crypto");

  // --- WATCHLIST STATE ---
  const [watchlist, setWatchlist] = useState(() => {
    // Load from browser storage on start
    const saved = localStorage.getItem("marketWatchlist");
    return saved ? JSON.parse(saved) : [
      { symbol: "bitcoin", type: "crypto" },
      { symbol: "RELIANCE.NS", type: "stock" },
      { symbol: "HDFCBANK.NS", type: "stock" }
    ];
  });

  // Save to browser storage whenever watchlist changes
  useEffect(() => {
    localStorage.setItem("marketWatchlist", JSON.stringify(watchlist));
  }, [watchlist]);

  const fetchData = async (query, type) => {
    setLoading(true);
    try {
      const endpoint = type === 'crypto' ? 'crypto' : 'stock';
      
      // 1. Live Price
      const priceRes = await axios.get(`http://127.0.0.1:8000/${endpoint}/${query}`);
      setStockData(priceRes.data);

      // 2. Sentiment
      const sentimentRes = await axios.get(`http://127.0.0.1:8000/sentiment/${query}`);
      setSentimentData(sentimentRes.data);

      // 3. History
      const historyRes = await axios.get(`http://127.0.0.1:8000/history/${query}`);
      setHistoryData(Array.isArray(historyRes.data) ? historyRes.data : []);

      // 4. News
      const newsRes = await axios.get(`http://127.0.0.1:8000/news/${query}`);
      setNewsData(newsRes.data);
      
    } catch (error) {
      console.error("Error fetching data:", error);
      setStockData({ error: "Failed to fetch data" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData("bitcoin", "crypto");
  }, []);

  const handleSearch = () => {
    if (inputValue.trim()) {
      const query = inputValue.toLowerCase();
      // Auto-detect type based on .NS or .BO
      const type = query.includes(".") ? "stock" : assetType;
      
      setActiveSearch(query);
      setAssetType(type); // Update toggle automatically
      fetchData(query, type);
    }
  };

  // --- WATCHLIST FUNCTIONS ---
  const addToWatchlist = () => {
    const newItem = { symbol: activeSearch, type: assetType };
    // Prevent duplicates
    if (!watchlist.some(item => item.symbol === newItem.symbol)) {
      setWatchlist([...watchlist, newItem]);
    }
  };

  const removeFromWatchlist = (symbolToRemove) => {
    setWatchlist(watchlist.filter(item => item.symbol !== symbolToRemove));
  };

  const loadFromWatchlist = (item) => {
    setActiveSearch(item.symbol);
    setAssetType(item.type);
    setInputValue(item.symbol);
    fetchData(item.symbol, item.type);
  };

  const toggleType = (type) => {
    setAssetType(type);
    setInputValue("");
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4 md:p-8 flex flex-col xl:flex-row gap-8">
      
      {/* --- LEFT SIDE: MAIN DASHBOARD (75% Width) --- */}
      <div className="flex-1">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-blue-400">Market Intelligence Dashboard</h1>
            <p className="text-gray-400 text-sm mt-1">Real-time analysis for Traders</p>
          </div>
          
          <div className="flex flex-col items-end gap-2 w-full md:w-auto">
            <div className="flex bg-gray-800 rounded-lg p-1 border border-gray-700">
              <button onClick={() => toggleType('crypto')} className={`px-4 py-1 rounded-md text-sm font-medium transition-colors ${assetType === 'crypto' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}>Crypto</button>
              <button onClick={() => toggleType('stock')} className={`px-4 py-1 rounded-md text-sm font-medium transition-colors ${assetType === 'stock' ? 'bg-green-600 text-white' : 'text-gray-400 hover:text-white'}`}>Stocks</button>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <input 
                type="text" 
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={assetType === 'crypto' ? "Search (e.g. bitcoin)..." : "Search (e.g. RELIANCE.NS)..."}
                className="bg-gray-800 text-white px-4 py-2 rounded-lg border border-gray-700 focus:outline-none focus:border-blue-500 w-full md:w-64"
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
              <button onClick={handleSearch} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-semibold transition-colors">Search</button>
              
              {/* WATCHLIST ADD BUTTON */}
              <button 
                onClick={addToWatchlist} 
                className="bg-gray-700 hover:bg-yellow-500 hover:text-gray-900 text-yellow-400 px-4 py-2 rounded-lg font-bold transition-all"
                title="Save to Watchlist"
              >
                ★
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="text-center text-gray-400 mt-20 text-xl animate-pulse">Analyzing market data...</div>
        ) : (
          <>
            {!stockData || stockData.error ? (
              <div className="text-red-400 text-center text-xl mt-10 bg-gray-800 p-8 rounded-xl border border-red-900">
                ❌ Asset Not Found. <br/> <span className="text-sm text-gray-400">Try adding .NS for Indian stocks (e.g. TATAMOTORS.NS)</span>
              </div>
            ) : (
              <>
                {/* TOP CARDS */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                  <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700 relative overflow-hidden">
                    <div className={`absolute top-0 left-0 w-1 h-full ${assetType === 'crypto' ? 'bg-blue-500' : 'bg-green-500'}`}></div>
                    <h2 className={`text-xl font-semibold mb-4 ${assetType === 'crypto' ? 'text-blue-400' : 'text-green-400'}`}>{assetType === 'crypto' ? 'Crypto Asset' : 'Stock Market Data'}</h2>
                    <div className="text-4xl font-bold">{stockData.currency === "INR" ? "₹" : "$"}{stockData.price}</div>
                    <p className="text-gray-400 mt-2 font-mono tracking-wider">{stockData.ticker || stockData.coin}</p>
                  </div>

                  <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
                    <h2 className="text-xl font-semibold mb-4 text-purple-400">Social Sentiment</h2>
                    <div className="text-4xl font-bold">{sentimentData?.sentiment_label}</div>
                    <div className="mt-2 text-gray-300">Score: <span className="font-mono text-yellow-400">{sentimentData?.average_sentiment}</span></div>
                  </div>
                </div>

                {/* GRAPHS */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                  <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
                    <h2 className="text-xl font-semibold mb-4 text-white">Price Trend (30 Days)</h2>
                    <div className="h-64 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={historyData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                            <XAxis dataKey="date" stroke="#9CA3AF" tick={{fontSize: 12}} />
                            <YAxis domain={['auto', 'auto']} stroke="#9CA3AF" />
                            <Tooltip contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151' }} />
                            <Line type="monotone" dataKey="price" stroke="#34D399" strokeWidth={3} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
                    <h2 className="text-xl font-semibold mb-4 text-gray-200">Volume (Millions)</h2>
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={historyData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#374151" vertical={false} />
                          <XAxis dataKey="date" stroke="#9CA3AF" tick={{fontSize: 12}} />
                          <YAxis stroke="#9CA3AF" />
                          <Tooltip contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151', color: '#fff' }} />
                          <Bar dataKey="volume" fill="#8884d8" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* NEWS */}
                <div className="bg-gray-800 p-6 rounded-xl shadow-lg border border-gray-700">
                  <h2 className="text-2xl font-bold mb-6 text-white border-b border-gray-700 pb-2">Latest News</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {newsData.length > 0 ? (
                      newsData.map((news, index) => (
                        <a key={index} href={news.link} target="_blank" rel="noopener noreferrer" className="block bg-gray-700 hover:bg-gray-600 p-4 rounded-lg transition-colors group">
                          <div className="text-xs text-blue-300 mb-2 font-semibold uppercase">{news.publisher}</div>
                          <h3 className="text-white font-medium group-hover:text-blue-300 transition-colors line-clamp-2">{news.title}</h3>
                        </a>
                      ))
                    ) : (
                      <div className="text-gray-400 col-span-3 text-center py-4">No recent news found.</div>
                    )}
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* --- RIGHT SIDE: WATCHLIST (25% Width) --- */}
      <div className="w-full xl:w-80 bg-gray-800 p-6 rounded-xl border border-gray-700 h-fit">
        <h3 className="text-xl font-bold text-yellow-400 mb-4 flex items-center gap-2">
          <span>★</span> Your Watchlist
        </h3>
        <div className="space-y-3">
          {watchlist.length === 0 ? (
            <p className="text-gray-500 text-sm">No favorites yet. Search and click the star button!</p>
          ) : (
            watchlist.map((item, idx) => (
              <div 
                key={idx} 
                className="flex justify-between items-center bg-gray-700 p-3 rounded-lg hover:bg-gray-600 transition-colors group cursor-pointer border border-gray-600 hover:border-blue-500"
                onClick={() => loadFromWatchlist(item)}
              >
                <div>
                  <div className="font-bold text-white uppercase">{item.symbol}</div>
                  <div className="text-xs text-gray-400 capitalize">{item.type}</div>
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); removeFromWatchlist(item.symbol); }}
                  className="text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity text-xl font-bold px-2"
                  title="Remove"
                >
                  ×
                </button>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
};

export default Dashboard;