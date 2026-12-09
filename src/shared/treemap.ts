export interface TreemapItem {
  id: string
  label: string
  value: number
  changePercent?: number
}

export interface TreemapTile {
  id: string
  label: string
  value: number
  changePercent?: number
  x: number
  y: number
  width: number
  height: number
}

interface WeightedItem<T> {
  item: T
  weight: number
}

function worstAspect(weights: number[], side: number): number {
  let sum = 0
  let max = 0
  let min = Number.POSITIVE_INFINITY
  for (const weight of weights) {
    sum += weight
    max = Math.max(max, weight)
    min = Math.min(min, weight)
  }
  if (sum <= 0) return Number.POSITIVE_INFINITY
  const sideSquared = side * side
  return Math.max((sideSquared * max) / (sum * sum), (sum * sum) / (sideSquared * min))
}

/**
 * Squarified treemap：按数值面积布局，并尽量让每个矩形接近正方形。
 * 返回的坐标以 0–100 归一化，由渲染层用百分比落位，避免频繁测量 DOM。
 */
export function layoutTreemap(
  items: TreemapItem[],
  width = 100,
  height = 100
): TreemapTile[] {
  const sorted = items
    .filter((item) => Number.isFinite(item.value) && item.value > 0)
    .sort((a, b) => b.value - a.value)
  if (sorted.length === 0) return []

  const scale = (width * height) / sorted.reduce((sum, item) => sum + item.value, 0)
  const weighted: WeightedItem<TreemapItem>[] = sorted.map((item) => ({
    item,
    weight: item.value * scale,
  }))
  const tiles: TreemapTile[] = []

  let x = 0
  let y = 0
  let remainingWidth = width
  let remainingHeight = height
  let row: WeightedItem<TreemapItem>[] = []
  let rowWeights: number[] = []

  const flushRow = (): void => {
    if (row.length === 0) return
    const rowArea = rowWeights.reduce((sum, weight) => sum + weight, 0)
    // 沿较短边铺一排；宽容器应为纵向列，否则会被拉成全宽条。
    const vertical = remainingWidth >= remainingHeight
    const side = vertical ? remainingHeight : remainingWidth
    const thickness = rowArea / Math.max(side, 0.0001)
    let cursor = vertical ? y : x

    for (const entry of row) {
      const length = entry.weight / Math.max(thickness, 0.0001)
      const tileWidth = vertical ? thickness : length
      const tileHeight = vertical ? length : thickness
      tiles.push({
        id: entry.item.id,
        label: entry.item.label,
        value: entry.item.value,
        changePercent: entry.item.changePercent,
        x: vertical ? x : cursor,
        y: vertical ? cursor : y,
        width: tileWidth,
        height: tileHeight,
      })
      cursor += length
    }

    if (vertical) {
      x += thickness
      remainingWidth -= thickness
    } else {
      y += thickness
      remainingHeight -= thickness
    }
    row = []
    rowWeights = []
  }

  for (const entry of weighted) {
    const side = Math.min(remainingWidth, remainingHeight)
    const currentWorst = rowWeights.length > 0 ? worstAspect(rowWeights, side) : Number.POSITIVE_INFINITY
    const nextWeights = [...rowWeights, entry.weight]
    const nextWorst = worstAspect(nextWeights, side)

    if (row.length > 0 && nextWorst > currentWorst) {
      flushRow()
    }
    row.push(entry)
    rowWeights.push(entry.weight)
  }
  flushRow()

  return tiles
}

