/** 라디오 묶음에서 키를 눌렀을 때 옮겨 갈 자리. 끝에서는 반대쪽으로 돌고, 옮기는 키가 아니면 null. */
export function nextRadio(key: string, from: number, count: number): number | null {
  if (!count) return null
  if (key === "ArrowDown" || key === "ArrowRight") return (from + 1) % count
  if (key === "ArrowUp" || key === "ArrowLeft") return (from - 1 + count) % count
  if (key === "Home") return 0
  if (key === "End") return count - 1
  return null
}
