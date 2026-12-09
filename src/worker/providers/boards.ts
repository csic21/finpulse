import type {
  AShareBoard,
  AShareBoardPayload,
  AShareBoardStock,
  AShareBoardsPayload,
} from '../../shared/types.ts'

const FETCH_TIMEOUT_MS = 4000
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
const EASTMONEY_LIST_URL = 'https://push2.eastmoney.com/api/qt/clist/get'
const BOARD_FIELDS = 'f2,f3,f5,f6,f8,f12,f14,f62'
const STOCK_FIELDS = 'f2,f3,f5,f6,f8,f12,f13,f14'
const INDUSTRY_FS = 'm:90+t:2'
const BOARD_CACHE_TTL_MS = 30_000
const STOCK_CACHE_TTL_MS = 45_000
const BOARD_STALE_TTL_MS = 15 * 60_000

interface CacheEntry<T> {
  expiresAt: number
  value: T
}

interface EastmoneyRow {
  f2?: number
  f3?: number
  f5?: number
  f6?: number
  f8?: number
  f12?: string
  f13?: number
  f14?: string
  f62?: number
}

interface EastmoneyListResponse {
  rc?: number
  data?: {
    total?: number
    diff?: EastmoneyRow[]
  }
}

let boardCache: CacheEntry<AShareBoardsPayload> | null = null
let boardRefreshInFlight: Promise<AShareBoardsPayload> | null = null
let persistBoards: ((payload: AShareBoardsPayload) => void) | null = null
const boardStockCache = new Map<string, CacheEntry<AShareBoardPayload>>()
const boardStockRefreshInFlight = new Map<string, Promise<AShareBoardPayload>>()

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      redirect: 'follow',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json,text/plain,*/*',
        Referer: 'https://quote.eastmoney.com/',
      },
    })
  } finally {
    clearTimeout(timer)
  }
}

function eastmoneyHosts(): string[] {
  return [
    'https://push2.eastmoney.com',
    'https://17.push2.eastmoney.com',
    'https://82.push2.eastmoney.com',
    'https://push2delay.eastmoney.com',
  ]
}

async function fetchWithRetry(url: string): Promise<Response> {
  let lastError: unknown = null
  for (const host of eastmoneyHosts()) {
    const candidate = url.replace('https://push2.eastmoney.com', host)
    try {
      const res = await fetchWithTimeout(candidate)
      if (res.ok) return res
      lastError = new Error(`Eastmoney board HTTP ${res.status}`)
    } catch (err) {
      lastError = err
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Eastmoney board unavailable')
}

function finiteNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function isValidRow(row: EastmoneyRow): row is EastmoneyRow & {
  f12: string
  f14: string
} {
  return typeof row.f12 === 'string' && row.f12.length > 0 && typeof row.f14 === 'string'
}

function parseBoard(row: EastmoneyRow): AShareBoard | null {
  if (!isValidRow(row) || !row.f12.startsWith('BK')) return null
  const price = finiteNumber(row.f2)
  if (price <= 0) return null
  return {
    code: row.f12,
    name: row.f14,
    price,
    changePercent: finiteNumber(row.f3),
    volume: finiteNumber(row.f5),
    amount: finiteNumber(row.f6),
    turnoverRate: finiteNumber(row.f8),
    netInflow: finiteNumber(row.f62),
  }
}

function parseStock(row: EastmoneyRow): AShareBoardStock | null {
  if (!isValidRow(row) || row.f12.startsWith('BK')) return null
  const price = finiteNumber(row.f2)
  if (price <= 0) return null
  const market = finiteNumber(row.f13)
  return {
    code: row.f12,
    name: row.f14,
    secId: `${market === 1 ? 1 : 0}.${row.f12}`,
    price,
    changePercent: finiteNumber(row.f3),
    volume: finiteNumber(row.f5),
    amount: finiteNumber(row.f6),
    turnoverRate: finiteNumber(row.f8),
  }
}

async function fetchEastmoneyRows(
  query: string,
  count: number
): Promise<EastmoneyRow[]> {
  const params = new URLSearchParams({
    pn: '1',
    pz: String(count),
    po: '1',
    np: '1',
    fltt: '2',
    invt: '2',
    fid: 'f6',
    fs: query,
    fields: query === INDUSTRY_FS ? BOARD_FIELDS : STOCK_FIELDS,
    ut: 'bd1d9ddb04089700cf9c27f6f7426281',
  })
  const res = await fetchWithRetry(`${EASTMONEY_LIST_URL}?${params}`)
  if (!res.ok) throw new Error(`Eastmoney board HTTP ${res.status}`)
  const json = (await res.json()) as EastmoneyListResponse
  return Array.isArray(json.data?.diff) ? json.data.diff : []
}

const INDEX_TOTAL_SECIDS = ['1.000001', '0.399001', '0.899050'] as const

/**
 * 全市场当日累计成交额/成交量：上证指数+深证成指+北证50 的指数成交额（f48）/成交量（f47）之和。
 * 行业板块共 496 个且含一、二、三级嵌套（如 电子⊃半导体⊃数字芯片设计），板块求和会重复计算，
 * 实测会高估到约 2.3 倍，故合计必须走指数口径。任一指数失败则整体放弃，避免半截合计误导。
 */
async function fetchIndexTotals(): Promise<{ totalAmount: number; totalVolume: number } | null> {
  try {
    const results = await Promise.all(
      INDEX_TOTAL_SECIDS.map(async (secid) => {
        const url = `https://push2.eastmoney.com/api/qt/stock/get?secid=${secid}&fields=f47,f48&ut=bd1d9ddb04089700cf9c27f6f7426281`
        const res = await fetchWithRetry(url)
        const json = (await res.json()) as { data?: { f47?: number; f48?: number } }
        const amount = finiteNumber(json.data?.f48)
        const volume = finiteNumber(json.data?.f47)
        return amount > 0 && volume > 0 ? { amount, volume } : null
      })
    )
    if (results.some((item) => !item)) return null
    return {
      totalAmount: results.reduce((sum, item) => sum + (item?.amount ?? 0), 0),
      totalVolume: results.reduce((sum, item) => sum + (item?.volume ?? 0), 0),
    }
  } catch {
    return null
  }
}

async function loadBoards(): Promise<AShareBoardsPayload> {
  // 注意：clist 单页上限 100 行（pz 写更大也只返回 100），且按成交额倒序，正好覆盖排行前 100；
  // 全市场合计另走指数口径，不再依赖分页取全量板块求和。
  const [rows, totals] = await Promise.all([
    fetchEastmoneyRows(INDUSTRY_FS, 100),
    fetchIndexTotals(),
  ])
  const boards = rows
    .map(parseBoard)
    .filter((board): board is AShareBoard => Boolean(board))
  if (boards.length === 0) throw new Error('No A-share industry boards returned')
  const payload: AShareBoardsPayload = {
    boards,
    updatedAt: Date.now(),
    source: 'eastmoney' as const,
    ...(totals
      ? { totalAmount: totals.totalAmount, totalVolume: totals.totalVolume }
      : {}),
  }
  persistBoards?.(payload)
  return payload
}

/** A 股行业板块行情：电子、半导体、计算机等。多主机重试 + 短 TTL + 最近一次成功数据兜底。 */
export async function fetchAShareBoards(
  forceRefresh = false,
  fallback?: AShareBoardsPayload
): Promise<AShareBoardsPayload> {
  if (!forceRefresh && boardCache && boardCache.expiresAt > Date.now()) {
    return boardCache.value
  }
  if (boardRefreshInFlight) return await boardRefreshInFlight
  if (!forceRefresh && boardCache && boardCache.value.boards.length > 0) {
    const lastUpdated = boardCache.value.updatedAt
    if (Date.now() - lastUpdated < BOARD_STALE_TTL_MS) {
      boardRefreshInFlight = loadBoards()
        .then((payload) => {
          boardCache = {
            expiresAt: Date.now() + BOARD_CACHE_TTL_MS,
            value: payload,
          }
          return payload
        })
        .catch(() => boardCache!.value)
        .finally(() => {
          boardRefreshInFlight = null
        })
      return boardCache.value
    }
  }
  if (fallback) boardCache = { expiresAt: Date.now() + BOARD_CACHE_TTL_MS, value: fallback }

  boardRefreshInFlight = loadBoards()
    .then((payload) => {
      boardCache = {
        expiresAt: Date.now() + BOARD_CACHE_TTL_MS,
        value: payload,
      }
      return payload
    })
    .catch((err) => {
      if (boardCache?.value) return boardCache.value
      throw err
    })
    .finally(() => {
      boardRefreshInFlight = null
    })
  return await boardRefreshInFlight
}

export function setAShareBoardsPersistence(
  persistence: ((payload: AShareBoardsPayload) => void) | null
): void {
  persistBoards = persistence
}

async function loadBoardStocks(
  code: string,
  knownBoard?: AShareBoard
): Promise<AShareBoardPayload> {
      const rows = await fetchEastmoneyRows(`b:${code}`, 500)
  const stocks = rows
    .map(parseStock)
    .filter((stock): stock is AShareBoardStock => Boolean(stock))
  if (stocks.length === 0) throw new Error(`No constituents returned for ${code}`)
  const cachedBoard = boardCache?.value.boards.find((board) => board.code === code)
  const boardSummary = knownBoard || cachedBoard
  return {
    board: {
      code,
      name: boardSummary?.name || code,
      price: boardSummary?.price ?? 0,
      changePercent: boardSummary?.changePercent ?? 0,
      volume: boardSummary?.volume ?? stocks.reduce((sum, stock) => sum + stock.volume, 0),
      amount: boardSummary?.amount ?? stocks.reduce((sum, stock) => sum + stock.amount, 0),
      turnoverRate:
        boardSummary?.turnoverRate ??
        stocks.reduce((sum, stock) => sum + stock.turnoverRate, 0),
      netInflow: boardSummary?.netInflow ?? 0,
    },
    stocks,
    updatedAt: Date.now(),
    source: 'eastmoney',
  }
}

export async function fetchAShareBoardStocks(
  code: string,
  forceRefresh = false,
  knownBoard?: AShareBoard
): Promise<AShareBoardPayload> {
  if (!/^BK\d+$/i.test(code)) throw new Error(`Invalid board code: ${code}`)
  const cached = boardStockCache.get(code)
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return cached.value
  }
  const inFlight = boardStockRefreshInFlight.get(code)
  if (inFlight) return await inFlight

  const refresh = loadBoardStocks(code, knownBoard)
    .then((payload) => {
      boardStockCache.set(code, {
        expiresAt: Date.now() + STOCK_CACHE_TTL_MS,
        value: payload,
      })
      return payload
    })
    .finally(() => {
      boardStockRefreshInFlight.delete(code)
    })
  boardStockRefreshInFlight.set(code, refresh)
  return await refresh
}

