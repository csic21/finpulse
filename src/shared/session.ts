import type { Instrument, KlineBar } from './types.ts'

const dateFormatters = new Map<string, Intl.DateTimeFormat>()

export function resolveMarketTimeZone(inst: Instrument): string {
  if (inst.id.startsWith('CN:') || inst.market === 'CN' || inst.market === 'ETF') {
    return 'Asia/Shanghai'
  }
  if (inst.yahooSymbol === '^HSI') return 'Asia/Hong_Kong'
  if (inst.market === 'US' || inst.market === 'COMMODITY') {
    return 'America/New_York'
  }
  if (inst.yahooSymbol === '^N225') return 'Asia/Tokyo'
  if (inst.yahooSymbol === '^KS11') return 'Asia/Seoul'
  if (inst.yahooSymbol === '^GDAXI') return 'Europe/Berlin'
  if (inst.yahooSymbol === '^FTSE') return 'Europe/London'
  if (inst.market === 'HK' || inst.yahooSymbol.endsWith('.HK')) {
    return 'Asia/Hong_Kong'
  }
  if (
    inst.yahooSymbol.endsWith('.SS') ||
    inst.yahooSymbol.endsWith('.SZ') ||
    inst.yahooSymbol.endsWith('.BJ')
  ) {
    return 'Asia/Shanghai'
  }
  if (inst.yahooSymbol.startsWith('^') || inst.yahooSymbol === 'DX-Y.NYB') {
    return 'America/New_York'
  }
  return 'UTC'
}

export function sessionDateKey(timestamp: number, timeZone: string): string {
  if (!Number.isFinite(timestamp)) return ''
  let formatter = dateFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    dateFormatters.set(timeZone, formatter)
  }

  let year = ''
  let month = ''
  let day = ''
  for (const part of formatter.formatToParts(new Date(timestamp))) {
    if (part.type === 'year') year = part.value
    else if (part.type === 'month') month = part.value
    else if (part.type === 'day') day = part.value
  }
  return year && month && day ? `${year}-${month}-${day}` : ''
}

/** 只保留最新交易日的分钟线；多个数据源返回多日数据时也不会混入前一交易日。 */
export function filterLatestTradingDay(bars: KlineBar[], timeZone: string): KlineBar[] {
  const ordered = bars.filter((bar) => Number.isFinite(bar.timestamp)).slice()
  if (ordered.length === 0) return []

  const latestDate = sessionDateKey(ordered[ordered.length - 1].timestamp, timeZone)
  if (!latestDate) return ordered
  return ordered.filter((bar) => sessionDateKey(bar.timestamp, timeZone) === latestDate)
}
