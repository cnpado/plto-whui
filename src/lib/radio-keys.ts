/** 라디오 묶음에서 키를 눌렀을 때 옮겨 갈 자리. 끝에서는 반대쪽으로 돌고, 옮기는 키가 아니면 null. */
export function nextRadio(key: string, from: number, count: number): number | null {
  if (!count) return null
  if (key === "ArrowDown" || key === "ArrowRight") return (from + 1) % count
  if (key === "ArrowUp" || key === "ArrowLeft") return (from - 1 + count) % count
  if (key === "Home") return 0
  if (key === "End") return count - 1
  return null
}

/** 가로 탭에서 위·아래 방향키는 목록 스크롤에 맡긴다. */
export function nextTab(key: string, from: number, count: number) {
  if (from < 0 || from >= count || key === "ArrowDown" || key === "ArrowUp") return null
  return nextRadio(key, from, count)
}
