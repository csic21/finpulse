export type MarketType = 'CN' | 'HK' | 'US' | 'INDEX' | 'COMMODITY' | 'ETF'

export type GlobalRegion = 'APAC' | 'AMERICAS' | 'EUROPE' | 'COMMODITY' | 'MACRO'

export type KlineInterval = '5m' | '15m' | '60m' | '1d' | '1wk' | '1mo'

export type ColorScheme = 'cn' | 'global'

export type StatusBarMode = 'multiple' | 'rotate'

export interface Instrument {
  /** 统一标的 ID，例如 CN:sh600519 / HK:00700 / US:NVDA / IDX:^GSPC / COMMODITY:GC=F */
  id: string
  /** 简短代码（用于展示） */
  code: string
  /** 中文/通用名称 */
  name: string
  /** 所属市场 */
  market: MarketType
  /** 腾讯行情代码（A股/港股优先使用，如 sh600519 / hk00700） */
  tencentSymbol?: string
  /** 东方财富 secid（A股 K 线使用，如 1.600519 / 0.300750） */
  eastmoneySecId?: string
  /** Yahoo Finance 符号（美股/港股/全球指数/黄金原油通用，如 NVDA / GC=F / CL=F） */
  yahooSymbol: string
  /** 货币单位 */
  currency: string
  /** 全球看板分组 */
  region?: GlobalRegion
}

export interface InstrumentSuggestion {
  symbol: string
  name: string
  market: MarketType
  exchange: string
  source: 'remote' | 'local'
}

export interface Quote {
  id: string
  code: string
  name: string
  market: MarketType
  price: number
  prevClose: number
  change: number
  changePercent: number
  open: number
  high: number
  low: number
  volume: number
  marketCap?: number
  trailingPE?: number
  priceToBook?: number
  currency: string
  marketState: 'OPEN' | 'PRE' | 'POST' | 'CLOSED'
  updatedAt: number
  source: 'tencent' | 'yahoo' | 'fallback'
}

export interface AShareBoard {
  /** 东方财富行业板块代码，例如 BK1201 */
  code: string
  name: string
  price: number
  changePercent: number
  volume: number
  amount: number
  turnoverRate: number
  netInflow: number
}

export interface AShareBoardStock {
  code: string
  name: string
  secId: string
  price: number
  changePercent: number
  volume: number
  amount: number
  turnoverRate: number
}

export interface AShareBoardsPayload {
  boards: AShareBoard[]
  updatedAt: number
  source: 'eastmoney'
  /**
   * 全市场当日累计成交额/成交量（元/手），口径为上证指数+深证成指+北证50 指数成交额之和。
   * 行业板块列表含一、二、三级嵌套板块，直接求和会重复计算，故合计不从 boards 汇总。缺失时前端回退板块求和并标注。
   */
  totalAmount?: number
  totalVolume?: number
}

export interface AShareBoardPayload {
  board: AShareBoard
  /** 板块历史 K 线；部分板块接口不返回时前端回退到成分股均值或隐藏板块 K 线入口。 */
  bars?: KlineBar[]
  stocks: AShareBoardStock[]
  updatedAt: number
  source: 'eastmoney'
}

export interface KlineBar {
  /** 毫秒时间戳 */
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface IndicatorSummary {
  ma5: number | null
  ma10: number | null
  ma20: number | null
  ma60: number | null
  macd: {
    dif: number
    dea: number
    hist: number
    signal: 'GOLDEN_CROSS' | 'DEAD_CROSS' | 'BULLISH' | 'BEARISH' | 'NEUTRAL'
  } | null
  kdj: {
    k: number
    d: number
    j: number
    signal: 'OVERBOUGHT' | 'OVERSOLD' | 'GOLDEN_CROSS' | 'DEAD_CROSS' | 'NEUTRAL'
  } | null
  trendLabel: string
}

export interface PluginSettings {
  refreshIntervalSec: number
  colorScheme: ColorScheme
  statusBarMode: StatusBarMode
  stealthMode: boolean
}

export interface WatchlistState {
  items: Instrument[]
  pinnedIds: string[]
  selectedId: string
}

export interface SnapshotPayload {
  watchlist: WatchlistState
  quotes: Record<string, Quote>
  globalInstruments: Instrument[]
  settings: PluginSettings
  lastUpdatedAt: number
}

export interface BoardDocument {
  selectedId?: string
  interval: KlineInterval
  indicators: string[]
}

export interface KlinePayload {
  instrument: Instrument
  interval: KlineInterval
  bars: KlineBar[]
  summary: IndicatorSummary
  /** 板块 K 线请求附带的板块快照与成分股，便于图表头直接显示板块上下文。 */
  board?: AShareBoard
  stocks?: AShareBoardStock[]
  source: 'eastmoney' | 'yahoo' | 'tencent'
}

export interface ValuationMetric {
  label: string
  value: string
  hint?: string
}

export interface CompanyProfile {
  id: string
  code: string
  name: string
  market: MarketType
  currency: string
  profile: {
    legalName: string | null
    description: string | null
    industry: string | null
    sector: string | null
    region: string | null
    address: string | null
    phone: string | null
    website: string | null
    employees: number | null
    listingDate: string | null
  }
  fundamentals: {
    reportDate: string | null
    reportLabel: string | null
    currency: string
    eps: number | null
    epsTtm: number | null
    bookValuePerShare: number | null
    roe: number | null
    revenueGrowth: number | null
    profitGrowth: number | null
    grossMargin: number | null
    netMargin: number | null
    debtToAsset: number | null
    marketCap: number | null
    peTtm: number | null
    pbTtm: number | null
    dividendYield: number | null
    totalRevenue: number | null
    netIncome: number | null
    totalEquity: number | null
  } | null
  /**
   * ETF 的跟踪标的指数估值（仅宽基 ETF 映射到已知指数时有值）。
   * ETF 本身没有上市公司财务报表，PE 取标的指数口径（腾讯行情），非基金自身 PE。
   */
  underlying?: {
    name: string
    code: string
    tencentSymbol?: string
    peTtm: number | null
    price: number | null
  } | null
  news: Array<{
    title: string
    summary: string | null
    source: string
    url: string
    publishedAt: number | null
  }>
  updatedAt: number
  sources: {
    profile: 'eastmoney' | 'nasdaq' | null
    fundamentals: 'eastmoney' | 'nasdaq' | 'tencent' | null
    news: Array<'eastmoney' | 'nasdaq'>
  }
}
