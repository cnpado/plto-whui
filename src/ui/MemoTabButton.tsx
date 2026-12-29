import { MessagesSquare, WifiOff } from "@/components/icons"
import { Button } from "@/components/ui/button"
import { Callout } from "@/components/ui/callout"
import { WorkCount } from "./WorkCount"

/** 업무 탭 줄 오른쪽 끝의 메모 버튼. 값만 받아 그린다. 꼭 봐야 하는 메모만 세므로 숫자는 늘 빨강이다. 나를 태그한 새 메모는 버튼 아래 말풍선으로도 알린다. */
export function MemoTabButton({ open, count, fresh, tagged, alert, onToggle, onDismiss }: {
  open: boolean
  count: number
  fresh: boolean
  /** 말풍선으로 알릴 태그 수 */
  tagged: number
  alert: boolean
  onToggle: () => void
  onDismiss: () => void
}) {
  return <div className="relative -mr-3 h-full">
    <Button variant="ghost" size="sm" aria-expanded={open} aria-label={(count ? `메모, 확인할 ${count}건` + (fresh ? ", 새로 들어옴" : "") : "메모") + (alert ? ", 메모 서버 연결 문제" : "")}
      className="h-full rounded-none px-4 text-inherit hover:bg-field-hover hover:text-foreground focus-visible:ring-inset aria-expanded:bg-background aria-expanded:text-foreground has-[>svg]:px-4"
      onClick={onToggle}>
      <MessagesSquare className="size-4" />메모
      <WorkCount count={count} urgent fresh={fresh} />
      {alert && <WifiOff className="size-4 text-warning-fg" />}
    </Button>
    {tagged > 0 && !open && <Callout onClick={onToggle} onClose={onDismiss}>{tagged > 1 ? `확인할 메모 ${tagged}건이 있습니다` : "확인할 메모가 있습니다"}</Callout>}
  </div>
}
