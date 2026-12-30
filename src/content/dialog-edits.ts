/*
 * 상세 창에서 사용자가 고친 내용이 남았는지 알아낸다.
 * 폼의 ng-dirty만으로는 부족하다. 편집기는 여는 것만으로 ng-dirty가 붙고, 옵션·이미지 버튼으로 바꾼 값에는 붙지 않는다.
 * 확실하지 않으면 고친 것으로 본다. 한 번 더 묻는 편이 입력을 잃는 것보다 낫다.
 */
const FIELD = "input:not([type=button],[type=submit],[type=hidden]), select, textarea"
/** 원본 플러그인이 값을 바꾸는 묶음(키워드 태그, 이미지 순서) */
const GROUP = ".bootstrap-tagsinput, .default-imgbox"
const BUTTON = "button, a.btn, [ng-click]"
/** 화면만 바꾸는 요소: 표 안 이동·정렬, 펼치기, 안내, 옵션 행 선택 */
const VIEW_ONLY = ".ui-grid *, .cke *, .nav-tabs *, .accordion-control-g, .icon-help, [data-toggle]:not([ng-click]), [href^='http'], " +
  ".btn-link:has(> .icon-arrow-up32, > .icon-arrow-down32), #testRows > * > tr > :first-child *"

type Editor = { getData(): string; container?: { $: HTMLElement } }

function valueOf(el: Element): string {
  if (el.matches(".default-imgbox")) return [...el.querySelectorAll("img")].map(img => img.getAttribute("src")).join("|")
  if (el.matches(".bootstrap-tagsinput")) return [...el.querySelectorAll(".tag")].map(tag => tag.textContent).join("|")
  if (el instanceof HTMLSelectElement) return [...el.options].map(o => o.selected ? o.index + ":" + o.value : "").join("|")
  if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) return String(el.checked)
  return (el as HTMLInputElement).value
}

/** 창을 연 뒤 한 번 만들고, 창이 사라질 때까지 유지한다(화면을 다시 그려도 기록이 남는다). */
export function trackEdits(modal: HTMLElement, panel: HTMLElement) {
  const before = new Map<Element, string>()
  const touched = new Set<Element>()
  const editors = new Map<Editor, string>()
  let started = false
  let acted = false

  // 편집기의 원본 입력칸은 여는 것만으로 바뀌므로 편집기 내용으로 비교한다(rememberEditors).
  const changedByScript = (el: Element) => el.matches(".ng-dirty:not([ck-editor])") && before.has(el) && before.get(el) !== valueOf(el)
  // 탭을 옮겨 화면에서 빠진 입력칸도 마지막 값을 지니므로 함께 비교한다. 사용자가 손대기 직전의 값을 기준으로 삼는다. 늦게 불러온 값은 고친 것으로 세지 않는다.
  function remember() {
    started = true
    for (const el of panel.querySelectorAll(`${FIELD}, ${GROUP}`)) {
      if (touched.has(el) || el.matches(VIEW_ONLY)) continue
      if (changedByScript(el)) touched.add(el)
      else before.set(el, valueOf(el))
    }
  }
  function rememberEditors() {
    const instances: Record<string, Editor> = (window as any).CKEDITOR?.instances ?? {}
    for (const editor of Object.values(instances)) {
      const box = editor.container?.$
      if (!box || !panel.contains(box) || editors.has(editor)) continue
      try { editors.set(editor, editor.getData()) } catch { /* 아직 준비되지 않은 편집기 */ }
    }
  }
  function onPointer(event: Event) {
    if (!event.isTrusted) return
    remember()
    const target = event.target as Element
    // 이미지 드로어는 누르는 즉시 편집기 내용을 바꾼다. 바뀌기 전 내용을 기억해 둔다.
    if (target.closest(".cke, [data-whui-images]")) rememberEditors()
    const group = target.closest(GROUP)
    if (group && panel.contains(group)) touched.add(group)
  }
  function onEdit(event: Event) {
    const el = event.target as Element
    if (!started || !panel.contains(el) || el.matches(VIEW_ONLY)) return
    const group = el.closest(GROUP)
    if (group) touched.add(group)
    if (el.matches(FIELD)) touched.add(el)
  }
  function onClick(event: Event) {
    const target = event.target as Element
    if (!started || target.shadowRoot || target.closest("input, select, textarea, label")) return
    const button = target.closest(BUTTON)
    if (button && panel.contains(button) && !button.matches(VIEW_ONLY) && !target.matches(".icon-help")) acted = true
  }
  const onDrop = () => { acted = true }
  // 편집기 본문은 iframe 안에 있어 눌러도 이 문서에는 포커스가 옮겨 갔다는 것만 알려진다.
  const onBlur = () => {
    if (!modal.isConnected) window.removeEventListener("blur", onBlur)
    else if (document.activeElement?.closest(".cke")) rememberEditors()
  }
  modal.addEventListener("pointerdown", onPointer, true)
  modal.addEventListener("focusin", onPointer, true)
  for (const type of ["input", "change"]) panel.addEventListener(type, onEdit, true)
  panel.addEventListener("click", onClick, true)
  panel.addEventListener("drop", onDrop, true)
  panel.addEventListener("whui:edited", onDrop)
  window.addEventListener("blur", onBlur)

  // 값이 달라진 입력칸과 편집기. 버튼으로 연 창에서 바꾼 값은 어느 칸인지 알 수 없어 넣지 않는다.
  function changed() {
    const found = new Set<Element>()
    for (const el of touched) if (before.get(el) !== valueOf(el)) found.add(el)
    for (const el of before.keys()) if (changedByScript(el)) found.add(el)
    for (const [editor, data] of editors) {
      try { if (editor.getData() !== data && editor.container) found.add(editor.container.$) } catch { /* 닫힌 편집기 */ }
    }
    return [...found].filter((el) => panel.contains(el))
  }
  return Object.assign(() => {
    if (acted) return true
    for (const el of touched) if (before.get(el) !== valueOf(el)) return true
    for (const el of before.keys()) if (changedByScript(el)) return true
    for (const [editor, data] of editors) {
      try { if (editor.getData() !== data) return true } catch { /* 닫힌 편집기 */ }
    }
    return false
  }, { changed, acted: () => acted })
}
