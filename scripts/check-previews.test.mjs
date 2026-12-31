import { readFileSync } from "node:fs"
import test from "node:test"
import assert from "node:assert/strict"
import { checkGallery, launch, knownFailure } from "./check-previews.mjs"

test("격리된 카드마다 Shadow DOM, 실행 오류, 비동기 실패, 빈 화면을 구별한다", async () => {
  const browser = await launch()
  try {
    const template = readFileSync(new URL("../previews/gallery.template.html",import.meta.url),"utf8")
    const states = ["good","empty","throws","rejects"].map(id => ["검사",id,id])
    const frame = `
      const host = document.querySelector("main").attachShadow({mode:"open"})
      if (location.hash === "#empty") host.innerHTML = "<div hidden>숨김</div>"
      else host.innerHTML = "<button>저장</button>"
      if (location.hash === "#throws") throw Error("의도한 오류")
      if (location.hash === "#rejects") Promise.reject(Error("비동기 오류"))
    `
    const html = template.replace("/*PREVIEW_DATA*/",()=>JSON.stringify({states,css:"",globalCss:"",frame}))
    const result = (await checkGallery(browser, html, states.length, 800)).join("\n")
    assert.match(result,/empty 빈 화면/)
    assert.match(result,/throws .*의도한 오류/)
    assert.match(result,/rejects .*비동기 오류/)
    assert.doesNotMatch(result,/good/)
    const blocked = await checkGallery(browser,html.replace(/<meta http-equiv="Content-Security-Policy".+>/,
      '<img src="https://blocked.invalid/test">'),states.length,800)
    assert.ok(blocked.some(message => message.includes("외부 요청 차단")))
  } finally { await browser.close() }
})

test("목록이 늦게 뜨는 두 기존 상태에서 지정한 오류만 허용한다", () => {
  const file = "category-template.html"
  const message = "Cannot read properties of null (reading 'querySelectorAll')"
  assert.ok(knownFailure(file,"list-return",message))
  assert.ok(knownFailure(file,"list-folded",message))
  assert.ok(!knownFailure(file,"list-return","빈 화면"))
  assert.ok(!knownFailure(file,"other",message))
  assert.ok(!knownFailure("other.html","list-return",message))
})
