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

/**
 * 构建底部主状态栏（钉选标的或自选轮播）及悬停全量自选 Tooltip
 * 低调模式（stealthMode）下：纯中性灰、无涨跌箭头、仅显示代码与数字
 */
export function buildPrimaryStatusBar(
  watchlist: Instrument[],
  pinnedIds: string[],
  quotes: Record<string, Quote>,
  settings: PluginSettings,
  cursorIndex: number
): StatusBarPayload {
  const candidates =
    settings.statusBarMode === 'rotate'
      ? watchlist
      : watchlist.filter((item) => pinnedIds.includes(item.id))

  const pool = candidates.length > 0 ? candidates : watchlist
  if (pool.length === 0) {
    return {
      id: 'finpulse-ticker',
      text: limitText(
        settings.stealthMode ? 'metrics: idle' : 'FinPulse · 暂无自选',
        MAX_STATUS_BAR_TEXT_LENGTH
      ),
      tooltip: '打开 FinPulse 面板添加自选标的',
      tone: 'neutral',
      visible: true,
    }
  }

  const active = pool[cursorIndex % pool.length]
  const quote = quotes[active.id]

  let text: string
  if (!quote) {
    text = settings.stealthMode ? `${active.code} --` : `${active.name} 加载中...`
  } else if (settings.stealthMode) {
    // 极简伪装：无中文、无红绿、无箭头，混在开发状态栏里像普通指标
    text = `${active.code} ${formatPrice(quote.price)} ${formatPct(quote.changePercent)}`
  } else {
    const arrow = Math.abs(quote.changePercent) < 0.005 ? '' : quote.changePercent > 0 ? '▲' : '▼'
    text = `${active.name} ${formatPrice(quote.price)} ${arrow}${formatPct(quote.changePercent)}`
  }

  const tooltipHeader = [
    settings.stealthMode ? 'Metrics Snapshot (Click to cycle)' : 'FinPulse 实时自选（点击切换底部标的）',
    '',
  ]
  const tooltipEntries: string[] = []
  for (const item of watchlist) {
    const q = quotes[item.id]
    const label = settings.stealthMode ? item.code : `${item.name} (${item.code})`
    const pinMark = pinnedIds.includes(item.id) ? (settings.stealthMode ? '* ' : '📌 ') : '  '
    if (q) {
      tooltipEntries.push(`${pinMark}${label}: ${formatPrice(q.price)} ${formatPct(q.changePercent)}`)
    } else {
      tooltipEntries.push(`${pinMark}${label}: --`)
    }
  }
  const tooltip = fitTooltip([...tooltipHeader, ...tooltipEntries])

  return {
    id: 'finpulse-ticker',
    text: limitText(text, MAX_STATUS_BAR_TEXT_LENGTH),
    tooltip,
    tone: quote ? resolveTone(quote.changePercent, settings) : 'neutral',
    visible: true,
  }
}

/**
 * 构建底部第二槽位：黄金 + 原油 + 核心大盘脉搏
 */
export function buildMacroStatusBar(
  quotes: Record<string, Quote>,
  settings: PluginSettings
): StatusBarPayload {
  if (!settings.showMacroBar) {
    return {
      id: 'finpulse-macro',
      text: '',
      tooltip: '',
      tone: 'neutral',
      visible: false,
    }
  }

  const gold = quotes['COMMODITY:GC=F']
  const wti = quotes['COMMODITY:CL=F']
  const sh = quotes['CN:sh000001']
  const spx = quotes['IDX:^GSPC']

  const segments: string[] = []
  if (gold) {
    const label = settings.stealthMode ? 'GC' : '金'
    segments.push(`${label} ${formatPrice(gold.price)} ${formatPct(gold.changePercent)}`)
  }
  if (wti) {
    const label = settings.stealthMode ? 'CL' : '油'
    segments.push(`${label} ${formatPrice(wti.price)} ${formatPct(wti.changePercent)}`)
  }
  if (segments.length === 0 && sh) {
    const label = settings.stealthMode ? 'SH' : '沪指'
    segments.push(`${label} ${formatPrice(sh.price)} ${formatPct(sh.changePercent)}`)
  }

  const tooltipLines = [
    settings.stealthMode ? 'Global Indices & Commodities' : '全球核心大盘 & 黄金原油',
    '',
  ]
  const macroList = [
    { label: settings.stealthMode ? 'GC=F' : 'COMEX黄金', q: gold },
    { label: settings.stealthMode ? 'CL=F' : 'WTI原油', q: wti },
    { label: settings.stealthMode ? 'BZ=F' : '布伦特原油', q: quotes['COMMODITY:BZ=F'] },
    { label: settings.stealthMode ? '000001' : '上证指数', q: sh },
    { label: settings.stealthMode ? 'HSI' : '恒生指数', q: quotes['IDX:^HSI'] },
    { label: settings.stealthMode ? 'SPX' : '标普500', q: spx },
    { label: settings.stealthMode ? 'IXIC' : '纳斯达克', q: quotes['IDX:^IXIC'] },
  ]
  for (const row of macroList) {
    if (row.q) {
      tooltipLines.push(
        `${row.label}: ${formatPrice(row.q.price)}  ${formatPct(row.q.changePercent)}`
      )
    }
  }

  return {
    id: 'finpulse-macro',
    text: limitText(
      segments.length > 0
        ? segments.join(' · ')
        : settings.stealthMode
          ? 'sync...'
          : '金油/大盘加载中...',
      MAX_STATUS_BAR_TEXT_LENGTH
    ),
    tooltip: fitTooltip(tooltipLines),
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
