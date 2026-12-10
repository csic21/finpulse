import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCompanyProfile } from '../src/worker/providers/profile.ts'

function nasdaqTicker(symbol) {
  const value = symbol.trim().toUpperCase()
  if (!/^[A-Z](?:[A-Z0-9]*|[A-Z0-9]*[.-][A-Z])$/.test(value)) return null
  return value.replace('-', '.')
}

const CN_INSTRUMENT = {
  id: 'CN:sh600519',
  code: '600519',
  name: '贵州茅台',
  market: 'CN',
  tencentSymbol: 'sh600519',
  eastmoneySecId: '1.600519',
  yahooSymbol: '600519.SS',
  currency: 'CNY',
}

const US_INSTRUMENT = {
  id: 'US:NVDA',
  code: 'NVDA',
  name: '英伟达',
  market: 'US',
  yahooSymbol: 'NVDA',
  currency: 'USD',
}

test('A 股解析 F10 简介、财务与相关新闻', () => {
  const profile = parseCompanyProfile(CN_INSTRUMENT, {
    fetchedAt: 1_765_000_000_000,
    eastmoneyProfile: {
      success: true,
      result: {
        data: [
          {
            SECURITY_NAME_ABBR: '贵州茅台',
            ORG_NAME: '贵州茅台酒股份有限公司',
            ORG_NAME_EN: 'Kweichow Moutai Co.,Ltd.',
            EM2016: '食品饮料-饮料-白酒',
            PROVINCE: '贵州',
            ORG_TEL: '0851-22386002',
            ORG_WEB: 'www.moutaichina.com',
            ORG_PROFILE:
              '<p>贵州茅台酒股份有限公司主营茅台酒及系列酒。</p><script>alert(1)</script>',
            EMP_NUM: 34992,
            LISTING_DATE: '2001-08-27 00:00:00',
          },
        ],
      },
    },
    eastmoneyFundamentals: {
      result: {
        data: [
          {
            REPORT_DATE: '2026-09-30 00:00:00',
            REPORT_TYPE: '三季报',
            EPSJB: 51.53,
            BPS: 216.9496,
            ROEJQ: 24.47,
            TOTALOPERATEREVETZ: 1.8179,
            PARENTNETPROFITTZ: -0.2465,
            XSMLL: 89.581,
            XSJLL: 50.94,
            ZCFZL: 11.9015,
          },
        ],
      },
    },
    eastmoneyNews:
      'x({"result":{"cmsArticleWebOld":[{"title":"<em>贵州茅台</em>股价收复1500元","content":"<p>相关 &amp; 快讯</p>","date":"2026-12-04 10:22:38","mediaName":"界面新闻","url":"http://finance.eastmoney.com/a/1.html"},{"title":"上证指数ETF获资金关注，前十大成分股包括贵州茅台","content":"ETF 快讯","date":"2026-12-04 10:09:27","mediaName":"每日经济新闻","url":"http://finance.eastmoney.com/a/2.html"},{"title":"半导体板块午后走强","content":"与公司无关","date":"2026-12-04 10:00:00","mediaName":"财联社","url":"http://finance.eastmoney.com/a/3.html"}]}})',
  })

  assert.equal(profile.name, '贵州茅台')
  assert.equal(profile.profile.legalName, '贵州茅台酒股份有限公司')
  assert.equal(profile.profile.description, '贵州茅台酒股份有限公司主营茅台酒及系列酒。')
  assert.equal(profile.profile.industry, '食品饮料-饮料-白酒')
  assert.equal(profile.profile.website, 'https://www.moutaichina.com/')
  assert.equal(profile.profile.employees, 34992)

  assert.equal(profile.fundamentals?.reportDate, '2026-09-30')
  assert.equal(profile.fundamentals?.eps, 51.53)
  assert.equal(profile.fundamentals?.roe, 24.47)
  assert.equal(profile.fundamentals?.profitGrowth, -0.2465)

  assert.equal(profile.news.length, 1)
  assert.equal(profile.news[0].title, '贵州茅台股价收复1500元')
  assert.equal(profile.news[0].summary, '相关 & 快讯')
  assert.equal(profile.news[0].url, 'https://finance.eastmoney.com/a/1.html')
  assert.equal(profile.updatedAt, 1_765_000_000_000)
})

test('港股没有简介时仍返回财务指标并过滤港股通资金稿', () => {
  const profile = parseCompanyProfile(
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
      eastmoneyFundamentals: {
        result: {
          data: [
            {
              REPORT_DATE: '2026-09-30 00:00:00',
              REPORT_TYPE: '2026年三季报',
              BASIC_EPS: 19.697,
              EPS_TTM: 25.9537,
              BPS: 133.2484,
              ROE_AVG: 15.0251,
              OPERATE_INCOME_YOY: 9.1827,
              HOLDER_PROFIT_YOY: 6.6903,
              GROSS_PROFIT_RATIO: 56.7895,
              NET_PROFIT_RATIO: 29.9892,
              DEBT_ASSET_RATIO: 44.691,
              TOTAL_MARKET_CAP: 3_107_866_002_552,
              PE_TTM: 11.3627,
              PB_TTM: 2.2019,
              DIVIDEND_RATE: 1.5506,
            },
          ],
        },
      },
      eastmoneyNews:
        'x({"result":{"cmsArticleWebOld":[{"title":"腾讯控股发布新游戏","content":"公司资讯","date":"2026-12-04 09:00:00","mediaName":"财联社","url":"https://hk.eastmoney.com/a/1.html"},{"title":"南向资金净买入腾讯控股","content":"资金流向","date":"2026-12-04 08:00:00","mediaName":"证券时报","url":"https://hk.eastmoney.com/a/2.html"}]}})',
    }
  )

  assert.equal(profile.profile.description, null)
  assert.equal(profile.fundamentals?.eps, null)
  assert.equal(profile.fundamentals?.epsTtm, 25.9537)
  assert.equal(profile.fundamentals?.roe, 15.0251)
  assert.equal(profile.fundamentals?.marketCap, 3_107_866_002_552)
  assert.equal(profile.news.length, 1)
  assert.equal(profile.news[0].title, '腾讯控股发布新游戏')
})

test('美股解析 Nasdaq 简介、财务比例、金额和公司相关新闻', () => {
  const profile = parseCompanyProfile(US_INSTRUMENT, {
    nasdaqProfile: {
      data: {
        CompanyName: { value: 'NVIDIA Corporation' },
        Industry: { value: 'Semiconductors' },
        Sector: { value: 'Technology' },
        Region: { value: 'North America' },
        CompanyDescription: { value: '<b>NVIDIA</b> designs accelerated computing.' },
        CompanyUrl: { value: 'https://www.nvidia.com' },
      },
    },
    nasdaqFundamentals: {
      data: {
        incomeStatementTable: {
          headers: { value2: '1/25/2026' },
          rows: [
            { value1: 'Total Revenue', value2: '$215,938,000' },
            { value1: 'Net Income', value2: '$120,067,000' },
          ],
        },
        balanceSheetTable: {
          rows: [{ value1: 'Total Equity', value2: '$157,293,000' }],
        },
        financialRatiosTable: {
          rows: [
            { value1: 'Gross Margin', value2: '71.06808%' },
            { value1: 'Profit Margin', value2: '55.60253%' },
            { value1: 'After Tax ROE', value2: '76.33334%' },
          ],
        },
      },
    },
    nasdaqSummary: {
      data: {
        summaryData: {
          MarketCap: { value: '4,300,000,000,000' },
          Yield: { value: 'N/A' },
        },
      },
    },
    nasdaqNews: {
      data: {
        rows: [
          {
            title: 'Nvidia unveils a new platform',
            description: 'Company update.',
            created: 'Dec 3, 2026',
            publisher: 'Reuters',
            primarysymbol: 'nvda',
            related_symbols: ['nvda|stocks'],
            url: '/articles/nvda-platform',
          },
          {
            title: 'Stocks pressured as Bitcoin rout spurs risk-off',
            description: 'Broader market roundup.',
            created: 'Dec 3, 2026',
            publisher: 'Barchart',
            primarysymbol: '',
            related_symbols: ['nvda|stocks', 'aapl|stocks'],
            url: '/articles/market-roundup',
          },
        ],
      },
    },
  })

  assert.equal(profile.profile.legalName, 'NVIDIA Corporation')
  assert.equal(profile.profile.description, 'NVIDIA designs accelerated computing.')
  assert.equal(profile.fundamentals?.grossMargin, 71.06808)
  assert.equal(profile.fundamentals?.netMargin, 55.60253)
  assert.equal(profile.fundamentals?.roe, 76.33334)
  assert.equal(profile.fundamentals?.totalRevenue, 215_938_000_000)
  assert.equal(profile.fundamentals?.netIncome, 120_067_000_000)
  assert.equal(profile.fundamentals?.totalEquity, 157_293_000_000)
  assert.equal(profile.fundamentals?.marketCap, 4_300_000_000_000)
  assert.equal(profile.fundamentals?.dividendYield, null)
  assert.equal(profile.news.length, 1)
  assert.equal(profile.news[0].url, 'https://www.nasdaq.com/articles/nvda-platform')
  assert.deepEqual(profile.sources, {
    profile: 'nasdaq',
    fundamentals: 'nasdaq',
    news: ['nasdaq'],
  })
})

test('指数、商品与空源优雅返回空资料', () => {
  for (const instrument of [
    {
      id: 'IDX:^GSPC',
      code: 'SPX',
      name: '标普500',
      market: 'INDEX',
      yahooSymbol: '^GSPC',
      currency: 'USD',
    },
    {
      id: 'COMMODITY:GC=F',
      code: 'XAU/GC',
      name: 'COMEX黄金',
      market: 'COMMODITY',
      yahooSymbol: 'GC=F',
      currency: 'USD',
    },
  ]) {
    const profile = parseCompanyProfile(instrument, {})
    assert.equal(profile.fundamentals, null)
    assert.deepEqual(profile.news, [])
    assert.equal(profile.profile.description, null)
    assert.equal(profile.sources.profile, null)
    assert.equal(profile.sources.fundamentals, null)
  }
})

test('Nasdaq 股票代码换算拒绝指数与期货符号', () => {
  assert.equal(nasdaqTicker('NVDA'), 'NVDA')
  assert.equal(nasdaqTicker('BRK-A'), 'BRK.A')
  assert.equal(nasdaqTicker('BRK.A'), 'BRK.A')
  assert.equal(nasdaqTicker('^GSPC'), null)
  assert.equal(nasdaqTicker('GC=F'), null)
})

test('腾讯快照补齐 A 股 PE/PB/市值，且不影响 F10 财务', () => {
  const profile = parseCompanyProfile(CN_INSTRUMENT, {
    eastmoneyFundamentals: {
      result: {
        data: [
          {
            REPORT_DATE: '2026-09-30 00:00:00',
            REPORT_TYPE: '三季报',
            ROEJQ: 24.47,
          },
        ],
      },
    },
    quoteValuation: {
      marketCap: 1_883_523_000_000,
      peTtm: 22.97,
      pbTtm: 6.96,
    },
  })

  assert.equal(profile.fundamentals?.marketCap, 1_883_523_000_000)
  assert.equal(profile.fundamentals?.peTtm, 22.97)
  assert.equal(profile.fundamentals?.pbTtm, 6.96)
  assert.equal(profile.sources.fundamentals, 'eastmoney')
  assert.equal(profile.underlying, null)
})

test('ETF 返回跟踪标的指数 PE，个股不填充 underlying', () => {
  const etf = {
    id: 'CN:sh510300',
    code: '510300',
    name: '沪深300ETF华泰柏瑞',
    market: 'ETF',
    tencentSymbol: 'sh510300',
    eastmoneySecId: '1.510300',
    yahooSymbol: '510300.SS',
    currency: 'CNY',
  }
  const profile = parseCompanyProfile(etf, {
    etfUnderlying: {
      name: '沪深300',
      code: '000300',
      tencentSymbol: 'sh000300',
      peTtm: 13.49,
      price: 4043.23,
    },
  })
  assert.equal(profile.underlying?.name, '沪深300')
  assert.equal(profile.underlying?.code, '000300')
  assert.equal(profile.underlying?.peTtm, 13.49)
  assert.equal(profile.underlying?.price, 4043.23)
  assert.equal(profile.fundamentals, null)

  const unmapped = parseCompanyProfile(
    { ...etf, code: '588170', name: '科创半导体ETF华夏' },
    {},
  )
  assert.equal(unmapped.underlying, null)
})
