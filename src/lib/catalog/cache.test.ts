import { describe, expect, it } from "vitest"
import { cacheGet, cacheSet, DAY, selectOldestCacheKeys, type StorageLike } from "./cache"

function createQuotaStorage(maxEntries: number): StorageLike & { keys(): string[] } {
  const map = new Map<string, string>()
  return {
    get length() {
      return map.size
    },
    key(i: number) {
      return [...map.keys()][i] ?? null
    },
    getItem(k: string) {
      return map.get(k) ?? null
    },
    setItem(k: string, v: string) {
      if (!map.has(k) && map.size >= maxEntries) {
        throw new Error("QuotaExceededError")
      }
      map.set(k, v)
    },
    removeItem(k: string) {
      map.delete(k)
    },
    keys() {
      return [...map.keys()]
    },
  }
}

describe("selectOldestCacheKeys", () => {
  it("picks oldest entries first and never wipes everything when multiple entries exist", () => {
    const picked = selectOldestCacheKeys(
      [
        { key: "uwcp:new", timestamp: 300 },
        { key: "uwcp:old", timestamp: 100 },
        { key: "uwcp:mid", timestamp: 200 },
        { key: "other:key", timestamp: 1 },
      ],
      "uwcp:incoming",
    )
    expect(picked).toEqual(["uwcp:old"])
  })
})

describe("cacheSet quota eviction", () => {
  it("evicts the oldest uwcp entry, retries once, and preserves newer entries", () => {
    const store = createQuotaStorage(3)
    store.setItem("uwcp:oldest", JSON.stringify({ t: Date.now() - 3000, v: "a" }))
    store.setItem("uwcp:middle", JSON.stringify({ t: Date.now() - 2000, v: "b" }))
    store.setItem("uwcp:newest", JSON.stringify({ t: Date.now() - 1000, v: "c" }))

    cacheSet("fresh", "d", store)

    expect(store.getItem("uwcp:oldest")).toBeNull()
    expect(cacheGet("middle", DAY, store)).toBe("b")
    expect(cacheGet("newest", DAY, store)).toBe("c")
    expect(cacheGet("fresh", DAY, store)).toBe("d")
  })
})
