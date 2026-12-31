import type { ActivitySource, MemoItem } from "@/lib/activity"
import type { ErpGrid, ErpMemo, ErpRow, MemoCode } from "./erp-grid"
import { injector } from "@/bridge/erp-shell"
import { htmlToText } from "@/bridge/template"
import {
  canMark, clearAfterComplete, discardable, erpMemoLevel, getMemoFlags, markOf, pinnedMemo,
  setImportant, subscribeMemoFlags,
} from "./memo-flags"

const text = (value: unknown) => String(value ?? "").trim()

/** 행이나 원본 탭에서 모두 같은 번호로 조회·쓰기·완료·고정을 한다. */
export function activitySource(grid: ErpGrid, row: ErpRow, code: MemoCode = "uniq"): ActivitySource {
  const { entity } = row
  const number = entity[code]
  const solution = entity.sol_no
  const product = code !== "uniq"
  const subject = product ? "상품" : "주문"
  const order = product ? "" : text(entity.shop_ord_no)
  const title = text(entity.shop_sale_name || entity.prod_name)
  const receiptFor = (memo: ErpMemo) => product ? undefined : discardable(getMemoFlags(), memo, number)

  function item(memo: ErpMemo): MemoItem {
    return {
      id: memo.no, text: htmlToText(memo.content), done: memo.status === "완료", status: memo.status,
      author: memo.author, created: memo.created, modified: memo.modified,
      get allow() { return grid.memoActions(memo) },
      get pinned() { return pinnedMemo(getMemoFlags(), memo) },
      get marked() { return !!markOf(getMemoFlags(), memo) },
      get markable() { return canMark(getMemoFlags(), memo) },
      get level() { return erpMemoLevel(getMemoFlags(), memo) },
      get deletePrompt() { return receiptFor(memo) ? "메모 목록에서도 함께 삭제할까요?" : "이 메모를 삭제할까요?" },
      async change(change, active) {
        const receipt = change.type === "delete" ? receiptFor(memo) : undefined
        await grid.changeMemo(code, number, memo, change, () => active() && row.entity[code] === number)
        if (change.type === "toggle" && memo.status !== "완료") await clearAfterComplete(getMemoFlags(), memo, code, number)
        // 플토에서 이미 지운 뒤 사내 기록 정리가 실패해도 원본 삭제를 재시도하지 않는다.
        if (receipt) {
          try { await getMemoFlags().discard?.(receipt) }
          catch { return { title: "주문 메모만 삭제했습니다", message: "메모 목록에는 남아 있습니다. 메모 목록에서 해당 메모를 열어 삭제하세요." } }
        }
      },
      flag: important => setImportant(getMemoFlags(), memo, code, number, important),
    }
  }

  return {
    id: JSON.stringify([solution, code, String(number)]),
    owner: grid,
    revision: JSON.stringify([code, `${String(number)}:${String(entity.memo_yn)}:${String(entity.memo_complete_yn)}`, grid.refreshedAt]),
    logRevision: JSON.stringify([code, number, solution, grid.refreshedAt]),
    enabled: number != null,
    label: subject + " 메모", logLabel: subject + " 로그", logSummary: text(number) + " · " + title,
    heading: product ? { title, subtitle: [entity.shop_name, entity.sku_cd, text(number)].filter(Boolean).join(" · ") } : undefined,
    caption: order ? { text: "주문 " + order, title: [order, title].filter(Boolean).join(" · ") } : undefined,
    subscribe: subscribeMemoFlags, snapshot: getMemoFlags,
    async loadLogs() {
      return (await grid.loadLogs(code, number, solution)).map(log => ({
        author: log.wm_name, created: log.wdate, failed: log.cd_type === "실패",
        text: htmlToText([log.content, log.note].filter(Boolean).join("\n")),
      }))
    },
    async load() {
      const memos = await grid.loadMemos(number, code)
      return memos.map(item).sort((a, b) => Number(a.done) - Number(b.done) || b.created.localeCompare(a.created))
    },
    prepare() {
      if (!product) return
      const snap = grid.snapshot()
      const button = grid.templateButton(row, "widget", "메모")
      if (snap.loading || !snap.rows.includes(row) || row.entity[code] !== number || !button || button.disabled)
        return "상품 목록이 변경되었습니다. 상품을 다시 선택하세요."
    },
    add: draft => grid.addMemo(number, draft, code),
    async markAdded(draft, previous) {
      const me = String(injector()?.get("userInfo")?.user?.m_no ?? "")
      if (!me || !previous) throw Error()
      const existing = new Set(previous.map(m => m.id))
      const added = (await grid.loadMemos(number, code)).filter(m =>
        !existing.has(m.no) && m.writer === me && htmlToText(m.content).trim() === draft.trim())
      if (added.length !== 1) throw Error()
      await setImportant(getMemoFlags(), added[0], code, number, true)
    },
    openTab() {
      const command = !product && grid.findAction(row, /leftTabAction\(\s*2\s*\)/)
      return command ? event => grid.run(command, row, event) : null
    },
  }
}
