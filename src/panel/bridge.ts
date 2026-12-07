import { DEFAULT_WATCHLIST, GLOBAL_INSTRUMENTS, parseUserSymbol } from '../shared/catalog.ts'
import { summarizeIndicators } from '../shared/indicators.ts'
import { dedupeSuggestions, searchInstruments, suggestionToInstrument } from '../shared/search.ts'
import { filterLatestTradingDay, resolveMarketTimeZone } from '../shared/session.ts'
import { parseBoardDocument, serializeBoardDocument } from '../shared/board.ts'
import type {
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
        news: [],
        updatedAt: Date.now(),
        sources: { profile: null, fundamentals: null, news: [] },
      }
      return profile as T
    }

    case 'finpulse.addSymbol': {
      const parsed = parseUserSymbol(String(input?.symbol || ''))
      if (!parsed) throw new Error('无法识别的代码格式')
      if (!previewState.watchlist.items.some((i) => i.id === parsed.id)) {
        previewState.watchlist.items.unshift(parsed)
        previewState.watchlist.selectedId = parsed.id
        previewState.quotes = buildMockQuotes()
      }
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
      previewState.watchlist.selectedId = String(input?.id || previewState.watchlist.selectedId)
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
