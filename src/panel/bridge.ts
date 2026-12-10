import { DEFAULT_WATCHLIST, GLOBAL_INSTRUMENTS, parseUserSymbol } from '../shared/catalog.ts'
import { summarizeIndicators } from '../shared/indicators.ts'
import { dedupeSuggestions, searchInstruments, suggestionToInstrument } from '../shared/search.ts'
import { filterLatestTradingDay, resolveMarketTimeZone } from '../shared/session.ts'
import { parseBoardDocument, serializeBoardDocument } from '../shared/board.ts'
import type {
  AShareBoard,
  AShareBoardPayload,
  AShareBoardsPayload,
  BoardDocument,
  CompanyProfile,
  Instrument,
  InstrumentSuggestion,
  KlineBar,
  KlineInterval,
  KlinePayload,
  PluginSettings,
  Quote,
  SnapshotPayload,
} from '../shared/types.ts'

interface EditorContent {
  kind: 'text' | 'bytes'
  text?: string
  bytes?: ArrayBuffer
}

export interface BoardDocumentSession {
  readonly value: BoardDocument
  readonly readOnly: boolean
  change(next: BoardDocument): void
  flush(): Promise<void>
  onReplace(handler: (value: BoardDocument) => void): { dispose(): void }
  dispose(): void
}

interface OrcaFrameApi {
  plugin?: {
    request: (
      method: string,
      input?: unknown,
      opts?: { timeoutMs?: number }
    ) => Promise<unknown>
    on?: (event: string, cb: (payload: unknown) => void) => () => void
  }
  on?: (event: string, cb: (payload: unknown) => void) => () => void
  document?: {
    session<T>(options: {
      decode: (content: EditorContent) => T
      encode: (value: T) => EditorContent
      merge: (base: T, outside: T, mine: T) => T
    }): Promise<{
      readonly value: T
      readonly readOnly: boolean
      change(next: T): void
      flush(): Promise<void>
      onReplace(handler: (value: T) => void): { dispose(): void }
      dispose(): void
    }>
  }
}

declare global {
  interface Window {
    orca?: OrcaFrameApi
  }
}

export function isRunningInOrca(): boolean {
  return Boolean(window.orca?.plugin?.request)
}

export function isEditorSurface(): boolean {
  return Boolean(window.orca?.document?.session)
}

export function onDocumentVisibility(cb: () => void): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') cb()
  })
}

export async function openBoardDocument(): Promise<BoardDocumentSession | null> {
  const api = window.orca?.document
  if (!api?.session) return null

  return api.session<BoardDocument>({
    decode: (content) =>
      content.kind === 'text' && typeof content.text === 'string'
        ? parseBoardDocument(content.text)
        : parseBoardDocument(''),
    encode: (value) => ({
      kind: 'text',
      text: serializeBoardDocument(value),
    }),
    merge: (_base, outside) => outside,
  })
}

/** 脱离 Orca 独立在浏览器打开 panel/index.html 时的演示数据兜底 */
const previewState: SnapshotPayload = {
  watchlist: {
    items: [...DEFAULT_WATCHLIST],
    pinnedIds: ['CN:sh600519', 'US:NVDA', 'COMMODITY:GC=F'],
    selectedId: 'CN:sh600519',
  },
  quotes: {},
  globalInstruments: GLOBAL_INSTRUMENTS,
  settings: {
    refreshIntervalSec: 5,
    colorScheme: 'cn',
    statusBarMode: 'multiple',
    stealthMode: false,
  },
  lastUpdatedAt: Date.now(),
}

function buildMockQuotes(): Record<string, Quote> {
  const seeds: Record<string, [number, number]> = {
    'CN:sh600519': [1528.5, 1.42],
    'CN:sz300750': [268.4, -0.65],
    'HK:00700': [412.6, 1.88],
    'US:NVDA': [142.35, 2.34],
    'US:AAPL': [236.8, 0.52],
    'COMMODITY:GC=F': [2664.2, 0.78],
    'COMMODITY:CL=F': [69.45, -1.12],
    'COMMODITY:BZ=F': [73.18, -0.94],
    'COMMODITY:SI=F': [31.25, 1.05],
    'CN:sh000001': [3356.8, 0.64],
    'CN:sh000300': [4013.84, 0.49],
    'CN:sh000688': [1366.16, 2.84],
    'CN:sz399006': [2245.1, 1.18],
    'IDX:^HSI': [19842.0, 0.92],
    'IDX:^N225': [39120.5, 0.45],
    'IDX:^KS11': [2512.3, -0.28],
    'IDX:^GSPC': [6048.2, 0.56],
    'IDX:^IXIC': [19420.6, 0.91],
    'IDX:^DJI': [44810.4, 0.31],
    'IDX:^GDAXI': [19620.1, 0.44],
    'IDX:^FTSE': [8312.4, -0.15],
    'IDX:^VIX': [13.85, -3.42],
    'IDX:DX-Y.NYB': [106.12, 0.18],
    'CN:sh688981': [122.48, 6.12],
    'CN:sh688256': [1010.66, 0.56],
    'CN:sz002371': [416.8, 2.88],
    'CN:sh603501': [137.25, 3.47],
    'CN:sh688012': [286.4, 4.05],
    'CN:sz002049': [82.36, 2.14],
    'CN:sh688396': [51.82, 1.83],
    'CN:sz300661': [96.45, 3.92],
    'CN:sz002475': [48.62, 4.21],
    'CN:sh600584': [43.18, 3.56],
    'CN:sz000725': [4.67, 2.41],
    'CN:sh601138': [62.35, 5.18],
  }

  const all = [...previewState.watchlist.items, ...GLOBAL_INSTRUMENTS]
  const out: Record<string, Quote> = {}
  for (const inst of all) {
    const [base, pct] = seeds[inst.id] || [100, 0.25]
    const prevClose = base / (1 + pct / 100)
    out[inst.id] = {
      id: inst.id,
      code: inst.code,
      name: inst.name,
      market: inst.market,
      price: base,
      prevClose: Number(prevClose.toFixed(2)),
      change: Number((base - prevClose).toFixed(2)),
      changePercent: pct,
      open: Number((prevClose * 1.002).toFixed(2)),
      high: Number((base * 1.012).toFixed(2)),
      low: Number((base * 0.988).toFixed(2)),
      volume: 1280000,
      currency: inst.currency,
      marketState: 'OPEN',
      updatedAt: Date.now(),
      source: 'fallback',
    }
  }
  return out
}

const PREVIEW_BOARD_SEEDS: Array<{
  board: AShareBoard
  stocks: Array<{ code: string; name: string; market: number; price: number; changePercent: number; amount: number }>
}> = [
  {
    board: {
      code: 'BK1201',
      name: '电子',
      price: 10395.53,
      changePercent: 2.94,
      volume: 61541068,
      amount: 209813992942,
      turnoverRate: 1.65,
      netInflow: 2655587328,
    },
    stocks: [
      { code: '002475', name: '立讯精密', market: 0, price: 48.62, changePercent: 4.21, amount: 6821000000 },
      { code: '600584', name: '长电科技', market: 1, price: 43.18, changePercent: 3.56, amount: 4510000000 },
      { code: '000725', name: '京东方A', market: 0, price: 4.67, changePercent: 2.41, amount: 3360000000 },
      { code: '601138', name: '工业富联', market: 1, price: 62.35, changePercent: 5.18, amount: 9140000000 },
      { code: '002241', name: '歌尔股份', market: 0, price: 27.84, changePercent: 3.02, amount: 3180000000 },
      { code: '300433', name: '蓝思科技', market: 0, price: 29.63, changePercent: 2.76, amount: 2760000000 },
      { code: '688981', name: '中芯国际', market: 1, price: 122.48, changePercent: 6.12, amount: 10540000000 },
      { code: '000100', name: 'TCL科技', market: 0, price: 4.52, changePercent: 1.57, amount: 1980000000 },
    ],
  },
  {
    board: {
      code: 'BK1036',
      name: '半导体',
      price: 2146.9,
      changePercent: 3.18,
      volume: 17989685,
      amount: 116104659505,
      turnoverRate: 1.9,
      netInflow: 2453124608,
    },
    stocks: [
      { code: '688981', name: '中芯国际', market: 1, price: 122.48, changePercent: 6.12, amount: 10540000000 },
      { code: '688256', name: '寒武纪', market: 1, price: 1010.66, changePercent: 0.56, amount: 5546000000 },
      { code: '002371', name: '北方华创', market: 0, price: 416.8, changePercent: 2.88, amount: 4620000000 },
      { code: '603501', name: '韦尔股份', market: 1, price: 137.25, changePercent: 3.47, amount: 3860000000 },
      { code: '688012', name: '中微公司', market: 1, price: 286.4, changePercent: 4.05, amount: 3580000000 },
      { code: '002049', name: '紫光国微', market: 0, price: 82.36, changePercent: 2.14, amount: 2450000000 },
      { code: '688396', name: '华润微', market: 1, price: 51.82, changePercent: 1.83, amount: 1280000000 },
      { code: '300661', name: '圣邦股份', market: 0, price: 96.45, changePercent: 3.92, amount: 1860000000 },
    ],
  },
  {
    board: {
      code: 'BK1207',
      name: '计算机',
      price: 7131.76,
      changePercent: 2.08,
      volume: 60490168,
      amount: 98063515895,
      turnoverRate: 2.92,
      netInflow: -1144764672,
    },
    stocks: [
      { code: '002261', name: '拓维信息', market: 0, price: 34.41, changePercent: 4.27, amount: 7250000000 },
      { code: '600570', name: '恒生电子', market: 1, price: 22.88, changePercent: 1.69, amount: 977000000 },
      { code: '300033', name: '同花顺', market: 0, price: 201.67, changePercent: 1.34, amount: 732000000 },
      { code: '688111', name: '金山办公', market: 1, price: 318.6, changePercent: 2.46, amount: 1960000000 },
      { code: '300454', name: '深信服', market: 0, price: 129.38, changePercent: -1.3, amount: 753000000 },
      { code: '002230', name: '科大讯飞', market: 0, price: 56.74, changePercent: 3.15, amount: 3180000000 },
      { code: '600588', name: '用友网络', market: 1, price: 14.82, changePercent: 1.44, amount: 618000000 },
      { code: '688507', name: '索辰科技', market: 1, price: 190.72, changePercent: 7.45, amount: 998000000 },
    ],
  },
  {
    board: {
      code: 'BK1205',
      name: '机械设备',
      price: 3893.3,
      changePercent: 3.23,
      volume: 39295570,
      amount: 69383900811,
      turnoverRate: 1.23,
      netInflow: 3471803648,
    },
    stocks: [
      { code: '600031', name: '三一重工', market: 1, price: 20.36, changePercent: 2.17, amount: 2860000000 },
      { code: '000425', name: '徐工机械', market: 0, price: 10.28, changePercent: 3.29, amount: 1970000000 },
      { code: '300124', name: '汇川技术', market: 0, price: 68.12, changePercent: 4.16, amount: 3250000000 },
      { code: '688041', name: '海光信息', market: 1, price: 213.5, changePercent: 5.02, amount: 5820000000 },
      { code: '002008', name: '大族激光', market: 0, price: 37.92, changePercent: 2.83, amount: 1620000000 },
      { code: '601766', name: '中国中车', market: 1, price: 7.52, changePercent: 1.08, amount: 1450000000 },
      { code: '300450', name: '先导智能', market: 0, price: 34.15, changePercent: 3.74, amount: 1180000000 },
      { code: '601100', name: '恒立液压', market: 1, price: 78.4, changePercent: 2.05, amount: 968000000 },
    ],
  },
  {
    board: {
      code: 'BK1215',
      name: '通信',
      price: 6194.12,
      changePercent: 2.43,
      volume: 18895614,
      amount: 62316992426,
      turnoverRate: 1.04,
      netInflow: 1175681792,
    },
    stocks: [
      { code: '000063', name: '中兴通讯', market: 0, price: 37.86, changePercent: 3.21, amount: 2460000000 },
      { code: '600941', name: '中国移动', market: 1, price: 108.4, changePercent: 0.62, amount: 1820000000 },
      { code: '601728', name: '中国电信', market: 1, price: 7.12, changePercent: 0.85, amount: 1120000000 },
      { code: '002281', name: '光迅科技', market: 0, price: 62.35, changePercent: 5.68, amount: 2180000000 },
      { code: '300308', name: '中际旭创', market: 0, price: 186.7, changePercent: 6.42, amount: 6120000000 },
      { code: '300502', name: '新易盛', market: 0, price: 128.42, changePercent: 4.77, amount: 4050000000 },
      { code: '600050', name: '中国联通', market: 1, price: 5.42, changePercent: 1.12, amount: 968000000 },
      { code: '600498', name: '烽火通信', market: 1, price: 23.18, changePercent: 2.34, amount: 745000000 },
    ],
  },
  {
    board: {
      code: 'BK0478',
      name: '有色金属',
      price: 20932.44,
      changePercent: 4.05,
      volume: 30260874,
      amount: 47797920212,
      turnoverRate: 1.33,
      netInflow: 3671218688,
    },
    stocks: [
      { code: '601899', name: '紫金矿业', market: 1, price: 28.64, changePercent: 4.82, amount: 5360000000 },
      { code: '002460', name: '赣锋锂业', market: 0, price: 42.18, changePercent: 3.16, amount: 2180000000 },
      { code: '603799', name: '华友钴业', market: 1, price: 58.24, changePercent: 5.27, amount: 2960000000 },
      { code: '600547', name: '山东黄金', market: 1, price: 39.26, changePercent: 6.08, amount: 2540000000 },
      { code: '600988', name: '赤峰黄金', market: 1, price: 26.52, changePercent: 5.84, amount: 1860000000 },
      { code: '002466', name: '天齐锂业', market: 0, price: 42.85, changePercent: 2.66, amount: 1620000000 },
      { code: '000630', name: '铜陵有色', market: 0, price: 4.62, changePercent: 2.92, amount: 1240000000 },
      { code: '601600', name: '中国铝业', market: 1, price: 8.74, changePercent: 3.51, amount: 1960000000 },
    ],
  },
]

function buildPreviewBoardsPayload(): AShareBoardsPayload {
  const boards = PREVIEW_BOARD_SEEDS.map((item) => item.board)
  // 演示种子里半导体是电子的子集，合计按真实口径只算顶层演示板块，避免演示截图里出现重复计算的合计。
  const topLevel = boards.filter((board) => board.code !== 'BK1036')
  return {
    boards,
    updatedAt: Date.now(),
    source: 'eastmoney',
    totalAmount: topLevel.reduce((sum, board) => sum + board.amount, 0),
    totalVolume: topLevel.reduce((sum, board) => sum + board.volume, 0),
  }
}

function buildPreviewBoardPayload(code: string): AShareBoardPayload {
  const seed = PREVIEW_BOARD_SEEDS.find((item) => item.board.code === code) || PREVIEW_BOARD_SEEDS[0]
  const boardInstrument: Instrument = {
    id: `BK:${seed.board.code.slice(2)}`,
    code: seed.board.code,
    name: seed.board.name,
    market: 'CN',
    eastmoneySecId: `90.${seed.board.code}`,
    yahooSymbol: seed.board.code,
    currency: 'CNY',
  }
  return {
    board: seed.board,
    bars: buildMockBars(boardInstrument, undefined, '1d'),
    stocks: seed.stocks.map((stock) => ({
      code: stock.code,
      name: stock.name,
      secId: `${stock.market}.${stock.code}`,
      price: stock.price,
      changePercent: stock.changePercent,
      volume: Math.round(stock.amount / Math.max(stock.price, 0.01)),
      amount: stock.amount,
      turnoverRate: 1.2,
    })),
    updatedAt: Date.now(),
    source: 'eastmoney',
  }
}

function buildPreviewBoardInstrument(id: string): Instrument | null {
  const stockMatch = id.match(/^CN:(sh|sz)(\d{6})$/)
  if (stockMatch) {
    for (const seed of PREVIEW_BOARD_SEEDS) {
      const stock = seed.stocks.find((item) => item.code === stockMatch[2])
      if (!stock) continue
      const prefix = stockMatch[1]
      return {
        id,
        code: stock.code,
        name: stock.name,
        market: 'CN',
        tencentSymbol: `${prefix}${stock.code}`,
        eastmoneySecId: `${prefix === 'sh' ? 1 : 0}.${stock.code}`,
        yahooSymbol: `${stock.code}${prefix === 'sh' ? '.SS' : '.SZ'}`,
        currency: 'CNY',
      }
    }
  }
  const boardMatch = id.match(/^BK:(\d+)$/)
  if (boardMatch) {
    const seed = PREVIEW_BOARD_SEEDS.find((item) => item.board.code === `BK${boardMatch[1]}`)
    if (!seed) return null
    return {
      id,
      code: seed.board.code,
      name: seed.board.name,
      market: 'CN',
      eastmoneySecId: `90.${seed.board.code}`,
      yahooSymbol: seed.board.code,
      currency: 'CNY',
    }
  }
  return null
}

const INTERVAL_MS: Record<KlineInterval, number> = {
  '5m': 5 * 60_000,
  '15m': 15 * 60_000,
  '60m': 60 * 60_000,
  '1d': 86_400_000,
  '1wk': 7 * 86_400_000,
  '1mo': 30 * 86_400_000,
}

const INTERVAL_VOLATILITY: Record<KlineInterval, number> = {
  '5m': 0.0035,
  '15m': 0.0055,
  '60m': 0.009,
  '1d': 0.018,
  '1wk': 0.036,
  '1mo': 0.065,
}

/** 确定性伪随机数生成器，保证同一标的+周期 K 线自然逼真且不乱跳 */
function createPrng(seedStr: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return () => {
    h += 0x6d2b79f5
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * 反向生成严格锚定现价与昨收、带自然跳空和影线的演示 K 线（仅浏览器离线预览使用）
 */
function buildMockBars(
  inst: Instrument,
  quote: Quote | undefined,
  interval: KlineInterval
): KlineBar[] {
  const targetClose = quote?.price || 100
  const targetPrevClose = quote?.prevClose || targetClose * 0.995
  const count = 120
  const stepMs = INTERVAL_MS[interval]
  const vol = INTERVAL_VOLATILITY[interval]
  const rand = createPrng(`${inst.id}::${interval}`)

  // 生成时间戳（日K跳过周末）
  const timestamps: number[] = []
  let cursor = Math.floor(Date.now() / stepMs) * stepMs
  while (timestamps.length < count) {
    if (interval === '1d') {
      const day = new Date(cursor).getUTCDay()
      if (day === 0 || day === 6) {
        cursor -= stepMs
        continue
      }
    }
    timestamps.unshift(cursor)
    cursor -= stepMs
  }

  // 从最后两根收盘价反向随机游走，保证最后一根严格收在 targetClose
  const closes: number[] = new Array(count)
  closes[count - 1] = targetClose
  closes[count - 2] = targetPrevClose
  for (let i = count - 3; i >= 0; i--) {
    const shock = (rand() - 0.495) * 2 * vol
    closes[i] = Math.max(0.1, closes[i + 1] / (1 + shock))
  }

  const bars: KlineBar[] = []
  for (let i = 0; i < count; i++) {
    const prevC = i === 0 ? closes[0] * (1 + (rand() - 0.5) * vol * 0.5) : closes[i - 1]
    const close = closes[i]
    const isLast = i === count - 1
    const gap = isLast ? 0 : (rand() - 0.5) * vol * 0.35
    const open = isLast && quote?.open ? quote.open : Math.max(0.1, prevC * (1 + gap))

    const bodyHigh = Math.max(open, close)
    const bodyLow = Math.min(open, close)
    const upperWick = rand() * vol * 0.65 * close
    const lowerWick = rand() * vol * 0.65 * close

    const high = isLast && quote?.high ? Math.max(quote.high, bodyHigh) : bodyHigh + upperWick
    const low = isLast && quote?.low ? Math.min(quote.low, bodyLow) : Math.max(0.05, bodyLow - lowerWick)

    const bodyRatio = Math.abs(close - open) / Math.max(close * vol, 0.0001)
    const volume = Math.round((400_000 + rand() * 800_000) * (0.7 + bodyRatio * 0.6))

    bars.push({
      timestamp: timestamps[i],
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume,
    })
  }

  return interval === '5m' || interval === '15m' || interval === '60m'
    ? filterLatestTradingDay(bars, resolveMarketTimeZone(inst))
    : bars
}

export async function callWorker<T>(method: string, input?: Record<string, unknown>): Promise<T> {
  if (window.orca?.plugin?.request) {
    const answer = await window.orca.plugin.request(method, input || {}, { timeoutMs: 15000 })
    if (
      answer !== null &&
      typeof answer === 'object' &&
      'output' in answer
    ) {
      return (answer as { output: T }).output
    }
    return answer as T
  }

  // 独立浏览器预览模式
  if (Object.keys(previewState.quotes).length === 0) {
    previewState.quotes = buildMockQuotes()
  }

  switch (method) {
    case 'finpulse.getSnapshot':
    case 'finpulse.refreshNow':
      previewState.lastUpdatedAt = Date.now()
      return structuredClone(previewState) as T

    case 'finpulse.getKline': {
      const id = String(input?.id || previewState.watchlist.selectedId)
      const interval = (String(input?.interval || '1d') as KlineInterval)
      const boardInstrument = buildPreviewBoardInstrument(id)
      if (boardInstrument) {
        const bars = buildMockBars(boardInstrument, undefined, interval)
        const payload: KlinePayload = {
          instrument: boardInstrument,
          interval,
          bars,
          summary: summarizeIndicators(bars),
          source: 'yahoo',
        }
        return payload as T
      }
      const inst: Instrument =
        previewState.watchlist.items.find((i) => i.id === id) ||
        GLOBAL_INSTRUMENTS.find((i) => i.id === id) ||
        previewState.watchlist.items[0]
      const bars = buildMockBars(inst, previewState.quotes[inst.id], interval)
      const payload: KlinePayload = {
        instrument: inst,
        interval,
        bars,
        summary: summarizeIndicators(bars),
        source: 'yahoo',
      }
      return payload as T
    }

    case 'finpulse.getAShareBoards':
      return buildPreviewBoardsPayload() as T

    case 'finpulse.getAShareBoard':
      return buildPreviewBoardPayload(String(input?.code || 'BK1201')) as T

    case 'finpulse.getBoardKline': {
      const code = String(input?.code || 'BK1201')
      const interval = String(input?.interval || '1d') as KlineInterval
      const boardPayload = buildPreviewBoardPayload(code)
      const inst: Instrument = {
        id: `BK:${code.replace(/^BK/i, '')}`,
        code,
        name: boardPayload.board.name,
        market: 'CN',
        eastmoneySecId: `90.${code}`,
        yahooSymbol: code,
        currency: 'CNY',
      }
      const bars = buildMockBars(inst, undefined, interval)
      previewState.quotes[inst.id] = {
        id: inst.id,
        code: inst.code,
        name: inst.name,
        market: 'CN',
        price: boardPayload.board.price,
        prevClose: boardPayload.board.price / (1 + boardPayload.board.changePercent / 100),
        change:
          boardPayload.board.price -
          boardPayload.board.price / (1 + boardPayload.board.changePercent / 100),
        changePercent: boardPayload.board.changePercent,
        open: boardPayload.board.price,
        high: boardPayload.board.price,
        low: boardPayload.board.price,
        volume: boardPayload.board.volume,
        currency: 'CNY',
        marketState: 'CLOSED',
        updatedAt: Date.now(),
        source: 'fallback',
      }
      const payload: KlinePayload = {
        instrument: inst,
        interval,
        bars,
        summary: summarizeIndicators(bars),
        source: 'yahoo',
      }
      return payload as T
    }

    case 'finpulse.getCompany': {
      const id = String(input?.id || previewState.watchlist.selectedId)
      const inst =
        previewState.watchlist.items.find((i) => i.id === id) ||
        GLOBAL_INSTRUMENTS.find((i) => i.id === id) ||
        previewState.watchlist.items[0]
      const profile: CompanyProfile = {
        id: inst.id,
        code: inst.code,
        name: inst.name,
        market: inst.market,
        currency: inst.currency,
        profile: {
          legalName: inst.name,
          description: `${inst.name} · 本地预览数据`,
          industry: null,
          sector: null,
          region: null,
          address: null,
          phone: null,
          website: null,
          employees: null,
          listingDate: null,
        },
        fundamentals: null,
        underlying: null,
        news: [],
        updatedAt: Date.now(),
        sources: { profile: null, fundamentals: null, news: [] },
      }
      return profile as T
    }

    case 'finpulse.addSymbol': {
      const parsed = parseUserSymbol(
        String(input?.symbol || ''),
        typeof input?.name === 'string' ? input.name : undefined
      )
      if (!parsed) throw new Error('无法识别的代码格式')
      if (!previewState.watchlist.items.some((i) => i.id === parsed.id)) {
        previewState.watchlist.items.unshift(parsed)
        previewState.watchlist.selectedId = parsed.id
        previewState.quotes = buildMockQuotes()
      }
      previewState.watchlist.selectedId = parsed.id
      return structuredClone(previewState) as T
    }

    case 'finpulse.searchSymbols': {
      return {
        suggestions: dedupeSuggestions(await searchInstruments(String(input?.query || ''))),
      } as T
    }

    case 'finpulse.addSuggestion': {
      const suggestion = input?.suggestion as InstrumentSuggestion
      if (!suggestion) throw new Error('缺少搜索候选')
      const parsed = suggestionToInstrument(suggestion)
      if (!previewState.watchlist.items.some((i) => i.id === parsed.id)) {
        previewState.watchlist.items = [parsed, ...previewState.watchlist.items]
      }
      previewState.watchlist.selectedId = parsed.id
      previewState.quotes = buildMockQuotes()
      return structuredClone(previewState) as T
    }

    case 'finpulse.removeSymbol': {
      const id = String(input?.id || '')
      previewState.watchlist.items = previewState.watchlist.items.filter((i) => i.id !== id)
      previewState.watchlist.pinnedIds = previewState.watchlist.pinnedIds.filter((p) => p !== id)
      return structuredClone(previewState) as T
    }

    case 'finpulse.togglePin': {
      const id = String(input?.id || '')
      if (previewState.watchlist.pinnedIds.includes(id)) {
        previewState.watchlist.pinnedIds = previewState.watchlist.pinnedIds.filter((p) => p !== id)
      } else {
        previewState.watchlist.pinnedIds.unshift(id)
      }
      return structuredClone(previewState) as T
    }

    case 'finpulse.selectSymbol': {
      const id = String(input?.id || previewState.watchlist.selectedId)
      if (id.startsWith('CN:')) {
        const instrument = buildPreviewBoardInstrument(id)
        if (instrument) {
          if (!previewState.watchlist.items.some((item) => item.id === id)) {
            previewState.watchlist.items = [instrument, ...previewState.watchlist.items]
          }
          const seededQuote = buildMockQuotes()[id]
          if (seededQuote) previewState.quotes[id] = seededQuote
        }
      }
      previewState.watchlist.selectedId = id
      return structuredClone(previewState) as T
    }

    case 'finpulse.updateSettings': {
      previewState.settings = {
        ...previewState.settings,
        ...(input as Partial<PluginSettings>),
      }
      return structuredClone(previewState) as T
    }

    default:
      throw new Error(`Unsupported method: ${method}`)
  }
}

export function onWorkerQuotes(cb: (snapshot: SnapshotPayload) => void): void {
  window.orca?.plugin?.on?.('finpulse.quotesUpdated', (payload) => {
    if (payload) cb(payload as SnapshotPayload)
  })
}

export function onThemeChange(cb: () => void): void {
  window.orca?.on?.('theme', () => cb())
}
