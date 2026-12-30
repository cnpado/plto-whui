/* 법인 칩: 배지·칩과 같은 모양(면, 테두리 없음, 4px 모서리)에 법인 색(corp-N).
 * 쇼핑몰을 적는 곳에서는 맨 앞에 둔다. 이름 뒤에 두면 이름 길이만큼 밀려 줄마다 자리가 달라진다. */
import { cn } from "@/lib/utils"
import { corpTone, knownCorps } from "@/lib/corp"

// Tailwind가 찾을 수 있게 클래스 이름을 통째로 적는다.
const TONE = [
  "bg-corp-1-fill text-corp-1-fg",
  "bg-corp-2-fill text-corp-2-fg",
  "bg-corp-3-fill text-corp-3-fg",
  "bg-corp-4-fill text-corp-4-fg",
  "bg-corp-5-fill text-corp-5-fg",
]

export function CorpChip({ corp, className }: { corp: string; className?: string }) {
  return (
    <span
      title={`법인 ${corp}`}
      className={cn(
        "inline-flex h-5 max-w-40 min-w-8 shrink-0 items-center justify-center truncate rounded px-2 align-[1px] text-caption font-medium",
        TONE[corpTone(corp, knownCorps())],
        className,
      )}
    >
      {corp}
    </span>
  )
}
