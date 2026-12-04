import { dispose, init, type Chart } from 'klinecharts'
import { BOARD_INTERVALS, DEFAULT_BOARD, resolveCandleColors } from '../shared/board.ts'
import type {
  BoardDocument,
  GlobalRegion,
  IndicatorSummary,
  Instrument,
  InstrumentSuggestion,
  KlineInterval,
  KlinePayload,
  MarketType,
  SnapshotPayload,
} from '../shared/types.ts'
import { escapeHtml } from '../shared/html.ts'
import {
  callWorker,
  isEditorSurface,
  isRunningInOrca,
  onThemeChange,
  onDocumentVisibility,
  onWorkerQuotes,
  openBoardDocument,
  type BoardDocumentSession,
} from './bridge.ts'

const MARKET_LABELS: Record<MarketType, string> = {
  CN: 'A股',
  HK: '港股',
  US: '美股',
  ETF: 'ETF',
  INDEX: '指数',
  COMMODITY: '商品',
}

const REGION_META: Record<GlobalRegion, { title: string; tag: string }> = {
  COMMODITY: { title: '黄金与原油', tag: 'Commodities' },
  APAC: { title: '亚太主要指数', tag: 'APAC' },
  AMERICAS: { title: '美洲主要指数', tag: 'Americas' },
  EUROPE: { title: '欧洲主要指数', tag: 'Europe' },
  MACRO: { title: '宏观情绪与美元', tag: 'Macro' },
}

const REGION_ORDER: GlobalRegion[] = ['COMMODITY', 'APAC', 'AMERICAS', 'EUROPE', 'MACRO']

const CN_INDEX_IDS = new Set([
  'CN:sh000300',
  'CN:sh000001',
  'CN:sz399006',
  'CN:sh000688',
  'CN:sh000016',
  'CN:sz399001',
  'CN:sh000905',
  'CN:bj899050',
])

const TAPE_IDS = [
  'CN:sh000001',
  'IDX:^HSI',
  'IDX:^GSPC',
  'IDX:^IXIC',
  'COMMODITY:GC=F',
  'COMMODITY:CL=F',
]

const ICON_PIN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`
const ICON_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`

let snapshot: SnapshotPayload | null = null
let loading = true
let mainView: 'chart' | 'global' = 'chart'
let surfaceTab: 'watchlist' | 'chart' | 'global' = 'watchlist'
let activeFilter: 'ALL' | MarketType = 'ALL'
let activeInterval: KlineInterval = '1d'
const activeIndicators = new Set<string>(['MA', 'VOL', 'MACD'])
let boardDocument: BoardDocumentSession | null = null
let persistBoard = false
let chartDataReady = false
let searchTimer: ReturnType<typeof setTimeout> | null = null
let searchSeq = 0
let suggestions: InstrumentSuggestion[] = []

let chart: Chart | null = null
const subPaneIds = new Map<string, string>()
let chartResizeObserver: ResizeObserver | null = null
let chartResizeFrame = 0
let chartLayoutFrame = 0
let latestBarCount = 0
let followLatestBar = true

function scheduleChartLayout(): void {
  if (chartLayoutFrame) cancelAnimationFrame(chartLayoutFrame)
  chartLayoutFrame = requestAnimationFrame(() => {
    chartLayoutFrame = requestAnimationFrame(() => {
      chartLayoutFrame = 0
      syncChartViewport()
    })
  })
}

function syncChartViewport(): void {
  if (!chart) return
  const el = document.getElementById('kline-canvas')
  if (!el || el.clientWidth < 1 || el.clientHeight < 1) return
  chart.resize()
  if (followLatestBar && latestBarCount > 0) {
    requestAnimationFrame(() => chart?.scrollToDataIndex(latestBarCount - 1))
  }
}

function prepareChartViewport(): void {
  if (!chart) return
  chart.setOffsetRightDistance(44)
  chart.setMaxOffsetRightDistance(600)
  chart.setMaxOffsetLeftDistance(160)
  const plotWidth = Math.max(120, (document.getElementById('kline-canvas')?.clientWidth ?? 0) - 48)
  followLatestBar = true
  chart.setBarSpace(Math.max(3, Math.min(8, plotWidth / 90)))
  const subPaneHeight = window.innerWidth < 520 ? 56 : 64
  for (const [name, paneId] of subPaneIds) {
    if (name === 'KDJ' && window.innerWidth < 520) continue
    chart.setPaneOptions({ id: paneId, height: subPaneHeight })
  }
  scheduleChartLayout()
}

function fmtPrice(v: number | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '--'
  if (v >= 1000) return v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  if (v >= 10) return v.toFixed(2)
  return v.toFixed(3)
}

function fmtSigned(v: number | undefined, suffix = ''): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '--'
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toFixed(2)}${suffix}`
}

function directionClass(changePercent: number | undefined): 'up' | 'down' | 'flat' {
  if (typeof changePercent !== 'number' || Math.abs(changePercent) < 0.005) return 'flat'
  return changePercent > 0 ? 'up' : 'down'
}

function findInstrument(id: string): Instrument | undefined {
  if (!snapshot) return undefined
  return (
    snapshot.watchlist.items.find((i) => i.id === id) ||
    snapshot.globalInstruments.find((i) => i.id === id)
  )
}

function isStealth(): boolean {
  return Boolean(snapshot?.settings.stealthMode)
}

function applyColorScheme(): void {
  if (!snapshot) return
  const isGlobal = snapshot.settings.colorScheme === 'global'
  const stealth = isStealth()

  document.documentElement.classList.toggle('scheme-global', isGlobal)
  document.documentElement.classList.toggle('stealth-mode', stealth)

  const el = document.getElementById('scheme-label')
  if (el) el.textContent = isGlobal ? '绿涨红跌' : '红涨绿跌'

  const stealthBtn = document.getElementById('btn-stealth')
  const stealthLabel = document.getElementById('stealth-label')
  stealthBtn?.classList.toggle('active', stealth)
  if (stealthLabel) stealthLabel.textContent = stealth ? '已低调' : '低调'

  // 低调模式下界面文案脱敏，外观接近普通系统监控面板
  const brandEl = document.getElementById('brand-name')
  if (brandEl) brandEl.textContent = stealth ? 'Metrics' : 'FinPulse'

  applyChartStyles()
}

function isWideSurface(): boolean {
  return isEditorSurface()
}

function syncBoardControls(): void {
  document.querySelectorAll('#interval-group .tv-bar-btn').forEach((button) => {
    button.classList.toggle('active', button.getAttribute('data-interval') === activeInterval)
  })
  document.querySelectorAll('#indicator-group .tv-bar-btn').forEach((button) => {
    button.classList.toggle('active', activeIndicators.has(button.getAttribute('data-ind') || ''))
  })
}

function writeBoardState(): void {
  if (!persistBoard || !boardDocument) return
  boardDocument.change({
    selectedId: snapshot?.watchlist.selectedId,
    interval: activeInterval,
    indicators: [...activeIndicators].sort(),
  })
}

function isBoardVisible(): boolean {
  return !isEditorSurface() || document.visibilityState === 'visible'
}

function applyBoardState(next: BoardDocument): void {
  activeInterval = BOARD_INTERVALS.includes(next.interval) ? next.interval : DEFAULT_BOARD.interval
  activeIndicators.clear()
  for (const indicator of next.indicators) activeIndicators.add(indicator)
  syncBoardControls()
}

function applySurfaceMode(): void {
  document.body.classList.toggle('is-editor-surface', isEditorSurface())
  document.body.classList.toggle('is-board-surface', isEditorSurface())
  if (snapshot) applyColorScheme()

  const footerHint = document.querySelector('.tv-statusbar-hint')
  if (footerHint) {
    footerHint.textContent = isWideSurface()
      ? '宽屏看板 · 与右侧栏和底部状态栏共享同一份自选'
      : '底部状态栏实时联动 · Orca FinPulse'
  }
}

function renderTopTape(): void {
  if (!snapshot) return
  const stealth = isStealth()
  const container = document.getElementById('topbar-tape')!
  container.innerHTML = TAPE_IDS.map((id) => {
    const inst = findInstrument(id)
    if (!inst) return ''
    const q = snapshot!.quotes[id]
    const dir = directionClass(q?.changePercent)
    return `
      <div class="tv-tape-item" data-tape-id="${escapeHtml(id)}" title="${escapeHtml(inst.name)}">
        <span class="tv-tape-name">${escapeHtml(stealth ? inst.code : inst.name)}</span>
        <span class="tv-tape-price">${fmtPrice(q?.price)}</span>
        <span class="tv-tape-pct is-${dir}">${fmtSigned(q?.changePercent, '%')}</span>
      </div>
    `
  }).join('')
}

function renderQuoteHeader(): void {
  if (!snapshot) return
  const stealth = isStealth()
  const inst = findInstrument(snapshot.watchlist.selectedId) || snapshot.watchlist.items[0]
  if (!inst) return

  const quote = snapshot.quotes[inst.id]
  const dir = directionClass(quote?.changePercent)

  document.getElementById('hdr-name')!.textContent = stealth ? inst.code : inst.name
  document.getElementById('hdr-code')!.textContent = stealth ? inst.id : inst.code
  document.getElementById('hdr-market')!.textContent = stealth ? inst.market : MARKET_LABELS[inst.market]
  document.getElementById('hdr-currency')!.textContent = quote?.currency || inst.currency

  const priceEl = document.getElementById('hdr-price')!
  priceEl.textContent = fmtPrice(quote?.price)
  priceEl.className = `tv-main-price is-${dir}`

  const changeEl = document.getElementById('hdr-change')!
  changeEl.textContent = quote
    ? `${fmtSigned(quote.change)} (${fmtSigned(quote.changePercent, '%')})`
    : '--'
  changeEl.className = `tv-main-change is-${dir}`

  const stateEl = document.getElementById('hdr-state')!
  const stateTextEl = document.getElementById('hdr-state-text')!
  const stateMap = stealth
    ? { OPEN: 'ACTIVE', PRE: 'PRE', POST: 'POST', CLOSED: 'IDLE' }
    : { OPEN: '交易中', PRE: '盘前', POST: '盘后', CLOSED: '已休市' }
  stateTextEl.textContent = quote ? stateMap[quote.marketState] : 'SYNC'
  stateEl.classList.toggle('is-open', quote?.marketState === 'OPEN')

  document.getElementById('hdr-open')!.textContent = fmtPrice(quote?.open)
  document.getElementById('hdr-high')!.textContent = fmtPrice(quote?.high)
  document.getElementById('hdr-low')!.textContent = fmtPrice(quote?.low)
  document.getElementById('hdr-prev')!.textContent = fmtPrice(quote?.prevClose)

  const pinBtn = document.getElementById('btn-pin')!
  const pinText = document.getElementById('btn-pin-text')!
  const isPinned = snapshot.watchlist.pinnedIds.includes(inst.id)
  pinBtn.classList.toggle('pinned', isPinned)
  pinText.textContent = isPinned ? (stealth ? 'Pinned' : '已钉选') : (stealth ? 'Pin' : '钉选底部')
}

function renderWatchlist(): void {
  if (!snapshot) return
  const stealth = isStealth()
  const container = document.getElementById('watchlist-rows')!
  const items =
    activeFilter === 'ALL'
      ? snapshot.watchlist.items
      : snapshot.watchlist.items.filter((i) => i.market === activeFilter)

  document.getElementById('watchlist-count')!.textContent = loading ? '…' : String(items.length)

  if (items.length === 0) {
    container.innerHTML = loading
      ? `<div class="tv-list-loading"><span class="tv-spinner"></span><span>正在同步自选与行情…</span></div>`
      : `<div style="padding:24px 12px;text-align:center;color:var(--tv-text-muted);">暂无自选标的</div>`
    return
  }

  container.innerHTML = items
    .map((inst) => {
      const q = snapshot!.quotes[inst.id]
      const dir = directionClass(q?.changePercent)
      const isSelected = snapshot!.watchlist.selectedId === inst.id
      const isPinned = snapshot!.watchlist.pinnedIds.includes(inst.id)
      const changeText = q
        ? `${fmtSigned(q.change)} · ${fmtSigned(q.changePercent, '%')}`
        : '等待行情'

      return `
        <article class="tv-stock-card ${isSelected ? 'selected' : ''}" data-id="${escapeHtml(inst.id)}" title="${escapeHtml(`${inst.name} (${inst.code})`)}">
          <div class="tv-stock-main">
            <div class="tv-wl-info">
              <div class="tv-wl-name-line">
                ${isPinned ? '<span class="tv-wl-pin-dot" title="已钉选到底部状态栏"></span>' : ''}
                <span class="tv-wl-name">${escapeHtml(stealth ? inst.code : inst.name)}</span>
              </div>
              <div class="tv-wl-sub num">
                <span>${stealth ? inst.market : `${inst.code} · ${MARKET_LABELS[inst.market]}`}</span>
                ${isPinned ? '<span class="tv-stock-badge">底部</span>' : ''}
              </div>
            </div>

            <div class="tv-stock-quote num">
              <span class="tv-wl-price">${fmtPrice(q?.price)}</span>
              <span class="tv-wl-pct pill-${dir}">${fmtSigned(q?.changePercent, '%')}</span>
            </div>
          </div>

          <div class="tv-stock-foot">
            <span class="tv-stock-change num is-${dir}">${changeText}</span>
            <div class="tv-stock-actions">
              <button class="tv-op-btn ${isPinned ? 'pinned' : ''}" data-action="pin" data-id="${escapeHtml(inst.id)}" title="${isPinned ? '取消底部钉选' : '钉选到底部状态栏'}">${ICON_PIN}</button>
              <button class="tv-op-btn danger" data-action="remove" data-id="${escapeHtml(inst.id)}" title="移除自选">${ICON_CLOSE}</button>
            </div>
          </div>
        </article>
      `
    })
    .join('')
}

function hideSearchSuggestions(): void {
  const el = document.getElementById('search-suggestions')
  const input = document.getElementById('add-input')
  if (el) el.classList.add('hidden')
  input?.setAttribute('aria-expanded', 'false')
}

function renderSearchSuggestions(): void {
  const input = document.getElementById('add-input') as HTMLInputElement | null
  const el = document.getElementById('search-suggestions')
  if (!input || !el) return
  if (suggestions.length === 0) {
    hideSearchSuggestions()
    return
  }
  el.innerHTML = suggestions
    .map(
      (item, index) => `
        <button type="button" class="tv-suggestion" role="option" data-suggestion-index="${index}">
          <span class="tv-suggestion-main">
            <strong>${escapeHtml(item.name)}</strong>
            <span class="num">${escapeHtml(item.symbol)}</span>
          </span>
          <span class="tv-suggestion-market">${escapeHtml(item.exchange)}</span>
        </button>
      `
    )
    .join('')
  el.classList.remove('hidden')
  input.setAttribute('aria-expanded', 'true')
}

function requestSuggestions(query: string): void {
  if (searchTimer) clearTimeout(searchTimer)
  if (query.trim().length === 0) {
    suggestions = []
    renderSearchSuggestions()
    return
  }
  searchTimer = setTimeout(() => {
    const seq = ++searchSeq
    void callWorker<{ suggestions: InstrumentSuggestion[] }>('finpulse.searchSymbols', {
      query,
    })
      .then((result) => {
        if (seq !== searchSeq) return
        suggestions = result.suggestions ?? []
        renderSearchSuggestions()
      })
      .catch(() => {
        if (seq === searchSeq) {
          suggestions = []
          hideSearchSuggestions()
        }
      })
  }, 180)
}

async function chooseSuggestion(index: number): Promise<void> {
  const suggestion = suggestions[index]
  if (!suggestion) return
  const input = document.getElementById('add-input') as HTMLInputElement
  const errEl = document.getElementById('add-error')!
  errEl.classList.add('hidden')
  try {
    snapshot = await callWorker<SnapshotPayload>('finpulse.addSuggestion', { suggestion })
    input.value = ''
    suggestions = []
    hideSearchSuggestions()
    renderAll()
    await loadChartData()
  } catch (err) {
    errEl.textContent = err instanceof Error ? err.message : String(err)
    errEl.classList.remove('hidden')
  }
}

function renderGlobal(): void {
  if (!snapshot) return
  const stealth = isStealth()
  const container = document.getElementById('global-groups')!

  const renderRegion = (
    title: string,
    tag: string,
    items: Instrument[],
    extraClass = ''
  ): string => {
    if (items.length === 0) return ''

    const rows = items
      .map((inst) => {
        const q = snapshot!.quotes[inst.id]
        const dir = directionClass(q?.changePercent)
        const isOpen = q?.marketState === 'OPEN'
        const dotColor = stealth
          ? 'var(--tv-text-muted)'
          : isOpen
            ? '#089981'
            : 'var(--tv-text-muted)'
        return `
          <div class="tv-table-row" data-global-id="${escapeHtml(inst.id)}" title="${escapeHtml(inst.name)}">
            <div class="tv-tr-name">
              <i class="tv-state-dot" style="background:${dotColor}"></i>
              <span class="tv-tr-title">${escapeHtml(stealth ? inst.code : inst.name)}</span>
              <span class="tv-tr-code num">${stealth ? inst.market : inst.code}</span>
            </div>
            <div class="tv-tr-price num">${fmtPrice(q?.price)}</div>
            <div class="tv-tr-pct num is-${dir}">${fmtSigned(q?.changePercent, '%')}</div>
          </div>
        `
      })
      .join('')

    return `
      <div class="tv-region-box ${extraClass}">
        <div class="tv-region-head">
          <span>${stealth ? tag : title}</span>
          <span class="tv-region-tag">${tag}</span>
        </div>
        <div>${rows}</div>
      </div>
    `
  }

  const cnIndices = snapshot.globalInstruments.filter((i) => CN_INDEX_IDS.has(i.id))
  container.innerHTML =
    renderRegion('A股主要指数', 'A-Shares', cnIndices, 'is-cn') +
    REGION_ORDER.map((region) => {
      const meta = REGION_META[region]
      const items = snapshot!.globalInstruments.filter(
        (i) => i.region === region && !CN_INDEX_IDS.has(i.id)
      )
      return renderRegion(
        meta.title,
        meta.tag,
        items,
        region === 'COMMODITY' ? 'is-cn' : ''
      )
    }).join('')
}

function renderFooter(): void {
  if (!snapshot) return
  const statusEl = document.getElementById('footer-status')!
  const timeStr = snapshot.lastUpdatedAt
    ? new Date(snapshot.lastUpdatedAt).toLocaleTimeString('zh-CN', { hour12: false })
    : '--'
  if (isStealth()) {
    statusEl.textContent = `sync ${timeStr} · stealth (Alt+S)`
  } else {
    statusEl.textContent = isRunningInOrca()
      ? `实时同步 ${timeStr}`
      : `本地预览模式 · ${timeStr}（按 Alt+S 切换低调灰色模式）`
  }
}

function renderAll(): void {
  applyColorScheme()
  applySurfaceMode()
  renderTopTape()
  renderQuoteHeader()
  renderWatchlist()
  renderGlobal()
  renderFooter()
}

function getCssVar(name: string, fallback: string): string {
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return val || fallback
}

function applyChartStyles(): void {
  if (!chart) return
  const stealth = isStealth()
  const isGlobal = snapshot?.settings.colorScheme === 'global'
  const candleColors = resolveCandleColors(stealth, isGlobal)
  const upColor = candleColors.up
  const downColor = candleColors.down
  const flatColor = candleColors.flat
  const gridColor = getCssVar('--tv-border-subtle', '#232733')
  const axisColor = getCssVar('--tv-border', '#2a2e39')
  const panelColor = getCssVar('--tv-panel', '#1e222d')
  const textColor = getCssVar('--tv-text-muted', '#787b86')
  const fgColor = getCssVar('--tv-text', '#d1d4dc')

  const indLines = stealth
    ? [
        { color: '#9ca3af', size: 1.1 },
        { color: '#6b7280', size: 1.1 },
        { color: '#4b5563', size: 1.1 },
        { color: '#374151', size: 1.1 },
      ]
    : [
        { color: '#f59e0b', size: 1.2 },
        { color: '#2962ff', size: 1.2 },
        { color: '#ab47bc', size: 1.2 },
        { color: '#ec407a', size: 1.2 },
      ]

  chart.setStyles({
    grid: {
      horizontal: { color: gridColor, style: 'solid' as never, size: 1 },
      vertical: { color: gridColor, style: 'solid' as never, size: 1 },
    },
    candle: {
      bar: {
        upColor,
        downColor,
        noChangeColor: flatColor,
        upBorderColor: upColor,
        downBorderColor: downColor,
        noChangeBorderColor: flatColor,
        upWickColor: upColor,
        downWickColor: downColor,
        noChangeWickColor: flatColor,
      },
      priceMark: {
        high: { color: textColor },
        low: { color: textColor },
        last: {
          upColor,
          downColor,
          noChangeColor: flatColor,
          text: {
            color: '#ffffff',
          },
        },
      },
      tooltip: {
        text: { color: fgColor, size: 11 },
      },
    },
    indicator: {
      ohlc: {
        upColor,
        downColor,
        noChangeColor: flatColor,
      },
      bars: [
        {
          style: 'fill' as never,
          borderStyle: 'solid' as never,
          borderSize: 1,
          borderDashedValue: [2, 2],
          upColor,
          downColor,
          noChangeColor: flatColor,
        },
      ],
      lines: indLines,
      tooltip: {
        text: { color: fgColor, size: 11 },
      },
    },
    xAxis: {
      axisLine: { color: axisColor },
      tickLine: { color: axisColor },
      tickText: { color: textColor, size: 10.5 },
    },
    yAxis: {
      axisLine: { color: axisColor },
      tickLine: { color: axisColor },
      tickText: { color: textColor, size: 10.5 },
    },
    separator: {
      size: 1,
      color: axisColor,
      activeBackgroundColor: 'rgba(41, 98, 255, 0.25)',
    },
    crosshair: {
      horizontal: {
        line: { color: textColor, style: 'dashed' as never },
        text: { backgroundColor: panelColor, color: fgColor, borderColor: axisColor },
      },
      vertical: {
        line: { color: textColor, style: 'dashed' as never },
        text: { backgroundColor: panelColor, color: fgColor, borderColor: axisColor },
      },
    },
  })
}

function ensureChart(): void {
  const el = document.getElementById('kline-canvas')!
  if (!chart) {
    chart = init(el, {
      locale: 'zh-CN',
      layout: [
        { type: 'candle' as never },
      ],
    })
    if (!chart) console.error('[finpulse] chart init returned null', { width: el.clientWidth, height: el.clientHeight })
    applyChartStyles()
    bindChartFollowReset(el)
    observeChartSize(el)
    prepareChartViewport()
  } else {
    scheduleChartLayout()
  }
  if (chartDataReady) scheduleChartLayout()
}

function observeChartSize(el: HTMLElement): void {
  if (typeof ResizeObserver === 'undefined') return
  chartResizeObserver?.disconnect()
  let width = 0
  let height = 0
  chartResizeObserver = new ResizeObserver(() => {
    const nextWidth = el.clientWidth
    const nextHeight = el.clientHeight
    if (nextWidth < 1 || nextHeight < 1) return
    if (Math.abs(nextWidth - width) < 1 && Math.abs(nextHeight - height) < 1) return
    width = nextWidth
    height = nextHeight
    if (chartResizeFrame) cancelAnimationFrame(chartResizeFrame)
    chartResizeFrame = requestAnimationFrame(() => {
      chartResizeFrame = 0
      syncChartViewport()
    })
  })
  chartResizeObserver.observe(el)
}

function bindChartFollowReset(el: HTMLElement): void {
  el.addEventListener(
    'wheel',
    () => {
      followLatestBar = false
    },
    { capture: true }
  )
  el.addEventListener(
    'mousedown',
    () => {
      followLatestBar = false
    },
    { capture: true }
  )
}

function syncIndicators(): void {
  if (!chart) return

  chart.removeIndicator('candle_pane', 'MA')
  if (activeIndicators.has('MA')) {
    chart.createIndicator(
      { name: 'MA', calcParams: [5, 10, 20, 60] },
      true,
      { id: 'candle_pane' }
    )
  }

  for (const name of ['VOL', 'MACD', 'KDJ']) {
    const existingPane = subPaneIds.get(name)
    if (activeIndicators.has(name) && !existingPane) {
      const paneId = chart.createIndicator(name, false, {
        height: window.innerWidth < 520 ? 56 : 64,
        minHeight: 48,
        dragEnabled: true,
      })
      if (paneId) subPaneIds.set(name, paneId)
    } else if (!activeIndicators.has(name) && existingPane) {
      chart.removeIndicator(existingPane, name)
      subPaneIds.delete(name)
    }
  }
}

function renderIndicatorSummary(summary: IndicatorSummary): void {
  const el = document.getElementById('indicator-summary')!

  const trendCls =
    summary.trendLabel.includes('多头')
      ? 'pill-up'
      : summary.trendLabel.includes('空头')
        ? 'pill-down'
        : 'pill-flat'

  const macdMap = {
    GOLDEN_CROSS: ['金叉', 'pill-up'],
    DEAD_CROSS: ['死叉', 'pill-down'],
    BULLISH: ['多头', 'pill-up'],
    BEARISH: ['空头', 'pill-down'],
    NEUTRAL: ['中性', 'pill-flat'],
  } as const

  const kdjMap = {
    GOLDEN_CROSS: ['金叉', 'pill-up'],
    DEAD_CROSS: ['死叉', 'pill-down'],
    OVERBOUGHT: ['超买', 'pill-down'],
    OVERSOLD: ['超卖', 'pill-up'],
    NEUTRAL: ['中性', 'pill-flat'],
  } as const

  const [macdLabel, macdCls] = summary.macd ? macdMap[summary.macd.signal] : ['--', 'pill-flat']
  const [kdjLabel, kdjCls] = summary.kdj ? kdjMap[summary.kdj.signal] : ['--', 'pill-flat']

  el.innerHTML = `
    <div class="tv-tech-item">
      <span class="tv-tech-label">MA</span>
      <span class="tv-tech-badge ${trendCls}">${escapeHtml(summary.trendLabel)}</span>
      <span class="tv-tech-nums">5:${summary.ma5 ? fmtPrice(summary.ma5) : '--'} / 20:${summary.ma20 ? fmtPrice(summary.ma20) : '--'}</span>
    </div>
    <div class="tv-tech-item">
      <span class="tv-tech-label">MACD</span>
      <span class="tv-tech-badge ${macdCls}">${macdLabel}</span>
      <span class="tv-tech-nums">${summary.macd ? `DIF ${summary.macd.dif.toFixed(2)}  DEA ${summary.macd.dea.toFixed(2)}` : '--'}</span>
    </div>
    <div class="tv-tech-item">
      <span class="tv-tech-label">KDJ</span>
      <span class="tv-tech-badge ${kdjCls}">${kdjLabel}</span>
      <span class="tv-tech-nums">${summary.kdj ? `K ${summary.kdj.k.toFixed(1)}  D ${summary.kdj.d.toFixed(1)}  J ${summary.kdj.j.toFixed(1)}` : '--'}</span>
    </div>
  `
}

async function loadChartData(force = false): Promise<void> {
  if (!snapshot) return
  ensureChart()
  const overlay = document.getElementById('chart-loading')!
  overlay.classList.remove('hidden')
  overlay.querySelector('span:last-child')!.textContent = '加载行情数据...'

  try {
    const payload = await callWorker<KlinePayload>('finpulse.getKline', {
      id: snapshot.watchlist.selectedId,
      interval: activeInterval,
      force,
    })

    ensureChart()
    chart?.applyNewData(
      payload.bars.map((b) => ({
        timestamp: b.timestamp,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: b.volume,
      }))
    )
    latestBarCount = payload.bars.length
    if (chart) {
      if (!chartDataReady) syncIndicators()
      chartDataReady = true
      prepareChartViewport()
    }
    renderIndicatorSummary(payload.summary)
    overlay.classList.add('hidden')
  } catch (err) {
    console.error('[finpulse] kline load failed', err instanceof Error ? err.stack || err.message : err)
    document.getElementById('indicator-summary')!.innerHTML =
      `<span class="tv-tech-label">K 线加载失败：${escapeHtml(err instanceof Error ? err.message : String(err))}</span>`
  } finally {
    overlay.classList.add('hidden')
  }
}

function setMainView(view: 'chart' | 'global'): void {
  mainView = view
  document.getElementById('view-chart')!.classList.toggle('active', view === 'chart')
  document.getElementById('view-global')!.classList.toggle('active', view === 'global')

  if (view === 'chart') {
    requestAnimationFrame(() => {
      if (isBoardVisible()) {
        try {
          ensureChart()
          scheduleChartLayout()
        } catch (err) {
          console.error('[finpulse] chart resize failed', err instanceof Error ? err.stack || err.message : err)
        }
      }
    })
  }
}

function setSurfaceTab(tab: 'watchlist' | 'chart' | 'global'): void {
  surfaceTab = tab
  document.querySelectorAll('.tv-m-tab').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-tab') === tab)
  })
  const sidebar = document.getElementById('pane-watchlist')!
  const main = document.getElementById('pane-main')!
  document.body.dataset.surfaceTab = tab
  sidebar.classList.toggle('surface-active', tab === 'watchlist')
  main.classList.toggle('surface-active', tab !== 'watchlist')
  if (tab === 'chart') {
    setMainView('chart')
    void loadChartData()
  } else if (tab === 'global') {
    setMainView('global')
  }
}

async function selectInstrument(id: string): Promise<void> {
  snapshot = await callWorker<SnapshotPayload>('finpulse.selectSymbol', { id })
  writeBoardState()
  renderAll()
  if (isEditorSurface() || window.innerWidth < 760) {
    setSurfaceTab('chart')
  } else {
    setMainView('chart')
    await loadChartData()
  }
}

function bindEvents(): void {
  document.getElementById('topbar-tape')!.addEventListener('click', (e) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>('[data-tape-id]')
    if (item) void selectInstrument(item.getAttribute('data-tape-id')!)
  })

  document.querySelectorAll('.tv-m-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      setSurfaceTab(btn.getAttribute('data-tab') as 'watchlist' | 'chart' | 'global')
    })
  })

  document.getElementById('add-form')!.addEventListener('submit', async (e) => {
    e.preventDefault()
    const input = document.getElementById('add-input') as HTMLInputElement
    const errEl = document.getElementById('add-error')!
    const symbol = input.value.trim()
    if (!symbol) return
    errEl.classList.add('hidden')
    try {
      snapshot = await callWorker<SnapshotPayload>('finpulse.addSymbol', { symbol })
      input.value = ''
      renderAll()
      await loadChartData()
    } catch (err) {
      errEl.textContent = err instanceof Error ? err.message : String(err)
      errEl.classList.remove('hidden')
    }
  })

  const addInput = document.getElementById('add-input') as HTMLInputElement
  addInput.addEventListener('input', () => requestSuggestions(addInput.value))
  addInput.addEventListener('focus', () => {
    if (suggestions.length > 0) renderSearchSuggestions()
  })
  addInput.addEventListener('blur', () => {
    setTimeout(() => {
      if (!document.querySelector('.tv-search-suggestions')?.matches(':hover')) {
        hideSearchSuggestions()
      }
    }, 120)
  })
  addInput.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      suggestions = []
      hideSearchSuggestions()
      return
    }
    if (e.key === 'Enter' && suggestions.length > 0) {
      e.preventDefault()
      void chooseSuggestion(0)
    }
  })
  document.getElementById('search-suggestions')!.addEventListener('mousedown', (e) => {
    e.preventDefault()
  })
  document.getElementById('search-suggestions')!.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-suggestion-index]')
    if (!button) return
    void chooseSuggestion(Number(button.getAttribute('data-suggestion-index')))
  })
  document.addEventListener('click', (e) => {
    const target = e.target as Node
    if (!document.querySelector('.tv-search')?.contains(target) && !document.getElementById('search-suggestions')?.contains(target)) {
      hideSearchSuggestions()
    }
  })

  document.getElementById('watchlist-rows')!.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement
    const actionBtn = target.closest<HTMLButtonElement>('[data-action]')
    if (actionBtn) {
      e.stopPropagation()
      const action = actionBtn.getAttribute('data-action')
      const id = actionBtn.getAttribute('data-id')!
      if (action === 'pin') {
        snapshot = await callWorker<SnapshotPayload>('finpulse.togglePin', { id })
      } else if (action === 'remove') {
        snapshot = await callWorker<SnapshotPayload>('finpulse.removeSymbol', { id })
      }
      renderAll()
      return
    }

    const row = target.closest<HTMLElement>('.tv-stock-card')
    if (row) {
      await selectInstrument(row.getAttribute('data-id')!)
    }
  })

  document.getElementById('global-groups')!.addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('[data-global-id]')
    if (row) void selectInstrument(row.getAttribute('data-global-id')!)
  })

  document.getElementById('btn-pin')!.addEventListener('click', async () => {
    if (!snapshot) return
    snapshot = await callWorker<SnapshotPayload>('finpulse.togglePin', {
      id: snapshot.watchlist.selectedId,
    })
    renderAll()
  })

  // 低调灰度伪装模式（顶部按钮 + Alt+S / Option+S 快捷键）
  const toggleStealth = async () => {
    if (!snapshot) return
    const next = !snapshot.settings.stealthMode
    snapshot = await callWorker<SnapshotPayload>('finpulse.updateSettings', { stealthMode: next })
    renderAll()
  }
  document.getElementById('btn-stealth')!.addEventListener('click', () => void toggleStealth())
  window.addEventListener('keydown', (e) => {
    if (e.altKey && (e.key === 's' || e.key === 'S' || e.code === 'KeyS')) {
      e.preventDefault()
      void toggleStealth()
    }
  })

  document.getElementById('btn-scheme')!.addEventListener('click', async () => {
    if (!snapshot) return
    const next = snapshot.settings.colorScheme === 'cn' ? 'global' : 'cn'
    snapshot = await callWorker<SnapshotPayload>('finpulse.updateSettings', { colorScheme: next })
    renderAll()
  })

  document.getElementById('btn-refresh')!.addEventListener('click', async () => {
    const btn = document.getElementById('btn-refresh')!
    btn.classList.add('spinning')
    try {
      snapshot = await callWorker<SnapshotPayload>('finpulse.refreshNow')
      renderAll()
      if (mainView === 'chart') await loadChartData(true)
    } finally {
      setTimeout(() => btn.classList.remove('spinning'), 300)
    }
  })

  document.getElementById('interval-group')!.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.tv-bar-btn')
    if (!btn) return
    activeInterval = btn.getAttribute('data-interval') as KlineInterval
    document.querySelectorAll('#interval-group .tv-bar-btn').forEach((b) => {
      b.classList.toggle('active', b === btn)
    })
    writeBoardState()
    void loadChartData()
  })

  document.getElementById('indicator-group')!.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('.tv-bar-btn')
    if (!btn) return
    const ind = btn.getAttribute('data-ind')!
    if (activeIndicators.has(ind)) {
      activeIndicators.delete(ind)
    } else {
      activeIndicators.add(ind)
    }
    btn.classList.toggle('active', activeIndicators.has(ind))
    if (chartDataReady) syncIndicators()
    writeBoardState()
  })

  window.addEventListener('resize', () => {
    applySurfaceMode()
    scheduleChartLayout()
    if (window.innerWidth >= 760 && !isEditorSurface() && surfaceTab === 'watchlist') {
      ensureChart()
    }
  })

  window.addEventListener('beforeunload', () => {
    chartResizeObserver?.disconnect()
    const el = document.getElementById('kline-canvas')
    if (el) dispose(el)
  })
}

async function bootstrap(): Promise<void> {
  const editor = await openBoardDocument()
  if (editor) {
    boardDocument = editor
    persistBoard = !editor.readOnly
    applyBoardState(editor.value)
    editor.onReplace((next) => {
      applyBoardState(next)
      if (snapshot && mainView === 'chart') void loadChartData()
    })
  }

  bindEvents()
  setSurfaceTab(isEditorSurface() ? 'chart' : 'watchlist')
  onThemeChange(() => {
    applyChartStyles()
  })
  onDocumentVisibility(() => {
    if (document.visibilityState === 'visible' && mainView === 'chart') {
      scheduleChartLayout()
    }
  })
  onWorkerQuotes((fresh) => {
    if (snapshot && fresh.lastUpdatedAt < snapshot.lastUpdatedAt) return
    snapshot = fresh
    loading = false
    if (boardDocument?.value.selectedId && boardDocument.value.selectedId !== fresh.watchlist.selectedId) {
      void callWorker<SnapshotPayload>('finpulse.selectSymbol', {
        id: boardDocument.value.selectedId,
      })
        .then((selected) => {
          snapshot = selected
          renderAll()
          if (mainView === 'chart') void loadChartData()
        })
        .catch(() => undefined)
      return
    }
    renderAll()
  })

  loading = true
  applySurfaceMode()
  renderAll()
  try {
    snapshot = await callWorker<SnapshotPayload>('finpulse.getSnapshot')
    loading = false
    renderAll()
    setSurfaceTab(isEditorSurface() ? 'chart' : 'watchlist')
    if (isEditorSurface()) await loadChartData()
  } catch (err) {
    console.error('[finpulse] bootstrap failed', err instanceof Error ? err.stack || err.message : err)
    loading = false
    const el = document.getElementById('watchlist-rows')!
    el.innerHTML = `<div class="tv-list-loading">行情加载失败：${escapeHtml(err instanceof Error ? err.message : String(err))}</div>`
  }
}

void bootstrap().catch((err) => {
  console.error('[finpulse] fatal bootstrap error', err instanceof Error ? err.stack || err.message : err)
  const el = document.getElementById('watchlist-rows')
  if (el) el.innerHTML = `<div class="tv-list-loading">初始化失败：请打开 Orca 插件日志</div>`
})
