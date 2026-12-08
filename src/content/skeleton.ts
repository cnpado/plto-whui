/*
 * 화면을 바꾸는 동안 보이는 자리표시(스켈레톤): 머리말(제목·검색 줄·날짜 줄·상태 탭)과 표 카드 모양.
 *
 * 화면을 바꾸면 ERP는 옛 화면을 버리고 빈 자리(ui-view="{{row.sref}}")를 넣은 뒤 0.3~0.7초 뒤에 새 화면을 그린다.
 * 새 화면은 머리말·새 표가 붙을 때까지 가려 둔다(data-whui-cloak). 두 때 모두 본문이 비므로 이 자리표시를 보인다.
 * 보이고 숨기는 것은 CSS(:has)만 한다. 스크립트가 늦어도 첫 그림부터 보이고, 끝나면 바로 사라진다.
 * ERP가 빈 자리를 남긴 채 멈춰도 계속 깜빡이지 않게 8초 뒤에는 사라진다. 바탕은 불투명한 흰색이라 뒤 화면이 비치지 않는다.
 */

const ID = "whui-skeleton"

export function skeletonCss(sh: string): string {
  const wrap = `${sh} .content-wrapper-main`
  // 빈 자리·가린 화면이 있을 때, 또는 전환 중(data-whui-switching)인데 보이는 화면이 하나도 없을 때(옛 화면을 숨기고 새 화면을 넣기 전).
  const targets = [
    `${wrap}:has(> [ui-view*="{{"], > [data-whui-cloak]) > #${ID}`,
    `${sh}[data-whui-switching] .content-wrapper-main:not(:has(> [ui-view^="main."]:not(.ng-hide))) > #${ID}`,
  ]
  const show = targets.join(", ")
  const blocks = targets.map((x) => `${x} .b`).join(", ")
  return `
#${ID} { display: none; }
${show} {
  display: flex; flex-direction: column; position: fixed; z-index: 10; left: 64px; top: 0; right: 0; bottom: 0;
  padding: 0 20px 12px; background: #fff; pointer-events: none;
  animation: whui-skel-off 0s linear 8s forwards;
}
/* 깜빡임은 회색 칸에만 준다. 바탕까지 흐리게 하면 뒤 화면이 비친다. */
${blocks} { animation: whui-skel-pulse 1.4s ease-in-out infinite; }
@keyframes whui-skel-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.55; } }
@keyframes whui-skel-off { to { visibility: hidden; } }
#${ID} .r { display: flex; align-items: center; gap: 8px; }
#${ID} .b { flex: none; height: 32px; border-radius: 8px; background: #f4f4f5; }
#${ID} .s { height: 28px; }
#${ID} .t { height: 14px; border-radius: 4px; }
#${ID} .g { flex: 1; }
#${ID} .hr { height: 1px; background: #e4e4e7; margin: 16px -20px 0; }
#${ID} .card { flex: 1; min-height: 0; margin-top: 14px; border: 1px solid #e4e4e7; border-radius: 8px; overflow: hidden; }
#${ID} .tb { height: 44px; padding: 0 12px; border-bottom: 1px solid #e4e4e7; }
#${ID} .th { height: 36px; padding: 0 12px; background: #fafafa; border-bottom: 1px solid #e4e4e7; gap: 24px; }
#${ID} .tr { height: 34px; padding: 0 12px; border-bottom: 1px solid #f4f4f5; gap: 24px; }
`
}

const box = (w: number | "g", cls = "") => `<div class="b ${cls} ${w === "g" ? "g" : ""}" style="${w === "g" ? "" : `width:${w}px`}"></div>`

/** 열마다 다른 폭(실제 표처럼 보이게). 행마다 조금씩 줄인다. */
const COLS = [16, 64, 40, 120, 88, 88, 110, 72, 220, 120, 56, 160]

function html(): string {
  const rows = Array.from({ length: 28 }, (_, i) =>
    `<div class="r tr">${COLS.map((w, j) => box(j === 0 ? 16 : Math.round(w * (0.55 + (((i * 7 + j * 3) % 5) / 10))), "t")).join("")}</div>`,
  ).join("")
  return `
<div class="r" style="height:48px;padding-top:8px">${box(24, "t")}${box(120, "t")}<div class="g"></div>${box(88)}${box(76)}</div>
<div class="r" style="margin-top:4px">${box(72)}${box(96)}${box("g")}${box(96)}</div>
<div class="r" style="margin-top:8px">${box(111)}${box(222)}${Array.from({ length: 7 }, () => box(40, "s")).join("")}<div class="g"></div>${box(90)}${box(105)}</div>
<div class="hr"></div>
<div class="r" style="margin-top:14px">${Array.from({ length: 6 }, () => box(82, "s")).join("")}<div class="g"></div>${box(96)}${box(96)}${box(96)}</div>
<div class="card">
  <div class="r tb">${box(160, "t")}<div class="g"></div>${box(120, "t")}</div>
  <div class="r th">${COLS.map((w) => box(Math.round(w * 0.6), "t")).join("")}</div>
  ${rows}
</div>`
}

/** 본문 상자(.content-wrapper-main) 끝에 자리표시를 한 번 넣는다. ERP가 상자를 새로 만들면 다시 넣는다. */
export function ensureSkeleton() {
  const wrap = document.querySelector<HTMLElement>(".content-wrapper.content-wrapper-main")
  if (!wrap) return
  let el = document.getElementById(ID)
  if (el?.parentElement === wrap) return
  if (!el) {
    el = document.createElement("div")
    el.id = ID
    el.setAttribute("aria-hidden", "true")
    el.innerHTML = html()
  }
  wrap.appendChild(el)
}
