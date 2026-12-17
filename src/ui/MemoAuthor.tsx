const colors = [
  "bg-info-fill text-info-fg",
  "bg-success-fill text-success-fg",
  "bg-warning-fill text-warning-fg",
  "bg-violet-fill text-violet-fg",
]

export function MemoAuthor({ name }: { name: string }) {
  const label = name?.trim() || "작성자 미상"
  // 한글 성씨는 같은 받침으로 끝날 때가 많아 이름 전체를 사용한다.
  const hash = Array.from(label).reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 997, 0)
  const tone = colors[hash % colors.length]
  return <>
    <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-full text-caption font-semibold ${tone}`}>
      {Array.from(label)[0]}
    </span>
    <strong className="truncate text-label font-semibold text-foreground" title={label}>{label}</strong>
  </>
}
