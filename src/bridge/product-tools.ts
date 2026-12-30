/*
 * 상품 화면에서 여는 플토 창 두 개(쇼핑몰·마스터 상품 정보 일괄 수정, SKU상품 매칭)의 양식을 다듬는다.
 * 값, 검증, 저장은 플토가 그대로 한다. 창을 만들기 직전에 양식에 표시만 더하고 배치는 content/product-tools-css.ts가 맡는다.
 * 양식이 예상과 다르면 플토 창을 원래대로 연다.
 */
import { parseForm, text } from "./product-form"
import { prefillSkuSearch } from "./sku-search"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

/** 고르지 않은 항목은 이름만 한 줄로 두고, 고른 항목을 버튼 줄에 모아 보인다. */
export function rebuildBatch(content: string, doc = document.implementation.createHTMLDocument("")): Node[] | null {
  const box = parseForm(content, doc)
  const frame = box.querySelector('form[ng-submit="edit()"] > .modal-content')
  const footer = frame?.querySelector(":scope > .modal-footer")
  const rows = [...frame?.querySelectorAll(":scope > .modal-body > table.modal-table > tbody > tr") ?? []]
  if (!frame || !footer || rows.length < 10) return null
  const picked: { model: string; name: string; when: string | null }[] = []
  for (const row of rows) {
    const head = row.querySelector(":scope > td > .row > .col-xs-3")
    const model = head?.querySelector("input[type=checkbox]")?.getAttribute("ng-model")
    if (!head) return null
    // 이름 뒤의 쌍점은 이름과 입력칸이 나뉘어 보이므로 뺀다.
    const last = [...head.querySelectorAll("*"), head].flatMap((el) => [...el.childNodes]).filter((n) => n.nodeType === 3 && /:\s*$/.test(n.nodeValue!))
    for (const node of last) node.nodeValue = node.nodeValue!.replace(/\s*:\s*$/, "")
    if (model && /^data\.\w+_yn$/.test(model)) {
      row.setAttribute("ng-class", `{'whui-off': !${model}}`)
      picked.push({ model, name: text(head), when: row.getAttribute("ng-if") })
    } else if (text(head).includes("프로모션")) row.setAttribute("ng-show", "data.shop_sale_name_yn")
  }
  if (!picked.length) return null
  const summary = doc.createElement("p")
  summary.setAttribute("data-whui-picked", "")
  const shown = ({ model, when }: (typeof picked)[number]) => when ? `(${when}) && ${model}` : model
  const none = doc.createElement("span")
  none.setAttribute("ng-if", `!(${picked.map(shown).map((s) => `(${s})`).join(" || ")})`)
  none.textContent = "수정할 항목을 골라 주세요."
  summary.append(none)
  for (const p of picked) {
    const name = doc.createElement("b")
    name.setAttribute("ng-if", shown(p))
    name.textContent = p.name
    summary.append(name)
  }
  footer.prepend(summary)
  frame.setAttribute("data-whui-batch", "")
  return [...box.childNodes]
}

export function markSkuPicker(content: string, doc = document.implementation.createHTMLDocument("")): Node[] | null {
  const box = parseForm(content, doc)
  const frame = box.querySelector(".modal-content.modal-style")
  if (!frame?.querySelector(":scope > .modal-body > .box-tab > .nav-tabs-lg") || !frame.querySelector(":scope > .modal-body > .box-tab > .box-content-tabon")) return null
  frame.setAttribute("data-whui-sku-pick", "")
  return [...box.childNodes]
}

const installed = new WeakSet<object>()
export function installProductTools(services: Any, enabled: () => boolean, failed: (error: unknown) => void = () => {}) {
  const stack = services?.get("$uibModalStack")
  if (typeof stack?.open !== "function" || installed.has(stack)) return
  installed.add(stack)
  const original = stack.open
  stack.open = function (this: unknown, instance: unknown, options: Any) {
    const html = options?.content
    let content: Node[] | null = null
    if (enabled() && typeof html === "string") {
      try {
        if (html.includes("data.shop_sale_name_yn") && html.includes("data.detail_desc_yn")) content = rebuildBatch(html)
        else if (html.includes("tabActive == 'productGrid'") && html.includes("openProdAdd()")) {
          content = markSkuPicker(html)
          prefillSkuSearch(options.scope, stack.getTop?.()?.value.modalScope)
        }
      } catch (e) { failed(e) }
    }
    return original.call(this, instance, content ? { ...options, content } : options)
  }
}
