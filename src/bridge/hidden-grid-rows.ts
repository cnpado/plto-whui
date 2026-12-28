// ERP의 행 표시용 scope만 잠시 쉰다. 목록 조회·선택·페이지를 맡는 상위 scope는 계속 동작한다.
interface Scope {
  $$childHead?: Scope
  $$nextSibling?: Scope
  $$destroyed?: boolean
  $isSuspended?: () => boolean
  $suspend?: () => void
  $resume?: () => void
  rowRenderIndex?: number
  row?: object
}

interface GridController {
  grid?: {
    appScope?: Scope & { gridDataLoading?: boolean }
    renderContainers?: { body?: { renderedRows?: object[] } }
  }
}

export function pauseRenderedRows(parent: Scope, rows: object[]) {
  const rendered = new Set(rows)
  const paused: Scope[] = []
  function visit(scope: Scope) {
    for (let child = scope.$$childHead; child; child = child.$$nextSibling) {
      if (child.$$destroyed || child.$isSuspended?.()) continue
      if (!Object.hasOwn(child, "row") || !Object.hasOwn(child, "rowRenderIndex")) {
        visit(child)
        continue
      }
      if (!child.row || !rendered.has(child.row) || !child.$isSuspended || !child.$suspend || !child.$resume) continue
      child.$suspend()
      paused.push(child)
    }
  }
  function resume() {
    for (const row of paused.splice(0)) {
      if (!row.$$destroyed && row.$isSuspended?.()) row.$resume?.()
    }
  }
  try {
    if (rendered.size) visit(parent)
  } catch {
    resume()
  }
  return resume
}

/** 새 화면이 첫 응답을 기다릴 때만, 이미 조회를 끝내고 뒤로 간 주문 탭의 원본 행을 대상으로 한다. */
export function pauseHiddenOrderRows() {
  const releases: (() => void)[] = []
  const ng = (window as Window & { angular?: { element(el: Element): { controller(name: string): GridController | undefined } } }).angular
  // 라우터 이벤트 없이 ng-hide만 풀리는 경우도 원본을 사용하기 전에 돌려놓는다.
  const observer = new MutationObserver(changes => {
    if (changes.some(change => !(change.target as Element).classList.contains("ng-hide"))) resume()
  })
  if (ng) {
    for (const view of document.querySelectorAll('[ui-view^="main.order_shipment_"].ng-hide')) {
      const el = view.querySelector('pa-ui-grid[parent="domestic"]:not(.modal *, [role="dialog"] *) > .ui-grid')
      if (!el) continue
      try {
        const grid = ng.element(el).controller("uiGrid")?.grid
        const scope = grid?.appScope
        const rows = grid?.renderContainers?.body?.renderedRows
        if (!scope || scope.$$destroyed || scope.gridDataLoading || !Array.isArray(rows) || !rows.length) continue
        observer.observe(view, { attributeFilter: ["class"] })
        releases.push(pauseRenderedRows(scope, rows))
      } catch {
        // 탭을 닫는 도중 컨트롤러가 사라지면 건너뛴다.
      }
    }
  }
  if (!releases.length) {
    observer.disconnect()
    return
  }
  function resume() {
    observer.disconnect()
    window.clearTimeout(timer)
    for (const release of releases.splice(0)) release()
  }
  const timer = window.setTimeout(resume, 8000)
  return resume
}
