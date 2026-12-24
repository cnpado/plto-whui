// 서로 순서가 달라질 수 있는 라우터 완료·표 연결·첫 결과를 전환 시작 기준으로 비교한다.
// 화면을 떠나도 ERP 데이터나 요소를 붙잡지 않는다.
export class ScreenTiming {
  private state = ""
  private started = 0
  private grid?: WeakRef<object>
  private rendered = false
  private ready = false

  constructor(private log: (message: string) => void, private now = () => performance.now()) {}

  start(state: string) {
    this.state = state
    this.started = this.now()
    this.grid = undefined
    this.rendered = false
    this.ready = false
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
    this.mark(empty ? "빈 목록 표시" : "첫 행 표시")
  }
}
