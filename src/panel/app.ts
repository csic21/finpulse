import {
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts'
import { BOARD_INTERVALS, DEFAULT_BOARD, resolveCandleColors } from '../shared/board.ts'
import {
  calculateKDJ,
  calculateMACD,
  calculateSMA,
  sanitizeVolumeValues,
  summarizeIndicators,
} from '../shared/indicators.ts'
import type {
  AShareBoard,
  AShareBoardPayload,
  AShareBoardStock,
  AShareBoardsPayload,
  BoardDocument,
  CompanyProfile,
  GlobalRegion,
  IndicatorSummary,
  Instrument,
  InstrumentSuggestion,
  KlineBar,
  KlineInterval,
  KlinePayload,
  MarketType,
  SnapshotPayload,
  ValuationMetric,
} from '../shared/types.ts'
import { escapeHtml } from '../shared/html.ts'
import { layoutTreemap } from '../shared/treemap.ts'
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

const NARROW_TAPE_IDS = ['CN:sh000001', 'CN:sh000300', 'CN:sh000688']
const NARROW_TAPE_LABELS: Record<string, string> = {
  'CN:sh000001': '上证',
  'CN:sh000300': '沪深300',
  'CN:sh000688': '科创50',
}

const ICON_PIN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`
const ICON_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`

let snapshot: SnapshotPayload | null = null
let loading = true
type SurfaceTab = 'watchlist' | 'chart' | 'sectors' | 'global'
type MainView = 'chart' | 'sectors' | 'global'
let mainView: MainView = 'chart'
let surfaceTab: SurfaceTab = 'watchlist'
const initialTabOverride = (() => {
  const tab = new URLSearchParams(window.location.search).get('tab')
  return tab === 'chart' || tab === 'sectors' || tab === 'global' || tab === 'watchlist'
    ? (tab as SurfaceTab)
    : null
})()
let activeFilter: 'ALL' | MarketType = 'ALL'
let activeInterval: KlineInterval = '1d'
const activeIndicators = new Set<string>(['MA', 'VOL'])
let boardDocument: BoardDocumentSession | null = null
let persistBoard = false
let chartDataReady = false
let searchTimer: ReturnType<typeof setTimeout> | null = null
let searchSeq = 0
let suggestions: InstrumentSuggestion[] = []

let boardData: AShareBoardsPayload | null = null
let boardDataLoading = false
let boardDataError = ''
let boardRequestSeq = 0
let boardLastLoadedAt = 0
let boardRenderedKey = ''
let activeBoard: AShareBoard | null = null
let activeBoardData: AShareBoardPayload | null = null
let activeBoardLoading = false
let activeBoardError = ''
let boardStockRequestSeq = 0
let boardHeatMetric: 'volume' | 'amount' | 'turnoverRate' = 'amount'
let boardViewMode: 'heat' | 'rank' = 'heat'
const boardStockPreviews = new Map<string, AShareBoardStock[]>()
const boardStockPreviewInFlight = new Set<string>()
let boardResizeObserver: ResizeObserver | null = null
let boardResizeFrame = 0
let boardHeatAspect = 58

let chart: IChartApi | null = null
let candleSeries: ISeriesApi<'Candlestick'> | null = null
let volumeSeries: ISeriesApi<'Histogram'> | null = null
const maSeries = new Map<number, ISeriesApi<'Line'>>()
const subPaneIds = new Map<string, number>()
let macdSeries: {
  hist: ISeriesApi<'Histogram'>
  dif: ISeriesApi<'Line'>
  dea: ISeriesApi<'Line'>
} | null = null
let kdjSeries: {
  k: ISeriesApi<'Line'>
  d: ISeriesApi<'Line'>
  j: ISeriesApi<'Line'>
} | null = null
let chartBars: KlineBar[] = []
let chartPaneCount = 0
let chartLayoutFrame = 0
let followLatestBar = true
let chartHookupKey = ''
let chartWheelFrame = 0
let chartWheelAnchor = 0
let chartWheelDelta = 0
let chartColorKey = ''
let chartDataPaused = false
let companyProfile: CompanyProfile | null = null
let companyLoading = false
let companyRequestSeq = 0
let activeResearchTab: 'overview' | 'finance' | 'news' = 'overview'
const initialCompactViewport = window.innerWidth < 760 || window.innerHeight < 760
let researchCollapsed = initialCompactViewport
let researchCollapsedAuto = initialCompactViewport
let researchLayoutOverride = false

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
  syncResearchForViewport()
  syncIndicatorPaneVisibility()
  syncPaneSizes()
  syncIndicatorButtons()
  applyVolumeScale(el.clientHeight)
  if (followLatestBar && chartBars.length > 0) chart.timeScale().scrollToRealTime()
}

function prepareChartViewport(): void {
  if (!chart) return
  const canvas = document.getElementById('kline-canvas')
  const displayWidth = chart.paneSize(0).width || canvas?.clientWidth || 520
  const displayHeight = canvas?.clientHeight ?? 0
  followLatestBar = true
  syncIndicatorPaneVisibility()
  syncPaneSizes()
  syncIndicatorButtons()
  applyVolumeScale(displayHeight)
  const plotWidth = Math.max(120, displayWidth - 48)
  chart.applyOptions({
    timeScale: {
      barSpacing: Math.max(2, Math.min(8, plotWidth / 90)),
      rightOffset: Math.max(2, Math.min(8, plotWidth / 220)),
      tickMarkFormatter: (time: UTCTimestamp) =>
        formatChartTime(
          Number(time),
          activeInterval !== '1d' && activeInterval !== '1wk' && activeInterval !== '1mo'
        ),
    },
  })
  scheduleChartLayout()
}

function applyVolumeScale(canvasHeight: number): void {
  if (!chart || !volumeSeries) return
  const volumeVisible = activeIndicators.has('VOL')
  volumeSeries.applyOptions({ visible: volumeVisible })
  chart.priceScale('right').applyOptions({
    scaleMargins: { top: 0.06, bottom: volumeVisible ? 0.24 : 0.06 },
  })
  if (!volumeVisible) return
  const topMargin = canvasHeight < 420 ? 0.84 : canvasHeight < 720 ? 0.8 : 0.78
  chart.priceScale('volume', 0).applyOptions({
    scaleMargins: { top: topMargin, bottom: 0 },
  })
}

function syncPaneSizes(): void {
  if (!chart) return
  const canvasHeight = document.getElementById('kline-canvas')?.clientHeight ?? 0
  const compact = (document.getElementById('kline-canvas')?.clientWidth ?? 0) < 600
  const paneCount = Math.max(1, chartPaneCount)
  const subPaneHeight = resolveSubPaneHeight(canvasHeight, paneCount - 1, compact)
  const mainHeight = Math.max(140, canvasHeight - subPaneHeight * (paneCount - 1) - 24)
  chart.panes()[0]?.setHeight(mainHeight)
  for (const paneIndex of subPaneIds.values()) {
    chart.panes()[paneIndex]?.setHeight(subPaneHeight)
  }
}

function remapPaneIndexes(removed: number): void {
  for (const [name, index] of subPaneIds) {
    if (index > removed) subPaneIds.set(name, index - 1)
  }
}

function syncResearchForViewport(): void {
  if (researchLayoutOverride) return
  const compact = window.innerWidth < 760 || window.innerHeight < 760
  if (compact === researchCollapsed && compact === researchCollapsedAuto) return
  if (compact && researchCollapsed) {
    researchCollapsedAuto = true
    return
  }
  if (compact && !researchCollapsed) {
    researchCollapsed = true
    researchCollapsedAuto = true
    renderResearch()
    return
  }
  if (!compact && researchCollapsed && researchCollapsedAuto) {
    researchCollapsed = false
    researchCollapsedAuto = false
    renderResearch()
  }
}

/**
 * 主图至少保留约 140px；高度不足时先压缩副图，再隐藏副图，避免成交量把 K 线挤成一条线。
 */
function resolveSubPaneHeight(
  canvasHeight: number,
  paneCount: number,
  compact: boolean
): number {
  if (paneCount < 1 || canvasHeight < 1) return compact ? 44 : 52
  const preferred = compact ? 42 : 48
  const reservedForMain = 140
  const xAxisHeight = 24
  const separatorHeight = 1
  const available = canvasHeight - reservedForMain - xAxisHeight - separatorHeight * paneCount
  const perPane = Math.floor(available / paneCount)
  return Math.max(28, Math.min(preferred, perPane))
}

function syncIndicatorPaneVisibility(): void {
  if (!chart) return
  const canvasHeight = document.getElementById('kline-canvas')?.clientHeight ?? 0
  const canShowOptionalPanes = canvasHeight >= 380

  if (!canShowOptionalPanes) return
  syncIndicatorSeries({ allowAdd: true })
}

function syncIndicatorButtons(): void {
  document.querySelectorAll<HTMLElement>('#indicator-group [data-ind]').forEach((button) => {
    const name = button.getAttribute('data-ind')
    if (!name) return
    button.classList.toggle('active', activeIndicators.has(name))
    const paneHidden =
      chartDataReady &&
      (name === 'MACD' || name === 'KDJ') &&
      activeIndicators.has(name) &&
      !subPaneIds.has(name)
    button.classList.toggle('is-compact-hidden', paneHidden)
  })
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

function fmtCompact(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--'
  const abs = Math.abs(value)
  if (abs >= 1e12) return `${(value / 1e12).toFixed(2)}万亿`
  if (abs >= 1e8) return `${(value / 1e8).toFixed(2)}亿`
  if (abs >= 1e4) return `${(value / 1e4).toFixed(1)}万`
  return Math.round(value).toLocaleString('zh-CN')
}

function fmtPercent(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--'
  return `${value.toFixed(2)}%`
}

function fmtVolume(value: number | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--'
  const abs = Math.abs(value)
  if (abs >= 1e8) return `${(value / 1e8).toFixed(2)}亿手`
  if (abs >= 1e4) return `${(value / 1e4).toFixed(1)}万手`
  return `${Math.round(value).toLocaleString('zh-CN')}手`
}

function directionClass(changePercent: number | undefined): 'up' | 'down' | 'flat' {
  if (typeof changePercent !== 'number' || Math.abs(changePercent) < 0.005) return 'flat'
  return changePercent > 0 ? 'up' : 'down'
}

function heatLevel(changePercent: number | undefined): number {
  if (typeof changePercent !== 'number' || !Number.isFinite(changePercent)) return 0
  const magnitude = Math.abs(changePercent)
  if (magnitude < 0.2) return 0
  if (magnitude < 1) return 1
  if (magnitude < 2.5) return 2
  return 3
}

function heatClass(changePercent: number | undefined): string {
  const direction = directionClass(changePercent)
  if (direction === 'flat') return 'is-flat heat-0'
  return `is-${direction} heat-${heatLevel(changePercent)}`
}

function formatHeatTimestamp(timestamp: number | undefined): string {
  if (!timestamp) return '--:--'
  return new Date(timestamp).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function formatRelativeTime(timestamp: number): string {
  const diff = Math.max(0, Date.now() - timestamp)
  const minutes = Math.floor(diff / 60_000)
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days} 天前`
  return new Date(timestamp).toLocaleDateString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
  })
}

function formatPublishedAt(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function reportLabel(profile: CompanyProfile): string {
  return profile.fundamentals?.reportDate
    ? `${profile.fundamentals.reportLabel || '最新报告期'} · ${profile.fundamentals.reportDate}`
    : profile.fundamentals?.reportLabel || '最新报告期'
}

function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/`/g, '&#96;').replace(/'/g, '&#39;')
}

function compactNumber(value: number | null | undefined, currency = ''): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1_000_000_000_000) return `${sign}${(abs / 1_000_000_000_000).toFixed(2)}万亿`
  if (abs >= 100_000_000) return `${sign}${(abs / 100_000_000).toFixed(2)}亿`
  if (abs >= 10_000) return `${sign}${(abs / 10_000).toFixed(2)}万`
  return `${sign}${abs.toLocaleString('zh-CN', { maximumFractionDigits: abs >= 1 ? 2 : 3 })}${currency}`
}

function ratio(value: number | null | undefined, suffix = '%'): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '--'
  return `${value.toFixed(2)}${suffix}`
}

function valuationCards(profile: CompanyProfile): ValuationMetric[] {
  const f = profile.fundamentals
  if (profile.market === 'ETF') {
    const u = profile.underlying
    return [
      { label: '跟踪标的', value: u ? u.name : '--', hint: u?.code },
      {
        label: '标的PE-TTM',
        value: typeof u?.peTtm === 'number' ? `${u.peTtm.toFixed(2)}x` : '--',
        hint: u ? '指数口径' : '未映射宽基',
      },
      { label: 'ETF规模', value: compactNumber(f?.marketCap), hint: profile.currency },
      {
        label: '标的点位',
        value:
          typeof u?.price === 'number'
            ? u.price.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
            : '--',
      },
    ]
  }
  return [
    { label: '总市值', value: compactNumber(f?.marketCap), hint: profile.currency },
    {
      label: 'PE-TTM',
      value:
        typeof f?.peTtm === 'number'
          ? `${f.peTtm.toFixed(2)}x`
          : '--',
    },
    {
      label: 'PB',
      value:
        typeof f?.pbTtm === 'number'
          ? `${f.pbTtm.toFixed(2)}x`
          : typeof f?.marketCap === 'number' && typeof f.totalEquity === 'number' && f.totalEquity > 0
            ? `${(f.marketCap / f.totalEquity).toFixed(2)}x`
            : '--',
    },
    { label: 'ROE', value: ratio(f?.roe) },
  ]
}

function financeRows(f: NonNullable<CompanyProfile['fundamentals']>): string {
  const rows = [
    ['营业收入', compactNumber(f.totalRevenue)],
    ['营收同比', ratio(f.revenueGrowth)],
    ['归母净利', compactNumber(f.netIncome)],
    ['净利同比', ratio(f.profitGrowth)],
    ['EPS', typeof f.eps === 'number' ? f.eps.toFixed(2) : '--'],
    ['TTM EPS', typeof f.epsTtm === 'number' ? f.epsTtm.toFixed(2) : '--'],
    ['每股净资产', typeof f.bookValuePerShare === 'number' ? f.bookValuePerShare.toFixed(2) : '--'],
    ['毛利率', ratio(f.grossMargin)],
    ['净利率', ratio(f.netMargin)],
    ['资产负债率', ratio(f.debtToAsset)],
    ['股息率', ratio(f.dividendYield)],
  ]
  return rows
    .map(
      ([label, value]) =>
        `<tr><th scope="row">${escapeHtml(label)}</th><td class="num">${escapeHtml(value)}</td></tr>`
    )
    .join('')
}

function renderResearch(): void {
  const panel = document.getElementById('research-panel')
  const body = document.getElementById('research-body')
  const meta = document.getElementById('research-meta')
  if (!panel || !body || !meta) return

  const inst = findInstrument(snapshot?.watchlist.selectedId || '')
  const isEntity =
    inst &&
    (inst.market === 'CN' || inst.market === 'ETF' || inst.market === 'HK' || inst.market === 'US')
  panel.classList.toggle('is-collapsed', researchCollapsed)
  panel.classList.toggle('is-entity', Boolean(isEntity))
  const collapseBtn = document.getElementById('btn-research-collapse')
  collapseBtn?.setAttribute('aria-expanded', String(!researchCollapsed))

  document.querySelectorAll<HTMLElement>('[data-research-tab]').forEach((button) => {
    const active = button.dataset.researchTab === activeResearchTab
    button.classList.toggle('active', active)
    button.setAttribute('aria-selected', String(active))
  })

  if (inst?.market === 'INDEX') {
    const quote = snapshot?.quotes[inst.id]
    const pe =
      typeof quote?.trailingPE === 'number' ? `${quote.trailingPE.toFixed(2)}x` : '--'
    body.innerHTML = `
      <div class="tv-valuation-grid">
        <div class="tv-valuation-cell">
          <span class="tv-valuation-label">指数PE-TTM</span>
          <span class="tv-valuation-value num">${escapeHtml(pe)}</span>
          <span class="tv-valuation-hint">腾讯行情口径</span>
        </div>
        <div class="tv-valuation-cell">
          <span class="tv-valuation-label">点位</span>
          <span class="tv-valuation-value num">${quote ? quote.price.toLocaleString('zh-CN', { maximumFractionDigits: 2 }) : '--'}</span>
        </div>
      </div>
      <p class="tv-company-description">指数本身没有公司财务报表；PE 为成分股整体估值口径，与个股 PE-TTM 计算口径可能不同。</p>`
    meta.textContent = `${inst.name} · 指数PE · 来源 腾讯行情`
    return
  }
  if (!isEntity) {
    body.innerHTML = `<div class="tv-research-empty">商品暂无财务与估值口径，可继续查看行情与图表。</div>`
    meta.textContent = '市场资料'
    return
  }
  if (companyLoading && !companyProfile) {
    body.innerHTML = `<div class="tv-research-loading"><span class="tv-spinner"></span><span>正在读取公司资料…</span></div>`
    meta.textContent = '估值与资讯同步中'
    return
  }
  if (!companyProfile) {
    body.innerHTML = `
      <div class="tv-research-empty">
        暂未取得 ${escapeHtml(inst.name)} 的公司资料。
        <button id="btn-research-retry" class="tv-btn-ghost" type="button">重试</button>
      </div>
    `
    meta.textContent = '数据暂不可用'
    return
  }

  const profile = companyProfile
  const fundamentals = profile.fundamentals
  if (activeResearchTab === 'finance') {
    if (inst.market === 'ETF') {
      const u = profile.underlying
      if (!u) {
        body.innerHTML = `<div class="tv-research-empty">ETF 本身没有上市公司财务报表；该 ETF 未映射到宽基标的指数，暂无标的 PE 口径（主题/商品 ETF 需另行接入跟踪标的）。</div>`
      } else {
        const rows: Array<[string, string]> = [
          ['跟踪标的', `${u.name}（${u.code}）`],
          ['标的PE-TTM', typeof u.peTtm === 'number' ? `${u.peTtm.toFixed(2)}x` : '--'],
          [
            '标的点位',
            typeof u.price === 'number'
              ? u.price.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
              : '--',
          ],
          ['ETF规模', compactNumber(fundamentals?.marketCap)],
        ]
        body.innerHTML = `<div class="tv-finance-scroll" tabindex="0" role="region" aria-label="标的估值">
          <table class="tv-finance-table">
            <caption>标的估值 · ${escapeHtml(u.name)}</caption>
            <thead>
              <tr><th scope="col">指标</th><th scope="col">数值</th></tr>
            </thead>
            <tbody>
              ${rows
                .map(
                  ([label, value]) =>
                    `<tr><th scope="row">${escapeHtml(label)}</th><td class="num">${escapeHtml(value)}</td></tr>`
                )
                .join('')}
            </tbody>
          </table>
          <p class="tv-company-description">PE 为跟踪标的指数口径（腾讯行情），不是基金自身估值；ETF 本身无营收/净利润等公司财务指标。</p>
        </div>`
      }
    } else {
      body.innerHTML = fundamentals
        ? `<div class="tv-finance-scroll" tabindex="0" role="region" aria-label="财务指标">
          <table class="tv-finance-table">
            <caption>财务摘要 · ${escapeHtml(reportLabel(profile))}</caption>
            <thead>
              <tr><th scope="col">指标</th><th scope="col">数值</th></tr>
            </thead>
            <tbody>
              ${financeRows(fundamentals)}
            </tbody>
          </table>
        </div>`
        : `<div class="tv-research-empty">暂无可用的财务报表数据。</div>`
    }
  } else if (activeResearchTab === 'news') {
    body.innerHTML = profile.news.length
      ? `<ul class="tv-news-list">
          ${profile.news
            .map(
              (item) => `<li class="tv-news-item">
                <a class="tv-news-link" href="${escapeAttribute(item.url)}" target="_blank" rel="noopener noreferrer">
                  <span class="tv-news-title">${escapeHtml(item.title)}</span>
                  <span class="tv-news-meta">
                    <span>${escapeHtml(item.source)}</span>
                    ${item.publishedAt ? `<time datetime="${new Date(item.publishedAt).toISOString()}" title="${escapeHtml(formatPublishedAt(item.publishedAt))}">${formatRelativeTime(item.publishedAt)}</time>` : ''}
                  </span>
                </a>
              </li>`
            )
            .join('')}
        </ul>`
      : `<div class="tv-research-empty">暂未检索到近期资讯或公告。</div>`
  } else {
    const valuation = valuationCards(profile).map(
      (item) => `<div class="tv-valuation-cell">
        <span class="tv-valuation-label">${escapeHtml(item.label)}</span>
        <span class="tv-valuation-value num">${escapeHtml(item.value)}</span>
        ${item.hint ? `<span class="tv-valuation-hint">${escapeHtml(item.hint)}</span>` : ''}
      </div>`
    ).join('')
    const previewNews = profile.news.slice(0, 2)
    body.innerHTML = `
      <div class="tv-valuation-grid">${valuation}</div>
      <div class="tv-company-copy">
        <div class="tv-company-title-row">
          <span class="tv-section-title">${profile.market === 'ETF' ? '标的与简介' : '公司资料'}</span>
          ${profile.profile.industry ? `<span class="tv-company-industry">${escapeHtml(profile.profile.industry)}</span>` : ''}
        </div>
        <p class="tv-company-description">${escapeHtml(profile.profile.description || (profile.market === 'ETF' ? (profile.underlying ? `ETF 跟踪 ${profile.underlying.name}（${profile.underlying.code}）；标的PE-TTM 为指数口径（腾讯行情）。` : 'ETF 跟踪标的未映射宽基指数，暂无标的 PE。') : '暂无公司简介，财务与资讯数据仍可查看。'))}</p>
        ${profile.profile.website ? `<a class="tv-company-site" href="${escapeAttribute(profile.profile.website)}" target="_blank" rel="noopener noreferrer">访问官网 ↗</a>` : ''}
      </div>
      ${
        previewNews.length
          ? `<div class="tv-company-news">
              <div class="tv-section-title">最新动态</div>
              ${previewNews
                .map(
                  (item) => `<a class="tv-company-news-item" href="${escapeAttribute(item.url)}" target="_blank" rel="noopener noreferrer">
                    <span class="tv-company-news-title">${escapeHtml(item.title)}</span>
                    <span class="tv-company-news-meta">${escapeHtml(item.source)}${item.publishedAt ? ` · ${formatRelativeTime(item.publishedAt)}` : ''}</span>
                  </a>`
                )
                .join('')}
            </div>`
          : ''
      }
    `
  }

  const sourceLabel =
    profile.sources.fundamentals === 'nasdaq'
      ? 'Nasdaq'
      : profile.sources.fundamentals === 'eastmoney'
        ? '东方财富'
        : profile.sources.fundamentals === 'tencent'
          ? '腾讯行情'
        : '公开数据'
  meta.textContent =
    profile.market === 'ETF' && profile.underlying
      ? `${profile.underlying.name} · 标的PE-TTM · 来源 腾讯行情`
      : `${reportLabel(profile)} · ${profile.currency} · 来源 ${sourceLabel}`
  document.getElementById('btn-research-retry')?.addEventListener('click', () => {
    void loadCompanyProfile()
  })
}

async function loadCompanyProfile(force = false): Promise<void> {
  if (!snapshot) return
  const inst = findInstrument(snapshot.watchlist.selectedId)
  if (!inst || (inst.market !== 'CN' && inst.market !== 'ETF' && inst.market !== 'HK' && inst.market !== 'US')) {
    companyProfile = null
    companyLoading = false
    renderResearch()
    return
  }
  const seq = ++companyRequestSeq
  companyLoading = true
  if (force) companyProfile = null
  renderResearch()
  try {
    const profile = await callWorker<CompanyProfile>('finpulse.getCompany', {
      id: inst.id,
      force,
    })
    if (seq !== companyRequestSeq) return
    companyProfile = profile
  } catch (err) {
    if (seq !== companyRequestSeq) return
    companyProfile = null
    console.error(
      '[finpulse] company profile load failed',
      err instanceof Error ? err.stack || err.message : err
    )
  } finally {
    if (seq === companyRequestSeq) {
      companyLoading = false
      renderResearch()
    }
  }
}

function findInstrument(id: string): Instrument | undefined {
  if (!snapshot) return undefined
  return (
    snapshot.watchlist.items.find((i) => i.id === id) ||
    snapshot.globalInstruments.find((i) => i.id === id) ||
    (id.startsWith('BK:') && snapshot.quotes[id]
      ? {
          id,
          code: snapshot.quotes[id].code,
          name: snapshot.quotes[id].name,
          market: 'CN' as const,
          eastmoneySecId: `90.${snapshot.quotes[id].code}`,
          yahooSymbol: snapshot.quotes[id].code,
          currency: 'CNY',
        }
      : undefined)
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
  // board.html 在浏览器演示模式下没有 Orca document session，靠路径识别宽屏形态。
  return isEditorSurface() || window.location.pathname.endsWith('board.html')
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
  document.body.classList.toggle('is-board-surface', isWideSurface())
  if (snapshot) applyColorScheme()

  const footerHint = document.querySelector('.tv-statusbar-hint')
  if (footerHint) {
    footerHint.textContent = isWideSurface()
      ? '宽屏看板 · 与自选和底部状态栏同步'
      : '实时行情 · 自选与底部状态栏联动'
  }
}

function renderTopTape(): void {
  if (!snapshot) return
  const stealth = isStealth()
  const container = document.getElementById('topbar-tape')!
  const compact = window.innerWidth < 760
  const ids = compact ? NARROW_TAPE_IDS : TAPE_IDS
  container.classList.toggle('is-compact', compact)
  container.innerHTML = ids.map((id) => {
    const inst = findInstrument(id)
    if (!inst) return ''
    const q = snapshot!.quotes[id]
    const dir = directionClass(q?.changePercent)
    const label = compact
      ? (stealth ? inst.code : NARROW_TAPE_LABELS[id] ?? inst.name)
      : (stealth ? inst.code : inst.name)
    return `
      <div class="tv-tape-item" data-tape-id="${escapeHtml(id)}" title="${escapeHtml(inst.name)}">
        <span class="tv-tape-name">${escapeHtml(label)}</span>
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
  changeEl.className = `tv-main-change pill-${dir}`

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
      : `<div class="tv-list-empty">暂无自选标的<small>在上方搜索代码、名称或拼音添加</small></div>`
    return
  }

  container.innerHTML = items
    .map((inst) => {
      const q = snapshot!.quotes[inst.id]
      const dir = directionClass(q?.changePercent)
      const isSelected = snapshot!.watchlist.selectedId === inst.id
      const isPinned = snapshot!.watchlist.pinnedIds.includes(inst.id)

      return `
        <article class="tv-stock-card ${isSelected ? 'selected' : ''}" data-id="${escapeHtml(inst.id)}" title="${escapeHtml(`${inst.name} (${inst.code})`)}" tabindex="0" role="button" aria-label="${escapeHtml(`${inst.name} ${inst.code}`)}">
          <div class="tv-stock-main">
            <div class="tv-wl-info">
              <div class="tv-wl-name-line">
                ${isPinned ? '<span class="tv-wl-pin-dot" title="已钉选到底部状态栏"></span>' : ''}
                <span class="tv-wl-name">${escapeHtml(stealth ? inst.code : inst.name)}</span>
              </div>
              <div class="tv-wl-sub num">${stealth ? inst.market : `${inst.code} · ${MARKET_LABELS[inst.market]}`}</div>
            </div>

            <div class="tv-stock-quote num">
              <span class="tv-wl-price">${fmtPrice(q?.price)}</span>
              <span class="tv-wl-pct pill-${dir}">${fmtSigned(q?.changePercent, '%')}</span>
            </div>
          </div>

          <div class="tv-stock-actions">
            <button class="tv-op-btn ${isPinned ? 'pinned' : ''}" data-action="pin" data-id="${escapeHtml(inst.id)}" title="${isPinned ? '取消底部钉选' : '钉选到底部状态栏'}" aria-pressed="${isPinned}">${ICON_PIN}</button>
            <button class="tv-op-btn danger" data-action="remove" data-id="${escapeHtml(inst.id)}" title="移除自选">${ICON_CLOSE}</button>
          </div>
        </article>
      `
    })
    .join('')

  requestAnimationFrame(syncChartViewport)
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
        const dotColor = isOpen ? '#089981' : 'var(--tv-text-muted)'
        return `
          <div class="tv-table-row" data-global-id="${escapeHtml(inst.id)}" title="${escapeHtml(inst.name)}">
            <div class="tv-tr-name">
              <i class="tv-state-dot" style="background:${dotColor}"></i>
              <span class="tv-tr-title">${escapeHtml(isStealth() ? inst.code : inst.name)}</span>
              <span class="tv-tr-code num">${isStealth() ? inst.market : inst.code}</span>
            </div>
            <div class="tv-tr-price num">${fmtPrice(q?.price)}</div>
            <div class="tv-tr-pct num pill-${dir}">${fmtSigned(q?.changePercent, '%')}</div>
          </div>
        `
      })
      .join('')

    return `
      <div class="tv-region-box ${extraClass}">
        <div class="tv-region-head">
          <span>${isStealth() ? tag : title}</span>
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

function renderSectors(): void {
  const container = document.getElementById('sector-groups')
  if (!container) return
  const currentHeat = container.querySelector<HTMLElement>('[data-board-heat]')
  const wasVisible = Boolean(currentHeat && currentHeat.clientWidth > 0 && currentHeat.clientHeight > 0)
  const nextKey = boardRenderKey()
  if (nextKey === boardRenderedKey && container.childElementCount > 0) return
  boardRenderedKey = nextKey
  container.innerHTML = renderAShareBoardSection()
  observeBoardHeat()
  if (!wasVisible) {
    requestAnimationFrame(() => {
      if (mainView !== 'sectors') return
      const heat = container.querySelector<HTMLElement>('[data-board-heat]')
      if (!heat || heat.clientWidth < 1 || activeBoard) return
      const measured = Math.max(
        38,
        Math.min(82, (heat.clientHeight / heat.clientWidth) * 100)
      )
      if (Math.abs(measured - boardHeatAspect) > 0.5) {
        boardHeatAspect = measured
        renderSectors()
      }
    })
  }
}

function boardRenderKey(): string {
  const boards = boardData?.boards ?? []
  return [
    boards.length,
    boardData?.updatedAt ?? 0,
    boardDataLoading ? 1 : 0,
    boardDataError,
    boardHeatMetric,
    boardViewMode,
    isStealth() ? 1 : 0,
    activeBoard?.code ?? '',
    activeBoard?.changePercent ?? 0,
    activeBoardLoading ? 1 : 0,
    activeBoardError,
    activeBoardData?.updatedAt ?? 0,
    boardHeatAspect.toFixed(1),
  ].join(':')
}

function observeBoardHeat(): void {
  const el = document.querySelector<HTMLElement>('#sector-groups [data-board-heat]')
  if (!el || typeof ResizeObserver === 'undefined') return
  boardResizeObserver?.disconnect()
  let width = el.clientWidth
  let height = el.clientHeight
  boardResizeObserver = new ResizeObserver(() => {
    if (!el.isConnected || el.clientWidth < 1 || el.clientHeight < 1) return
    if (Math.abs(el.clientWidth - width) < 12 && Math.abs(el.clientHeight - height) < 12) return
    width = el.clientWidth
    height = el.clientHeight
    if (boardResizeFrame) cancelAnimationFrame(boardResizeFrame)
    boardResizeFrame = requestAnimationFrame(() => {
      boardResizeFrame = 0
      if (mainView !== 'sectors' || activeBoard) return
      const measured = Math.max(
        38,
        Math.min(82, (el.clientHeight / el.clientWidth) * 100)
      )
      if (Math.abs(measured - boardHeatAspect) > 0.5) {
        boardHeatAspect = measured
        renderSectors()
      }
    })
  })
  boardResizeObserver.observe(el)
}

function renderAShareBoardSection(): string {
  const boards = boardData?.boards ?? []
  const visibleBoards = selectHeatBoards(boards)
  // 合计优先用指数口径（沪+深+北三指数成交额之和）；缺失时回退板块求和，但板块含嵌套会重复计算，须标注口径。
  const hasIndexTotals =
    typeof boardData?.totalAmount === 'number' && typeof boardData?.totalVolume === 'number'
  const totalAmount =
    boardData?.totalAmount ?? boards.reduce((sum, board) => sum + board.amount, 0)
  const totalVolume =
    boardData?.totalVolume ?? boards.reduce((sum, board) => sum + board.volume, 0)
  const showRank = boardViewMode === 'rank' && !activeBoard
  const upCount = boards.filter((board) => board.changePercent > 0.005).length
  const downCount = boards.filter((board) => board.changePercent < -0.005).length
  return `
    <section class="tv-board-section ${activeBoard ? 'is-drilled' : ''}" aria-labelledby="ashare-board-title">
      <div class="tv-board-head">
        <div class="tv-board-heading">
          <h3 id="ashare-board-title" class="tv-board-title">A 股行业热力</h3>
          <p class="tv-board-sub">
            <span class="tv-board-live-dot"></span>
            ${
              boards.length
                ? showRank
                  ? `按${boardMetricLabel()}排行前 ${Math.min(100, boards.length)} / 共 ${boards.length} 个板块`
                  : `热力图显示前 ${visibleBoards.length} / 共 ${boards.length} 个板块`
                : '同步行业行情'
            }
            · <span class="is-up">${upCount} 涨</span>
            · <span class="is-down">${downCount} 跌</span>
            · ${formatHeatTimestamp(boardData?.updatedAt)} 更新
          </p>
        </div>
        <div class="tv-board-head-right">
          <div class="tv-board-metric-switch" role="group" aria-label="板块视图">
            <button type="button" class="tv-board-metric ${boardViewMode === 'heat' ? 'active' : ''}" data-board-view="heat">热力图</button>
            <button type="button" class="tv-board-metric ${boardViewMode === 'rank' ? 'active' : ''}" data-board-view="rank">排行·100</button>
          </div>
          <div class="tv-board-metric-switch" role="group" aria-label="热力图面积与排行指标">
            <button type="button" class="tv-board-metric ${boardHeatMetric === 'volume' ? 'active' : ''}" data-board-metric="volume">成交量</button>
            <button type="button" class="tv-board-metric ${boardHeatMetric === 'amount' ? 'active' : ''}" data-board-metric="amount">成交额</button>
            <button type="button" class="tv-board-metric ${boardHeatMetric === 'turnoverRate' ? 'active' : ''}" data-board-metric="turnoverRate">换手率</button>
          </div>
        </div>
      </div>
      <div class="tv-board-heat-wrap">
        <div class="tv-board-heat-shell ${activeBoard ? 'is-split' : ''} ${showRank ? 'is-rank' : ''}" data-board-heat>
          ${showRank ? renderBoardRankHtml(boards) : boardTreemapHtml(boards)}
        </div>
        ${
          activeBoard
            ? `<div class="tv-board-drawer" role="region" aria-label="${escapeHtml(activeBoard.name)} 板块成分股">
                <div class="tv-board-drawer-head">
                  <div class="tv-board-drawer-title">
                    <button type="button" class="tv-board-back" data-board-back title="返回板块热力图" aria-label="返回板块热力图">←</button>
                    <div>
                      <div class="tv-board-drawer-name">
                        <span>${escapeHtml(activeBoard.name)}</span>
                        <span class="tv-board-drawer-code num">${escapeHtml(activeBoard.code)}</span>
                      </div>
                      <div class="tv-board-drawer-sub">
                        <span class="tv-board-drawer-pct is-${directionClass(activeBoard.changePercent)}">${fmtSigned(activeBoard.changePercent, '%')}</span>
                        <span>成交量 ${fmtVolume(activeBoard.volume)}</span>
                        <span>成交额 ${fmtCompact(activeBoard.amount)}</span>
                        <span>换手 ${fmtPercent(activeBoard.turnoverRate)}</span>
                      </div>
                    </div>
                  </div>
                  <div class="tv-board-drawer-actions">
                    <button type="button" class="tv-board-action" data-board-kline="${escapeHtml(activeBoard.code)}">板块 K 线 →</button>
                  </div>
                </div>
                <div class="tv-board-stock-heat" data-board-stock-heat>
                  ${renderBoardStockHeat(activeBoardData?.stocks ?? boardStockPreviews.get(activeBoard.code) ?? [])}
                  ${
                    activeBoardLoading
                      ? `<div class="tv-board-stock-overlay"><span class="tv-spinner"></span><span>加载成分股…</span></div>`
                      : ''
                  }
                </div>
                <div class="tv-board-stock-status" data-board-stock-status>
                  ${
                    activeBoardLoading
                      ? '<span class="tv-spinner"></span><span>正在加载成分股行情…</span>'
                      : activeBoardError
                        ? `<span class="is-down">${escapeHtml(activeBoardError)}</span>`
                        : activeBoardData
                          ? `<span>按成交额显示 ${Math.min(36, activeBoardData.stocks.length)} / ${activeBoardData.stocks.length} 只成分股</span><span class="tv-board-legend">涨跌越深，颜色越重</span>`
                          : ''
                  }
                </div>
              </div>`
            : ''
        }
        ${
          boardDataLoading && boards.length === 0
            ? '<div class="tv-board-loading"><span class="tv-spinner"></span><span>正在同步 A 股板块行情…</span></div>'
            : boardDataError && boards.length === 0
              ? `<div class="tv-board-error">板块行情加载失败：${escapeHtml(boardDataError)} <button type="button" data-board-retry>重试</button></div>`
              : ''
        }
        <div class="tv-board-foot">
          <div class="tv-heat-legend" aria-label="涨跌幅颜色图例">
            <span class="is-down heat-3">≤ -2.5%</span>
            <span class="is-down heat-2">-1%</span>
            <span class="heat-0">0</span>
            <span class="is-up heat-2">+1%</span>
            <span class="is-up heat-3">≥ +2.5%</span>
          </div>
          <span class="num">${hasIndexTotals ? '全A成交量' : '板块合计(含嵌套)成交量'} ${fmtVolume(totalVolume)} · 成交额 ${fmtCompact(totalAmount)}</span>
        </div>
      </div>
    </section>
  `
}

function boardTreemapHtml(boards: AShareBoard[]): string {
  if (boards.length === 0) return ''
  const visibleBoards = selectHeatBoards(boards)
  const heatLayoutAspect = boardHeatAspect
  const tiles = layoutTreemap(
    visibleBoards.map((board) => ({
      id: board.code,
      label: board.name,
      value: boardHeatValue(board),
      changePercent: board.changePercent,
    })),
    100,
    heatLayoutAspect
  )
  const shellWidth = document.querySelector<HTMLElement>('#sector-groups [data-board-heat]')?.clientWidth ?? 0
  const boardByCode = new Map(visibleBoards.map((board) => [board.code, board]))
  return tiles
    .map((tile) => {
      const board = boardByCode.get(tile.id)!
      const selected = activeBoard?.code === tile.id
      const pixelWidth = shellWidth > 0 ? (tile.width / 100) * shellWidth : tile.width * 8
      const pixelHeight =
        shellWidth > 0
          ? (tile.height / heatLayoutAspect) *
            ((shellWidth * heatLayoutAspect) / 100)
          : tile.height * 8
      const density =
        pixelWidth >= 116 && pixelHeight >= 62
          ? 'is-large'
          : pixelWidth >= 68 && pixelHeight >= 38
            ? 'is-medium'
            : pixelWidth >= 42 && pixelHeight >= 23
              ? 'is-small'
              : pixelWidth >= 22 && pixelHeight >= 14
                ? 'is-tiny'
                : 'is-micro'
      return `
        <button
          type="button"
          class="tv-heat-tile tv-board-tile ${heatClass(board.changePercent)} ${density} ${selected ? 'selected' : ''}"
          style="left:${tile.x}%;top:${(tile.y / heatLayoutAspect) * 100}%;width:${tile.width}%;height:${(tile.height / heatLayoutAspect) * 100}%"
          data-board-id="${escapeHtml(board.code)}"
          title="${escapeHtml(`${board.name} ${fmtSigned(board.changePercent, '%')} · 成交量 ${fmtVolume(board.volume)} · 成交额 ${fmtCompact(board.amount)}`)}"
          aria-label="${escapeHtml(`${board.name}，涨跌 ${fmtSigned(board.changePercent, '%')}，成交额 ${fmtCompact(board.amount)}`)}"
        >
          <span class="tv-heat-label">${escapeHtml(board.name)}</span>
          <span class="tv-heat-value">${fmtSigned(board.changePercent, '%')}</span>
          <span class="tv-heat-meta">${formatBoardMetric(board)}</span>
        </button>
      `
    })
    .join('')
}

function boardHeatValue(board: AShareBoard): number {
  if (boardHeatMetric === 'volume') return Math.max(1, board.volume)
  if (boardHeatMetric === 'turnoverRate') return Math.max(0.01, board.turnoverRate)
  return Math.max(1, board.amount)
}

function selectHeatBoards(boards: AShareBoard[]): AShareBoard[] {
  return [...boards]
    .filter((board) => boardHeatValue(board) > 0)
    .sort((a, b) => boardHeatValue(b) - boardHeatValue(a))
    .slice(0, 22)
}

function formatBoardMetric(board: AShareBoard): string {
  if (boardHeatMetric === 'volume') return `成交 ${fmtVolume(board.volume)}`
  if (boardHeatMetric === 'turnoverRate') return `换手 ${fmtPercent(board.turnoverRate)}`
  return `成交额 ${fmtCompact(board.amount)}`
}

function boardMetricLabel(): string {
  if (boardHeatMetric === 'volume') return '成交量'
  if (boardHeatMetric === 'turnoverRate') return '换手率'
  return '成交额'
}

/** 量化排行按当前指标全量排序；热力图只画头部是可读性选择，排行表给全量前 100。 */
function sortedBoardsForRank(boards: AShareBoard[]): AShareBoard[] {
  return [...boards]
    .filter((board) => boardHeatValue(board) > 0)
    .sort((a, b) => boardHeatValue(b) - boardHeatValue(a))
}

function renderBoardRankHtml(boards: AShareBoard[]): string {
  const ranked = sortedBoardsForRank(boards).slice(0, 100)
  const maxValue = ranked.length ? boardHeatValue(ranked[0]) : 0
  const rows = ranked
    .map((board, index) => {
      const dir = directionClass(board.changePercent)
      const share =
        maxValue > 0 ? Math.max(2, Math.round((boardHeatValue(board) / maxValue) * 100)) : 0
      return `
        <button type="button" class="tv-quant-row ${index < 3 ? 'is-top' : ''}" data-board-id="${escapeHtml(board.code)}" title="${escapeHtml(`${board.name} ${fmtSigned(board.changePercent, '%')} · 成交量 ${fmtVolume(board.volume)} · 成交额 ${fmtCompact(board.amount)}`)}" aria-label="${escapeHtml(`${board.name}，涨跌 ${fmtSigned(board.changePercent, '%')}`)}">
          <span class="tv-quant-ranknum num">${index + 1}</span>
          <span class="tv-quant-name">
            <strong>${escapeHtml(board.name)}</strong>
            <small class="num">${escapeHtml(board.code)}</small>
            <i class="tv-quant-bar" aria-hidden="true"><em style="width:${share}%"></em></i>
          </span>
          <span class="tv-quant-pct num is-${dir}">${fmtSigned(board.changePercent, '%')}</span>
          <span class="tv-quant-cell num">${fmtVolume(board.volume)}</span>
          <span class="tv-quant-cell num">${fmtCompact(board.amount)}</span>
          <span class="tv-quant-cell tv-quant-turn num">${fmtPercent(board.turnoverRate)}</span>
          <span class="tv-quant-cell tv-quant-flow num ${board.netInflow >= 0 ? 'is-up' : 'is-down'}">${board.netInflow >= 0 ? '+' : ''}${fmtCompact(board.netInflow)}</span>
        </button>
      `
    })
    .join('')
  return `
    <div class="tv-quant-rank">
      <div class="tv-quant-head">
        <span>量化排行 · 按${escapeHtml(boardMetricLabel())}（共 ${boards.length} 个行业板块）</span>
        <button type="button" class="tv-board-action" data-board-export>导出 CSV</button>
      </div>
      <div class="tv-quant-cols" aria-hidden="true">
        <span class="text-right">#</span><span>板块</span><span class="text-right">涨跌幅</span>
        <span class="text-right">成交量</span><span class="text-right">成交额</span>
        <span class="text-right tv-quant-turn">换手率</span><span class="text-right tv-quant-flow">主力净流入</span>
      </div>
      <div class="tv-quant-body">
        ${rows || '<div class="tv-quant-empty">暂无板块行情，稍后同步</div>'}
      </div>
    </div>
  `
}

function exportBoardsCsv(): void {
  const boards = sortedBoardsForRank(boardData?.boards ?? [])
  if (!boards.length) return
  const lines = [
    '代码,板块,涨跌幅%,成交量(手),成交额(元),换手率%,主力净流入(元)',
    ...boards.map((board) =>
      [
        board.code,
        `"${board.name.replace(/"/g, '')}"`,
        board.changePercent.toFixed(2),
        Math.round(board.volume),
        Math.round(board.amount),
        board.turnoverRate.toFixed(2),
        Math.round(board.netInflow),
      ].join(',')
    ),
  ]
  const blob = new Blob([`\ufeff${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')
  link.download = `finpulse-boards-${stamp}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

function renderBoardStockHeat(stocks: AShareBoardStock[]): string {
  if (stocks.length === 0) return ''
  const visibleStocks = [...stocks]
    .filter((stock) => stock.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 36)
  const tiles = layoutTreemap(
    visibleStocks.map((stock) => ({
      id: stock.code,
      label: stock.name,
      value: stock.amount,
      changePercent: stock.changePercent,
    })),
    100,
    58
  )
  const stockByCode = new Map(visibleStocks.map((stock) => [stock.code, stock]))
  return tiles
    .map((tile) => {
      const stock = stockByCode.get(tile.id)!
      const density =
        tile.width >= 15 && tile.height >= 10
          ? 'is-large'
          : tile.width >= 9 && tile.height >= 6
            ? 'is-medium'
            : tile.width >= 5.5 && tile.height >= 3.6
              ? 'is-small'
              : tile.width >= 3 && tile.height >= 2.2
                ? 'is-tiny'
                : 'is-micro'
      return `
        <button
          type="button"
          class="tv-heat-tile tv-stock-tile ${heatClass(stock.changePercent)} ${density}"
          style="left:${tile.x}%;top:${(tile.y / 58) * 100}%;width:${tile.width}%;height:${(tile.height / 58) * 100}%"
          data-board-stock="${escapeHtml(stock.code)}"
          title="${escapeHtml(`${stock.name} ${fmtSigned(stock.changePercent, '%')} · 成交量 ${fmtVolume(stock.volume)} · 成交额 ${fmtCompact(stock.amount)}`)}"
          aria-label="${escapeHtml(`${stock.name}，涨跌 ${fmtSigned(stock.changePercent, '%')}，成交额 ${fmtCompact(stock.amount)}`)}"
        >
          <span class="tv-heat-label">${escapeHtml(stock.name)}</span>
          <span class="tv-heat-value">${fmtSigned(stock.changePercent, '%')}</span>
          <span class="tv-heat-meta">${fmtCompact(stock.amount)}</span>
        </button>
      `
    })
    .join('')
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
  if (mainView === 'sectors') renderSectors()
  if (mainView === 'global') renderGlobal()
  renderResearch()
  renderFooter()
}

async function loadAShareBoards(force = false): Promise<void> {
  if (boardDataLoading) return
  if (!force && boardData && Date.now() - boardLastLoadedAt < 60_000) return
  const seq = ++boardRequestSeq
  boardDataLoading = true
  boardDataError = ''
  renderSectors()
  try {
    const payload = await callWorker<AShareBoardsPayload>('finpulse.getAShareBoards', { force })
    if (seq !== boardRequestSeq) return
    boardData = payload
    boardLastLoadedAt = Date.now()
    if (!activeBoard && payload.boards.length > 0) {
      const currentHeat = document.querySelector<HTMLElement>('#sector-groups [data-board-heat]')
      if (currentHeat && currentHeat.clientWidth > 0 && currentHeat.clientHeight > 0) {
        const measured = Math.max(
          38,
          Math.min(82, (currentHeat.clientHeight / currentHeat.clientWidth) * 100)
        )
        if (Math.abs(measured - boardHeatAspect) > 0.5) boardHeatAspect = measured
      }
    }
    if (activeBoard) {
      const fresh = payload.boards.find((board) => board.code === activeBoard!.code)
      if (fresh) activeBoard = fresh
    }
  } catch (err) {
    if (seq !== boardRequestSeq) return
    boardDataError = err instanceof Error ? err.message : String(err)
  } finally {
    if (seq === boardRequestSeq) {
      boardDataLoading = false
      if (mainView === 'sectors') renderSectors()
    }
  }
}

async function loadBoardPreviews(boards: AShareBoard[]): Promise<void> {
  const targets = selectHeatBoards(boards)
    .slice(0, 6)
    .filter((board) => !boardStockPreviews.has(board.code) && !boardStockPreviewInFlight.has(board.code))
  if (targets.length === 0) return

  let cursor = 0
  const worker = async (): Promise<void> => {
    while (cursor < targets.length) {
      const board = targets[cursor++]
      boardStockPreviewInFlight.add(board.code)
      try {
        const payload = await callWorker<AShareBoardPayload>('finpulse.getAShareBoard', {
          code: board.code,
        })
        boardStockPreviews.set(board.code, (payload.stocks ?? []).slice(0, 40))
        if (mainView === 'sectors' && activeBoard?.code === board.code && !activeBoardData) {
          renderSectors()
        }
      } catch {
        // 单个板块预览失败不阻塞其余云图。
      } finally {
        boardStockPreviewInFlight.delete(board.code)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(2, targets.length) }, worker))
}

async function openAShareBoard(code: string): Promise<void> {
  if (!boardData) return
  const board = boardData.boards.find((item) => item.code === code)
  if (!board) return
  const cached = boardStockPreviews.get(code)
  activeBoard = board
  activeBoardData = cached
    ? {
        board,
        stocks: cached,
        updatedAt: boardData.updatedAt,
        source: 'eastmoney',
      }
    : null
  activeBoardError = ''
  activeBoardLoading = !cached
  renderSectors()
  if (cached) return

  const seq = ++boardStockRequestSeq
  try {
    const payload = await callWorker<AShareBoardPayload>('finpulse.getAShareBoard', { code })
    if (seq !== boardStockRequestSeq) return
    activeBoardData = payload
    if (payload.board) activeBoard = payload.board
  } catch (err) {
    if (seq !== boardStockRequestSeq) return
    activeBoardError = err instanceof Error ? err.message : String(err)
  } finally {
    if (seq === boardStockRequestSeq) {
      activeBoardLoading = false
      if (mainView === 'sectors') renderSectors()
    }
  }
}

function closeAShareBoard(): void {
  activeBoard = null
  activeBoardData = null
  activeBoardError = ''
  activeBoardLoading = false
  boardStockRequestSeq += 1
  renderSectors()
}

function getCssVar(name: string, fallback: string): string {
  const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return val || fallback
}

function toChartTime(timestamp: number): UTCTimestamp {
  return Math.floor(timestamp / 1000) as UTCTimestamp
}

function formatChartTime(time: number, intraday: boolean): string {
  const date = new Date(time * 1000)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  if (!intraday) return `${String(date.getFullYear()).slice(-2)}-${month}-${day}`
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${month}-${day} ${hours}:${minutes}`
}

function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  if (value.length !== 6) return hex
  const r = Number.parseInt(value.slice(0, 2), 16)
  const g = Number.parseInt(value.slice(2, 4), 16)
  const b = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

function syncFlatBarColors(
  flat: string,
  up: string,
  down: string
): void {
  if (!candleSeries) return
  candleSeries.setData(
    chartBars.map((bar) => {
      const flatBar = bar.close === bar.open
      const color = flatBar ? flat : bar.close > bar.open ? up : down
      return {
        time: toChartTime(bar.timestamp),
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
        ...(flatBar ? { color: flat, borderColor: flat, wickColor: flat } : {}),
      }
    })
  )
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
  const bgColor = getCssVar('--tv-bg', '#131722')
  const textColor = getCssVar('--tv-text-muted', '#787b86')

  const indLines = stealth
    ? ['#b2b7c2', '#8b92a0', '#6b7280', '#4b5563']
    : ['#f59e0b', '#2962ff', '#ab47bc', '#ec407a']

  chart.applyOptions({
    layout: {
      background: { type: ColorType.Solid, color: bgColor },
      textColor,
      fontSize: 11,
      fontFamily:
        '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Roboto, sans-serif',
      panes: {
        enableResize: true,
        separatorColor: axisColor,
        separatorHoverColor: 'rgba(41, 98, 255, 0.25)',
      },
      attributionLogo: true,
    },
    grid: {
      vertLines: { color: gridColor, style: LineStyle.Solid },
      horzLines: { color: gridColor, style: LineStyle.Solid },
    },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: {
        color: textColor,
        width: 1,
        style: LineStyle.Dashed,
        labelVisible: true,
        labelBackgroundColor: panelColor,
      },
      horzLine: {
        color: textColor,
        width: 1,
        style: LineStyle.Dashed,
        labelVisible: true,
        labelBackgroundColor: panelColor,
      },
    },
    rightPriceScale: {
      borderColor: axisColor,
      textColor,
      scaleMargins: { top: 0.06, bottom: 0.24 },
    },
    timeScale: {
      borderColor: axisColor,
      secondsVisible: false,
      shiftVisibleRangeOnNewBar: true,
      rightBarStaysOnScroll: true,
      tickMarkFormatter: (time: UTCTimestamp) =>
        formatChartTime(
          Number(time),
          activeInterval !== '1d' && activeInterval !== '1wk' && activeInterval !== '1mo'
        ),
    },
    localization: {
      locale: 'zh-CN',
      dateFormat: 'yyyy-MM-dd',
      priceFormatter: (price: number) => fmtPrice(price),
      timeFormatter: (time: UTCTimestamp) =>
        formatChartTime(Number(time), activeInterval !== '1d' && activeInterval !== '1wk' && activeInterval !== '1mo'),
    },
    handleScroll: {
      mouseWheel: false,
      pressedMouseMove: true,
      horzTouchDrag: true,
      vertTouchDrag: false,
    },
    handleScale: {
      mouseWheel: false,
      pinch: true,
      axisPressedMouseMove: { time: true, price: true },
      axisDoubleClickReset: { time: true, price: true },
    },
  })

  const colorKey = `${stealth}:${isGlobal}`
  if (colorKey !== chartColorKey) {
    chartColorKey = colorKey
    syncFlatBarColors(flatColor, upColor, downColor)
    syncIndicatorSeries({ allowAdd: true })
  }
  candleSeries?.applyOptions({
    upColor,
    downColor,
    wickUpColor: upColor,
    wickDownColor: downColor,
    borderUpColor: upColor,
    borderDownColor: downColor,
    borderVisible: false,
    priceLineColor: downColor,
    lastValueVisible: true,
    priceLineVisible: true,
    priceLineWidth: 1,
    priceLineStyle: LineStyle.Dashed,
  })
  volumeSeries?.applyOptions({ priceLineVisible: false, lastValueVisible: false, priceLineWidth: 1 })
  const maColors = ['#f59e0b', '#2962ff', '#ab47bc', '#ec407a']
  for (const [period, series] of maSeries) {
    const colorIndex = Math.max(0, [5, 10, 20, 60].indexOf(period))
    series.applyOptions({
      color: stealth ? indLines[colorIndex % indLines.length] : maColors[colorIndex],
      lineWidth: 1,
      priceLineVisible: false,
      lastValueVisible: false,
    })
  }
  macdSeries?.hist.applyOptions({ base: 0 })
  macdSeries?.dif.applyOptions({ color: indLines[1], lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
  macdSeries?.dea.applyOptions({ color: indLines[0], lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
  kdjSeries?.k.applyOptions({ color: indLines[0], lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
  kdjSeries?.d.applyOptions({ color: indLines[1], lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
  kdjSeries?.j.applyOptions({ color: indLines[2], lineWidth: 1, priceLineVisible: false, lastValueVisible: false })
}

function ensureChart(): void {
  const el = document.getElementById('kline-canvas')!
  if (!chart) {
    if (el.clientWidth < 1 || el.clientHeight < 1) {
      chartDataPaused = true
      return
    }
    chart = createChart(el, {
      autoSize: true,
      width: Math.max(1, el.clientWidth),
      height: Math.max(1, el.clientHeight),
      layout: {
        background: { type: ColorType.Solid, color: getCssVar('--tv-bg', '#131722') },
        textColor: getCssVar('--tv-text-muted', '#787b86'),
        fontSize: 11,
        panes: {
          enableResize: true,
          separatorColor: getCssVar('--tv-border', '#2a2e39'),
          separatorHoverColor: 'rgba(41, 98, 255, 0.25)',
        },
        attributionLogo: true,
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: {
        borderColor: getCssVar('--tv-border', '#2a2e39'),
        scaleMargins: { top: 0.06, bottom: 0.24 },
      },
      timeScale: {
        borderColor: getCssVar('--tv-border', '#2a2e39'),
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 6,
        minBarSpacing: 0.75,
        maxBarSpacing: 40,
        shiftVisibleRangeOnNewBar: true,
        rightBarStaysOnScroll: true,
        tickMarkFormatter: (time: UTCTimestamp) =>
          formatChartTime(
            Number(time),
            activeInterval !== '1d' && activeInterval !== '1wk' && activeInterval !== '1mo'
          ),
      },
      localization: {
        locale: 'zh-CN',
        dateFormat: 'yyyy-MM-dd',
        priceFormatter: (price: number) => fmtPrice(price),
      },
      handleScroll: {
        mouseWheel: false,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        mouseWheel: false,
        pinch: true,
        axisPressedMouseMove: { time: true, price: true },
        axisDoubleClickReset: { time: true, price: true },
      },
    })
    if (!chart) {
      console.error('[finpulse] chart init returned null', {
        width: el.clientWidth,
        height: el.clientHeight,
      })
      return
    }
    candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#f23645',
      downColor: '#089981',
      borderVisible: false,
      wickUpColor: '#f23645',
      wickDownColor: '#089981',
      priceLineVisible: true,
      lastValueVisible: true,
      priceLineStyle: LineStyle.Dashed,
      priceLineWidth: 1,
    })
    volumeSeries = chart.addSeries(
      HistogramSeries,
      {
        priceScaleId: 'volume',
        priceFormat: { type: 'volume' },
        priceLineVisible: false,
        lastValueVisible: false,
      },
      0
    )
    chart.priceScale('volume', 0).applyOptions({
      scaleMargins: { top: 0.78, bottom: 0 },
      borderVisible: false,
      visible: false,
    })
    chartPaneCount = 1
    applyChartStyles()
    bindChartFollowReset(el)
    prepareChartViewport()
  } else {
    scheduleChartLayout()
  }
  chartDataPaused = false
  if (chartDataReady) scheduleChartLayout()
}

function bindChartFollowReset(el: HTMLElement): void {
  el.addEventListener(
    'wheel',
    (event) => {
      if (!chart) return
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.2) {
        event.preventDefault()
        event.stopImmediatePropagation()
        followLatestBar = false
        const range = chart.timeScale().getVisibleLogicalRange()
        if (range) {
          const shift = event.deltaX / 12
          chart.timeScale().setVisibleLogicalRange({
            from: range.from + shift,
            to: range.to + shift,
          })
        }
        return
      }
      const delta = event.deltaY
      if (delta === 0) return
      event.preventDefault()
      event.stopImmediatePropagation()
      followLatestBar = false
      const normalized =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? event.deltaY * 32
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? event.deltaY * 120
            : event.deltaY
      const step = Math.max(-1, Math.min(1, normalized / 100))
      chartWheelAnchor = Math.max(0, Math.min(el.clientWidth, event.clientX - el.getBoundingClientRect().left))
      chartWheelDelta += step
      if (chartWheelFrame) return
      chartWheelFrame = requestAnimationFrame(() => {
        chartWheelFrame = 0
        zoomChartAt(chartWheelAnchor, chartWheelDelta)
        chartWheelDelta = 0
      })
    },
    { capture: true, passive: false }
  )
  el.addEventListener('pointerdown', () => {
    followLatestBar = false
  }, { capture: true })
}

function zoomChartAt(anchorX: number, steps: number): void {
  if (!chart || steps === 0) return
  const timeScale = chart.timeScale()
  const current = timeScale.getVisibleLogicalRange()
  if (!current) return
  const paneWidth = chart.paneSize(0).width
  if (paneWidth <= 0) return
  const ratio = Math.max(0.1, Math.min(1, anchorX / paneWidth))
  // 滚轮方向按使用习惯取反：下滚（steps>0）放大、上滚缩小，与默认金融图表相反。
  const scale = Math.exp(steps * 0.25)
  const nextWidth = Math.max(6, Math.min(chartBars.length + 10, (current.to - current.from) * scale))
  if (Math.abs(nextWidth - (current.to - current.from)) < 0.01) return
  const anchorLogical = current.from + (current.to - current.from) * ratio
  const nextFrom = anchorLogical - nextWidth * ratio
  timeScale.setVisibleLogicalRange({ from: nextFrom, to: nextFrom + nextWidth })
}

function syncIndicatorSeries(options: { allowAdd?: boolean } = {}): void {
  if (!chart || !candleSeries) return
  const allowAdd = options.allowAdd ?? true
  const candleColors = resolveCandleColors(isStealth(), snapshot?.settings.colorScheme === 'global')
  const stealth = isStealth()
  const indLines = stealth
    ? ['#b2b7c2', '#8b92a0', '#6b7280', '#4b5563']
    : ['#f59e0b', '#2962ff', '#ab47bc', '#ec407a']
  const maPeriods = [5, 10, 20, 60]
  const syncVolume = (): void => {
    if (!volumeSeries) return
    const displayVolumes = sanitizeVolumeValues(chartBars.map((bar) => bar.volume))
    const volumes = chartBars.map((bar, index) => ({
      time: toChartTime(bar.timestamp),
      value: displayVolumes[index],
      color:
        (index > 0 ? bar.close >= chartBars[index - 1].close : bar.close >= bar.open)
          ? withAlpha(candleColors.up, 0.5)
          : withAlpha(candleColors.down, 0.5),
    }))
    volumeSeries.applyOptions({ visible: activeIndicators.has('VOL') })
    volumeSeries.setData(volumes)
  }
  syncVolume()
  applyVolumeScale(document.getElementById('kline-canvas')?.clientHeight ?? 0)

  if (activeIndicators.has('MA')) {
    maPeriods.forEach((period, index) => {
      if (!maSeries.has(period)) {
        const series = chart!.addSeries(
          LineSeries,
          {
            color: indLines[index],
            lineWidth: 1,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
          },
          0
        )
        maSeries.set(period, series)
      }
    })
  } else {
    for (const [period, series] of maSeries) {
      chart.removeSeries(series)
      maSeries.delete(period)
    }
  }

  const closes = chartBars.map((bar) => bar.close)
  const times = chartBars.map((bar) => toChartTime(bar.timestamp))
  for (const [period, series] of maSeries) {
    const values = calculateSMA(closes, period)
    series.setData(
      values.flatMap((value, index) =>
        value === null ? [] : [{ time: times[index], value }]
      )
    )
  }

  for (const name of ['MACD', 'KDJ']) {
    const existingPane = subPaneIds.get(name)
    const enabled = activeIndicators.has(name)
    if (enabled && !existingPane && allowAdd) {
      if (document.getElementById('kline-canvas')!.clientHeight < 430) {
        syncIndicatorButtons()
        continue
      }
      if (name === 'MACD') {
        const pane = chart.addPane()
        pane.setStretchFactor(0.18)
        const paneIndex = pane.paneIndex()
        const hist = chart.addSeries(HistogramSeries, {
          priceScaleId: 'right',
          base: 0,
          priceLineVisible: false,
          lastValueVisible: false,
        }, paneIndex)
        const dif = chart.addSeries(LineSeries, {
          color: indLines[0],
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        }, paneIndex)
        const dea = chart.addSeries(LineSeries, {
          color: indLines[1],
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        }, paneIndex)
        macdSeries = { hist, dif, dea }
        subPaneIds.set(name, paneIndex)
      } else {
        const pane = chart.addPane()
        pane.setStretchFactor(0.18)
        const paneIndex = pane.paneIndex()
        const k = chart.addSeries(LineSeries, {
          color: indLines[0],
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        }, paneIndex)
        const d = chart.addSeries(LineSeries, {
          color: indLines[1],
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        }, paneIndex)
        const j = chart.addSeries(LineSeries, {
          color: indLines[2],
          lineWidth: 1,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        }, paneIndex)
        kdjSeries = { k, d, j }
        subPaneIds.set(name, paneIndex)
      }
    } else if (!enabled && existingPane) {
      const series = name === 'MACD'
        ? (macdSeries ? [macdSeries.hist, macdSeries.dif, macdSeries.dea] : [])
        : (kdjSeries ? [kdjSeries.k, kdjSeries.d, kdjSeries.j] : [])
      const paneCountBefore = chart.panes().length
      for (const item of series) chart.removeSeries(item)
      if (name === 'MACD') macdSeries = null
      else kdjSeries = null
      if (chart.panes().length < paneCountBefore) remapPaneIndexes(existingPane)
      subPaneIds.delete(name)
    }
  }

  if (activeIndicators.has('MACD') && macdSeries) {
    const macd = calculateMACD(closes)
    macdSeries.hist.setData(
      macd.map((point, index) => ({
        time: times[index],
        value: point.hist,
        color:
          point.hist >= 0
            ? withAlpha(candleColors.up, 0.65)
            : withAlpha(candleColors.down, 0.65),
      }))
    )
    macdSeries.dif.setData(macd.map((point, index) => ({ time: times[index], value: point.dif })))
    macdSeries.dea.setData(macd.map((point, index) => ({ time: times[index], value: point.dea })))
  }
  if (activeIndicators.has('KDJ') && kdjSeries) {
    const kdj = calculateKDJ(chartBars)
    kdjSeries.k.setData(kdj.map((point, index) => ({ time: times[index], value: point.k })))
    kdjSeries.d.setData(kdj.map((point, index) => ({ time: times[index], value: point.d })))
    kdjSeries.j.setData(kdj.map((point, index) => ({ time: times[index], value: point.j })))
  }

  chartPaneCount = Math.max(1, chart.panes().length)
  syncPaneSizes()
  syncIndicatorButtons()
}

function syncIndicators(): void {
  syncIndicatorSeries()
  syncPaneSizes()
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
    ${
      activeIndicators.has('MACD')
        ? `<div class="tv-tech-item">
            <span class="tv-tech-label">MACD</span>
            <span class="tv-tech-badge ${macdCls}">${macdLabel}</span>
            <span class="tv-tech-nums">${summary.macd ? `DIF ${summary.macd.dif.toFixed(2)}  DEA ${summary.macd.dea.toFixed(2)}` : '--'}</span>
          </div>`
        : ''
    }
    ${
      activeIndicators.has('KDJ')
        ? `<div class="tv-tech-item">
            <span class="tv-tech-label">KDJ</span>
            <span class="tv-tech-badge ${kdjCls}">${kdjLabel}</span>
            <span class="tv-tech-nums">${summary.kdj ? `K ${summary.kdj.k.toFixed(1)}  D ${summary.kdj.d.toFixed(1)}  J ${summary.kdj.j.toFixed(1)}` : '--'}</span>
          </div>`
        : ''
    }
  `
}

async function loadChartData(force = false): Promise<void> {
  if (!snapshot) return
  const selectedId = snapshot.watchlist.selectedId
  const boardCode = selectedId.startsWith('BK:') ? `BK${selectedId.slice(3)}` : ''
  const hookupKey = `${selectedId}::${activeInterval}`
  if (!force && chartDataReady && hookupKey === chartHookupKey) {
    scheduleChartLayout()
    return
  }
  ensureChart()
  if (!chart) {
    chartDataPaused = true
    return
  }
  const overlay = document.getElementById('chart-loading')!
  overlay.classList.remove('hidden')
  overlay.querySelector('span:last-child')!.textContent = '加载行情数据...'

  try {
    const cachedBoardBars =
      boardCode &&
      activeBoardData?.board.code === boardCode &&
      activeInterval === '1d' &&
      !force &&
      activeBoardData.bars?.length
        ? activeBoardData.bars
        : null
    const payload = cachedBoardBars
      ? {
          instrument: {
            id: selectedId,
            code: boardCode,
            name: activeBoardData!.board.name,
            market: 'CN' as const,
            eastmoneySecId: `90.${boardCode}`,
            yahooSymbol: boardCode,
            currency: 'CNY',
          },
          interval: activeInterval,
          bars: cachedBoardBars,
          summary: summarizeIndicators(cachedBoardBars),
          source: 'eastmoney' as const,
        }
      : await callWorker<KlinePayload>(
          boardCode ? 'finpulse.getBoardKline' : 'finpulse.getKline',
          boardCode
            ? { code: boardCode, interval: activeInterval, force }
            : { id: selectedId, interval: activeInterval, force }
        )
    if (payload.board) {
      activeBoard = payload.board
      if (payload.stocks) {
        activeBoardData = {
          board: payload.board,
          stocks: payload.stocks,
          ...(cachedBoardBars ? { bars: cachedBoardBars } : {}),
          updatedAt: Date.now(),
          source: 'eastmoney',
        }
      }
    }

    ensureChart()
    if (!chart) {
      chartDataPaused = true
      return
    }
    chartBars = payload.bars
      .filter((bar) => Number.isFinite(bar.timestamp))
      .sort((a, b) => a.timestamp - b.timestamp)
    const candleColors = resolveCandleColors(
      isStealth(),
      snapshot?.settings.colorScheme === 'global'
    )
    const seenBars = new Set<number>()
    chartBars = chartBars.filter((bar) => {
      const time = toChartTime(bar.timestamp)
      if (seenBars.has(time)) return false
      seenBars.add(time)
      return true
    })
    syncFlatBarColors(candleColors.flat, candleColors.up, candleColors.down)
    chartDataReady = true
    chartDataPaused = false
    syncIndicators()
    if (!activeIndicators.has('VOL')) {
      volumeSeries?.applyOptions({ visible: false })
    }
    prepareChartViewport()
    scheduleChartLayout()
    chartHookupKey = hookupKey
    renderIndicatorSummary(payload.summary)
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    ensureChart()
    if (chart) {
      syncChartViewport()
      chart.timeScale().fitContent()
      // fitContent 把首根 K 线贴在左边缘，首个日期标签会被画布裁半；左侧多留几根空白再收尾。
      const range = chart.timeScale().getVisibleLogicalRange()
      if (range) {
        chart.timeScale().setVisibleLogicalRange({ from: range.from - 4, to: range.to })
      }
    }
    overlay.classList.add('hidden')
  } catch (err) {
    console.error('[finpulse] kline load failed', err instanceof Error ? err.stack || err.message : err)
    document.getElementById('indicator-summary')!.innerHTML =
      `<span class="tv-tech-label">K 线加载失败：${escapeHtml(err instanceof Error ? err.message : String(err))}</span>`
  } finally {
    overlay.classList.add('hidden')
  }
}

function setMainView(view: MainView): void {
  mainView = view
  document.getElementById('view-chart')!.classList.toggle('active', view === 'chart')
  document.getElementById('view-sectors')!.classList.toggle('active', view === 'sectors')
  document.getElementById('view-global')!.classList.toggle('active', view === 'global')

  if (view === 'chart') {
    requestAnimationFrame(() => {
      if (isBoardVisible()) {
        try {
          if (chartDataPaused) {
            void loadChartData()
            return
          }
          ensureChart()
          scheduleChartLayout()
        } catch (err) {
          console.error('[finpulse] chart resize failed', err instanceof Error ? err.stack || err.message : err)
        }
      }
    })
  }
}

function setSurfaceTab(tab: SurfaceTab): void {
  surfaceTab = tab
  document.querySelectorAll<HTMLElement>('.tv-m-tab').forEach((button) => {
    const selected = button.getAttribute('data-tab') === tab
    button.classList.toggle('active', selected)
    button.setAttribute('aria-selected', String(selected))
    button.tabIndex = selected ? 0 : -1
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
    renderGlobal()
  } else if (tab === 'sectors') {
    setMainView('sectors')
    renderSectors()
    if (!boardData && !boardDataLoading) {
      void loadAShareBoards()
    } else if (boardData) {
      if (Date.now() - boardLastLoadedAt > 60_000) void loadAShareBoards()
      else if (activeBoard && !activeBoardData && !activeBoardLoading) {
        void openAShareBoard(activeBoard.code)
      } else {
        void loadBoardPreviews(boardData.boards)
      }
    } else if (boardDataError) {
      void loadAShareBoards(true)
    }
  } else if (window.innerWidth >= 760 && !isWideSurface()) {
    setMainView('chart')
    void loadChartData()
  }
}

async function selectInstrument(id: string): Promise<void> {
  snapshot = await callWorker<SnapshotPayload>('finpulse.selectSymbol', { id })
  companyProfile = null
  writeBoardState()
  renderAll()
  if (isWideSurface() || window.innerWidth < 760) {
    setSurfaceTab('chart')
  } else {
    setMainView('chart')
  }
  if (!id.startsWith('BK:')) void loadCompanyProfile()
  await loadChartData()
}

async function selectBoardStock(code: string): Promise<void> {
  const stock = activeBoardData?.stocks.find((item) => item.code === code)
  snapshot = await callWorker<SnapshotPayload>('finpulse.addSymbol', {
    symbol: code,
    ...(stock?.name ? { name: stock.name } : {}),
  })
  companyProfile = null
  writeBoardState()
  renderAll()
  setSurfaceTab('chart')
  await loadChartData()
}

async function selectBoardInstrument(code: string): Promise<void> {
  const board = activeBoard?.code === code ? activeBoard : boardData?.boards.find((item) => item.code === code)
  if (!board) return
  snapshot = await callWorker<SnapshotPayload>('finpulse.selectSymbol', { id: `BK:${code.slice(2)}` })
  snapshot = {
    ...snapshot,
    quotes: {
      ...snapshot.quotes,
      [`BK:${code.slice(2)}`]: {
        id: `BK:${code.slice(2)}`,
        code,
        name: board.name,
        market: 'CN',
        price: board.price,
        prevClose: board.price / (1 + board.changePercent / 100),
        change: board.price - board.price / (1 + board.changePercent / 100),
        changePercent: board.changePercent,
        open: board.price,
        high: board.price,
        low: board.price,
        volume: board.volume,
        currency: 'CNY',
        marketState: 'CLOSED',
        updatedAt: boardData?.updatedAt ?? Date.now(),
        source: 'fallback',
      },
    },
  }
  writeBoardState()
  companyProfile = null
  renderAll()
  setSurfaceTab('chart')
  await loadChartData()
}

function bindEvents(): void {
  document.getElementById('topbar-tape')!.addEventListener('click', (e) => {
    const item = (e.target as HTMLElement).closest<HTMLElement>('[data-tape-id]')
    if (item) void selectInstrument(item.getAttribute('data-tape-id')!)
  })

  document.querySelectorAll('.tv-m-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-tab') as SurfaceTab
      setSurfaceTab(next)
      if (next === 'chart' && !companyProfile && !companyLoading) void loadCompanyProfile()
    })
    btn.addEventListener('keydown', (event) => {
      const e = event as KeyboardEvent
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') {
        return
      }
      e.preventDefault()
      const tabs = [...document.querySelectorAll<HTMLElement>('.tv-m-tab')]
      const index = tabs.indexOf(btn as HTMLElement)
      const nextIndex =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? tabs.length - 1
            : (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
      const nextTab = tabs[nextIndex]
      nextTab?.focus()
      setSurfaceTab(nextTab?.getAttribute('data-tab') as SurfaceTab)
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

  document.getElementById('watchlist-rows')!.addEventListener('keydown', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.tv-stock-card')
    if (row && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      void selectInstrument(row.getAttribute('data-id')!)
    }
  })

  document.getElementById('sector-groups')!.addEventListener('click', (e) => {
    const target = e.target as HTMLElement
    const boardView = target.closest<HTMLButtonElement>('[data-board-view]')
    if (boardView) {
      boardViewMode = boardView.getAttribute('data-board-view') === 'rank' ? 'rank' : 'heat'
      renderSectors()
      return
    }
    if (target.closest('[data-board-export]')) {
      exportBoardsCsv()
      return
    }
    const boardMetric = target.closest<HTMLButtonElement>('[data-board-metric]')
    if (boardMetric) {
      const metric = boardMetric.getAttribute('data-board-metric')
      boardHeatMetric =
        metric === 'amount' || metric === 'turnoverRate' ? metric : 'volume'
      renderSectors()
      return
    }

    if (target.closest('[data-board-retry]')) {
      void loadAShareBoards(true)
      return
    }

    if (target.closest('[data-board-back]')) {
      closeAShareBoard()
      return
    }

    const boardKline = target.closest<HTMLElement>('[data-board-kline]')
    if (boardKline) {
      void selectBoardInstrument(boardKline.getAttribute('data-board-kline')!)
      return
    }

    const boardTile = target.closest<HTMLElement>('[data-board-id]')
    if (boardTile) {
      void openAShareBoard(boardTile.getAttribute('data-board-id')!)
      return
    }

    const stockTile = target.closest<HTMLElement>('[data-board-stock]')
    if (stockTile) {
      const code = stockTile.getAttribute('data-board-stock')!
      void selectBoardStock(code)
      return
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
      if (mainView === 'sectors') void loadAShareBoards(true)
      void loadCompanyProfile(true)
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

  document.querySelector('.tv-research-tabs')?.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-research-tab]')
    if (!button) return
    const tab = button.dataset.researchTab as 'overview' | 'finance' | 'news'
    if (!tab) return
    if (tab === activeResearchTab) {
      researchCollapsed = !researchCollapsed
      researchLayoutOverride = true
    } else {
      activeResearchTab = tab
      researchCollapsed = false
      researchLayoutOverride = true
    }
    renderResearch()
  })

  document.getElementById('btn-research-collapse')!.addEventListener('click', () => {
    researchCollapsed = !researchCollapsed
    researchLayoutOverride = true
    renderResearch()
    scheduleChartLayout()
  })

  document.getElementById('btn-chart-help')!.addEventListener('click', () => {
    document.getElementById('chart-help')!.classList.toggle('hidden')
  })

  document.getElementById('btn-chart-latest')!.addEventListener('click', () => {
    followLatestBar = true
    chart?.timeScale().scrollToRealTime()
  })

  document.getElementById('btn-chart-reset')!.addEventListener('click', () => {
    const el = document.getElementById('kline-canvas')
    const width = el?.clientWidth ?? 520
    chart?.applyOptions({
      timeScale: {
        barSpacing: Math.max(2, Math.min(8, (width - 48) / 90)),
        rightOffset: Math.max(2, Math.min(8, width / 220)),
      },
    })
    chart?.priceScale('right').applyOptions({
      autoScale: true,
    })
    prepareChartViewport()
  })

  window.addEventListener('resize', () => {
    applySurfaceMode()
    renderTopTape()
    scheduleChartLayout()
    if (window.innerWidth >= 760 && !isWideSurface() && surfaceTab === 'watchlist') {
      ensureChart()
    }
  })

  window.addEventListener('beforeunload', () => {
    chart?.remove()
    chart = null
    candleSeries = null
    volumeSeries = null
    chartBars = []
    chartDataReady = false
    chartColorKey = ''
    chartPaneCount = 0
    subPaneIds.clear()
    maSeries.clear()
    macdSeries = null
    kdjSeries = null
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
  setSurfaceTab(
    initialTabOverride ?? (isWideSurface() ? 'chart' : 'watchlist')
  )
  onThemeChange(() => {
    applyChartStyles()
    if (mainView === 'sectors') renderSectors()
    if (mainView === 'global') renderGlobal()
  })
  onDocumentVisibility(() => {
    if (document.visibilityState === 'visible' && mainView === 'chart') {
      scheduleChartLayout()
    }
  })
  onWorkerQuotes((fresh) => {
    if (snapshot && fresh.lastUpdatedAt < snapshot.lastUpdatedAt) return
    const selectedChanged = snapshot?.watchlist.selectedId !== fresh.watchlist.selectedId
    snapshot = fresh
    loading = false
    if (boardDocument?.value.selectedId && boardDocument.value.selectedId !== fresh.watchlist.selectedId) {
      void callWorker<SnapshotPayload>('finpulse.selectSymbol', {
        id: boardDocument.value.selectedId,
      })
        .then((selected) => {
          snapshot = selected
          renderQuoteHeader()
          renderWatchlist()
          renderTopTape()
          renderFooter()
          if (mainView === 'chart') void loadChartData()
        })
        .catch(() => undefined)
      return
    }
    if (selectedChanged) {
      companyProfile = null
      if (!fresh.watchlist.selectedId.startsWith('BK:')) void loadCompanyProfile()
    }
    renderQuoteHeader()
    renderWatchlist()
    renderTopTape()
    renderFooter()
    if (selectedChanged) renderResearch()
    if (mainView === 'global') renderGlobal()
  })

  loading = true
  applySurfaceMode()
  renderAll()
  try {
    snapshot = await callWorker<SnapshotPayload>('finpulse.getSnapshot')
    loading = false
    renderAll()
    const initialTab = initialTabOverride ?? (isWideSurface() ? 'chart' : 'watchlist')
    setSurfaceTab(initialTab)
    const selectedId = snapshot?.watchlist.selectedId ?? ''
    const tasks: Promise<unknown>[] = []
    if (!selectedId.startsWith('BK:')) tasks.push(loadCompanyProfile())
    if (initialTab === 'chart' || isWideSurface() || window.innerWidth >= 760) {
      tasks.push(loadChartData())
    }
    await Promise.allSettled(tasks)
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
