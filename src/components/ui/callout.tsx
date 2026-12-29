/*
 * 버튼 아래에 붙어 그 버튼을 가리키는 말풍선. 부모에 relative를 둔다.
 * shadcn의 Tooltip은 마우스를 올려야 뜨고, Popover는 떠 있는 동안 Esc와 바깥 클릭을 먼저 가져가므로
 * 일하는 중에 스스로 떠서 기다리는 안내에는 쓰지 않는다. 화면 전체의 새 소식은 Notice를 쓴다.
 */
import { X } from "@/components/icons"
import { Button } from "./button"

export function Callout({ children, onClick, onClose }: { children: string; onClick: () => void; onClose: () => void }) {
  return <div role="status" className="enter-down absolute top-full right-2 mt-1 flex items-center rounded-lg bg-sidebar text-table text-sidebar-active-foreground">
    <span aria-hidden className="absolute -top-1 right-8 size-2 rotate-45 bg-sidebar" />
    <Button variant="ghost" className="rounded-r-none pr-2 pl-3 font-medium hover:bg-sidebar-panel-hover hover:text-sidebar-active-foreground" onClick={onClick}>{children}</Button>
    <Button variant="ghost" size="icon" aria-label="안내 닫기" className="rounded-l-none text-sidebar-foreground hover:bg-sidebar-panel-hover hover:text-sidebar-active-foreground" onClick={onClose}><X /></Button>
  </div>
}
