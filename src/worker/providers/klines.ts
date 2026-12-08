import type { Instrument, KlineBar, KlineInterval } from '../../shared/types.ts'
import {
  filterLatestTradingDay,
  resolveMarketTimeZone,
} from '../../shared/session.ts'

const FETCH_TIMEOUT_MS = 10000
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'

interface CacheEntry {
  expiresAt: number
  bars: KlineBar[]
  source: 'eastmoney' | 'yahoo' | 'tencent'
}

const klineCache = new Map<string, CacheEntry>()
const INTRADAY_INTERVALS = new Set<KlineInterval>(['5m', '15m', '60m'])

/** 把非标准板块代码映射到东方财富 secid，便于直接分析行业指数/板块走势。 */
export function resolveEastmoneyKlineSecId(inst: Instrument): string | undefined {
  if (inst.eastmoneySecId) return inst.eastmoneySecId
  const boardCode = inst.id.match(/^BK:(\d+)$/)?.[1] ?? inst.code.match(/^BK\d+$/i)?.[0]
  return boardCode ? `90.${boardCode}` : undefined
}

function getCacheTtlMs(interval: KlineInterval): number {
  if (interval === '5m') return 15_000
  if (interval === '15m') return 30_000
  if (interval === '60m') return 60_000
  return 180_000
}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT },
    })
  } finally {
    clearTimeout(timer)
  }
}

const EASTMONEY_KLT: Record<KlineInterval, number> = {
  '5m': 5,
  '15m': 15,
  '60m': 60,
  '1d': 101,
  '1wk': 102,
  '1mo': 103,
}

const YAHOO_RANGE: Record<KlineInterval, string> = {
  '5m': '5d',
  '15m': '1mo',
  '60m': '3mo',
  '1d': '1y',
  '1wk': '5y',
  '1mo': '10y',
}

/** 东方财富 A 股历史 K 线（前复权，精准支持分钟/日/周/月） */
async function fetchEastmoneyKline(
  inst: Instrument,
  interval: KlineInterval
): Promise<KlineBar[]> {
  const secId = resolveEastmoneyKlineSecId(inst)
  if (!secId) return []
  const klt = EASTMONEY_KLT[interval]
  const url =
    `https://push2his.eastmoney.com/api/qt/stock/kline/get` +
    `?secid=${encodeURIComponent(secId)}` +
    `&fields1=f1,f2,f3,f4,f5,f6` +
    `&fields2=f51,f52,f53,f54,f55,f56,f57,f58` +
    `&klt=${klt}&fqt=1&end=20500101&lmt=260`

  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error(`Eastmoney kline HTTP ${res.status}`)

  const json = (await res.json()) as {
    data?: { klines?: string[] }
  }
  const lines = json?.data?.klines
  if (!Array.isArray(lines) || lines.length === 0) return []

  const bars: KlineBar[] = []
  for (const row of lines) {
    const parts = row.split(',')
    if (parts.length < 6) continue
    const dateStr = parts[0]
    const iso = dateStr.includes(' ')
      ? `${dateStr.replace(' ', 'T')}:00+08:00`
      : `${dateStr}T00:00:00+08:00`
    const timestamp = Date.parse(iso)
    const open = Number.parseFloat(parts[1])
    const close = Number.parseFloat(parts[2])
    const high = Number.parseFloat(parts[3])
    const low = Number.parseFloat(parts[4])
    const volume = Number.parseFloat(parts[5])
    if (!Number.isFinite(timestamp) || !Number.isFinite(close)) continue
    bars.push({ timestamp, open, high, low, close, volume: Number.isFinite(volume) ? volume : 0 })
  }
  return bars
}

/** Yahoo Finance 历史 K 线（港股 / 美股 / 全球指数 / 黄金原油通用） */
async function fetchYahooKline(
  inst: Instrument,
  interval: KlineInterval
): Promise<KlineBar[]> {
  const range = YAHOO_RANGE[interval]
  const params = `range=${range}&interval=${interval}`
  let res: Response | null = null
  for (const host of ['query1.finance.yahoo.com', 'query2.finance.yahoo.com']) {
    const candidate = await fetchWithTimeout(
      `https://${host}/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?${params}`
    )
    if (candidate.ok) {
      res = candidate
      break
    }
    if (candidate.status === 401 || candidate.status === 403) break
  }
  if (!res) throw new Error('Yahoo kline unavailable')

  const json = (await res.json()) as {
    chart?: {
      result?: Array<{
        timestamp?: number[]
        indicators?: {
          quote?: Array<{
            open?: Array<number | null>
            high?: Array<number | null>
            low?: Array<number | null>
            close?: Array<number | null>
            volume?: Array<number | null>
          }>
        }
      }>
    }
  }

  const result = json?.chart?.result?.[0]
  const timestamps = result?.timestamp
  const quote = result?.indicators?.quote?.[0]
  if (!timestamps || !quote) return []

  const bars: KlineBar[] = []
  for (let i = 0; i < timestamps.length; i++) {
    const close = quote.close?.[i]
    const open = quote.open?.[i]
    const high = quote.high?.[i]
    const low = quote.low?.[i]
    const volume = quote.volume?.[i] ?? 0
    if (
      typeof close !== 'number' ||
      typeof open !== 'number' ||
      typeof high !== 'number' ||
      typeof low !== 'number'
    ) {
      continue
    }
    bars.push({
      timestamp: timestamps[i] * 1000,
      open: Number(open.toFixed(4)),
      high: Number(high.toFixed(4)),
      low: Number(low.toFixed(4)),
      close: Number(close.toFixed(4)),
      volume: typeof volume === 'number' ? volume : 0,
    })
  }
  return bars
}

/** 腾讯美股日 K，作为 Yahoo 历史数据不可用时的兜底。 */
async function fetchTencentUsKline(inst: Instrument): Promise<KlineBar[]> {
  if (inst.market !== 'US') return []
  const symbol = `us${inst.yahooSymbol.replace(/-/g, '.')}`
  const url = `https://web.ifzq.gtimg.cn/appstock/app/usfqkline/get?param=${encodeURIComponent(
    `${symbol},day,,,260,qfq`
  )}`
  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error(`Tencent US kline HTTP ${res.status}`)

  const json = (await res.json()) as {
    data?: Record<string, { qfqday?: string[][]; day?: string[][] }>
  }
  const entry = Object.values(json.data ?? {})[0]
  const rows = entry?.qfqday ?? entry?.day
  if (!Array.isArray(rows)) return []

  const bars: KlineBar[] = []
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 6) continue
    const timestamp = Date.parse(`${row[0]}T00:00:00-05:00`)
    const open = Number.parseFloat(row[1])
    const close = Number.parseFloat(row[2])
    const high = Number.parseFloat(row[3])
    const low = Number.parseFloat(row[4])
    const volume = Number.parseFloat(row[5])
    if (
      !Number.isFinite(timestamp) ||
      !Number.isFinite(open) ||
      !Number.isFinite(close) ||
      !Number.isFinite(high) ||
      !Number.isFinite(low)
    ) {
      continue
    }
    bars.push({
      timestamp,
      open,
      high,
      low,
      close,
      volume: Number.isFinite(volume) ? volume : 0,
    })
  }
  return bars
}

export async function fetchKlineBars(
  inst: Instrument,
  interval: KlineInterval,
  forceRefresh = false
): Promise<{ bars: KlineBar[]; source: 'eastmoney' | 'yahoo' | 'tencent' }> {
  const cacheKey = `${inst.id}::${interval}`
  const cached = klineCache.get(cacheKey)
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return { bars: cached.bars, source: cached.source }
  }

  let bars: KlineBar[] = []
  let source: 'eastmoney' | 'yahoo' | 'tencent' = 'yahoo'

  if (resolveEastmoneyKlineSecId(inst)) {
    try {
      bars = await fetchEastmoneyKline(inst, interval)
      if (bars.length > 0) source = 'eastmoney'
    } catch {
      // 回退到 Yahoo Finance
    }
  }

  if (bars.length === 0) {
    try {
      bars = await fetchYahooKline(inst, interval)
      source = 'yahoo'
    } catch {
      // Yahoo 不可用时继续尝试其他数据源。
    }
  }

  if (bars.length === 0 && inst.market === 'US' && interval === '1d') {
    bars = await fetchTencentUsKline(inst)
    source = 'tencent'
  }

  if (INTRADAY_INTERVALS.has(interval) && bars.length > 0) {
    bars = filterLatestTradingDay(bars, resolveMarketTimeZone(inst))
  }

  if (bars.length > 0) {
    klineCache.set(cacheKey, {
      bars,
      source,
      expiresAt: Date.now() + getCacheTtlMs(interval),
    })
  }

  return { bars, source }
}
