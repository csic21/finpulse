import type { Instrument, PluginSettings, Quote } from '../shared/types.ts'

export const MAX_STATUS_BAR_TEXT_LENGTH = 64
export const MAX_STATUS_BAR_TOOLTIP_LENGTH = 256

export interface StatusBarPayload {
  id: string
  text: string
  tooltip: string
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger'
  visible: boolean
}

export const MAX_STATUS_BAR_TICKERS = 3

export interface StatusBarBatch {
  items: StatusBarPayload[]
}

export function rotatePinnedIds(pinnedIds: string[], candidates: Instrument[]): string[] {
  const tradableIds = new Set(candidates.map((item) => item.id))
  const pinnedTradable = pinnedIds.filter((id) => tradableIds.has(id))
  if (pinnedTradable.length < 2) return pinnedIds

  const rotated = [...pinnedTradable.slice(1), pinnedTradable[0]]
  const hidden = pinnedIds.filter((id) => !pinnedTradable.includes(id))
  return [...rotated, ...hidden]
}

function limitText(value: string, maxLength: number): string {
  const chars = Array.from(value)
  if (chars.length <= maxLength) return value
  return `${chars.slice(0, maxLength - 1).join('')}…`
}

export function formatPrice(price: number): string {
  if (!Number.isFinite(price)) return '--'
  if (price >= 1000) return price.toFixed(1)
  if (price >= 10) return price.toFixed(2)
  return price.toFixed(3)
}

export function formatPct(pct: number): string {
  if (!Number.isFinite(pct)) return '--'
  const sign = pct > 0 ? '+' : ''
  return `${sign}${pct.toFixed(2)}%`
}

function resolveTone(
  changePercent: number,
  settings: PluginSettings
): StatusBarPayload['tone'] {
  if (settings.stealthMode || Math.abs(changePercent) < 0.005) return 'neutral'
  const isUp = changePercent > 0
  if (settings.colorScheme === 'cn') {
    return isUp ? 'danger' : 'success'
  }
  return isUp ? 'success' : 'danger'
}

function statusText(
  inst: Instrument,
  quote: Quote | undefined,
  settings: PluginSettings
): string {
  if (!quote) return settings.stealthMode ? `${inst.code} --` : `${inst.name} 加载中...`
  if (settings.stealthMode) {
    return `${inst.code} ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}`
  }
  const arrow = Math.abs(quote.changePercent) < 0.005 ? '' : quote.changePercent > 0 ? '▲' : '▼'
  return `${inst.name} ${formatPrice(quote.price)} ${arrow}${formatPct(quote.changePercent)}`
}

/**
 * 构建底部状态栏：仅显示实际钉选的标的；若尚未钉选则回退到自选列表。
 * 低调模式（stealthMode）下：纯中性灰、无涨跌箭头、仅显示代码与数字。
 */
export function buildStatusBars(
  watchlist: Instrument[],
  pinnedIds: string[],
  quotes: Record<string, Quote>,
  settings: PluginSettings,
  cursorIndex: number
): StatusBarBatch {
  // 底部只承载可交易自选，不把大盘/金油/指数混进状态栏。
  const candidates = watchlist.filter((item) => item.market !== 'INDEX' && item.market !== 'COMMODITY')
  const pinnedCandidates = pinnedIds
    .filter((id, index, all) => all.indexOf(id) === index)
    .map((id) => candidates.find((item) => item.id === id))
    .filter((item): item is Instrument => Boolean(item))
  const slots = (pinnedCandidates.length > 0 ? pinnedCandidates : candidates).slice(
    0,
    MAX_STATUS_BAR_TICKERS
  )

  if (slots.length === 0) {
    return {
      items: [
        {
          id: 'finpulse-slot-1',
          text: settings.stealthMode ? 'metrics: idle' : 'FinPulse · 暂无自选',
          tooltip: '打开 FinPulse 面板添加自选标的',
          tone: 'neutral',
          visible: true,
        },
      ],
    }
  }

  if (pinnedCandidates.length === 0) {
    return {
      items: [
        {
          id: 'finpulse-slot-1',
          text: settings.stealthMode ? 'metrics: unpinned' : 'FinPulse · 未钉选标的',
          tooltip: '在 FinPulse 面板中点击图钉，将标的显示到底部状态栏',
          tone: 'neutral',
          visible: true,
        },
      ],
    }
  }

  if (settings.statusBarMode === 'rotate' && candidates.length > 0) {
    const start = cursorIndex % candidates.length
    const rotated = [...candidates.slice(start), ...candidates.slice(0, start)].slice(
      0,
      MAX_STATUS_BAR_TICKERS
    )
    return {
      items: [buildCombinedBar(rotated, quotes, settings)],
    }
  }

  return {
    items: [buildCombinedBar(slots, quotes, settings)],
  }
}

function buildCombinedBar(
  instruments: Instrument[],
  quotes: Record<string, Quote>,
  settings: PluginSettings
): StatusBarPayload {
  const segments = instruments.map((inst) => {
    const quote = quotes[inst.id]
    if (!quote) return settings.stealthMode ? `${inst.code} --` : `${inst.name} --`
    if (settings.stealthMode) {
      return `${inst.code} ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}`
    }
    return `${inst.name} ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}`
  })
  const lines = [
    settings.stealthMode ? 'Metrics Snapshot' : 'FinPulse 底部自选',
    '',
    ...instruments.map((inst) => {
      const quote = quotes[inst.id]
      return quote
        ? `${settings.stealthMode ? inst.code : inst.name} (${inst.code}) ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}`
        : `${inst.name} (${inst.code}) 行情加载中…`
    }),
  ]
  return {
    id: 'finpulse-slot-1',
    text: limitText(segments.join(' · '), MAX_STATUS_BAR_TEXT_LENGTH),
    tooltip: fitTooltip(lines),
    tone: 'neutral',
    visible: true,
  }
}

function fitTooltip(headerAndEntries: string[]): string {
  const [rawFirst = '', second = '', ...entries] = headerAndEntries
  const first = limitText(rawFirst, MAX_STATUS_BAR_TOOLTIP_LENGTH - 2)
  const header = second === '' ? [first, ''] : [first, second]
  const lines = [...header]

  for (const line of entries) {
    const candidate = [...lines, line].join('\n')
    if (Array.from(candidate).length > MAX_STATUS_BAR_TOOLTIP_LENGTH) break
    lines.push(line)
  }

  const shown = Math.max(0, lines.length - header.length)
  if (shown < entries.length) {
    const remaining = `…另有 ${entries.length - shown} 项`
    while (lines.length > header.length) {
      const candidate = [...lines, remaining].join('\n')
      if (Array.from(candidate).length <= MAX_STATUS_BAR_TOOLTIP_LENGTH) return candidate
      lines.pop()
    }
  }

  return limitText(lines.join('\n'), MAX_STATUS_BAR_TOOLTIP_LENGTH)
}
