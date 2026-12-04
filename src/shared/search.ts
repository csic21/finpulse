import {
  DEFAULT_WATCHLIST,
  GLOBAL_INSTRUMENTS,
  normalizeUsSymbol,
  parseUserSymbol,
} from './catalog.ts'
import type { Instrument, InstrumentSuggestion, MarketType } from './types.ts'

const SEARCH_URL = 'https://smartbox.gtimg.cn/s3/'

function decodeUnicodeEscapes(value: string): string {
  return value.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16))
  )
}

function decodeName(value: string): string {
  return decodeUnicodeEscapes(value).replace(/\s+/g, ' ').trim()
}

function exchangeLabel(marketType: string, market: MarketType): string {
  if (marketType === 'us_med') return '美股'
  if (marketType === 'ZS') return '指数'
  if (marketType === 'KJ' || marketType === 'KJ-CX') return '基金'
  if (marketType.startsWith('GP-A')) return 'A股'
  switch (market) {
    case 'CN':
      return 'A股'
    case 'HK':
      return '港股'
    case 'US':
      return '美股'
    case 'COMMODITY':
      return '商品'
    default:
      return '指数'
  }
}

function marketFromTencent(type: string, code: string): MarketType {
  if (type === 'zs') return 'INDEX'
  if (type === 'us' || type === 'us_med') return 'US'
  if (type === 'hk') return 'HK'
  if (type === 'sh' || type === 'sz' || type === 'bj') return 'CN'
  if (/^[a-z]{1,5}$/i.test(code) && /\.(N|OQ|AM|PS|P)$/i.test(code)) return 'US'
  return 'CN'
}

function normalizeSymbol(marketType: string, code: string): string {
  if (marketType === 'sh' || marketType === 'sz' || marketType === 'bj') {
    return `${marketType}${code}`
  }
  if (marketType === 'hk') return `hk${code}`
  return code
}

function marketTypeLabel(marketType: string, fallback: string): string {
  if (marketType === 'sh') return '上交所'
  if (marketType === 'sz') return '深交所'
  if (marketType === 'bj') return '北交所'
  if (marketType === 'hk') return '港股'
  if (marketType === 'us') return '美股'
  if (marketType === 'us_med') return '美股'
  if (marketType === 'zs') return '指数'
  return fallback
}

export function parseTencentSearch(payload: string): InstrumentSuggestion[] {
  const decoded = decodeUnicodeEscapes(payload)
  const match = decoded.match(/v_hint="([^"]*)"/)
  if (!match?.[1]) return []

  const suggestions: InstrumentSuggestion[] = []
  for (const raw of match[1].split('^')) {
    const fields = raw.split('~')
    if (fields.length < 4) continue
    const [marketType, code, rawName] = fields
    const name = decodeName(rawName)
    if (!code || !name) continue
    if (marketType === 'jj') continue
    const market = marketFromTencent(marketType, code)
    const isEtf = fields[4] === 'ETF'

    suggestions.push({
      symbol: normalizeSymbol(marketType, code),
      name: marketType === 'us_med' ? `${name} (${exchangeLabel(marketType, market)})` : name,
      market: isEtf ? 'ETF' : market,
      exchange: isEtf ? 'ETF' : marketTypeLabel(marketType, exchangeLabel(marketType, market)),
      source: 'remote',
    })
  }
  return suggestions
}

function localSuggestions(query: string): InstrumentSuggestion[] {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return []
  const all: Array<Instrument & { aliases?: string[] }> = [
    ...DEFAULT_WATCHLIST,
    ...GLOBAL_INSTRUMENTS,
    {
      id: 'CN:sz002594',
      code: '002594',
      name: '比亚迪',
      market: 'CN',
      tencentSymbol: 'sz002594',
      eastmoneySecId: '0.002594',
      yahooSymbol: '002594.SZ',
      currency: 'CNY',
      aliases: ['byd', 'biyadi', '比亚'],
    },
  ]
  const seen = new Set<string>()
  return all
    .filter((item) => {
      const haystack = `${item.code} ${item.name} ${item.id} ${(item.aliases ?? []).join(' ')}`.toLowerCase()
      return haystack.includes(normalized)
    })
    .filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    .slice(0, 8)
    .map((item) => ({
      symbol: item.id,
      name: item.name,
      market: item.market,
      exchange:
        item.market === 'CN'
          ? 'A股'
          : item.market === 'ETF'
            ? 'ETF'
          : item.market === 'HK'
            ? '港股'
            : item.market === 'US'
              ? '美股'
              : item.market === 'COMMODITY'
                ? '商品'
                : '指数',
      source: 'local' as const,
    }))
}

export function localSearchInstruments(query: string): InstrumentSuggestion[] {
  return localSuggestions(query)
}

export async function searchInstruments(query: string): Promise<InstrumentSuggestion[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const local = localSuggestions(trimmed)
  const url = `${SEARCH_URL}?v=2&q=${encodeURIComponent(trimmed)}&t=all&c=1&s=0`
  let remote: InstrumentSuggestion[] = []
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      },
    }).finally(() => clearTimeout(timer))
    if (response.ok) remote = parseTencentSearch(await response.text())
  } catch {
    // 网络不可用时仍返回本地命中。
  }

  const seen = new Set<string>()
  const merged: InstrumentSuggestion[] = []
  for (const item of [...local, ...remote]) {
    const key = `${item.market}:${item.symbol}`.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(item)
    if (merged.length >= 12) break
  }
  return merged
}

export function suggestionToInstrument(suggestion: InstrumentSuggestion): Instrument {
  if (suggestion.market === 'ETF') {
    const prefixed = suggestion.symbol.match(/^(sh|sz)(\d{5,6})$/i)
    if (prefixed) {
      const prefix = prefixed[1].toLowerCase()
      const code = prefixed[2]
      return {
        id: `CN:${prefix}${code}`,
        code,
        name: suggestion.name,
        market: 'ETF',
        tencentSymbol: `${prefix}${code}`,
        eastmoneySecId: `${prefix === 'sh' ? '1' : '0'}.${code}`,
        yahooSymbol: `${code}${prefix === 'sh' ? '.SS' : '.SZ'}`,
        currency: 'CNY',
      }
    }
    const code = suggestion.symbol.match(/^\d{5,6}$/)?.[0]
    if (code) {
      const prefix = code.startsWith('159') ? 'sz' : 'sh'
      return {
        id: `CN:${prefix}${code}`,
        code,
        name: suggestion.name,
        market: 'ETF',
        tencentSymbol: `${prefix}${code}`,
        eastmoneySecId: `${prefix === 'sh' ? '1' : '0'}.${code}`,
        yahooSymbol: `${code}${prefix === 'sh' ? '.SS' : '.SZ'}`,
        currency: 'CNY',
      }
    }
  }

  const canonicalPrefix = suggestion.symbol.match(/^(CN|HK|US|IDX|COMMODITY):(.+)$/i)
  if (canonicalPrefix) {
    const prefix = canonicalPrefix[1].toUpperCase()
    if (prefix === 'CN') {
      const parsed = parseUserSymbol(canonicalPrefix[2], suggestion.name)
      if (parsed) return parsed
    }
    if (prefix === 'HK') {
      const parsed = parseUserSymbol(canonicalPrefix[2], suggestion.name)
      if (parsed) return parsed
    }
    if (prefix === 'US') {
      const code = normalizeUsSymbol(canonicalPrefix[2])
      return {
        id: `US:${code}`,
        code,
        name: suggestion.name,
        market: 'US',
        yahooSymbol: code,
        currency: 'USD',
      }
    }
  }

  const canonical = parseUserSymbol(suggestion.symbol, suggestion.name)
  if (canonical) return canonical

  if (suggestion.market === 'CN') {
    const prefixed = suggestion.symbol.match(/^(sh|sz|bj)(\d{6})$/i)
    if (prefixed) {
      return {
        id: `CN:${prefixed[1].toLowerCase()}${prefixed[2]}`,
        code: prefixed[2],
        name: suggestion.name,
        market: 'CN',
        tencentSymbol: `${prefixed[1].toLowerCase()}${prefixed[2]}`,
        eastmoneySecId: `${prefixed[1].toLowerCase() === 'sh' ? '1' : '0'}.${prefixed[2]}`,
        yahooSymbol: `${prefixed[2]}${prefixed[1].toLowerCase() === 'sh' ? '.SS' : '.SZ'}`,
        currency: 'CNY',
      }
    }
  }
  if (suggestion.market === 'HK') {
    const prefixed = suggestion.symbol.match(/^hk(\d{4,5})$/i)
    if (prefixed) {
      const code = prefixed[1].padStart(5, '0')
      return {
        id: `HK:${code}`,
        code,
        name: suggestion.name,
        market: 'HK',
        tencentSymbol: `hk${code}`,
        yahooSymbol: `${code.replace(/^0/, '')}.HK`,
        currency: 'HKD',
      }
    }
  }

  const parsed = parseUserSymbol(suggestion.symbol, suggestion.name)
  if (parsed) return parsed
  if (suggestion.market === 'US') {
    const code = normalizeUsSymbol(suggestion.symbol)
    return {
      id: `US:${code}`,
      code,
      name: suggestion.name,
      market: 'US',
      yahooSymbol: code,
      currency: 'USD',
    }
  }
  return {
    id: `${suggestion.market}:${suggestion.symbol}`,
    code: suggestion.symbol,
    name: suggestion.name,
    market: suggestion.market,
    yahooSymbol: suggestion.symbol,
    currency: 'USD',
  }
}

/** Use the resolved Instrument id so local Chinese hits and remote pinyin hits do not repeat. */
export function dedupeSuggestions(items: InstrumentSuggestion[]): InstrumentSuggestion[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = suggestionToInstrument(item).id
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
