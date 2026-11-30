export interface TickerMeta {
  name: string;
  themes: string[];
  strict: boolean;
}

const AMBIGUOUS = new Set(
  `A ALL AN AS AT BA BE BIG C CAN CAR CASH CAT D DAY DE DD DO EDIT F FAST FOR GE GO GOLD GOOD HAS HIGH HOPE IF IN IS IT KEY LOW LOVE ME MY NEW NEXT NO NOW OF OK OLD ON ONE OPEN OR OUT PLAY REAL RUN SEE SO T TO TOP UP US V W WE WELL X`
    .split(/\s+/),
);

const ROWS: Array<[string, string, string]> = [
  ["NVDA", "NVIDIA", "semiconductors"],
  ["AMD", "AMD", "semiconductors"],
  ["AVGO", "Broadcom", "semiconductors"],
  ["TSM", "TSMC", "semiconductors"],
  ["ASML", "ASML", "semiconductors"],
  ["ARM", "Arm", "semiconductors"],
  ["MU", "Micron", "semiconductors"],
  ["AMAT", "Applied Materials", "semiconductors"],
  ["LRCX", "Lam Research", "semiconductors"],
  ["QCOM", "Qualcomm", "semiconductors"],
  ["TXN", "Texas Instruments", "semiconductors"],
  ["INTC", "Intel", "semiconductors"],
  ["SMCI", "Super Micro", "semiconductors"],
  ["MRVL", "Marvell", "semiconductors"],
  ["ON", "ON Semiconductor", "semiconductors"],
  ["SMH", "VanEck Semiconductor ETF", "semiconductors"],
  ["AAPL", "Apple", "mega-cap tech"],
  ["MSFT", "Microsoft", "mega-cap tech"],
  ["GOOGL", "Alphabet", "mega-cap tech"],
  ["GOOG", "Alphabet", "mega-cap tech"],
  ["AMZN", "Amazon", "mega-cap tech"],
  ["META", "Meta", "mega-cap tech"],
  ["NFLX", "Netflix", "mega-cap tech"],
  ["CRM", "Salesforce", "software"],
  ["ORCL", "Oracle", "software"],
  ["ADBE", "Adobe", "software"],
  ["NOW", "ServiceNow", "software"],
  ["SNOW", "Snowflake", "software"],
  ["NET", "Cloudflare", "software"],
  ["CRWD", "CrowdStrike", "software"],
  ["PANW", "Palo Alto Networks", "software"],
  ["DDOG", "Datadog", "software"],
  ["MDB", "MongoDB", "software"],
  ["PLTR", "Palantir", "software"],
  ["SHOP", "Shopify", "software"],
  ["UBER", "Uber", "software"],
  ["ABNB", "Airbnb", "consumer"],
  ["SQ", "Block", "software"],
  ["XYZ", "Block", "software"],
  ["PYPL", "PayPal", "financials"],
  ["COIN", "Coinbase", "crypto"],
  ["MSTR", "Strategy", "crypto"],
  ["MARA", "MARA", "crypto"],
  ["RIOT", "Riot Platforms", "crypto"],
  ["HOOD", "Robinhood", "financials"],
  ["IBIT", "iShares Bitcoin Trust", "crypto"],
  ["BTC", "Bitcoin", "crypto"],
  ["ETH", "Ether", "crypto"],
  ["SPY", "S&P 500 ETF", "index"],
  ["QQQ", "Nasdaq 100 ETF", "index"],
  ["IWM", "Russell 2000 ETF", "index"],
  ["DIA", "Dow ETF", "index"],
  ["TLT", "20+ Year Treasury ETF", "index"],
  ["GLD", "Gold ETF", "index"],
  ["SLV", "Silver ETF", "index"],
  ["USO", "Oil ETF", "index"],
  ["XLE", "Energy ETF", "energy"],
  ["XLF", "Financials ETF", "financials"],
  ["XLK", "Technology ETF", "mega-cap tech"],
  ["ARKK", "ARK Innovation ETF", "index"],
  ["HYG", "High Yield Bond ETF", "index"],
  ["TQQQ", "ProShares UltraPro QQQ", "index"],
  ["SQQQ", "ProShares UltraPro Short QQQ", "index"],
  ["SOXL", "Direxion Semiconductor Bull", "semiconductors"],
  ["COST", "Costco", "consumer"],
  ["WMT", "Walmart", "consumer"],
  ["TGT", "Target", "consumer"],
  ["NKE", "Nike", "consumer"],
  ["SBUX", "Starbucks", "consumer"],
  ["DIS", "Disney", "consumer"],
  ["KO", "Coca-Cola", "consumer"],
  ["PEP", "PepsiCo", "consumer"],
  ["MCD", "McDonald's", "consumer"],
  ["CMG", "Chipotle", "consumer"],
  ["LULU", "Lululemon", "consumer"],
  ["JPM", "JPMorgan", "financials"],
  ["BAC", "Bank of America", "financials"],
  ["GS", "Goldman Sachs", "financials"],
  ["MS", "Morgan Stanley", "financials"],
  ["C", "Citigroup", "financials"],
  ["WFC", "Wells Fargo", "financials"],
  ["BLK", "BlackRock", "financials"],
  ["V", "Visa", "financials"],
  ["MA", "Mastercard", "financials"],
  ["AXP", "American Express", "financials"],
  ["SCHW", "Charles Schwab", "financials"],
  ["UNH", "UnitedHealth", "health"],
  ["LLY", "Eli Lilly", "health"],
  ["JNJ", "Johnson & Johnson", "health"],
  ["PFE", "Pfizer", "health"],
  ["MRK", "Merck", "health"],
  ["ABBV", "AbbVie", "health"],
  ["TMO", "Thermo Fisher", "health"],
  ["AMGN", "Amgen", "health"],
  ["XOM", "Exxon Mobil", "energy"],
  ["CVX", "Chevron", "energy"],
  ["COP", "ConocoPhillips", "energy"],
  ["OXY", "Occidental", "energy"],
  ["SLB", "SLB", "energy"],
  ["CAT", "Caterpillar", "industrials"],
  ["DE", "Deere", "industrials"],
  ["BA", "Boeing", "industrials"],
  ["GE", "GE Aerospace", "industrials"],
  ["HON", "Honeywell", "industrials"],
  ["UPS", "UPS", "industrials"],
  ["TSLA", "Tesla", "autos"],
  ["F", "Ford", "autos"],
  ["GM", "General Motors", "autos"],
  ["RIVN", "Rivian", "autos"],
  ["LCID", "Lucid", "autos"],
  ["BABA", "Alibaba", "china"],
  ["PDD", "PDD", "china"],
  ["BIDU", "Baidu", "china"],
  ["NIO", "NIO", "china"],
  ["SNAP", "Snap", "social"],
  ["RBLX", "Roblox", "social"],
  ["RDDT", "Reddit", "social"],
  ["CSCO", "Cisco", "mega-cap tech"],
  ["IBM", "IBM", "mega-cap tech"],
  ["INTU", "Intuit", "software"],
  ["BKNG", "Booking", "consumer"],
  ["LOW", "Lowe's", "consumer"],
  ["HD", "Home Depot", "consumer"],
];

export const TICKER_INFO: Record<string, TickerMeta> = Object.fromEntries(
  ROWS.map(([symbol, name, themes]) => [
    symbol,
    {
      name,
      themes: themes.split("|"),
      strict: symbol.length <= 2 || AMBIGUOUS.has(symbol),
    },
  ]),
);

export const SAFE_TICKERS = new Set(
  Object.entries(TICKER_INFO)
    .filter(([, meta]) => !meta.strict)
    .map(([symbol]) => symbol),
);

export const STOPWORDS = new Set(
  `A I AM AN AS AT BE BY DO GO IF IN IS IT ME MY NO OF OK ON OR SO TO UP US WE
CEO CFO EPS ETF USD ATH EOD IPO RSI MACD EMA SMA YTD EST UTC GDP CPI FOMC IMO FYI DD PT SL AI PM AH ER
Q1 Q2 Q3 Q4 YOY QOQ ATM OTC SEC FDA TA FA
NEWS NOTE PLAN RISK HIGH LOW OPEN NEXT WEEK DAY TODAY WATCH LONG SHORT BUY SELL CALL PUT PUTS HOLD STOP ENTRY TARGET
SAME THIS THAT WITH FROM HAVE WILL JUST NOT AND THE FOR YOU ARE BUT HIS HER OUR WAS WERE CAN ALL ANY NEW OLD BIG TOP OUT NOW ITS OFF TOO VERY
INTO OVER UNDER ABOVE BELOW THAN THEN THEM THEY YOUR ABOUT AFTER BEFORE STILL ONLY WHEN WHAT WHICH WHILE WHERE BECAUSE THROUGH THEIR THERE THESE THOSE
SHARE SHARES STOCK STOCKS MARKET PRICE LEVEL LEVELS BULL BEAR CALLS RANGE CHOP NEUTRAL BREAKOUT UPSIDE DOWNSIDE AVOID FADE LIST SCAN FOCUS
MONDAY TUESDAY WEDNESDAY THURSDAY FRIDAY SATURDAY SUNDAY
GOOD CASH GOLD KEY PLAY FAST REAL HOPE LOVE EDIT WELL CAR IDEA NAME SIDE BIAS THESIS CATALYST
`
    .split(/\s+/)
    .filter(Boolean),
);

export function normalizeSymbol(value: string): string {
  const symbol = value
    .trim()
    .toUpperCase()
    .replace(/^\$/, "")
    .replace(/^(?:NASDAQ|NYSE|AMEX|ARCA|OTC):/, "");
  if (!/^[A-Z]{1,5}(?:\.[A-Z])?$/.test(symbol)) return "";
  return symbol;
}
