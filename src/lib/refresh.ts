/** 같은 조건에서 마지막으로 확인한 목록을 보관한다. 0건도 조회 성공이다. */
export type Snapshot<T> = { data: T | null; error: string; reading: boolean }

/** 자동 갱신은 읽는 동안 건너뛰고, 수동 갱신·저장 후 조회는 직전 응답보다 우선한다. */
export function refreshList<T>(publish: (state: Snapshot<T>) => void) {
  let state: Snapshot<T> = { data: null, error: "", reading: false }
  let revision = 0
  const update = (next: Snapshot<T>) => { state = next; publish(next) }
  return {
    async read(query: () => Promise<T>, fallback: string, background = false) {
      if (background && state.reading) return false
      const ticket = ++revision
      update({ ...state, reading: true })
      try {
        const data = await query()
        if (ticket !== revision) return false
        update({ data, error: "", reading: false })
        return true
      } catch (error) {
        if (ticket === revision) update({ ...state, reading: false, error: error instanceof Error && error.message ? error.message : fallback })
        return false
      }
    },
    cancel() {
      revision++
      if (state.reading) update({ ...state, reading: false })
    },
  }
}
