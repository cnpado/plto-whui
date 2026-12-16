export interface ShopCounts {
  byValue: Map<string, number>
  rows: number
}

export interface ShopAccount {
  value: string
  searchId?: string
}

type Query = Record<string, unknown>

/** 쇼핑몰만 해제하고 마지막으로 실행한 조회의 기간·상태·다른 멀티검색은 보존한다. */
export async function countShops(
  query: Query,
  accounts: ShopAccount[],
  count: (params: Query) => Promise<number>,
  signal: AbortSignal,
  progress: (counts: ShopCounts) => void,
): Promise<ShopCounts> {
  const base: Query = {
    ...query, start: 0, length: 1, bundle_yn: 0, shop_cd: "", shop_id: "", multi_shop_id: "",
    delay_ship: String(query.delay_ship ?? ""),
  }
  if (query.multi_type === "shop") {
    base.multi_search_word = ""
    base.multi_type = ""
  }
  const byValue = new Map<string, number>()
  const pending = new Map(accounts.map(account => [account.value, account])).values()
  signal.throwIfAborted()
  const rows = await count(base)
  signal.throwIfAborted()
  if (rows === 0) {
    for (const account of pending) byValue.set(account.value, 0)
    return { byValue, rows }
  }
  progress({ byValue: new Map(), rows })
  async function worker() {
    for (const account of pending) {
      signal.throwIfAborted()
      const code = account.value.split("|", 1)[0]
      const total = await count({ ...base, shop_cd: code, shop_id: account.searchId ?? account.value })
      signal.throwIfAborted()
      byValue.set(account.value, total)
      progress({ byValue: new Map(byValue), rows })
    }
  }
  await Promise.all([worker(), worker()])
  return { byValue, rows }
}
