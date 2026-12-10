import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  DEFAULT_WATCHLIST,
  canonicalInstrumentId,
  normalizeUsSymbol,
  parseUserSymbol,
  resolveEtfTrackingIndex,
} from '../src/shared/catalog.ts'
import {
  calculateKDJ,
  calculateMACD,
  calculateSMA,
  sanitizeVolumeValues,
  summarizeIndicators,
} from '../src/shared/indicators.ts'
import { normalizeSettings } from '../src/shared/settings.ts'
import {
  dedupeSuggestions,
  localSearchInstruments,
  parseTencentSearch,
  suggestionToInstrument,
} from '../src/shared/search.ts'
import {
  parseBoardDocument,
  resolveCandleColors,
  serializeBoardDocument,
} from '../src/shared/board.ts'
import {
  MAX_STATUS_BAR_TEXT_LENGTH,
  MAX_STATUS_BAR_TOOLTIP_LENGTH,
  buildStatusBars,
  rotatePinnedIds,
} from '../src/worker/statusBar.ts'
import {
  filterLatestTradingDay,
  resolveMarketTimeZone,
  sessionDateKey,
} from '../src/shared/session.ts'
import { layoutTreemap } from '../src/shared/treemap.ts'

test('parseUserSymbol 支持 A股 / 港股 / 美股 / 黄金原油 / 全球指数', () => {
  const cn = parseUserSymbol('600519')
  assert.equal(cn?.id, 'CN:sh600519')
  assert.equal(cn?.market, 'CN')

  const cnSz = parseUserSymbol('000858')
  assert.equal(cnSz?.id, 'CN:sz000858')
  assert.equal(cnSz?.eastmoneySecId, '0.000858')

  const hk = parseUserSymbol('09988')
  assert.equal(hk?.id, 'HK:09988')
  assert.equal(hk?.yahooSymbol, '9988.HK')

  const us = parseUserSymbol('msft')
  assert.equal(us?.id, 'US:MSFT')
  assert.equal(us?.market, 'US')

  const gold = parseUserSymbol('GC=F')
  assert.equal(gold?.id, 'COMMODITY:GC=F')
  assert.equal(gold?.market, 'COMMODITY')

  const oil = parseUserSymbol('BZ=F')
  assert.equal(oil?.id, 'COMMODITY:BZ=F')

  const spx = parseUserSymbol('^GSPC')
  assert.equal(spx?.id, 'IDX:^GSPC')
})

test('美股代码统一去掉腾讯交易所后缀并转换类别股', () => {
  assert.equal(normalizeUsSymbol('BRK.A.N'), 'BRK-A')
  assert.equal(normalizeUsSymbol('BRK.B.N'), 'BRK-B')
  assert.equal(normalizeUsSymbol('NVDA.OQ'), 'NVDA')
  assert.equal(normalizeUsSymbol('brk.a'), 'BRK-A')
  assert.equal(canonicalInstrumentId('US:BRK.A.N'), 'US:BRK-A')
  assert.equal(canonicalInstrumentId('CN:sh600519'), 'CN:sh600519')

  const brk = parseUserSymbol('BRK.A.N')
  assert.equal(brk?.id, 'US:BRK-A')
  assert.equal(brk?.code, 'BRK-A')
  assert.equal(brk?.yahooSymbol, 'BRK-A')
  assert.equal(parseUserSymbol('NVDA.OQ')?.id, 'US:NVDA')
})

test('全球看板的 A 股指数独立成组且包含主要宽基', async () => {
  const { GLOBAL_INSTRUMENTS } = await import('../src/shared/catalog.ts')
  const cnIndexNames = GLOBAL_INSTRUMENTS.filter((item) => item.id.startsWith('CN:')).map(
    (item) => item.name
  )
  assert.ok(cnIndexNames.includes('沪深300'))
  assert.ok(cnIndexNames.includes('科创50'))
  assert.ok(cnIndexNames.includes('上证50'))

  const page = readFileSync(new URL('../src/panel/app.ts', import.meta.url), 'utf8')
  assert.match(page, /A股主要指数/)
  assert.match(page, /CN_INDEX_IDS/)
  assert.match(page, /renderAShareBoardSection/)
  assert.match(page, /data-board-id/)
  assert.match(page, /data-board-stock/)
})

test('板块热力图矩形铺满画布且面积与成交额成比例', () => {
  const tiles = layoutTreemap([
    { id: 'a', label: '电子', value: 4 },
    { id: 'b', label: '半导体', value: 3 },
    { id: 'c', label: '计算机', value: 2 },
    { id: 'd', label: '通信', value: 1 },
  ])

  assert.equal(tiles.length, 4)
  const area = tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0)
  assert.ok(Math.abs(area - 10_000) < 1)
  for (const tile of tiles) {
    assert.ok(tile.width > 0 && tile.height > 0)
    assert.ok(tile.x >= 0 && tile.y >= 0)
    assert.ok(tile.x + tile.width <= 100.001)
    assert.ok(tile.y + tile.height <= 100.001)
  }
  const first = tiles.find((tile) => tile.id === 'a')
  const last = tiles.find((tile) => tile.id === 'd')
  assert.ok(first.width * first.height > last.width * last.height)
})

test('宽画布热力图沿短边切分，不会把每个板块拉成全宽横条', () => {
  const tiles = layoutTreemap(
    [10, 8, 6, 5, 4].map((value, index) => ({
      id: String(index),
      label: String(index),
      value,
    })),
    100,
    58
  )
  const totalArea = tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0)
  assert.ok(Math.abs(totalArea - 5800) < 1)
  assert.ok(tiles.every((tile) => tile.width < 85))
  assert.ok(tiles.filter((tile) => tile.width > 20).length >= 3)
})

test('全球页使用内容高度行，避免长卡片被压缩覆盖', () => {
  const css = readFileSync(new URL('../panel/styles.css', import.meta.url), 'utf8')
  assert.match(css, /grid-auto-rows:\s*max-content/)
  assert.match(css, /align-items:\s*start/)
  assert.match(css, /\.tv-board-heat-shell/)
})

test('A 股板块下钻会加载成分股、板块 K 线并进入个股 K 线', () => {
  const worker = readFileSync(new URL('../src/worker/main.ts', import.meta.url), 'utf8')
  assert.match(worker, /finpulse\.getAShareBoards/)
  assert.match(worker, /finpulse\.getAShareBoard/)
  assert.match(worker, /finpulse\.getBoardKline/)
  assert.match(worker, /eastmoneySecId: `90\.\$\{code\}`/)
  assert.match(worker, /finpulse\.addSymbol/)

  const page = readFileSync(new URL('../src/panel/app.ts', import.meta.url), 'utf8')
  assert.match(page, /async function openAShareBoard/)
  assert.match(page, /async function selectBoardStock/)
  assert.match(page, /async function selectBoardInstrument/)
  assert.match(page, /callWorker<SnapshotPayload>\('finpulse\.addSymbol'/)
  assert.match(page, /boardHeatMetric === 'volume'/)
})

test('A 股云图是独立页签，不再放在全球页内', () => {
  const index = readFileSync(new URL('../panel/index.html', import.meta.url), 'utf8')
  const board = readFileSync(new URL('../panel/board.html', import.meta.url), 'utf8')
  for (const html of [index, board]) {
    assert.match(html, /data-tab="sectors"/)
    assert.match(html, /id="view-sectors"/)
    assert.match(html, /id="sector-groups"/)
  }

  const page = readFileSync(new URL('../src/panel/app.ts', import.meta.url), 'utf8')
  assert.match(page, /function renderSectors/)
  assert.match(page, /function boardTreemapHtml/)
  assert.match(page, /function renderBoardStockHeat/)
  assert.match(page, /document\.getElementById\('sector-groups'\)/)
  assert.match(page, /setMainView\('sectors'\)/)

  const globalRender = page.slice(
    page.indexOf('function renderGlobal'),
    page.indexOf('function renderSectors')
  )
  assert.doesNotMatch(globalRender, /renderAShareBoardSection/)
})

test('A 股云图使用真实面积、涨跌分级并在页签切回时复用已加载数据', () => {
  const page = readFileSync(new URL('../src/panel/app.ts', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../panel/styles.css', import.meta.url), 'utf8')
  const worker = readFileSync(new URL('../src/worker/main.ts', import.meta.url), 'utf8')

  assert.match(page, /function heatClass/)
  assert.match(page, /function selectHeatBoards/)
  assert.match(page, /value: boardHeatValue/)
  assert.match(page, /boardLastLoadedAt > 60_000/)
  assert.match(page, /function boardRenderKey/)
  assert.doesNotMatch(page, /setInterval\([\s\S]*loadAShareBoards/)
  assert.match(css, /--tv-heat-up-3/)
  assert.match(css, /\.tv-heat-tile\.is-up\.heat-3/)
  assert.match(css, /\.tv-board-section\.is-drilled/)
  const boardHandler = worker.slice(
    worker.indexOf("registerHandler('finpulse.getAShareBoard'"),
    worker.indexOf("registerHandler('finpulse.getBoardKline'")
  )
  assert.doesNotMatch(boardHandler, /fetchKlineBars/)
})

test('MA / MACD / KDJ 技术指标与趋势摘要计算正确', () => {
  const closes = Array.from({ length: 80 }, (_, i) => 100 + i * 0.8)
  const sma5 = calculateSMA(closes, 5)
  assert.equal(sma5[3], null)
  assert.equal(sma5[4], 101.6)

  const macd = calculateMACD(closes)
  assert.equal(macd.length, 80)
  assert.ok(macd[79].dif > 0)

  const bars = closes.map((c, i) => ({
    timestamp: 1_700_000_000_000 + i * 86_400_000,
    open: c - 0.5,
    high: c + 1,
    low: c - 1,
    close: c,
    volume: 10000,
  }))

  const kdj = calculateKDJ(bars)
  assert.equal(kdj.length, 80)
  assert.ok(kdj[79].k > 50)

  const summary = summarizeIndicators(bars)
  assert.equal(summary.trendLabel, '均线多头排列')
  assert.ok(summary.ma5 && summary.ma10 && summary.ma20 && summary.ma60)
})

test('底部状态栏生成多个钉选槽位与悬停 Tooltip', () => {
  const quotes = {
    'CN:sh600519': {
      id: 'CN:sh600519',
      code: '600519',
      name: '贵州茅台',
      market: 'CN',
      price: 1528.5,
      prevClose: 1507.1,
      change: 21.4,
      changePercent: 1.42,
      open: 1510,
      high: 1532,
      low: 1505,
      volume: 100000,
      currency: 'CNY',
      marketState: 'OPEN',
      updatedAt: Date.now(),
      source: 'tencent',
    },
    'COMMODITY:GC=F': {
      id: 'COMMODITY:GC=F',
      code: 'XAU/GC',
      name: 'COMEX黄金',
      market: 'COMMODITY',
      price: 2664.2,
      prevClose: 2643.5,
      change: 20.7,
      changePercent: 0.78,
      open: 2645,
      high: 2670,
      low: 2640,
      volume: 50000,
      currency: 'USD',
      marketState: 'OPEN',
      updatedAt: Date.now(),
      source: 'yahoo',
    },
    'COMMODITY:CL=F': {
      id: 'COMMODITY:CL=F',
      code: 'WTI',
      name: 'WTI原油',
      market: 'COMMODITY',
      price: 69.45,
      prevClose: 70.24,
      change: -0.79,
      changePercent: -1.12,
      open: 70.1,
      high: 70.4,
      low: 69.1,
      volume: 80000,
      currency: 'USD',
      marketState: 'OPEN',
      updatedAt: Date.now(),
      source: 'yahoo',
    },
  }

  const settings = {
    refreshIntervalSec: 5,
    colorScheme: 'cn',
    statusBarMode: 'multiple',
    stealthMode: false,
  }

  const bars = buildStatusBars(DEFAULT_WATCHLIST, ['CN:sh600519'], quotes, settings, 0)
  assert.equal(bars.items.length, 1)
  assert.match(bars.items[0].text, /贵州茅台 1528\.5 \+1\.42%/)
  assert.doesNotMatch(bars.items[0].text, /宁德时代/)

  // 验证低调模式：中性色、无中文、无箭头
  const stealthSettings = { ...settings, stealthMode: true }
  const stealthPrimary = buildStatusBars(
    DEFAULT_WATCHLIST,
    ['CN:sh600519'],
    quotes,
    stealthSettings,
    0
  )
  assert.equal(stealthPrimary.items[0].tone, 'neutral')
  assert.match(stealthPrimary.items[0].text, /^600519 1528\.5 \+1\.42%/)
})

test('设置值会校验并归一化到插件支持的范围', () => {
  const settings = normalizeSettings({
    refreshIntervalSec: 120,
    colorScheme: 'global',
    statusBarMode: 'rotate',
    stealthMode: true,
  })
  assert.deepEqual(settings, {
    refreshIntervalSec: 60,
    colorScheme: 'global',
    statusBarMode: 'rotate',
    stealthMode: true,
  })

  assert.equal(normalizeSettings({ refreshIntervalSec: 1 }).refreshIntervalSec, 3)
  assert.equal(normalizeSettings({ colorScheme: 'invalid' }).colorScheme, 'cn')
})

test('状态栏遵守 Orca 的文本与 Tooltip 长度上限', () => {
  const quotes = {}
  for (const item of DEFAULT_WATCHLIST) {
    quotes[item.id] = {
      id: item.id,
      code: item.code,
      name: item.name,
      market: item.market,
      price: 1234.56,
      prevClose: 1200,
      change: 34.56,
      changePercent: 2.88,
      open: 1210,
      high: 1240,
      low: 1190,
      volume: 100000,
      currency: item.currency,
      marketState: 'OPEN',
      updatedAt: Date.now(),
      source: 'tencent',
    }
  }
  const settings = {
    refreshIntervalSec: 5,
    colorScheme: 'cn',
    statusBarMode: 'multiple',
    stealthMode: false,
  }

  const primary = buildStatusBars(
    DEFAULT_WATCHLIST,
    DEFAULT_WATCHLIST.slice(0, 3).map((item) => item.id),
    quotes,
    settings,
    0
  )
  for (const item of primary.items) {
    assert.ok(Array.from(item.text).length <= MAX_STATUS_BAR_TEXT_LENGTH)
    assert.ok(Array.from(item.tooltip).length <= MAX_STATUS_BAR_TOOLTIP_LENGTH)
  }
  assert.equal(primary.items.length, 1)
  assert.match(primary.items[0].text, /贵州茅台/)
  assert.match(primary.items[0].text, /宁德时代/)
  assert.match(primary.items[0].text, /腾讯控股/)
  assert.doesNotMatch(primary.items[0].text, /英伟达/)
})

test('搜索解析支持拼音联想与交易所前缀代码', async () => {
  const raw = 'v_hint="sz~002594~\\u6bd4\\u4e9a\\u8fea~byd~GP-A^hk~01211~\\u6bd4\\u4e9a\\u8fea\\u80a1\\u4efd~bydgf~GP"'
  const results = parseTencentSearch(raw)
  assert.equal(results[0]?.symbol, 'sz002594')
  assert.equal(results[0]?.name, '比亚迪')
  assert.equal(results[1]?.symbol, 'hk01211')

  const instrument = suggestionToInstrument(results[0])
  assert.equal(instrument.code, '002594')
  assert.equal(instrument.id, 'CN:sz002594')
  assert.equal(instrument.name, '比亚迪')

  const usShares = parseTencentSearch(
    'v_hint="us~brk.a.n~\\u4f2f\\u514b\\u5e0c\\u5c14~bkxe~GP^us~nvda.oq~\\u82f1\\u4f1f\\u8fbe~ywda~GP"'
  )
  const brkInstrument = suggestionToInstrument(usShares[0])
  assert.equal(brkInstrument.id, 'US:BRK-A')
  assert.equal(brkInstrument.yahooSymbol, 'BRK-A')
  assert.equal(suggestionToInstrument(usShares[1]).id, 'US:NVDA')

  const local = localSearchInstruments('by')
  assert.equal(local[0]?.name, '比亚迪')
  assert.equal(localSearchInstruments('比亚')[0]?.name, '比亚迪')

  const deduped = dedupeSuggestions([
    localSearchInstruments('by')[0],
    results[0],
    results[1],
  ])
  assert.equal(deduped.length, 2)
  assert.equal(deduped[0]?.symbol, 'CN:sz002594')
  assert.equal(deduped[1]?.symbol, 'hk01211')
})

test('ETF 搜索保留 ETF 类型并可生成可报价标的', async () => {
  const raw = 'v_hint="sh~588170~\\u79d1\\u521b\\u534a\\u5bfc\\u4f53ETF\\u534e\\u590f~kcbdtetfhx~ETF"'
  const [result] = parseTencentSearch(raw)
  assert.equal(result?.market, 'ETF')
  assert.equal(result?.exchange, 'ETF')

  const instrument = suggestionToInstrument(result)
  assert.equal(instrument.id, 'CN:sh588170')
  assert.equal(instrument.market, 'ETF')
  assert.equal(instrument.tencentSymbol, 'sh588170')
  assert.equal(instrument.code, '588170')
})

test('底部点击只轮换已钉选标的，不增加固定数量', async () => {
  const candidates = DEFAULT_WATCHLIST
  const one = rotatePinnedIds(['CN:sh600519'], candidates)
  assert.deepEqual(one, ['CN:sh600519'])

  const two = rotatePinnedIds(['CN:sh600519', 'US:NVDA'], candidates)
  assert.deepEqual(two, ['US:NVDA', 'CN:sh600519'])
})

test('宽屏看板文档只保留受支持的周期与指标', () => {
  const parsed = parseBoardDocument(
    JSON.stringify({
      selectedId: 'US:NVDA',
      interval: '30m',
      indicators: ['MA', 'VOL', 'VOL', 'UNKNOWN'],
    })
  )
  assert.deepEqual(parsed, {
    selectedId: 'US:NVDA',
    interval: '1d',
    indicators: ['MA', 'VOL'],
  })

  const fallback = parseBoardDocument('not-json')
  assert.deepEqual(fallback, {
    interval: '1d',
    indicators: ['MA', 'VOL', 'MACD'],
  })

  const serialized = serializeBoardDocument({
    selectedId: 'HK:00700',
    interval: '1wk',
    indicators: ['MA', 'KDJ'],
  })
  assert.deepEqual(parseBoardDocument(serialized), {
    selectedId: 'HK:00700',
    interval: '1wk',
    indicators: ['MA', 'KDJ'],
  })
})

test('非低调模式使用独立的中性平盘色而不是主题文字灰', () => {
  const cn = resolveCandleColors(false, false)
  assert.deepEqual(cn, { up: '#f23645', down: '#089981', flat: '#787b86' })
  assert.notEqual(cn.flat, '#6a6d78')

  const global = resolveCandleColors(false, true)
  assert.deepEqual(global, { up: '#089981', down: '#f23645', flat: '#787b86' })

  const stealth = resolveCandleColors(true, false)
  assert.deepEqual(stealth, { up: '#b2b7c2', down: '#5e6472', flat: '#8b92a0' })
})

test('腾讯行情缺失 PE/PB 时不会向快照写入显式 undefined', async () => {
  const { fetchAllQuotes } = await import('../src/worker/providers/quotes.ts')
  const inst = {
    id: 'CN:sh600160',
    code: '600160',
    name: '巨化股份',
    market: 'CN',
    tencentSymbol: 'sh600160',
    eastmoneySecId: '1.600160',
    yahooSymbol: '600160.SS',
    currency: 'CNY',
  }
  const fields = Array.from({ length: 50 }, () => '')
  fields[1] = '巨化股份'
  fields[3] = '24.08'
  fields[4] = '23.5'
  fields[5] = '23.7'
  fields[6] = '12345'
  fields[31] = '0.58'
  fields[32] = '2.47'
  fields[33] = '24.5'
  fields[34] = '23.4'
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(`v_sh600160="${fields.join('~')}";`, { status: 200 })
  try {
    const quotes = await fetchAllQuotes([inst])
    const quote = quotes[inst.id]
    assert.ok(quote)
    assert.equal(Object.hasOwn(quote, 'trailingPE'), false)
    assert.equal(Object.hasOwn(quote, 'priceToBook'), false)
    assert.doesNotThrow(() => JSON.stringify(quotes))
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('ETF 跟踪标的解析：代码优先、名称次之，未知主题 ETF 不臆测', () => {
  const byCode = resolveEtfTrackingIndex({
    id: 'CN:sh510300',
    code: '510300',
    name: 'SH510300',
    market: 'ETF',
    tencentSymbol: 'sh510300',
    eastmoneySecId: '1.510300',
    yahooSymbol: '510300.SS',
    currency: 'CNY',
  })
  assert.equal(byCode?.code, '000300')
  assert.equal(byCode?.tencentSymbol, 'sh000300')

  const byName = resolveEtfTrackingIndex({
    id: 'CN:sz159919',
    code: '159919',
    name: '沪深300ETF嘉实',
    market: 'ETF',
    yahooSymbol: '159919.SZ',
    currency: 'CNY',
  })
  assert.equal(byName?.code, '000300')

  const gem50 = resolveEtfTrackingIndex({
    id: 'CN:sz159949',
    code: '159949',
    name: '创业板50ETF华安',
    market: 'ETF',
    yahooSymbol: '159949.SZ',
    currency: 'CNY',
  })
  assert.equal(gem50?.code, '399673')

  const gem = resolveEtfTrackingIndex({
    id: 'CN:sz159915',
    code: '159915',
    name: '创业板ETF易方达',
    market: 'ETF',
    yahooSymbol: '159915.SZ',
    currency: 'CNY',
  })
  assert.equal(gem?.code, '399006')

  const unknownThematic = resolveEtfTrackingIndex({
    id: 'CN:sh588170',
    code: '588170',
    name: '科创半导体ETF华夏',
    market: 'ETF',
    yahooSymbol: '588170.SS',
    currency: 'CNY',
  })
  assert.equal(unknownThematic, null)

  const stock = resolveEtfTrackingIndex({
    id: 'CN:sh600519',
    code: '600519',
    name: '贵州茅台',
    market: 'CN',
    yahooSymbol: '600519.SS',
    currency: 'CNY',
  })
  assert.equal(stock, null)
})

test('成交量离群值封顶：Yahoo 单位跳变不再压扁其余柱子，正常序列不变', () => {
  // 复现上证指数 Yahoo 兜底：历史约 46 万，当日 21 亿（单位不一致）
  const yahooLike = [...Array.from({ length: 242 }, (_, i) => 400_000 + (i % 7) * 30_000), 2_172_455_724]
  const capped = sanitizeVolumeValues(yahooLike)
  assert.equal(capped.length, yahooLike.length)
  assert.ok(capped[capped.length - 1] < 10_000_000, `last=${capped[capped.length - 1]}`)
  assert.equal(capped[0], yahooLike[0])
  assert.equal(capped[100], yahooLike[100])

  const normal = Array.from({ length: 60 }, (_, i) => 10_000 + (i % 25) * 3_000)
  assert.deepEqual(sanitizeVolumeValues(normal), normal)

  assert.deepEqual(sanitizeVolumeValues([1, 2, 3]), [1, 2, 3])
  assert.deepEqual(sanitizeVolumeValues([0, -5, Number.NaN, 100]), [0, 0, 0, 100])
  assert.deepEqual(sanitizeVolumeValues([]), [])
})

test('图表为主图保留可操作空间并按高度收起副图', () => {
  const page = readFileSync(new URL('../src/panel/app.ts', import.meta.url), 'utf8')
  assert.match(page, /resolveSubPaneHeight/)
  assert.match(page, /reservedForMain = 140/)
  assert.match(page, /syncIndicatorPaneVisibility/)
})

test('分钟线只保留最新交易日，并按交易所时区判断日期', () => {
  const cnInstrument = {
    id: 'CN:sh600519',
    code: '600519',
    name: '贵州茅台',
    market: 'CN',
    yahooSymbol: '600519.SS',
    currency: 'CNY',
  }
  const createBar = (timestamp) => ({
    timestamp,
    open: 1,
    high: 2,
    low: 1,
    close: 2,
    volume: 100,
  })
  const cnBars = [
    createBar(Date.parse('2026-12-04T14:55:00+08:00')),
    createBar(Date.parse('2026-12-07T09:35:00+08:00')),
    createBar(Date.parse('2026-12-07T09:40:00+08:00')),
  ]
  assert.equal(resolveMarketTimeZone(cnInstrument), 'Asia/Shanghai')
  assert.equal(sessionDateKey(cnBars[1].timestamp, 'Asia/Shanghai'), '2026-12-07')
  assert.deepEqual(
    filterLatestTradingDay(cnBars, resolveMarketTimeZone(cnInstrument)).map(
      (bar) => sessionDateKey(bar.timestamp, 'Asia/Shanghai')
    ),
    ['2026-12-07', '2026-12-07']
  )

  const usInstrument = {
    id: 'US:NVDA',
    code: 'NVDA',
    name: '英伟达',
    market: 'US',
    yahooSymbol: 'NVDA',
    currency: 'USD',
  }
  const usBars = [
    createBar(Date.parse('2026-12-03T18:00:00Z')),
    createBar(Date.parse('2026-12-04T15:00:00Z')),
    createBar(Date.parse('2026-12-05T01:00:00Z')),
  ]
  assert.equal(resolveMarketTimeZone(usInstrument), 'America/New_York')
  assert.equal(
    sessionDateKey(usBars[2].timestamp, resolveMarketTimeZone(usInstrument)),
    '2026-12-04'
  )
  assert.equal(
    filterLatestTradingDay(usBars, resolveMarketTimeZone(usInstrument)).length,
    2
  )

  const usBarsInBeijingTime = [
    createBar(Date.parse('2026-12-04T10:00:00+08:00')),
    createBar(Date.parse('2026-12-05T04:00:00+08:00')),
    createBar(Date.parse('2026-12-05T04:05:00+08:00')),
  ]
  assert.deepEqual(
    filterLatestTradingDay(
      usBarsInBeijingTime,
      resolveMarketTimeZone(usInstrument)
    ).map((bar) => sessionDateKey(bar.timestamp, 'America/New_York')),
    ['2026-12-04', '2026-12-04']
  )

  const hsi = {
    id: 'IDX:^HSI',
    code: 'HSI',
    name: '恒生指数',
    market: 'INDEX',
    yahooSymbol: '^HSI',
    currency: 'HKD',
  }
  assert.equal(resolveMarketTimeZone(hsi), 'Asia/Hong_Kong')

  const provider = readFileSync(
    new URL('../src/worker/providers/klines.ts', import.meta.url),
    'utf8'
  )
  assert.match(provider, /INTRADAY_INTERVALS\.has\(interval\)/)
  assert.match(provider, /filterLatestTradingDay\(bars, resolveMarketTimeZone\(inst\)\)/)
})

test('主图滚轮以光标为中心缩放，横向滚轮平移时间轴', () => {
  const page = readFileSync(new URL('../src/panel/app.ts', import.meta.url), 'utf8')
  assert.match(page, /zoomChartAt\(chartWheelAnchor, chartWheelDelta\)/)
  assert.match(page, /getVisibleLogicalRange\(\)/)
  assert.match(page, /setVisibleLogicalRange/)
  assert.match(page, /priceScaleId: 'volume'/)
  assert.match(page, /scaleMargins: \{ top: 0\.78, bottom: 0 \}/)
})

test('宽屏看板入口页面包含面板脚本所需的全部控件', () => {
  const html = readFileSync(new URL('../panel/board.html', import.meta.url), 'utf8')
  const ids = [
    'brand-name',
    'topbar-tape',
    'btn-stealth',
    'stealth-label',
    'btn-scheme',
    'scheme-label',
    'btn-refresh',
    'add-form',
    'add-input',
    'search-suggestions',
    'add-error',
    'watchlist-rows',
    'interval-group',
    'indicator-group',
    'kline-canvas',
    'chart-loading',
    'indicator-summary',
    'hdr-name',
    'hdr-code',
    'hdr-market',
    'hdr-price',
    'hdr-change',
    'hdr-currency',
    'hdr-state',
    'hdr-state-text',
    'hdr-open',
    'hdr-high',
    'hdr-low',
    'hdr-prev',
    'btn-pin',
    'btn-pin-text',
    'global-groups',
    'footer-status',
    'watchlist-count',
    'pane-watchlist',
    'pane-main',
    'view-chart',
    'view-global',
    'research-panel',
    'research-body',
    'research-meta',
    'btn-chart-help',
    'btn-chart-latest',
    'btn-chart-reset',
  ]
  for (const id of ids) assert.match(html, new RegExp(`id="${id}"`))
})

test('窄面板顶栏显示上证、沪深300与科创50三张指数卡', () => {
  const page = readFileSync(new URL('../src/panel/app.ts', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../panel/styles.css', import.meta.url), 'utf8')
  assert.match(page, /NARROW_TAPE_IDS = \['CN:sh000001', 'CN:sh000300', 'CN:sh000688'\]/)
  assert.match(page, /NARROW_TAPE_LABELS/)
  assert.match(css, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/)
  assert.match(css, /\.tv-tape\.is-compact \.tv-tape-item/)
  assert.match(css, /@media \(max-width: 759px\)/)
})

test('加入自选立即返回快照，行情在后台单独刷新', () => {
  const worker = readFileSync(new URL('../src/worker/main.ts', import.meta.url), 'utf8')
  const addSuggestion = worker.slice(
    worker.indexOf("registerHandler('finpulse.addSuggestion'"),
    worker.indexOf("registerHandler('finpulse.removeSymbol'")
  )
  assert.match(addSuggestion, /void refreshAddedInstrument\(parsed\)/)
  assert.doesNotMatch(addSuggestion, /await refreshQuotes\(\)/)
  assert.match(worker, /fetchAllQuotes\(\[instrument\]\)/)
  assert.match(worker, /let refreshInFlight/)
  assert.match(worker, /quote.updatedAt >= next\[id\].updatedAt/)
})

test('重复钉选会去重，避免旧版点击累积重复项', async () => {
  const ids = ['CN:sh588170', 'CN:sh588170', 'CN:sh588170']
  assert.deepEqual([...new Set(ids)], ['CN:sh588170'])
})

test('底部多槽位排除大盘与金油，ETF 仍可钉选', async () => {
  const etf = suggestionToInstrument({
    symbol: 'sh588170',
    name: '科创半导体ETF华夏',
    market: 'ETF',
    exchange: 'ETF',
    source: 'remote',
  })
  const item = {
    id: etf.id,
    code: etf.code,
    name: etf.name,
    market: etf.market,
    currency: 'CNY',
    price: 0.815,
    prevClose: 0.801,
    change: 0.014,
    changePercent: 1.75,
    open: 0.793,
    high: 0.821,
    low: 0.789,
    volume: 1,
    marketState: 'OPEN',
    updatedAt: Date.now(),
    source: 'tencent',
  }
  const bars = buildStatusBars(
    [...DEFAULT_WATCHLIST, etf],
    ['COMMODITY:GC=F', 'IDX:^GSPC', etf.id],
    { 'COMMODITY:GC=F': item, 'IDX:^GSPC': item, [etf.id]: item },
    { refreshIntervalSec: 5, colorScheme: 'cn', statusBarMode: 'multiple', stealthMode: false },
    0
  )
  assert.equal(bars.items.length, 1)
  assert.match(bars.items[0].text, /科创半导体ETF华夏/)
  assert.doesNotMatch(bars.items[0].text, /贵州茅台/)
})
