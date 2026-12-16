/** 최근 탭의 화면용 값만 메모리에 둔다. ERP 객체·DOM·저장소를 참조하지 않는다. */
export class RecentViews<T> {
  private owner = ""
  private entries = new Map<string, { time: number; value: T }>()
  constructor(private limit = 8, private ttl = 120_000) {}

  prune(owner: string, now = Date.now()) {
    if (!owner || owner !== this.owner) this.entries.clear()
    this.owner = owner
    for (const [id, item] of this.entries) if (now - item.time >= this.ttl) this.entries.delete(id)
  }

  save(owner: string, id: string, value: T | null, now = Date.now()) {
    this.prune(owner, now)
    this.entries.delete(id)
    if (!owner || !id || !value) return
    this.entries.set(id, { value, time: now })
    if (this.entries.size > this.limit) this.entries.delete(this.entries.keys().next().value!)
  }

  get(owner: string, id: string, now = Date.now()) {
    this.prune(owner, now)
    return this.entries.get(id)
  }
}
