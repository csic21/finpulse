import {
  DEFAULT_WATCHLIST,
  GLOBAL_INSTRUMENTS,
  canonicalInstrumentId,
  parseUserSymbol,
} from '../shared/catalog.ts'
import { summarizeIndicators } from '../shared/indicators.ts'
import { DEFAULT_SETTINGS, normalizeSettings } from '../shared/settings.ts'
import { dedupeSuggestions, searchInstruments, suggestionToInstrument } from '../shared/search.ts'
import type {
  Instrument,
  KlineInterval,
  KlinePayload,
  PluginSettings,
  Quote,
  SnapshotPayload,
  WatchlistState,
} from '../shared/types.ts'
import { fetchKlineBars } from './providers/klines.ts'
import { fetchAllQuotes } from './providers/quotes.ts'
import { fetchCompanyProfile } from './providers/profile.ts'
import {
  fetchAShareBoards,
  fetchAShareBoardStocks,
  setAShareBoardsPersistence,
} from './providers/boards.ts'
import { buildStatusBars, rotatePinnedIds, type StatusBarPayload } from './statusBar.ts'

/** 轻量 Orca Worker API 兼容接口声明 */
interface OrcaWorkerApi {
  log?: (msg: string) => void
  host: {
    call: (method: string, params?: Record<string, unknown>) => Promise<unknown>
    has?: (method: string) => boolean
  }
  commands?: {
    register: (id: string, handler: (args?: unknown) => unknown | Promise<unknown>) => void
  }
  panels?: {
    handle?: (method: string, handler: (input: unknown) => unknown | Promise<unknown>) => void
    post?: (event: string, payload: unknown) => void
  }
  settings?: {
    get: {
      (): Promise<Record<string, unknown>>
      (key: string): Promise<unknown>
    }
    set: (key: string, value: unknown) => Promise<void>
    onDidChange?: (listener: (change: { key: string }) => void) => unknown
  }
}

const STORAGE_WATCHLIST_KEY = 'finpulse.watchlist.v1'
const STORAGE_BOARDS_KEY = 'finpulse:a-share-boards:v1'

const DEFAULT_WATCHLIST_STATE: WatchlistState = {
  items: DEFAULT_WATCHLIST,
  pinnedIds: ['CN:sh600519', 'US:NVDA', 'HK:00700'],
  selectedId: 'CN:sh600519',
}

let pollTimer: ReturnType<typeof setInterval> | null = null
let rotateCursor = 0

function mergeQuotes(
  current: Record<string, Quote>,
  fresh: Record<string, Quote>
): Record<string, Quote> {
  const next = { ...current }
  for (const [id, quote] of Object.entries(fresh)) {
    if (!next[id] || quote.updatedAt >= next[id].updatedAt) next[id] = quote
  }
  return next
}

function boardInstrumentFromId(id: string, name?: string): Instrument | undefined {
  const match = id.match(/^BK:(\d+)$/)
  if (!match) return undefined
  const code = `BK${match[1]}`
  return {
    id,
    code,
    name: name || code,
    market: 'CN',
    eastmoneySecId: `90.${code}`,
    yahooSymbol: code,
    currency: 'CNY',
  }
}

export default async function activate(orca: OrcaWorkerApi): Promise<void> {
  const log = (msg: string) => {
    try {
      orca.log?.(`[finpulse] ${msg}`)
    } catch {
      // ignore
    }
  }

  let watchlistState: WatchlistState = { ...DEFAULT_WATCHLIST_STATE }
  let settings: PluginSettings = { ...DEFAULT_SETTINGS }
  let quotes: Record<string, Quote> = {}
  let lastUpdatedAt = 0
  let refreshInFlight: Promise<SnapshotPayload> | null = null
  let lastGoodBoards: import('../shared/types.ts').AShareBoardsPayload | null = null

  async function loadPersistedState(): Promise<void> {
    if (orca.settings) {
      try {
        settings = normalizeSettings(await orca.settings.get())
      } catch {
        log('using default settings')
      }
    }

    try {
      const savedWatchlist = (await orca.host.call('storage.get', {
        key: STORAGE_WATCHLIST_KEY,
      })) as { value?: WatchlistState } | null
      if (
        savedWatchlist?.value &&
        Array.isArray(savedWatchlist.value.items) &&
        savedWatchlist.value.items.length > 0
      ) {
        const saved = savedWatchlist.value
        let migrated = false
        const migratedItems = saved.items.map((item) => {
          const id = canonicalInstrumentId(item.id)
          if (id === item.id) return item
          migrated = true
          const code = id.slice(3)
          return { ...item, id, code, yahooSymbol: code }
        })
        watchlistState = {
          ...saved,
          items: migratedItems,
          pinnedIds: [...new Set(saved.pinnedIds.map((id) => canonicalInstrumentId(id)))],
          selectedId: canonicalInstrumentId(saved.selectedId),
        }
        if (migrated) await saveWatchlist()
      }
      if (
        savedWatchlist?.value &&
        Array.isArray(savedWatchlist.value.items) &&
        savedWatchlist.value.items.length === 0
      ) {
        log('recovering empty watchlist with defaults')
        watchlistState = { ...DEFAULT_WATCHLIST_STATE }
      }
    } catch {
      log('using default watchlist state')
    }

    try {
      const savedBoards = (await orca.host.call('storage.get', {
        key: STORAGE_BOARDS_KEY,
      })) as { value?: import('../shared/types.ts').AShareBoardsPayload } | null
      if (
        savedBoards?.value &&
        Array.isArray(savedBoards.value.boards) &&
        savedBoards.value.boards.length > 0
      ) {
        lastGoodBoards = savedBoards.value
      }
    } catch {
      log('no cached A-share boards')
    }
  }

  async function saveWatchlist(): Promise<void> {
    try {
      await orca.host.call('storage.set', {
        key: STORAGE_WATCHLIST_KEY,
        value: watchlistState,
      })
    } catch (err) {
      log(`saveWatchlist failed: ${String(err)}`)
    }
  }

  setAShareBoardsPersistence((payload) => {
    lastGoodBoards = payload
    void orca.host
      .call('storage.set', {
        key: STORAGE_BOARDS_KEY,
        value: payload,
      })
      .catch((err) => log(`saveBoards failed: ${String(err)}`))
  })

  async function writeSettings(next: Partial<PluginSettings>): Promise<void> {
    if (!orca.settings) {
      log('settings.set is unavailable on this Orca version')
      return
    }
    for (const [key, value] of Object.entries(next)) {
      try {
        await orca.settings.set(key, value)
      } catch (err) {
        log(`settings.set(${key}) failed: ${String(err)}`)
      }
    }
    settings = normalizeSettings({ ...settings, ...next })
    restartPolling()
    await updateStatusBars()
  }

  async function pushStatusBar(payload: StatusBarPayload): Promise<void> {
    try {
      if (orca.host.has && !orca.host.has('statusBar.update')) return
      await orca.host.call('statusBar.update', {
        id: payload.id,
        text: payload.text,
        tooltip: payload.tooltip.slice(0, 256),
        tone: payload.tone,
        visible: payload.visible,
      })
    } catch (err) {
      log(`statusBar.update(${payload.id}) skipped: ${String(err)}`)
    }
  }

  async function hideStatusBar(id: string): Promise<void> {
    try {
      if (orca.host.has && !orca.host.has('statusBar.update')) return
      await orca.host.call('statusBar.update', { id, visible: false })
    } catch {
      // An older Orca may not know this slot; it is already absent from the manifest.
    }
  }

  async function updateStatusBars(): Promise<void> {
    const batch = buildStatusBars(
      watchlistState.items,
      watchlistState.pinnedIds,
      quotes,
      settings,
      rotateCursor
    )
    const calls: Promise<void>[] = []
    for (let index = 0; index < 3; index += 1) {
      const id = `finpulse-slot-${index + 1}`
      const item = batch.items.find((candidate) => candidate.id === id)
      calls.push(item ? pushStatusBar(item) : hideStatusBar(id))
    }
    calls.push(hideStatusBar('finpulse-ticker'), hideStatusBar('finpulse-macro'))
    await Promise.all(calls)
  }

  function buildSnapshot(): SnapshotPayload {
    return {
      watchlist: watchlistState,
      quotes,
      globalInstruments: GLOBAL_INSTRUMENTS,
      settings,
      lastUpdatedAt,
    }
  }

  function findInstrument(id: string): Instrument | undefined {
    return (
      watchlistState.items.find((i) => i.id === id) ||
      GLOBAL_INSTRUMENTS.find((i) => i.id === id) ||
      (id.startsWith('BK:') ? boardInstrumentFromId(id, quotes[id]?.name) : undefined)
    )
  }

  async function fetchFullSnapshot(): Promise<SnapshotPayload> {
    const allTargets = [...watchlistState.items, ...GLOBAL_INSTRUMENTS]
    const fresh = await fetchAllQuotes(allTargets)
    quotes = mergeQuotes(quotes, fresh)
    lastUpdatedAt = Date.now()

    // 若腾讯返回了真实中文名，同步回自选列表
    let renamed = false
    watchlistState.items = watchlistState.items.map((item) => {
      const q = quotes[item.id]
      if (q && q.name && q.name !== item.name && (item.name.startsWith('SH') || item.name.startsWith('SZ') || item.name.startsWith('HK:'))) {
        renamed = true
        return { ...item, name: q.name }
      }
      return item
    })
    if (renamed) await saveWatchlist()

    if (settings.statusBarMode === 'rotate') {
      rotateCursor = (rotateCursor + 1) % Math.max(1, watchlistState.items.length)
    }

    await updateStatusBars()
    try {
      orca.panels?.post?.('finpulse.quotesUpdated', buildSnapshot())
    } catch {
      // 面板未打开时忽略
    }
    return buildSnapshot()
  }

  async function refreshQuotes(): Promise<SnapshotPayload> {
    if (refreshInFlight) return await refreshInFlight
    refreshInFlight = fetchFullSnapshot().finally(() => {
      refreshInFlight = null
    })
    return await refreshInFlight
  }

  async function refreshAddedInstrument(instrument: Instrument): Promise<void> {
    try {
      const fresh = await fetchAllQuotes([instrument])
      const quote = fresh[instrument.id]
      if (!quote) return
      quotes = mergeQuotes(quotes, { [instrument.id]: quote })
      lastUpdatedAt = Date.now()
      let renamed = false
      watchlistState.items = watchlistState.items.map((item) => {
        if (
          item.id === instrument.id &&
          quote.name !== item.name &&
          (item.name.startsWith('SH') ||
            item.name.startsWith('SZ') ||
            item.name.startsWith('BJ') ||
            item.name.startsWith('HK:'))
        ) {
          renamed = true
          return { ...item, name: quote.name }
        }
        return item
      })
      if (renamed) await saveWatchlist()
      orca.panels?.post?.('finpulse.quotesUpdated', buildSnapshot())
      await updateStatusBars()
    } catch (err) {
      log(`quote refresh for ${instrument.id} failed: ${String(err)}`)
    }
  }

  function restartPolling(): void {
    if (pollTimer) clearInterval(pollTimer)
    const ms = Math.max(3, Math.min(60, settings.refreshIntervalSec || 5)) * 1000
    pollTimer = setInterval(() => {
      void refreshQuotes().catch((err) => log(`poll error: ${String(err)}`))
    }, ms)
  }

  function registerHandler(
    name: string,
    handler: (input: Record<string, unknown>) => Promise<unknown> | unknown
  ): void {
    orca.panels?.handle?.(name, (raw) => handler((raw as Record<string, unknown>) || {}))
  }

  // 注册 Panel <-> Worker RPC 处理器
  registerHandler('finpulse.getSnapshot', async () => {
    if (lastUpdatedAt === 0) {
      await refreshQuotes()
    }
    return buildSnapshot()
  })

  registerHandler('finpulse.refreshNow', async () => {
    return await refreshQuotes()
  })

  registerHandler('finpulse.getKline', async (input) => {
    const id = String(input.id || watchlistState.selectedId)
    const interval = (String(input.interval || '1d') as KlineInterval)
    const force = Boolean(input.force)
    const inst = findInstrument(id)
    if (!inst) throw new Error(`Unknown instrument: ${id}`)

    const { bars, source } = await fetchKlineBars(inst, interval, force)
    const summary = summarizeIndicators(bars)
    const payload: KlinePayload = {
      instrument: inst,
      interval,
      bars,
      summary,
      source,
    }
    return payload
  })

  registerHandler('finpulse.getAShareBoards', async (input) => {
    return await fetchAShareBoards(Boolean(input.force), lastGoodBoards ?? undefined)
  })

  registerHandler('finpulse.getAShareBoard', async (input) => {
    const code = String(input.code || '')
    const payload = await fetchAShareBoardStocks(code, Boolean(input.force))
    if (input.includeBars !== true) return payload
    const inst: Instrument = {
      id: `BK:${code.slice(2)}`,
      code,
      name: payload.board.name,
      market: 'CN',
      eastmoneySecId: `90.${code}`,
      yahooSymbol: code,
      currency: 'CNY',
    }
    try {
      const { bars } = await fetchKlineBars(inst, '1d', false)
      if (bars.length > 0) payload.bars = bars
    } catch {
      // 成分股仍可正常使用；板块 K 线缺失时前端会自动改用独立接口。
    }
    return payload
  })

  registerHandler('finpulse.getBoardKline', async (input) => {
    const code = String(input.code || '')
    const interval = String(input.interval || '1d') as KlineInterval
    if (!/^BK\d+$/i.test(code)) throw new Error(`Invalid board code: ${code}`)
    const payload = await fetchAShareBoardStocks(code, false)
    quotes[`BK:${code.slice(2)}`] = {
      id: `BK:${code.slice(2)}`,
      code,
      name: payload.board.name,
      market: 'CN',
      price: payload.board.price,
      prevClose:
        payload.board.changePercent === -100
          ? 0
          : payload.board.price / (1 + payload.board.changePercent / 100),
      change:
        payload.board.changePercent === -100
          ? 0
          : payload.board.price - payload.board.price / (1 + payload.board.changePercent / 100),
      changePercent: payload.board.changePercent,
      open: payload.board.price,
      high: payload.board.price,
      low: payload.board.price,
      volume: payload.board.volume,
      currency: 'CNY',
      marketState: 'CLOSED',
      updatedAt: payload.updatedAt,
      source: 'fallback',
    }
    const inst: Instrument = {
      id: `BK:${code.slice(2)}`,
      code,
      name: payload.board.name,
      market: 'CN',
      eastmoneySecId: `90.${code}`,
      yahooSymbol: code,
      currency: 'CNY',
    }
    const { bars, source } = await fetchKlineBars(inst, interval, Boolean(input.force))
    return {
      instrument: inst,
      interval,
      bars,
      summary: summarizeIndicators(bars),
      board: {
        ...payload.board,
        name: inst.name,
      },
      stocks: payload.stocks,
      source,
    } satisfies KlinePayload
  })

  registerHandler('finpulse.getCompany', async (input) => {
    const id = String(input.id || watchlistState.selectedId)
    const inst = findInstrument(id)
    if (!inst) throw new Error(`Unknown instrument: ${id}`)
    return await fetchCompanyProfile(inst)
  })

  registerHandler('finpulse.addSymbol', async (input) => {
    const raw = String(input.symbol || '')
    const customName = typeof input.name === 'string' ? input.name : undefined
    const parsed = parseUserSymbol(raw, customName)
    if (!parsed) {
      throw new Error(`无法识别的代码格式：${raw}（示例：600519、00700、NVDA、GC=F、CL=F）`)
    }
    if (!watchlistState.items.some((i) => i.id === parsed.id)) {
      watchlistState.items = [parsed, ...watchlistState.items]
    }
    watchlistState.selectedId = parsed.id
    await saveWatchlist()
    const next = buildSnapshot()
    void refreshAddedInstrument(parsed)
    return next
  })

  registerHandler('finpulse.searchSymbols', async (input) => {
    const query = String(input.query || '')
    return { suggestions: dedupeSuggestions(await searchInstruments(query)) }
  })

  registerHandler('finpulse.addSuggestion', async (input) => {
    const suggestion = input.suggestion as Parameters<typeof suggestionToInstrument>[0]
    if (!suggestion || typeof suggestion !== 'object') {
      throw new Error('缺少搜索候选')
    }
    const parsed = suggestionToInstrument(suggestion)
    if (!watchlistState.items.some((item) => item.id === parsed.id)) {
      watchlistState.items = [parsed, ...watchlistState.items]
    }
    watchlistState.selectedId = parsed.id
    await saveWatchlist()
    const next = buildSnapshot()
    void refreshAddedInstrument(parsed)
    return next
  })

  registerHandler('finpulse.removeSymbol', async (input) => {
    const id = String(input.id || '')
    watchlistState.items = watchlistState.items.filter((i) => i.id !== id)
    watchlistState.pinnedIds = watchlistState.pinnedIds.filter((pid) => pid !== id)
    if (watchlistState.selectedId === id) {
      watchlistState.selectedId = watchlistState.items[0]?.id || GLOBAL_INSTRUMENTS[0].id
    }
    await saveWatchlist()
    await updateStatusBars()
    return buildSnapshot()
  })

  registerHandler('finpulse.togglePin', async (input) => {
    const id = String(input.id || '')
    if (watchlistState.pinnedIds.includes(id)) {
      watchlistState.pinnedIds = watchlistState.pinnedIds.filter((pid) => pid !== id)
    } else {
      watchlistState.pinnedIds = [id, ...watchlistState.pinnedIds].slice(0, 3)
      rotateCursor = 0
    }
    await saveWatchlist()
    await updateStatusBars()
    return buildSnapshot()
  })

  registerHandler('finpulse.selectSymbol', async (input) => {
    const id = String(input.id || '')
    if (findInstrument(id)) {
      watchlistState.selectedId = id
      await saveWatchlist()
    }
    return buildSnapshot()
  })

  registerHandler('finpulse.updateSettings', async (input) => {
    const next = input as Partial<PluginSettings>
    await writeSettings(next)
    return buildSnapshot()
  })

  // 注册 Orca 命令（底部状态栏点击与命令面板均可调用）
  orca.commands?.register('finpulse.refresh', async () => {
    await refreshQuotes()
    return { ok: true, updatedAt: lastUpdatedAt }
  })

  orca.commands?.register('finpulse.next-ticker', async () => {
    if (settings.statusBarMode === 'rotate') {
      rotateCursor += 1
      await updateStatusBars()
      return { ok: true, cursor: rotateCursor }
    }

    const candidates = watchlistState.items.filter(
      (item) => item.market !== 'INDEX' && item.market !== 'COMMODITY'
    )
    const nextPinned = rotatePinnedIds(watchlistState.pinnedIds, candidates)
    if (nextPinned === watchlistState.pinnedIds || nextPinned.join('\0') === watchlistState.pinnedIds.join('\0')) {
      return { ok: true, pinned: watchlistState.pinnedIds.length }
    }
    watchlistState.pinnedIds = nextPinned
    await saveWatchlist()
    await updateStatusBars()
    return { ok: true, pinned: watchlistState.pinnedIds.length }
  })

  orca.commands?.register('finpulse.toggle-stealth', async () => {
    await writeSettings({ stealthMode: !settings.stealthMode })
    return { ok: true, stealthMode: settings.stealthMode }
  })

  await loadPersistedState()
  orca.settings?.onDidChange?.((change) => {
    void (async () => {
      try {
        settings = normalizeSettings(await orca.settings!.get())
        restartPolling()
        await updateStatusBars()
        orca.panels?.post?.('finpulse.quotesUpdated', buildSnapshot())
      } catch (err) {
        log(`settings.onDidChange failed (${change.key}): ${String(err)}`)
      }
    })()
  })
  await updateStatusBars()
  void refreshQuotes().catch((err) => log(`initial fetch failed: ${String(err)}`))
  restartPolling()
  log('FinPulse worker activated')
}

export async function deactivate(): Promise<void> {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}
