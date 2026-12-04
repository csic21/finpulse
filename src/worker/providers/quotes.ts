import type { Instrument, Quote } from '../../shared/types.ts'

const FETCH_TIMEOUT_MS = 8000
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'

async function fetchWithTimeout(url: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...(init.headers || {}),
      },
    })
  } finally {
    clearTimeout(timer)
  }
}

function toNumber(raw: string | number | undefined | null, fallback = 0): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback
  if (typeof raw === 'string') {
    const n = Number.parseFloat(raw)
    return Number.isFinite(n) ? n : fallback
  }
  return fallback
}

/** Orca 的 plugin.request 会按严格 JSON schema 校验 worker 返回值；可选字段缺失时必须省略。 */
function optionalPositive(value: number): number | undefined {
  return Number.isFinite(value) && value > 0 ? value : undefined
}

function withOptionalQuoteMetrics(
  quote: Quote,
  parts: string[]
): Quote {
  const trailingPE = optionalPositive(toNumber(parts[39], 0))
  const priceToBook = optionalPositive(toNumber(parts[46], 0))
  if (trailingPE !== undefined) quote.trailingPE = trailingPE
  if (priceToBook !== undefined) quote.priceToBook = priceToBook
  return quote
}

function inferMarketState(instrument: Instrument, rawState?: string): Quote['marketState'] {
  if (rawState) {
    const u = rawState.toUpperCase()
    if (u === 'REGULAR') return 'OPEN'
    if (u === 'PRE' || u === 'PREPRE') return 'PRE'
    if (u === 'POST' || u === 'POSTPOST') return 'POST'
    if (u === 'CLOSED') return 'CLOSED'
  }

  // 按北京时间粗略推算 A 股与港股时段
  const now = new Date()
  const utcDay = now.getUTCDay()
  if (utcDay === 0 || utcDay === 6) return 'CLOSED'

  const bjMinutes = ((now.getUTCHours() + 8) % 24) * 60 + now.getUTCMinutes()
  if (
    instrument.market === 'CN' ||
    instrument.market === 'ETF' ||
    (instrument.market === 'INDEX' && instrument.currency === 'CNY')
  ) {
    const morning = bjMinutes >= 9 * 60 + 30 && bjMinutes <= 11 * 60 + 30
    const afternoon = bjMinutes >= 13 * 60 && bjMinutes <= 15 * 60
    return morning || afternoon ? 'OPEN' : 'CLOSED'
  }
  if (instrument.market === 'HK' || instrument.currency === 'HKD') {
    const morning = bjMinutes >= 9 * 60 + 30 && bjMinutes <= 12 * 60
    const afternoon = bjMinutes >= 13 * 60 && bjMinutes <= 16 * 60
    return morning || afternoon ? 'OPEN' : 'CLOSED'
  }
  if (instrument.market === 'US') return inferUsMarketState()
  return 'OPEN'
}

/**
 * 腾讯财经批量实时快照（免 Key，国内直连快，适合 A 股 / 港股）
 */
async function fetchTencentQuotes(instruments: Instrument[]): Promise<Record<string, Quote>> {
  const valid = instruments.filter((i) => i.tencentSymbol)
  if (valid.length === 0) return {}

  const symbols = valid.map((i) => i.tencentSymbol!).join(',')
  const url = `https://qt.gtimg.cn/q=${encodeURIComponent(symbols)}`
  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error(`Tencent quote HTTP ${res.status}`)

  const buf = await res.arrayBuffer()
  let text: string
  try {
    text = new TextDecoder('gbk').decode(buf)
  } catch {
    text = new TextDecoder('utf-8').decode(buf)
  }

  const byTencent = new Map<string, Instrument>()
  for (const item of valid) {
    byTencent.set(item.tencentSymbol!.toLowerCase(), item)
  }

  const out: Record<string, Quote> = {}
  const lines = text.split(';').map((l) => l.trim()).filter(Boolean)

  for (const line of lines) {
    const match = line.match(/^v_([^=]+)="([^"]*)"$/)
    if (!match) continue
    const key = match[1].toLowerCase()
    const payload = match[2]
    const inst = byTencent.get(key)
    if (!inst || !payload) continue

    const parts = payload.split('~')
    if (parts.length < 35) continue

    const name = parts[1]?.trim() || inst.name
    const price = toNumber(parts[3])
    const prevClose = toNumber(parts[4])
    const open = toNumber(parts[5])
    const volume = toNumber(parts[6])
    const change = toNumber(parts[31], price - prevClose)
    const changePercent = toNumber(
      parts[32],
      prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0
    )
    const high = toNumber(parts[33], price)
    const low = toNumber(parts[34], price)

    if (price <= 0 && prevClose <= 0) continue

    const quote: Quote = {
      id: inst.id,
      code: inst.code,
      name: inst.name.startsWith('SH') || inst.name.startsWith('SZ') || inst.name.startsWith('HK:')
        ? name
        : inst.name,
      market: inst.market,
      price: price > 0 ? price : prevClose,
      prevClose,
      change: Number(change.toFixed(4)),
      changePercent: Number(changePercent.toFixed(2)),
      open: open > 0 ? open : prevClose,
      high: high > 0 ? high : price,
      low: low > 0 ? low : price,
      volume,
      marketCap: toNumber(parts[45], 0) * 100_000_000,
      currency: inst.currency,
      marketState: inferMarketState(inst),
      updatedAt: Date.now(),
      source: 'tencent',
    }
    out[inst.id] = withOptionalQuoteMetrics(quote, parts)
  }

  return out
}

/**
 * Yahoo Finance v8 Chart 接口单标的快照（免 Key，覆盖美股、全球指数、黄金原油）
 */
async function fetchYahooSingleQuote(inst: Instrument): Promise<Quote | null> {
  const params = 'range=1d&interval=5m'
  let res: Response | null = null
  for (const host of ['query1.finance.yahoo.com', 'query2.finance.yahoo.com']) {
    const candidate = await fetchWithTimeout(
      `https://${host}/v8/finance/chart/${encodeURIComponent(inst.yahooSymbol)}?${params}`
    )
    if (candidate.ok) {
      res = candidate
      break
    }
  }
  if (!res) return null

  const json = (await res.json()) as {
    chart?: {
      result?: Array<{
        meta?: {
          regularMarketPrice?: number
          chartPreviousClose?: number
          previousClose?: number
          regularMarketDayHigh?: number
          regularMarketDayLow?: number
          regularMarketOpen?: number
          regularMarketVolume?: number
          currency?: string
          marketState?: string
          shortName?: string
          symbol?: string
        }
      }>
    }
  }

  const meta = json?.chart?.result?.[0]?.meta
  if (!meta) return null

  const price = toNumber(meta.regularMarketPrice)
  const prevClose = toNumber(meta.previousClose ?? meta.chartPreviousClose, price)
  if (price <= 0 && prevClose <= 0) return null

  const effectivePrice = price > 0 ? price : prevClose
  const change = effectivePrice - prevClose
  const changePercent = prevClose > 0 ? (change / prevClose) * 100 : 0

  return {
    id: inst.id,
    code: inst.code,
    name: inst.name,
    market: inst.market,
    price: Number(effectivePrice.toFixed(4)),
    prevClose: Number(prevClose.toFixed(4)),
    change: Number(change.toFixed(4)),
    changePercent: Number(changePercent.toFixed(2)),
    open: toNumber(meta.regularMarketOpen, effectivePrice),
    high: toNumber(meta.regularMarketDayHigh, effectivePrice),
    low: toNumber(meta.regularMarketDayLow, effectivePrice),
    volume: toNumber(meta.regularMarketVolume, 0),
    currency: meta.currency || inst.currency,
    marketState: inferMarketState(inst, meta.marketState),
    updatedAt: Date.now(),
    source: 'yahoo',
  }
}

/** 腾讯美股快照，作为 Yahoo 限流/符号不可用时的备用源。 */
async function fetchTencentUsQuotes(instruments: Instrument[]): Promise<Record<string, Quote>> {
  const valid = instruments.filter((i) => i.market === 'US')
  if (valid.length === 0) return {}

  const symbolToInstrument = new Map<string, Instrument>()
  const symbols: string[] = []
  for (const inst of valid) {
    const symbol = `us${inst.yahooSymbol.replace(/-/g, '.')}`
    symbols.push(symbol)
    symbolToInstrument.set(symbol.toLowerCase(), inst)
  }

  const url = `https://qt.gtimg.cn/q=${symbols.join(',')}`
  const res = await fetchWithTimeout(url)
  if (!res.ok) throw new Error(`Tencent US quote HTTP ${res.status}`)

  const buf = await res.arrayBuffer()
  let text: string
  try {
    text = new TextDecoder('gbk').decode(buf)
  } catch {
    text = new TextDecoder('utf-8').decode(buf)
  }

  const out: Record<string, Quote> = {}
  for (const line of text.split(';').map((l) => l.trim()).filter(Boolean)) {
    const match = line.match(/^v_([^=]+)="([^"]*)"$/)
    if (!match) continue
    const inst = symbolToInstrument.get(match[1].toLowerCase())
    if (!inst || !match[2]) continue

    const parts = match[2].split('~')
    if (parts.length < 35) continue
    const price = toNumber(parts[3])
    const prevClose = toNumber(parts[4])
    const open = toNumber(parts[5])
    const change = toNumber(parts[31], price - prevClose)
    const changePercent = toNumber(
      parts[32],
      prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0
    )
    if (price <= 0 && prevClose <= 0) continue

    const effectivePrice = price > 0 ? price : prevClose
    const quote: Quote = {
      id: inst.id,
      code: inst.code,
      name: inst.name,
      market: inst.market,
      price: Number(effectivePrice.toFixed(4)),
      prevClose: Number(prevClose.toFixed(4)),
      change: Number(change.toFixed(4)),
      changePercent: Number(changePercent.toFixed(2)),
      open: Number((open > 0 ? open : effectivePrice).toFixed(4)),
      high: Number(toNumber(parts[33], effectivePrice).toFixed(4)),
      low: Number(toNumber(parts[34], effectivePrice).toFixed(4)),
      volume: toNumber(parts[6]),
      marketCap: toNumber(parts[45], 0) * 100_000_000,
      currency: parts[35] || inst.currency,
      marketState: inferUsMarketState(parts[30]),
      updatedAt: Date.now(),
      source: 'tencent',
    }
    out[inst.id] = withOptionalQuoteMetrics(quote, parts)
  }
  return out
}

/** 美股报价时间使用纽约当地时间；没有有效时间时按美东常规交易时段推断。 */
function inferUsMarketState(rawTime?: string): Quote['marketState'] {
  const timeMatch = rawTime?.match(/(\d{1,2}):(\d{2})/)
  if (timeMatch) {
    const minutes = Number(timeMatch[1]) * 60 + Number(timeMatch[2])
    if (minutes >= 4 * 60 && minutes < 9 * 60 + 30) return 'PRE'
    if (minutes >= 9 * 60 + 30 && minutes <= 16 * 60) return 'OPEN'
    if (minutes > 16 * 60 && minutes <= 20 * 60) return 'POST'
    return 'CLOSED'
  }
  const now = new Date()
  const nyParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now)
  const weekday = nyParts.find((part) => part.type === 'weekday')?.value
  if (weekday === 'Sat' || weekday === 'Sun') return 'CLOSED'
  const hour = Number(nyParts.find((part) => part.type === 'hour')?.value ?? 0)
  const minute = Number(nyParts.find((part) => part.type === 'minute')?.value ?? 0)
  const minutes = hour * 60 + minute
  if (minutes >= 4 * 60 && minutes < 9 * 60 + 30) return 'PRE'
  if (minutes >= 9 * 60 + 30 && minutes <= 16 * 60) return 'OPEN'
  if (minutes > 16 * 60 && minutes <= 20 * 60) return 'POST'
  return 'CLOSED'
}

/** 带并发控制的批量抓取 */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let nextIdx = 0

  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIdx < items.length) {
      const idx = nextIdx++
      results[idx] = await worker(items[idx])
    }
  })

  await Promise.all(runners)
  return results
}

/**
 * 统一多市场实时行情拉取入口：
 * - A 股 / 港股优先走腾讯财经批量接口
 * - 美股 / 全球指数 / 黄金原油（以及腾讯未命中的标的）走 Yahoo Finance
 */
export async function fetchAllQuotes(instruments: Instrument[]): Promise<Record<string, Quote>> {
  const dedup = new Map<string, Instrument>()
  for (const inst of instruments) {
    dedup.set(inst.id, inst)
  }
  const uniqueList = Array.from(dedup.values())

  const quotes: Record<string, Quote> = {}
  const tencentTargets = uniqueList.filter((i) => i.tencentSymbol)
  const yahooTargets: Instrument[] = uniqueList.filter((i) => !i.tencentSymbol)

  if (tencentTargets.length > 0) {
    try {
      const tQuotes = await fetchTencentQuotes(tencentTargets)
      Object.assign(quotes, tQuotes)
      for (const inst of tencentTargets) {
        if (!quotes[inst.id]) yahooTargets.push(inst)
      }
    } catch {
      yahooTargets.push(...tencentTargets)
    }
  }

  if (yahooTargets.length > 0) {
    const yahooResults = await mapWithConcurrency(yahooTargets, 6, async (inst) => {
      try {
        return await fetchYahooSingleQuote(inst)
      } catch {
        return null
      }
    })
    for (const q of yahooResults) {
      if (q) quotes[q.id] = q
    }

    const missingUs = yahooTargets.filter((inst) => inst.market === 'US' && !quotes[inst.id])
    if (missingUs.length > 0) {
      try {
        Object.assign(quotes, await fetchTencentUsQuotes(missingUs))
      } catch {
        // Yahoo 与腾讯都不可用时保持上一轮快照，等待下次轮询。
      }
    }
  }

  return quotes
}
