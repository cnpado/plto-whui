import { cn } from "@/lib/utils"

const line = "pointer-events-none absolute left-[calc(50%-1px)] border-l-2 border-input"
const curve = "top-0 h-[calc(50%+1px)] rounded-bl-md border-b-2"

/**
 * 묶인 줄을 잇는 선. 주문 묶음과 쇼핑몰 상품 묶음이 같이 쓴다. 두께 2px, 꺾이는 곳은 8px로 둥글다.
 * 위치 기준은 부모 칸(relative 또는 sticky)이다.
 * - start: 맨 위 줄의 펼침 버튼 아래에서 시작
 * - through: 지나가는 줄
 * - fork: 지나가면서 오른쪽으로 가지를 냄
 * - end: 마지막 줄에서 오른쪽으로 꺾임
 * - stop: 마지막 줄의 가운데 아이콘에서 끝남
 */
export function BranchLine({ part }: { part: "start" | "through" | "fork" | "end" | "stop" }) {
  return <>
    {part !== "end" && <span aria-hidden className={cn(line,
      part === "start" ? "top-[calc(50%+8px)] bottom-0 rounded-t-full" : part === "stop" ? "top-0 h-1/2" : "inset-y-0")} />}
    {(part === "end" || part === "fork") && <span aria-hidden className={cn(line, curve, "w-3")} />}
  </>
}
