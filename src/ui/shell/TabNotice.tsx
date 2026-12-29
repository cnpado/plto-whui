export const tabMessages = {
  current: (label: string) => "현재 " + label + " 화면입니다",
  session: "업무 탭 설정을 현재 화면에서만 유지합니다",
  failed: "목록을 열지 못했습니다. 메뉴에서 다시 선택해 주세요.",
}

export function TabNotice({ text }: { text: string }) {
  return <div role="status" className="enter-down pointer-events-none fixed top-12 left-1/2 z-(--z-notice) w-max max-w-[calc(100%-32px)] -translate-x-1/2 rounded-lg bg-sidebar px-4 py-2 text-table text-sidebar-active-foreground">{text}</div>
}
