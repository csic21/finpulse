import type { Instrument } from './types.ts'

/** 腾讯美股代码带交易所后缀（如 BRK.A.N / NVDA.OQ），Yahoo 使用 BRK-A / NVDA。 */
export function normalizeUsSymbol(raw: string): string {
  const upper = raw.trim().replace(/^US:/i, '').toUpperCase()
  const withoutVenue = upper.replace(/\.(N|OQ|AM|PS|P)$/i, '')
  return withoutVenue.replace(/^([A-Z][A-Z0-9]*)\.([A-Z])$/, '$1-$2')
}

/** 仅将旧的腾讯美股 id 规范化为当前 id，避免迁移时误改其他市场。 */
export function canonicalInstrumentId(id: string): string {
  if (!/^US:/i.test(id)) return id
  return `US:${normalizeUsSymbol(id)}`
}

/** 预置全球大盘指数与黄金原油等大宗商品 */
export const GLOBAL_INSTRUMENTS: Instrument[] = [
  // 亚太指数
  {
    id: 'CN:sh000300',
    code: '000300',
    name: '沪深300',
    market: 'INDEX',
    tencentSymbol: 'sh000300',
    eastmoneySecId: '1.000300',
    yahooSymbol: '000300.SS',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'CN:sh000001',
    code: '000001',
    name: '上证指数',
    market: 'INDEX',
    tencentSymbol: 'sh000001',
    eastmoneySecId: '1.000001',
    yahooSymbol: '000001.SS',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'CN:sz399006',
    code: '399006',
    name: '创业板指',
    market: 'INDEX',
    tencentSymbol: 'sz399006',
    eastmoneySecId: '0.399006',
    yahooSymbol: '399006.SZ',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'CN:sh000688',
    code: '000688',
    name: '科创50',
    market: 'INDEX',
    tencentSymbol: 'sh000688',
    eastmoneySecId: '1.000688',
    yahooSymbol: '000688.SS',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'CN:sh000016',
    code: '000016',
    name: '上证50',
    market: 'INDEX',
    tencentSymbol: 'sh000016',
    eastmoneySecId: '1.000016',
    yahooSymbol: '000016.SS',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'CN:sz399001',
    code: '399001',
    name: '深证成指',
    market: 'INDEX',
    tencentSymbol: 'sz399001',
    eastmoneySecId: '0.399001',
    yahooSymbol: '399001.SZ',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'CN:sh000905',
    code: '000905',
    name: '中证500',
    market: 'INDEX',
    tencentSymbol: 'sh000905',
    eastmoneySecId: '1.000905',
    yahooSymbol: '000905.SS',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'CN:bj899050',
    code: '899050',
    name: '北证50',
    market: 'INDEX',
    tencentSymbol: 'bj899050',
    eastmoneySecId: '0.899050',
    yahooSymbol: '899050.BJ',
    currency: 'CNY',
    region: 'APAC',
  },
  {
    id: 'IDX:^HSI',
    code: 'HSI',
    name: '恒生指数',
    market: 'INDEX',
    tencentSymbol: 'hkHSI',
    yahooSymbol: '^HSI',
    currency: 'HKD',
    region: 'APAC',
  },
  {
    id: 'IDX:^N225',
    code: 'N225',
    name: '日经225',
    market: 'INDEX',
    yahooSymbol: '^N225',
    currency: 'JPY',
    region: 'APAC',
  },
  {
    id: 'IDX:^KS11',
    code: 'KOSPI',
    name: '韩国KOSPI',
    market: 'INDEX',
    yahooSymbol: '^KS11',
    currency: 'KRW',
    region: 'APAC',
  },

  // 美洲指数
  {
    id: 'IDX:^GSPC',
    code: 'SPX',
    name: '标普500',
    market: 'INDEX',
    yahooSymbol: '^GSPC',
    currency: 'USD',
    region: 'AMERICAS',
  },
  {
    id: 'IDX:^IXIC',
    code: 'IXIC',
    name: '纳斯达克',
    market: 'INDEX',
    yahooSymbol: '^IXIC',
    currency: 'USD',
    region: 'AMERICAS',
  },
  {
    id: 'IDX:^DJI',
    code: 'DJI',
    name: '道琼斯',
    market: 'INDEX',
    yahooSymbol: '^DJI',
    currency: 'USD',
    region: 'AMERICAS',
  },

  // 欧洲指数
  {
    id: 'IDX:^GDAXI',
    code: 'DAX',
    name: '德国DAX',
    market: 'INDEX',
    yahooSymbol: '^GDAXI',
    currency: 'EUR',
    region: 'EUROPE',
  },
  {
    id: 'IDX:^FTSE',
    code: 'FTSE',
    name: '富时100',
    market: 'INDEX',
    yahooSymbol: '^FTSE',
    currency: 'GBP',
    region: 'EUROPE',
  },

  // 黄金、白银、原油等大宗商品
  {
    id: 'COMMODITY:GC=F',
    code: 'XAU/GC',
    name: 'COMEX黄金',
    market: 'COMMODITY',
    yahooSymbol: 'GC=F',
    currency: 'USD',
    region: 'COMMODITY',
  },
  {
    id: 'COMMODITY:CL=F',
    code: 'WTI',
    name: 'WTI原油',
    market: 'COMMODITY',
    yahooSymbol: 'CL=F',
    currency: 'USD',
    region: 'COMMODITY',
  },
  {
    id: 'COMMODITY:BZ=F',
    code: 'BRENT',
    name: '布伦特原油',
    market: 'COMMODITY',
    yahooSymbol: 'BZ=F',
    currency: 'USD',
    region: 'COMMODITY',
  },
  {
    id: 'COMMODITY:SI=F',
    code: 'SILVER',
    name: 'COMEX白银',
    market: 'COMMODITY',
    yahooSymbol: 'SI=F',
    currency: 'USD',
    region: 'COMMODITY',
  },

  // 宏观情绪与汇率
  {
    id: 'IDX:^VIX',
    code: 'VIX',
    name: '恐慌指数VIX',
    market: 'INDEX',
    yahooSymbol: '^VIX',
    currency: 'USD',
    region: 'MACRO',
  },
  {
    id: 'IDX:DX-Y.NYB',
    code: 'DXY',
    name: '美元指数',
    market: 'INDEX',
    yahooSymbol: 'DX-Y.NYB',
    currency: 'USD',
    region: 'MACRO',
  },
]

/** 仅用于 ETF 标的解析的指数（腾讯行情 [39] 有 PE）；不在全球看板展示。 */
function trackingIndex(
  id: string,
  code: string,
  name: string,
  tencentSymbol: string,
  eastmoneySecId: string,
  yahooSymbol: string,
): Instrument {
  return {
    id,
    code,
    name,
    market: 'INDEX',
    tencentSymbol,
    eastmoneySecId,
    yahooSymbol,
    currency: 'CNY',
    region: 'APAC',
  }
}

const ETF_TRACKING_INDEX_BY_ID: Record<string, Instrument> = {
  'CN:sh000300': trackingIndex('CN:sh000300', '000300', '沪深300', 'sh000300', '1.000300', '000300.SS'),
  'CN:sh000016': trackingIndex('CN:sh000016', '000016', '上证50', 'sh000016', '1.000016', '000016.SS'),
  'CN:sh000905': trackingIndex('CN:sh000905', '000905', '中证500', 'sh000905', '1.000905', '000905.SS'),
  'CN:sh000852': trackingIndex('CN:sh000852', '000852', '中证1000', 'sh000852', '1.000852', '000852.SS'),
  'CN:sz399006': trackingIndex('CN:sz399006', '399006', '创业板指', 'sz399006', '0.399006', '399006.SZ'),
  'CN:sz399673': trackingIndex('CN:sz399673', '399673', '创业板50', 'sz399673', '0.399673', '399673.SZ'),
  'CN:sh000688': trackingIndex('CN:sh000688', '000688', '科创50', 'sh000688', '1.000688', '000688.SS'),
  'CN:sh000685': trackingIndex('CN:sh000685', '000685', '科创芯片', 'sh000685', '1.000685', '000685.SS'),
  'CN:sz399001': trackingIndex('CN:sz399001', '399001', '深证成指', 'sz399001', '0.399001', '399001.SZ'),
  'CN:sh000001': trackingIndex('CN:sh000001', '000001', '上证指数', 'sh000001', '1.000001', '000001.SS'),
}

/** 已知宽基 ETF 代码 -> 跟踪指数 id。主题/商品 ETF 不臆测映射。 */
const ETF_TRACKING_INDEX_BY_CODE: Record<string, string> = {
  '510300': 'CN:sh000300',
  '159919': 'CN:sh000300',
  '510050': 'CN:sh000016',
  '510500': 'CN:sh000905',
  '512100': 'CN:sh000852',
  '159915': 'CN:sz399006',
  '159949': 'CN:sz399673',
  '588000': 'CN:sh000688',
}

/** 名称关键词顺序敏感：先匹配更具体的「创业板50/上证50」，再匹配「创业板/上证指数」。 */
const ETF_TRACKING_INDEX_BY_NAME: Array<[string, string]> = [
  ['沪深300', 'CN:sh000300'],
  ['上证50', 'CN:sh000016'],
  ['中证500', 'CN:sh000905'],
  ['中证1000', 'CN:sh000852'],
  ['创业板50', 'CN:sz399673'],
  ['科创50', 'CN:sh000688'],
  ['科创芯片', 'CN:sh000685'],
  ['深证成指', 'CN:sz399001'],
  ['创业板', 'CN:sz399006'],
  ['上证指数', 'CN:sh000001'],
]

/**
 * 解析 ETF 的跟踪标的指数（宽基）。优先按 ETF 代码、其次按名称关键词。
 * 未知主题/商品 ETF 返回 null，调用方不得把估值臆测填充到基金自身。
 */
export function resolveEtfTrackingIndex(instrument: Instrument): Instrument | null {
  if (instrument.market !== 'ETF') return null
  const code = instrument.code.replace(/\D/g, '')
  const byCode = ETF_TRACKING_INDEX_BY_CODE[code]
  if (byCode) return ETF_TRACKING_INDEX_BY_ID[byCode] ?? null
  for (const [keyword, indexId] of ETF_TRACKING_INDEX_BY_NAME) {
    if (instrument.name.includes(keyword)) {
      return ETF_TRACKING_INDEX_BY_ID[indexId] ?? null
    }
  }
  return null
}

/** 默认自选股（涵盖 A股 / 港股 / 美股 / 黄金 / 原油） */
export const DEFAULT_WATCHLIST: Instrument[] = [
  {
    id: 'CN:sh600519',
    code: '600519',
    name: '贵州茅台',
    market: 'CN',
    tencentSymbol: 'sh600519',
    eastmoneySecId: '1.600519',
    yahooSymbol: '600519.SS',
    currency: 'CNY',
  },
  {
    id: 'CN:sz300750',
    code: '300750',
    name: '宁德时代',
    market: 'CN',
    tencentSymbol: 'sz300750',
    eastmoneySecId: '0.300750',
    yahooSymbol: '300750.SZ',
    currency: 'CNY',
  },
  {
    id: 'HK:00700',
    code: '00700',
    name: '腾讯控股',
    market: 'HK',
    tencentSymbol: 'hk00700',
    yahooSymbol: '0700.HK',
    currency: 'HKD',
  },
  {
    id: 'US:NVDA',
    code: 'NVDA',
    name: '英伟达',
    market: 'US',
    yahooSymbol: 'NVDA',
    currency: 'USD',
  },
  {
    id: 'US:AAPL',
    code: 'AAPL',
    name: '苹果',
    market: 'US',
    yahooSymbol: 'AAPL',
    currency: 'USD',
  },
  GLOBAL_INSTRUMENTS.find((item) => item.id === 'COMMODITY:GC=F')!,
  GLOBAL_INSTRUMENTS.find((item) => item.id === 'COMMODITY:CL=F')!,
]

/**
 * 将用户输入的快捷代码解析为标准化 Instrument。
 * 支持示例：
 * - A股: 600519, sh600519, 000001, sz300750
 * - 港股: 00700, 0700.HK, hk09988
 * - 美股: AAPL, NVDA, TSLA
 * - 黄金/原油/指数: GC=F, CL=F, BZ=F, ^GSPC, ^IXIC
 */
export function parseUserSymbol(rawInput: string, customName?: string): Instrument | null {
  const input = rawInput.trim()
  if (!input) return null

  const upper = input.toUpperCase()
  const lower = input.toLowerCase()

  // 1. 优先命中内置全球指数或大宗商品
  const builtIn = [...GLOBAL_INSTRUMENTS, ...DEFAULT_WATCHLIST].find(
    (item) =>
      item.id.toUpperCase() === upper ||
      item.code.toUpperCase() === upper ||
      item.yahooSymbol.toUpperCase() === upper ||
      item.name === input
  )
  if (builtIn) return builtIn

  // 2. 沪深交易所 ETF：常见 51x/56x/58x 与 159xxx。
  const etfMatch = lower.match(/^(sh|sz)?((?:5[1-8]\d{4})|(?:159\d{3}))$/)
  if (etfMatch) {
    const code = etfMatch[2]
    const prefix = etfMatch[1] || (code.startsWith('159') ? 'sz' : 'sh')
    return {
      id: `CN:${prefix}${code}`,
      code,
      name: customName?.trim() || `${prefix.toUpperCase()}${code}`,
      market: 'ETF',
      tencentSymbol: `${prefix}${code}`,
      eastmoneySecId: `${prefix === 'sh' ? '1' : '0'}.${code}`,
      yahooSymbol: `${code}${prefix === 'sh' ? '.SS' : '.SZ'}`,
      currency: 'CNY',
    }
  }

  // 3. A 股：sh/sz/bj 前缀或纯 6 位数字
  const cnMatch = lower.match(/^(sh|sz|bj)?(\d{6})$/)
  if (cnMatch) {
    const code = cnMatch[2]
    const prefix = cnMatch[1] || (code.startsWith('6') ? 'sh' : code.startsWith('8') || code.startsWith('4') ? 'bj' : 'sz')
    const yahooSuffix = prefix === 'sh' ? '.SS' : '.SZ'
    const emMarket = prefix === 'sh' ? '1' : '0'
    return {
      id: `CN:${prefix}${code}`,
      code,
      name: customName?.trim() || `${prefix.toUpperCase()}${code}`,
      market: 'CN',
      tencentSymbol: `${prefix}${code}`,
      eastmoneySecId: `${emMarket}.${code}`,
      yahooSymbol: `${code}${yahooSuffix}`,
      currency: 'CNY',
    }
  }

  // 4. 港股：hk 前缀 / .HK 后缀 / 纯 4-5 位数字
  const hkMatch = upper.match(/^(?:HK)?(\d{4,5})(?:\.HK)?$/)
  if (hkMatch) {
    const padded5 = hkMatch[1].padStart(5, '0')
    const yahoo4 = padded5.replace(/^0/, '')
    return {
      id: `HK:${padded5}`,
      code: padded5,
      name: customName?.trim() || `HK:${padded5}`,
      market: 'HK',
      tencentSymbol: `hk${padded5}`,
      yahooSymbol: `${yahoo4}.HK`,
      currency: 'HKD',
    }
  }

  // 5. 期货/黄金原油/外汇（带 =F 或 =X）
  if (upper.endsWith('=F') || upper.endsWith('=X')) {
    return {
      id: `COMMODITY:${upper}`,
      code: upper.replace(/=[FX]$/, ''),
      name: customName?.trim() || upper,
      market: 'COMMODITY',
      yahooSymbol: upper,
      currency: 'USD',
      region: 'COMMODITY',
    }
  }

  // 6. 指数（^ 开头）
  if (upper.startsWith('^')) {
    return {
      id: `IDX:${upper}`,
      code: upper.slice(1),
      name: customName?.trim() || upper,
      market: 'INDEX',
      yahooSymbol: upper,
      currency: 'USD',
    }
  }

  // 7. 美股（字母、数字、点或横杠，如 AAPL / BRK-B）
  if (/^[A-Z][A-Z0-9.-]{0,9}$/.test(upper)) {
    const code = normalizeUsSymbol(upper)
    return {
      id: `US:${code}`,
      code,
      name: customName?.trim() || upper,
      market: 'US',
      yahooSymbol: code,
      currency: 'USD',
    }
  }

  return null
}
