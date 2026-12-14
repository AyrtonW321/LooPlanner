export type TimedItem = { key: string; day: number; start: number; end: number }
export type PositionedItem<T extends TimedItem> = { item: T; column: number; columnCount: number }

/** Assigns overlapping intervals to side-by-side columns, independently per day. */
export function layoutOverlaps<T extends TimedItem>(items: T[]): PositionedItem<T>[] {
  const output: PositionedItem<T>[] = []
  const byDay = new Map<number, T[]>()
  for (const item of items) {
    const events = byDay.get(item.day) ?? []
    events.push(item)
    byDay.set(item.day, events)
  }

  for (const events of byDay.values()) {
    const sorted = [...events].sort((a, b) => a.start - b.start || b.end - a.end || a.key.localeCompare(b.key))
    let cluster: T[] = []
    let clusterEnd = Number.NEGATIVE_INFINITY

    const flush = () => {
      if (cluster.length === 0) return
      const active: { end: number; column: number }[] = []
      const assigned: { item: T; column: number }[] = []
      let columnCount = 0
      for (const item of cluster) {
        for (let i = active.length - 1; i >= 0; i -= 1) {
          if (active[i].end <= item.start) active.splice(i, 1)
        }
        const occupied = new Set(active.map((entry) => entry.column))
        let column = 0
        while (occupied.has(column)) column += 1
        active.push({ end: item.end, column })
        assigned.push({ item, column })
        columnCount = Math.max(columnCount, column + 1)
      }
      output.push(...assigned.map(({ item, column }) => ({ item, column, columnCount })))
      cluster = []
    }

    for (const item of sorted) {
      if (cluster.length > 0 && item.start >= clusterEnd) flush()
      cluster.push(item)
      clusterEnd = Math.max(clusterEnd, item.end)
    }
    flush()
  }

  return output
}
