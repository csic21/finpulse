import type { BoardDocument, KlineInterval } from './types.ts'

export const BOARD_INTERVALS: KlineInterval[] = ['5m', '15m', '60m', '1d', '1wk', '1mo']
export const BOARD_INDICATORS = ['MA', 'VOL', 'MACD', 'KDJ'] as const

export const DEFAULT_BOARD: BoardDocument = {
  interval: '1d',
  indicators: ['MA', 'VOL', 'MACD'],
}

export function resolveCandleColors(
  stealth: boolean,
  globalScheme: boolean
): { up: string; down: string; flat: string } {
  if (stealth) {
    return { up: '#b2b7c2', down: '#5e6472', flat: '#8b92a0' }
  }
  return globalScheme
    ? { up: '#089981', down: '#f23645', flat: '#787b86' }
    : { up: '#f23645', down: '#089981', flat: '#787b86' }
}

export function parseBoardDocument(text: string): BoardDocument {
  let raw: unknown
  try {
    raw = JSON.parse(text || '{}')
  } catch {
    return { ...DEFAULT_BOARD, indicators: [...DEFAULT_BOARD.indicators] }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_BOARD, indicators: [...DEFAULT_BOARD.indicators] }
  }

  const input = raw as Record<string, unknown>
  const interval = BOARD_INTERVALS.includes(input.interval as KlineInterval)
    ? (input.interval as KlineInterval)
    : DEFAULT_BOARD.interval
  const indicators = Array.isArray(input.indicators)
    ? [...new Set(input.indicators.filter((item): item is string => typeof item === 'string'))].filter(
        (item) => (BOARD_INDICATORS as readonly string[]).includes(item)
      )
    : [...DEFAULT_BOARD.indicators]

  return {
    ...(typeof input.selectedId === 'string' && input.selectedId ? { selectedId: input.selectedId } : {}),
    interval,
    indicators,
  }
}

export function serializeBoardDocument(document: BoardDocument): string {
  return JSON.stringify(document)
}
