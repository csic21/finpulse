import type { IndicatorSummary, KlineBar } from './types.ts'

/**
 * 压缩成交量序列中的极端离群值，供副图渲染使用（不修改原始行情数据）。
 *
 * Yahoo 兜底源对部分 A 股指数（如上证 000001.SS）会出现单位跳变：历史 bar 的
 * volume 约 4.6 万（万手口径），当日 bar 却是 21 亿（股口径），两者在同一序列
 * 里差数千倍，会把自动缩放撑爆、其余所有柱子压成贴地横线。此处按正值序列的
 * P90×3 封顶：正常行情的最大值与 P90 之比通常 < 3，不受影响；只有单位跳变或
 * 单日异常巨量时才把离群柱压到封顶值，保证其余柱子的相对高低仍可读。
 */
export function sanitizeVolumeValues(values: number[]): number[] {
  const positives = values
    .filter((value) => Number.isFinite(value) && value > 0)
    .sort((a, b) => a - b)
  if (positives.length < 8) {
    return values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0))
  }
  const p90 = positives[Math.floor(0.9 * (positives.length - 1))]
  const cap = p90 * 3
  if (positives[positives.length - 1] <= cap) {
    return values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0))
  }
  return values.map((value) => {
    if (!Number.isFinite(value) || value <= 0) return 0
    return Math.min(value, cap)
  })
}

export function calculateSMA(values: number[], period: number): Array<number | null> {
  const result: Array<number | null> = new Array(values.length).fill(null)
  if (period <= 0 || values.length < period) return result

  let rollingSum = 0
  for (let i = 0; i < values.length; i++) {
    rollingSum += values[i]
    if (i >= period) {
      rollingSum -= values[i - period]
    }
    if (i >= period - 1) {
      result[i] = Number((rollingSum / period).toFixed(4))
    }
  }
  return result
}

export function calculateEMA(values: number[], period: number): number[] {
  if (values.length === 0) return []
  const k = 2 / (period + 1)
  const result: number[] = [values[0]]
  for (let i = 1; i < values.length; i++) {
    result.push(values[i] * k + result[i - 1] * (1 - k))
  }
  return result
}

export interface MacdPoint {
  dif: number
  dea: number
  hist: number
}

/** 标准 MACD(12, 26, 9)，柱状图采用国内常见 2 * (DIF - DEA) */
export function calculateMACD(
  closes: number[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdPoint[] {
  if (closes.length === 0) return []
  const emaFast = calculateEMA(closes, fastPeriod)
  const emaSlow = calculateEMA(closes, slowPeriod)
  const difSeries = closes.map((_, i) => emaFast[i] - emaSlow[i])
  const deaSeries = calculateEMA(difSeries, signalPeriod)

  return closes.map((_, i) => {
    const dif = difSeries[i]
    const dea = deaSeries[i]
    return {
      dif: Number(dif.toFixed(4)),
      dea: Number(dea.toFixed(4)),
      hist: Number((2 * (dif - dea)).toFixed(4)),
    }
  })
}

export interface KdjPoint {
  k: number
  d: number
  j: number
}

/** 标准 KDJ(9, 3, 3) */
export function calculateKDJ(
  bars: KlineBar[],
  period = 9,
  kSmooth = 3,
  dSmooth = 3
): KdjPoint[] {
  if (bars.length === 0) return []
  const result: KdjPoint[] = []
  let prevK = 50
  let prevD = 50

  for (let i = 0; i < bars.length; i++) {
    const start = Math.max(0, i - period + 1)
    let lowN = Infinity
    let highN = -Infinity
    for (let j = start; j <= i; j++) {
      if (bars[j].low < lowN) lowN = bars[j].low
      if (bars[j].high > highN) highN = bars[j].high
    }

    const close = bars[i].close
    const rsv = highN === lowN ? 50 : ((close - lowN) / (highN - lowN)) * 100
    const k = ((kSmooth - 1) * prevK + rsv) / kSmooth
    const d = ((dSmooth - 1) * prevD + k) / dSmooth
    const j = 3 * k - 2 * d

    prevK = k
    prevD = d

    result.push({
      k: Number(k.toFixed(2)),
      d: Number(d.toFixed(2)),
      j: Number(j.toFixed(2)),
    })
  }
  return result
}

/** 汇总最新一根 K 线的均线、MACD、KDJ 数值及交易信号标签 */
export function summarizeIndicators(bars: KlineBar[]): IndicatorSummary {
  if (bars.length === 0) {
    return {
      ma5: null,
      ma10: null,
      ma20: null,
      ma60: null,
      macd: null,
      kdj: null,
      trendLabel: '暂无数据',
    }
  }

  const closes = bars.map((b) => b.close)
  const lastIdx = bars.length - 1
  const prevIdx = Math.max(0, lastIdx - 1)

  const ma5 = calculateSMA(closes, 5)[lastIdx]
  const ma10 = calculateSMA(closes, 10)[lastIdx]
  const ma20 = calculateSMA(closes, 20)[lastIdx]
  const ma60 = calculateSMA(closes, 60)[lastIdx]

  const macdSeries = calculateMACD(closes)
  const currMacd = macdSeries[lastIdx]
  const prevMacd = macdSeries[prevIdx]
  let macdSignal: NonNullable<IndicatorSummary['macd']>['signal'] = 'NEUTRAL'
  if (bars.length >= 2) {
    if (prevMacd.dif <= prevMacd.dea && currMacd.dif > currMacd.dea) {
      macdSignal = 'GOLDEN_CROSS'
    } else if (prevMacd.dif >= prevMacd.dea && currMacd.dif < currMacd.dea) {
      macdSignal = 'DEAD_CROSS'
    } else if (currMacd.dif > currMacd.dea && currMacd.hist > 0) {
      macdSignal = 'BULLISH'
    } else if (currMacd.dif < currMacd.dea && currMacd.hist < 0) {
      macdSignal = 'BEARISH'
    }
  }

  const kdjSeries = calculateKDJ(bars)
  const currKdj = kdjSeries[lastIdx]
  const prevKdj = kdjSeries[prevIdx]
  let kdjSignal: NonNullable<IndicatorSummary['kdj']>['signal'] = 'NEUTRAL'
  if (bars.length >= 2) {
    if (prevKdj.k <= prevKdj.d && currKdj.k > currKdj.d) {
      kdjSignal = 'GOLDEN_CROSS'
    } else if (prevKdj.k >= prevKdj.d && currKdj.k < currKdj.d) {
      kdjSignal = 'DEAD_CROSS'
    } else if (currKdj.j >= 80 && currKdj.k >= 80) {
      kdjSignal = 'OVERBOUGHT'
    } else if (currKdj.j <= 20 && currKdj.k <= 20) {
      kdjSignal = 'OVERSOLD'
    }
  }

  let trendLabel = '震荡整理'
  if (ma5 !== null && ma10 !== null && ma20 !== null) {
    if (ma5 > ma10 && ma10 > ma20) {
      trendLabel = '均线多头排列'
    } else if (ma5 < ma10 && ma10 < ma20) {
      trendLabel = '均线空头排列'
    }
  }

  return {
    ma5,
    ma10,
    ma20,
    ma60,
    macd: { ...currMacd, signal: macdSignal },
    kdj: { ...currKdj, signal: kdjSignal },
    trendLabel,
  }
}
