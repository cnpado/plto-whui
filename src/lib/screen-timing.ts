// 서로 순서가 달라질 수 있는 라우터 완료·표 연결·첫 결과를 전환 시작 기준으로 비교한다.
// 화면을 떠나도 ERP 데이터나 요소를 붙잡지 않는다.
export class ScreenTiming {
  private state = ""
  private started = 0
  private clicked?: { state: string; at: number }
  private headerAt?: number
  private grid?: WeakRef<object>
  private rendered = false
  private ready = false

  constructor(private log: (message: string) => void, private now = () => performance.now()) {}

  click(state: string) {
    this.clicked = { state, at: this.now() }
  }

  start(state: string) {
    this.state = state
    const now = this.now()
    // 권한 확인 등으로 취소된 클릭을 이후의 주소 이동과 연결하지 않는다.
    this.started = this.clicked?.state === state && now - this.clicked.at < 5000 ? this.clicked.at : now
    this.clicked = undefined
    this.headerAt = undefined
    this.grid = undefined
    this.rendered = false
    this.ready = false
  }

  header(state: string) {
    if (!state || state !== this.state || this.headerAt !== undefined) return
    this.headerAt = this.now()
    this.mark("검색 영역 표시")
  }

  private mark(label: string) {
    this.log(`전환 +${Math.round(this.now() - this.started)}ms · ${label} · ${this.state}`)
  }

  arrived(state: string) {
    if (state && state === this.state) this.mark("ERP 전환 완료")
    else {
      this.state = ""
      this.grid = undefined
    }
  }

  bind(state: string, grid: object, reused = false) {
    if (!state || this.state !== state || this.rendered || this.grid?.deref() === grid) return
    this.grid = new WeakRef(grid)
    this.ready = false
    this.mark(reused ? "기존 표 연결" : "새 표 연결")
  }

  query(grid: object, message: string) {
    if (this.grid?.deref() === grid) this.mark(message)
  }

  rows(grid: object) {
    if (this.ready || this.grid?.deref() !== grid) return
    this.ready = true
    this.mark("ERP 행 준비")
  }

  result(grid: object, empty: boolean) {
    if (this.grid?.deref() !== grid) return
    this.grid = undefined
    this.rendered = true
    const gap = this.headerAt === undefined ? "" : ` · 검색 영역 이후 ${Math.round(this.now() - this.headerAt)}ms`
    this.mark((empty ? "빈 목록 표시" : "첫 행 표시") + gap)
  }
}
