import { resolveEtfTrackingIndex } from '../../shared/catalog.ts'
import type { Instrument, MarketType } from '../../shared/types.ts'

const FETCH_TIMEOUT_MS = 8000
const MAX_NEWS = 6
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
const cache = new Map<string, { expiresAt: number; value: CompanyProfile }>()

type JsonObject = Record<string, unknown>
type ProfileSource = 'eastmoney' | 'nasdaq' | 'tencent'

export interface CompanyProfileDetails {
  /** 公司法定名称；港股没有公开简介时为 null。 */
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

export interface CompanyFundamentals {
  reportDate: string | null
  reportLabel: string | null
  currency: string
  /** EPS 为报告期值（A 股累计口径）；港股/美股可为 null。 */
  eps: number | null
  epsTtm: number | null
  bookValuePerShare: number | null
  /** 百分比统一用百分点，例如 15.25 表示 15.25%。 */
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
}

export interface CompanyNewsItem {
  title: string
  summary: string | null
  source: string
  url: string
  /** 毫秒时间戳；源站未提供可解析日期时为 null。 */
  publishedAt: number | null
}

export interface CompanyProfileSources {
  profile: ProfileSource | null
  fundamentals: ProfileSource | null
  news: ProfileSource[]
}

/**
 * 本地公司资料结果。金额字段统一为源站报告货币的基础单位（元/美元/港元）。
 * 财务字段不可得时为 null，新闻按时间倒序且最多 6 条。
 */
export interface EtfUnderlying {
  name: string
  code: string
  tencentSymbol?: string
  peTtm: number | null
  price: number | null
}

export interface CompanyProfile {
  id: string
  code: string
  name: string
  market: MarketType
  currency: string
  profile: CompanyProfileDetails
  fundamentals: CompanyFundamentals | null
  /** ETF 跟踪标的指数估值；非 ETF 或未映射宽基时为 null。与 shared/types.ts 保持一致。 */
  underlying: EtfUnderlying | null
  news: CompanyNewsItem[]
  updatedAt: number
  sources: CompanyProfileSources
}

interface CompanyProfileRawData {
  eastmoneyProfile?: unknown
  eastmoneyFundamentals?: unknown
  nasdaqProfile?: unknown
  nasdaqFundamentals?: unknown
  nasdaqSummary?: unknown
  eastmoneyNews?: unknown
  nasdaqNews?: unknown
  quoteValuation?: {
    marketCap: number | null
    peTtm: number | null
    pbTtm: number | null
    totalShares?: number | null
  }
  quotePrice?: number | null
  /** ETF 标的指数的腾讯行情估值（PE 取 [39]，与指数行情同一口径）。 */
  etfUnderlying?: EtfUnderlying | null
  fetchedAt?: number
}

function asObject(value: unknown): JsonObject | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : null
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function readString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text ? text : null
}

function readNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null

  let text = value.trim()
  if (!text || /^(?:--?|n\/?a|none|null|undefined)$/i.test(text)) {
    return null
  }

  let sign = 1
  if (/^\(.*\)$/.test(text)) {
    sign = -1
    text = text.slice(1, -1)
  } else if (text.endsWith(')') && text.includes('(')) {
    const lastOpen = text.lastIndexOf('(')
    if (lastOpen > 0) {
      sign = -1
      text = `${text.slice(0, lastOpen)}${text.slice(lastOpen + 1, -1)}`
    }
  }

  let multiplier = 1
  if (text.endsWith('万亿')) multiplier = 1_000_000_000_000
  else if (text.endsWith('亿元') || text.endsWith('亿')) multiplier = 100_000_000
  else if (text.endsWith('万元') || text.endsWith('万')) multiplier = 10_000

  const cleaned = text.replace(/[^0-9,.-]/g, '').replace(/,/g, '')
  if (!cleaned || cleaned === '.' || cleaned === '-' || cleaned === '+') return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? sign * parsed * multiplier : null
}

/** Eastmoney 资本字段以万元返回，其余财务比例字段已是百分比。 */
function readWanAmount(value: unknown): number | null {
  const amount = readNumber(value)
  return amount === null ? null : amount * 10_000
}

/** Nasdaq 报表金额以千元/千美元展示，换算为基础货币单位。 */
function readThousandAmount(value: unknown): number | null {
  const amount = readNumber(value)
  return amount === null ? null : amount * 1_000
}

function readModuleValue(payload: JsonObject | null, key: string): string | null {
  const module = asObject(payload?.[key])
  return readString(module?.value)
}

function firstEastmoneyRow(payload: unknown): JsonObject | null {
  const root = asObject(payload)
  const result = asObject(root?.result)
  return asObject(asArray(result?.data)[0])
}

function decodeHtmlEntities(value: string): string {
  const named: Record<string, string> = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: ' ',
    quot: '"',
  }

  return value.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (entity, body: string) => {
      if (body.startsWith('#x') || body.startsWith('#X')) {
        const codePoint = Number.parseInt(body.slice(2), 16)
        return codePoint >= 0 && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : entity
      }
      if (body.startsWith('#')) {
        const codePoint = Number.parseInt(body.slice(1), 10)
        return codePoint >= 0 && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : entity
      }
      return named[body.toLowerCase()] ?? entity
    }
  )
}

function sanitizeText(value: unknown): string | null {
  const raw = readString(value)
  if (!raw) return null

  const withoutTags = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/?(?:em|strong|b|i|mark|span)\b[^>]*>/gi, '')
    .replace(/<[^>]*>/g, ' ')

  const text = decodeHtmlEntities(withoutTags)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text || null
}

function normalizeHttpUrl(value: unknown, base?: string): string | null {
  const raw = readString(value)
  if (!raw) return null
  try {
    const url = new URL(raw, base)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    url.protocol = 'https:'
    return url.toString()
  } catch {
    return null
  }
}

function normalizeWebsite(value: unknown): string | null {
  const raw = readString(value)
  if (!raw) return null
  if (raw.startsWith('//')) return normalizeHttpUrl(`https:${raw}`)
  if (/^https?:\/\//i.test(raw)) return normalizeHttpUrl(raw)
  return normalizeHttpUrl(`https://${raw}`)
}

function toIsoDate(value: unknown): string | null {
  const raw = readString(value)
  if (!raw) return null

  const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (ymd) {
    const month = ymd[2].padStart(2, '0')
    const day = ymd[3].padStart(2, '0')
    return `${ymd[1]}-${month}-${day}`
  }

  const mdy = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (mdy) {
    return `${mdy[3]}-${mdy[1].padStart(2, '0')}-${mdy[2].padStart(2, '0')}`
  }

  const timestamp = Date.parse(raw)
  if (!Number.isFinite(timestamp)) return null
  return new Date(timestamp).toISOString().slice(0, 10)
}

function toTimestamp(value: unknown, source: ProfileSource): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null
  }
  const raw = readString(value)
  if (!raw) return null

  if (source === 'eastmoney') {
    const local = raw.match(
      /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/
    )
    if (local) {
      const timestamp = Date.parse(`${local[1]}T${local[2]}+08:00`)
      return Number.isFinite(timestamp) ? timestamp : null
    }
  }

  const text =
    source === 'nasdaq' && /^[a-z]{3}\s+\d{1,2},\s+\d{4}$/i.test(raw)
      ? `${raw} 00:00:00 UTC`
      : raw
  const timestamp = Date.parse(text)
  return Number.isFinite(timestamp) ? timestamp : null
}

function emptyProfileDetails(): CompanyProfileDetails {
  return {
    legalName: null,
    description: null,
    industry: null,
    sector: null,
    region: null,
    address: null,
    phone: null,
    website: null,
    employees: null,
    listingDate: null,
  }
}

function parseEastmoneyProfileRow(row: JsonObject | null): CompanyProfileDetails {
  if (!row) return emptyProfileDetails()
  const industry = readString(row.EM2016) ?? readString(row.INDUSTRYCSRC1)
  return {
    legalName: readString(row.ORG_NAME) ?? readString(row.SECURITY_NAME_ABBR),
    description:
      sanitizeText(row.ORG_PROFILE) ??
      sanitizeText(row.MAIN_BUSINESS) ??
      sanitizeText(row.BUSINESS_SCOPE),
    industry,
    sector: industry?.split(/[-/>]/)[0]?.trim() || null,
    region: readString(row.PROVINCE) ?? readString(row.TRADE_MARKET),
    address: readString(row.REG_ADDRESS) ?? readString(row.ADDRESS),
    phone: readString(row.ORG_TEL),
    website: normalizeWebsite(row.ORG_WEB),
    employees: readNumber(row.EMP_NUM),
    listingDate: toIsoDate(row.LISTING_DATE),
  }
}

function parseNasdaqProfilePayload(payload: unknown): CompanyProfileDetails | null {
  const root = asObject(payload)
  const data = asObject(root?.data)
  if (!data) return null

  return {
    legalName: readModuleValue(data, 'CompanyName'),
    description: sanitizeText(readModuleValue(data, 'CompanyDescription')),
    industry: readModuleValue(data, 'Industry'),
    sector: readModuleValue(data, 'Sector'),
    region: readModuleValue(data, 'Region'),
    address: readModuleValue(data, 'Address'),
    phone: readModuleValue(data, 'Phone'),
    website: normalizeWebsite(readModuleValue(data, 'CompanyUrl')),
    employees: null,
    listingDate: null,
  }
}

function parseEastmoneyFundamentalsRow(
  row: JsonObject | null,
  currency: string,
  marketCapInWan = false
): CompanyFundamentals | null {
  if (!row) return null
  return {
    reportDate: toIsoDate(row.REPORT_DATE),
    reportLabel: readString(row.REPORT_TYPE),
    currency,
    eps: readNumber(row.EPSJB),
    epsTtm: readNumber(row.EPS_TTM),
    bookValuePerShare: readNumber(row.BPS),
    roe: readNumber(row.ROEJQ) ?? readNumber(row.ROE_AVG),
    revenueGrowth:
      readNumber(row.TOTALOPERATEREVETZ) ?? readNumber(row.OPERATE_INCOME_YOY),
    profitGrowth:
      readNumber(row.PARENTNETPROFITTZ) ?? readNumber(row.HOLDER_PROFIT_YOY),
    grossMargin: readNumber(row.XSMLL) ?? readNumber(row.GROSS_PROFIT_RATIO),
    netMargin: readNumber(row.XSJLL) ?? readNumber(row.NET_PROFIT_RATIO),
    debtToAsset: readNumber(row.ZCFZL) ?? readNumber(row.DEBT_ASSET_RATIO),
    marketCap: marketCapInWan
      ? readWanAmount(row.TOTAL_MARKET_CAP)
      : readNumber(row.TOTAL_MARKET_CAP),
    peTtm: readNumber(row.PE_TTM),
    pbTtm: readNumber(row.PB_TTM),
    dividendYield: readNumber(row.DIVIDEND_RATE),
    totalRevenue: readNumber(row.TOTALOPERATEREVE) ?? readNumber(row.OPERATE_INCOME),
    netIncome: readNumber(row.PARENTNETPROFIT) ?? readNumber(row.HOLDER_PROFIT),
    totalEquity: null,
  }
}

function findNasdaqRow(table: unknown, label: string): JsonObject | null {
  const rows = asArray(asObject(table)?.rows)
  const wanted = label.toLowerCase().replace(/\s+/g, ' ').trim()
  const row = rows
    .map(asObject)
    .find(
      (item) =>
        readString(item?.value1)?.toLowerCase().replace(/\s+/g, ' ').trim() ===
        wanted
    )
  return row ?? null
}

function parseNasdaqFundamentalsPayload(payload: unknown): CompanyFundamentals | null {
  const root = asObject(payload)
  const data = asObject(root?.data)
  if (!data) return null

  const ratiosTable = asObject(data.financialRatiosTable)
  const balanceTable = asObject(data.balanceSheetTable)
  const incomeTable = asObject(data.incomeStatementTable)
  const header = asObject(incomeTable?.headers) ?? asObject(ratiosTable?.headers)
  const period = readString(header?.value2)

  return {
    reportDate: toIsoDate(period),
    reportLabel: period,
    currency: 'USD',
    eps: null,
    epsTtm: null,
    bookValuePerShare: null,
    roe: readNumber(findNasdaqRow(ratiosTable, 'After Tax ROE')?.value2),
    revenueGrowth: null,
    profitGrowth: null,
    grossMargin: readNumber(findNasdaqRow(ratiosTable, 'Gross Margin')?.value2),
    netMargin: readNumber(findNasdaqRow(ratiosTable, 'Profit Margin')?.value2),
    debtToAsset: null,
    marketCap: null,
    peTtm: null,
    pbTtm: null,
    dividendYield: null,
    totalRevenue: readThousandAmount(
      findNasdaqRow(incomeTable, 'Total Revenue')?.value2
    ),
    netIncome: readThousandAmount(findNasdaqRow(incomeTable, 'Net Income')?.value2),
    totalEquity: readThousandAmount(
      findNasdaqRow(balanceTable, 'Total Equity')?.value2
    ),
  }
}

function parseNasdaqSummaryPayload(payload: unknown): {
  marketCap: number | null
  dividendYield: number | null
} {
  const root = asObject(payload)
  const data = asObject(root?.data)
  const summary = asObject(data?.summaryData)
  const marketCap = asObject(summary?.MarketCap)
  const yieldModule = asObject(summary?.Yield)
  return {
    marketCap: readNumber(marketCap?.value),
    dividendYield: readNumber(yieldModule?.value),
  }
}

function decodeJsonp(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const text = value.trim()
  if (!text) return null

  try {
    return JSON.parse(text) as unknown
  } catch {
    const start = text.indexOf('(')
    const end = text.lastIndexOf(')')
    if (!/^[a-zA-Z_$][\w$]*\s*\(/.test(text) || start < 0 || end <= start) {
      return null
    }
    try {
      return JSON.parse(text.slice(start + 1, end)) as unknown
    } catch {
      return null
    }
  }
}

function normalizeCompanyKey(value: string): string {
  return value.toLowerCase().replace(/\s+/g, '')
}

function companyNameVariants(instrument: Instrument, legalName?: string | null): string[] {
  const variants = new Set<string>()
  for (const base of [instrument.name, legalName ?? '']) {
    const name = base.trim()
    if (!name) continue
    variants.add(name)

    const withoutParenthetical = name.replace(/\([^)]*\)|（[^）]*）/g, '').trim()
    if (withoutParenthetical) variants.add(withoutParenthetical)

    const stripped = withoutParenthetical
      .replace(
        /(?:股份有限公司|有限责任公司|有限公司|控股|集团|公司)$/,
        ''
      )
      .replace(/\b(?:inc|corp|corporation|company|co|ltd|limited|plc)\b\.?/gi, '')
      .trim()
    if (stripped.length >= 2) variants.add(stripped)

    const firstWord = stripped.split(/\s+/)[0]
    if (firstWord && firstWord.length >= 2) variants.add(firstWord)
  }
  return [...variants].filter((item) => item.length >= 2)
}

function isGenericEtfTitle(title: string, instrument: Instrument): boolean {
  if (instrument.market === 'ETF') return false
  return /\bETF\b|交易型开放式|指数基金|联接基金/i.test(title)
}

function isGenericHkFlowTitle(title: string, instrument: Instrument): boolean {
  return (
    instrument.market === 'HK' &&
    /南向资金|港股通.*净(?:买入|卖出)|北水/.test(title)
  )
}

function eastmoneyArticleScore(
  title: string,
  summary: string | null,
  instrument: Instrument,
  legalName?: string | null
): number {
  const titleKey = normalizeCompanyKey(title)
  const textKey = normalizeCompanyKey(`${title} ${summary ?? ''}`)
  let score = 0

  for (const variant of companyNameVariants(instrument, legalName)) {
    const key = normalizeCompanyKey(variant)
    if (!key) continue
    if (titleKey.includes(key)) score += key.length >= 3 ? 4 : 3
    else if (textKey.includes(key)) score += 1
  }

  const code = instrument.code.replace(/^0+/, '')
  if (code.length >= 3 && titleKey.includes(normalizeCompanyKey(code))) score += 1
  return score
}

function parseEastmoneyNewsItems(
  payload: unknown,
  instrument: Instrument,
  legalName?: string | null
): CompanyNewsItem[] {
  const decoded = decodeJsonp(payload)
  const root = asObject(decoded)
  const result = asObject(root?.result)
  const singular = asObject(result?.cmsArticleWebOld)
  const articles = Array.isArray(decoded)
    ? decoded
    : Array.isArray(result?.cmsArticleWebOld)
      ? asArray(result?.cmsArticleWebOld)
      : asArray(singular?.list)

  const news: CompanyNewsItem[] = []
  for (const item of articles) {
    const row = asObject(item)
    if (!row) continue

    const title = sanitizeText(row.title)
    const summary = sanitizeText(row.content)
    const url = normalizeHttpUrl(row.url)
    if (
      !title ||
      !url ||
      isGenericEtfTitle(title, instrument) ||
      isGenericHkFlowTitle(title, instrument)
    ) {
      continue
    }
    if (eastmoneyArticleScore(title, summary, instrument, legalName) <= 0) continue

    news.push({
      title,
      summary,
      source: sanitizeText(row.mediaName) ?? '东方财富',
      url,
      publishedAt: toTimestamp(row.date, 'eastmoney'),
    })
  }
  return news
}

function parseNasdaqNewsItems(
  payload: unknown,
  instrument: Instrument,
  legalName?: string | null
): CompanyNewsItem[] {
  const root = asObject(payload)
  const data = asObject(root?.data)
  const rows = asArray(data?.rows)
  const ticker = nasdaqTickerFromYahooSymbol(instrument.yahooSymbol)
  const tickerKey = ticker?.replace(/\./g, '/').toLowerCase() ?? null
  const variants = companyNameVariants(instrument, legalName).map(normalizeCompanyKey)
  const tickerName = tickerKey?.split(/[./]/)[0] ?? null

  const news: CompanyNewsItem[] = []
  for (const item of rows) {
    const row = asObject(item)
    if (!row) continue

    const title = sanitizeText(row.title)
    const summary = sanitizeText(row.description)
    const url = normalizeHttpUrl(row.url, 'https://www.nasdaq.com')
    if (!title || !url) continue

    const related = [...asArray(row.related_symbols), row.primarysymbol]
      .map(readString)
      .filter((symbol): symbol is string => Boolean(symbol))
      .map((symbol) => symbol.toLowerCase())
    const relatedToTicker = tickerKey
      ? related.some(
          (symbol) =>
            symbol === `${tickerKey}|stocks` ||
            symbol === tickerKey ||
            symbol.startsWith(`${tickerKey}|`)
        )
      : false
    const primaryKey = readString(row.primarysymbol)?.toLowerCase() ?? ''
    const primaryToTicker =
      Boolean(tickerKey) && primaryKey.replace(/\./g, '/') === tickerKey
    const textKey = normalizeCompanyKey(
      `${title} ${summary ?? ''} ${readString(row.primarysymbol) ?? ''}`
    )
    const titleMatches = variants.some((variant) => textKey.includes(variant))
    const tickerMatches = Boolean(
      tickerName && new RegExp(`\\b${escapeRegExp(tickerName)}\\b`).test(textKey)
    )
    if (!primaryToTicker && !titleMatches && !tickerMatches) continue
    if (!primaryToTicker && !titleMatches && !relatedToTicker) continue

    news.push({
      title,
      summary,
      source: sanitizeText(row.publisher) ?? 'Nasdaq',
      url,
      publishedAt: toTimestamp(row.created, 'nasdaq'),
    })
  }
  return news
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function mergeNews(items: CompanyNewsItem[]): CompanyNewsItem[] {
  const seen = new Set<string>()
  const unique: CompanyNewsItem[] = []
  for (const item of items) {
    const key = `${normalizeCompanyKey(item.title)}::${item.url}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(item)
  }
  unique.sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
  return unique.slice(0, MAX_NEWS)
}

function hasFundamentals(fundamentals: CompanyFundamentals | null): boolean {
  if (!fundamentals) return false
  return Object.entries(fundamentals).some(
    ([key, value]) =>
      key !== 'currency' &&
      key !== 'reportDate' &&
      key !== 'reportLabel' &&
      value !== null
  )
}

/**
 * 把各数据源的原始响应聚合为可渲染的公司资料。该函数不发网络请求。
 */
export function parseCompanyProfile(
  instrument: Instrument,
  raw: CompanyProfileRawData
): CompanyProfile {
  let details = emptyProfileDetails()
  let profileSource: ProfileSource | null = null

  if (instrument.market === 'CN' || instrument.market === 'ETF') {
    const row = firstEastmoneyRow(raw.eastmoneyProfile)
    if (row) {
      details = parseEastmoneyProfileRow(row)
      profileSource = 'eastmoney'
    }
  } else if (instrument.market === 'US') {
    const parsed = parseNasdaqProfilePayload(raw.nasdaqProfile)
    if (parsed) {
      details = parsed
      profileSource = 'nasdaq'
    }
  }

  let fundamentals: CompanyFundamentals | null = null
  let fundamentalsSource: ProfileSource | null = null
  if (instrument.market === 'CN' || instrument.market === 'ETF') {
    fundamentals = parseEastmoneyFundamentalsRow(
      firstEastmoneyRow(raw.eastmoneyFundamentals),
      instrument.currency,
      true
    )
    if (hasFundamentals(fundamentals)) fundamentalsSource = 'eastmoney'
  } else if (instrument.market === 'HK') {
    fundamentals = parseEastmoneyFundamentalsRow(
      firstEastmoneyRow(raw.eastmoneyFundamentals),
      instrument.currency
    )
    if (hasFundamentals(fundamentals)) fundamentalsSource = 'eastmoney'
  } else if (instrument.market === 'US') {
    fundamentals = parseNasdaqFundamentalsPayload(raw.nasdaqFundamentals)
    const summary = parseNasdaqSummaryPayload(raw.nasdaqSummary)
    if (fundamentals) {
      fundamentals.marketCap ??= summary.marketCap
      fundamentals.dividendYield ??= summary.dividendYield
    }
    if (hasFundamentals(fundamentals)) fundamentalsSource = 'nasdaq'
  }

  if (
    raw.quoteValuation &&
    (raw.quoteValuation.marketCap !== null ||
      raw.quoteValuation.peTtm !== null ||
      raw.quoteValuation.pbTtm !== null)
  ) {
    fundamentals ??= {
      reportDate: null,
      reportLabel: null,
      currency: instrument.currency,
      eps: null,
      epsTtm: null,
      bookValuePerShare: null,
      roe: null,
      revenueGrowth: null,
      profitGrowth: null,
      grossMargin: null,
      netMargin: null,
      debtToAsset: null,
      marketCap: null,
      peTtm: null,
      pbTtm: null,
      dividendYield: null,
      totalRevenue: null,
      netIncome: null,
      totalEquity: null,
    }
    fundamentals.marketCap ??= raw.quoteValuation.marketCap
    fundamentals.peTtm ??= raw.quoteValuation.peTtm
    fundamentals.pbTtm ??= raw.quoteValuation.pbTtm
    if (
      !fundamentals.pbTtm &&
      raw.quotePrice &&
      fundamentals.bookValuePerShare &&
      raw.quotePrice > 0 &&
      fundamentals.bookValuePerShare > 0
    ) {
      fundamentals.pbTtm = raw.quotePrice / fundamentals.bookValuePerShare
    }
    if (!fundamentalsSource) fundamentalsSource = 'tencent'
  }
  if (
    fundamentals &&
    !fundamentals.pbTtm &&
    raw.quoteValuation?.totalShares &&
    typeof fundamentals.totalEquity === 'number' &&
    raw.quoteValuation.totalShares > 0 &&
    fundamentals.totalEquity > 0
  ) {
    // totalEquity is already normalized to base-currency units by the Nasdaq parser.
    fundamentals.bookValuePerShare ??=
      fundamentals.totalEquity / raw.quoteValuation.totalShares
    fundamentals.pbTtm =
      (fundamentals.marketCap ?? 0) /
      (raw.quoteValuation.totalShares * fundamentals.bookValuePerShare)
  }

  if (
    !fundamentals?.peTtm &&
    raw.quotePrice &&
    fundamentals?.epsTtm &&
    fundamentals.epsTtm > 0
  ) {
    fundamentals.peTtm = raw.quotePrice / fundamentals.epsTtm
  }

  const eastmoneyNews = parseEastmoneyNewsItems(
    raw.eastmoneyNews,
    instrument,
    details.legalName
  )
  const nasdaqNews =
    instrument.market === 'US'
      ? parseNasdaqNewsItems(raw.nasdaqNews, instrument, details.legalName)
      : []
  const news = mergeNews([...eastmoneyNews, ...nasdaqNews])
  const newsSources = new Set<ProfileSource>()
  if (eastmoneyNews.length > 0) newsSources.add('eastmoney')
  if (nasdaqNews.length > 0) newsSources.add('nasdaq')

  return {
    id: instrument.id,
    code: instrument.code,
    name: instrument.name,
    market: instrument.market,
    currency: instrument.currency,
    profile: details,
    fundamentals: hasFundamentals(fundamentals) ? fundamentals : null,
    underlying:
      instrument.market === 'ETF' && raw.etfUnderlying ? raw.etfUnderlying : null,
    news,
    updatedAt:
      typeof raw.fetchedAt === 'number' && Number.isFinite(raw.fetchedAt)
        ? raw.fetchedAt
        : Date.now(),
    sources: {
      profile: profileSource,
      fundamentals: fundamentalsSource,
      news: [...newsSources],
    },
  }
}

/** Nasdaq 使用 BRK.A 这类点号类别股代码；指数与期货符号不适用。 */
export function nasdaqTickerFromYahooSymbol(symbol: string): string | null {
  const value = symbol.trim().toUpperCase()
  if (!/^[A-Z](?:[A-Z0-9]*|[A-Z0-9]*[.-][A-Z])$/.test(value)) return null
  return value.replace('-', '.')
}

function aShareSecuCodeCandidates(instrument: Instrument): string[] {
  const secId = readString(instrument.eastmoneySecId)
  const [marketId, secIdCode] = secId?.split('.') ?? []
  const code = (secIdCode || instrument.code).replace(/\D/g, '')
  if (!code) return []

  if (marketId === '1') {
    // Eastmoney F10 uses .SH while Yahoo/legacy callers commonly use .SS.
    return [`${code}.SH`, `${code}.SS`]
  }
  if (marketId === '0') {
    return [`${code}.SZ`, `${code}.BJ`]
  }

  if (/^(?:5|6|9)/.test(code)) return [`${code}.SH`, `${code}.SS`]
  if (/^(?:4|8)/.test(code)) return [`${code}.BJ`, `${code}.SZ`]
  return [`${code}.SZ`]
}

function hkSecuCode(instrument: Instrument): string | null {
  const fromTencent = instrument.tencentSymbol?.match(/^hk(\d+)$/i)?.[1]
  const digits = (fromTencent ?? instrument.code).replace(/\D/g, '')
  if (!digits) return null
  return `${digits.padStart(5, '0').slice(-5)}.HK`
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>
): Promise<Response | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json, text/plain, */*',
        ...headers,
      },
    })
    return response.ok ? response : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

async function fetchJson(url: string, referer: string): Promise<unknown | null> {
  const response = await fetchWithTimeout(url, { Referer: referer })
  if (!response) return null
  try {
    return (await response.json()) as unknown
  } catch {
    return null
  }
}

async function fetchText(url: string, referer: string): Promise<string | null> {
  const response = await fetchWithTimeout(url, { Referer: referer })
  if (!response) return null
  try {
    return await response.text()
  } catch {
    return null
  }
}

async function fetchEastmoneyF10(
  instrument: Instrument,
  options: {
    reportName: string
    columns: string
    candidates: string[]
    pageSize: number
    sort?: boolean
  }
): Promise<unknown | null> {
  for (const secuCode of options.candidates) {
    const params = new URLSearchParams({
      reportName: options.reportName,
      columns: options.columns,
      filter: `(SECUCODE="${secuCode}")`,
      pageNumber: '1',
      pageSize: String(options.pageSize),
    })
    if (options.sort) {
      params.set('sortColumns', 'REPORT_DATE')
      params.set('sortTypes', '-1')
    }

    const payload = await fetchJson(
      `https://datacenter.eastmoney.com/securities/api/data/v1/get?${params}`,
      'https://data.eastmoney.com/'
    )
    if (firstEastmoneyRow(payload)) return payload
  }
  return null
}

async function fetchEastmoneyNews(instrument: Instrument): Promise<unknown | null> {
  const param = JSON.stringify({
    uid: '',
    keyword: instrument.name,
    type: ['cmsArticleWebOld'],
    client: 'web',
    clientType: 'web',
    clientVersion: 'curr',
    param: {
      cmsArticleWebOld: {
        searchScope: 'default',
        sort: 'time',
        pageIndex: 1,
        pageSize: 5,
      },
    },
  })
  return fetchText(
    `https://search-api-web.eastmoney.com/search/jsonp?cb=x&param=${encodeURIComponent(param)}`,
    'https://so.eastmoney.com/'
  )
}

async function fetchNasdaqNews(ticker: string): Promise<unknown | null> {
  return fetchJson(
    `https://api.nasdaq.com/api/news/topic/articlebysymbol?q=${encodeURIComponent(
      `${ticker}|STOCKS`
    )}&offset=0&limit=5&fallback=true`,
    'https://www.nasdaq.com/'
  )
}

async function fetchNasdaqSummary(ticker: string): Promise<unknown | null> {
  return fetchJson(
    `https://api.nasdaq.com/api/quote/${encodeURIComponent(
      ticker
    )}/summary?assetclass=stocks`,
    'https://www.nasdaq.com/'
  )
}

async function fetchTencentValuation(
  instrument: Instrument
): Promise<{
  marketCap: number | null
  peTtm: number | null
  pbTtm: number | null
  price: number | null
  totalShares: number | null
} | undefined> {
  const symbol =
    instrument.tencentSymbol ??
    (instrument.market === 'US'
      ? `us${instrument.yahooSymbol.replace(/-/g, '.')}`
      : null)
  if (!symbol) return undefined
  const response = await fetchWithTimeout(`https://qt.gtimg.cn/q=${encodeURIComponent(symbol)}`, {})
  if (!response) return undefined
  try {
    const text = new TextDecoder('gbk').decode(await response.arrayBuffer())
    const payload = text.match(/="([^"]*)"/)?.[1]
    if (!payload) return undefined
    const parts = payload.split('~')
    const read = (index: number, scale = 1) => {
      const value = Number.parseFloat(parts[index] ?? '')
      return Number.isFinite(value) ? value * scale : null
    }
    const marketCap = read(45, 100_000_000)
    const equityBookValue = read(46)
    const price = read(3)
    const totalShares =
      marketCap && price && price > 0 ? marketCap / price : null
    return {
      marketCap,
      peTtm: read(39),
      pbTtm:
        instrument.market === 'CN' || instrument.market === 'ETF'
          ? equityBookValue
          : null,
      price,
      totalShares,
    }
  } catch {
    return undefined
  }
}

/**
 * 获取公司简介、最新财务指标与近期新闻。任何单一数据源失败都不会抛错。
 */
export async function fetchCompanyProfile(
  instrument: Instrument
): Promise<CompanyProfile> {
  const cached = cache.get(instrument.id)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const raw: CompanyProfileRawData = {}
  const isAShare = instrument.market === 'CN' || instrument.market === 'ETF'
  const isCompany = ['CN', 'ETF', 'HK', 'US'].includes(instrument.market)
  const ticker =
    instrument.market === 'US'
      ? nasdaqTickerFromYahooSymbol(instrument.yahooSymbol)
      : null

  const aShareCandidates = isAShare ? aShareSecuCodeCandidates(instrument) : []
  const hkCode = instrument.market === 'HK' ? hkSecuCode(instrument) : null
  const eastmoneyCandidates = isAShare
    ? aShareCandidates
    : hkCode
      ? [hkCode]
      : []

  const profileTask =
    isAShare && eastmoneyCandidates.length > 0
      ? fetchEastmoneyF10(instrument, {
          reportName: 'RPT_F10_BASIC_ORGINFO',
          columns: 'ALL',
          candidates: eastmoneyCandidates,
          pageSize: 1,
        })
      : instrument.market === 'US' && ticker
        ? fetchJson(
            `https://api.nasdaq.com/api/company/${encodeURIComponent(
              ticker
            )}/company-profile`,
            'https://www.nasdaq.com/'
          )
        : Promise.resolve(null)

  const fundamentalsTask =
    isAShare && eastmoneyCandidates.length > 0
      ? fetchEastmoneyF10(instrument, {
          reportName: 'RPT_F10_FINANCE_MAINFINADATA',
          columns:
            'SECUCODE,SECURITY_NAME_ABBR,REPORT_DATE,REPORT_TYPE,EPSJB,BPS,ROEJQ,TOTALOPERATEREVETZ,PARENTNETPROFITTZ,XSMLL,XSJLL,ZCFZL',
          candidates: eastmoneyCandidates,
          pageSize: 1,
          sort: true,
        })
      : hkCode
        ? fetchEastmoneyF10(instrument, {
            reportName: 'RPT_HKF10_FN_MAININDICATOR',
            columns:
              'SECUCODE,SECURITY_NAME_ABBR,REPORT_DATE,REPORT_TYPE,BASIC_EPS,EPS_TTM,BPS,ROE_AVG,OPERATE_INCOME,OPERATE_INCOME_YOY,HOLDER_PROFIT,HOLDER_PROFIT_YOY,GROSS_PROFIT_RATIO,NET_PROFIT_RATIO,DEBT_ASSET_RATIO,TOTAL_MARKET_CAP,PE_TTM,PB_TTM,DIVIDEND_RATE',
            candidates: eastmoneyCandidates,
            pageSize: 1,
            sort: true,
          })
        : instrument.market === 'US' && ticker
          ? fetchJson(
              `https://api.nasdaq.com/api/company/${encodeURIComponent(
                ticker
              )}/financials?frequency=1`,
              'https://www.nasdaq.com/'
            )
          : Promise.resolve(null)

  const trackingIndex =
    instrument.market === 'ETF' ? resolveEtfTrackingIndex(instrument) : null

  const [
    eastmoneyProfile,
    eastmoneyFundamentals,
    eastmoneyNews,
    nasdaqNews,
    nasdaqSummary,
    quoteValuation,
    underlyingValuation,
  ] =
    await Promise.all([
      profileTask,
      fundamentalsTask,
      isCompany ? fetchEastmoneyNews(instrument) : Promise.resolve(null),
      ticker ? fetchNasdaqNews(ticker) : Promise.resolve(null),
      ticker ? fetchNasdaqSummary(ticker) : Promise.resolve(null),
      fetchTencentValuation(instrument),
      trackingIndex ? fetchTencentValuation(trackingIndex) : Promise.resolve(undefined),
    ])

  if (instrument.market === 'US') {
    raw.nasdaqProfile = eastmoneyProfile
    raw.nasdaqFundamentals = eastmoneyFundamentals
    raw.nasdaqNews = nasdaqNews
    raw.nasdaqSummary = nasdaqSummary
  } else {
    raw.eastmoneyProfile = eastmoneyProfile
    raw.eastmoneyFundamentals = eastmoneyFundamentals
  }
  raw.eastmoneyNews = eastmoneyNews
  raw.quoteValuation = quoteValuation
  raw.quotePrice = quoteValuation?.price ?? null
  raw.etfUnderlying = trackingIndex
    ? {
        name: trackingIndex.name,
        code: trackingIndex.code,
        tencentSymbol: trackingIndex.tencentSymbol,
        peTtm: underlyingValuation?.peTtm ?? null,
        price: underlyingValuation?.price ?? null,
      }
    : null
  raw.fetchedAt = Date.now()

  const profile = parseCompanyProfile(instrument, raw)
  if (
    profile.fundamentals ||
    profile.underlying?.peTtm ||
    profile.profile.description ||
    profile.news.length > 0
  ) {
    cache.set(instrument.id, { expiresAt: Date.now() + 10 * 60_000, value: profile })
  }
  return profile
}
