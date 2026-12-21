/**
 * 표의 메모 열 정렬. 서버 정렬은 그대로 두고 현재 페이지 안에서만
 * 중요 메모 > 메모 있음 > 메모 없음 순으로 옮긴다. 같은 단계 안에서는 원래 순서를 지킨다.
 * 합포장·상품 묶음은 한 덩어리로 옮기고, 덩어리의 단계는 그 안에서 가장 높은 행을 따른다.
 */
export const MEMO_RANK = { important: 2, memo: 1, none: 0 } as const

export function memoRank(entity: Record<string, unknown>, important: boolean) {
  if (!(Number(entity.memo_yn) > 0)) return MEMO_RANK.none
  return important ? MEMO_RANK.important : MEMO_RANK.memo
}

/** 붙어 있는 같은 묶음 행을 한 덩어리로 나눈다. 묶음이 없는 행은 혼자 한 덩어리다. */
export function segments<T>(rows: readonly T[], groupOf: (row: T) => string | undefined) {
  const out: T[][] = []
  let last: string | undefined
  for (const row of rows) {
    const id = groupOf(row)
    if (id !== undefined && id === last) out[out.length - 1].push(row)
    else out.push([row])
    last = id
  }
  return out
}

export function sortGroups<T>(groups: readonly T[][], rank: (row: T) => number) {
  return groups
    .map((group, i) => ({ group, i, rank: Math.max(...group.map(rank)) }))
    .sort((a, b) => b.rank - a.rank || a.i - b.i)
    .map(g => g.group)
}
