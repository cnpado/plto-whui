import { chromium } from "playwright-core"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { resolve } from "node:path"

const read = name => readFileSync(new URL("../previews/"+name, import.meta.url), "utf8")

// 일반 문서와 React의 열린 Shadow DOM을 모두 본다. 빈 main이나 스타일만 있는 호스트는 제외한다.
function rendered() {
  function visible(root) {
    for (const el of root.children) {
      if (el.matches("script,style,template,noscript,link,meta")) continue
      const style = getComputedStyle(el)
      if (style.display === "none" || style.opacity === "0") continue
      if (el.shadowRoot && visible(el.shadowRoot)) return true
      if (style.visibility === "visible" && el.getClientRects().length) {
        const {width,height} = el.getBoundingClientRect()
        if (width && height && (el.matches("input,textarea,select,button,svg,canvas,iframe,img,[role=progressbar]") ||
          [...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent.trim()))) return true
      }
      if (visible(el)) return true
    }
    return false
  }
  return document.body && visible(document.body)
}

// category-template-frame의 첫 requestAnimationFrame 때 목록이 아직 없는 두 기존 상태.
// 같은 상태라도 다른 오류나 빈 화면은 통과시키지 않는다.
export function knownFailure(file,id,message) {
  return file === "category-template.html" && ["list-return","list-folded"].includes(id) &&
    message === "Cannot read properties of null (reading 'querySelectorAll')"
}

export async function checkGallery(browser, html, expected, timeout = 6000, file = "") {
  const errors = new Set()
  const context = await browser.newContext({offline:true, reducedMotion:"reduce", serviceWorkers:"block", viewport:{width:1600,height:960}})
  try {
    await context.route("**/*", route => {
      errors.add("외부 요청 차단 "+route.request().url().split("?")[0])
      return route.abort()
    })
    await context.routeWebSocket("**/*", socket => {
      errors.add("외부 소켓 차단")
      return socket.close()
    })
    const page = await context.newPage()
    const uncaught = new Set()
    page.on("pageerror", e => {
      if (!/^ResizeObserver loop/.test(e.message)) uncaught.add(e.message)
    })
    // 초기화 단추로 원래 프레임을 만든다. 큰 표 수십 개가 동시에 열리면 렌더러가 멈춘다.
    const mount = "if(!card.hidden) reset.onclick()"
    if (!html.includes(mount)) throw Error("ui-work.md 「상태별 미리보기」의 카드 초기화 코드를 확인하세요.")
    await page.setContent(html.replace(mount, "card.hidden=true"),{waitUntil:"domcontentloaded"})
    await page.evaluate(() => {
      window.failures = []
      addEventListener("message", event => {
        if (event.data?.type !== "preview-error") return
        const frame = [...document.querySelectorAll("iframe")].find(el=>el.contentWindow === event.source)
        const message = event.data.message
        if (!/^ResizeObserver loop/.test(message))
          window.failures.push([frame?.closest("article")?.dataset.id, message])
      })
    })
    await page.addStyleTag({content:"article[data-id]{position:absolute!important;top:0;left:0;width:100%}"})
    const ids = await page.locator("article[data-id]").evaluateAll(cards=>cards.map(c=>c.dataset.id))
    if (!ids.length || ids.length !== expected || new Set(ids).size !== expected)
      errors.add(`상태 수 ${ids.length}/${expected} 또는 중복 ID`)
    const serial = file === "categories.html"
    const batchSize = serial ? 1 : 10
    for (let i = 0; i < ids.length; i += batchSize) {
      const batch = ids.slice(i,i+batchSize)
      await page.evaluate(async batch => {
        const cards = [...document.querySelectorAll("article[data-id]")]
        await Promise.all(cards.filter(c=>batch.includes(c.dataset.id)).map(card => {
          card.hidden = false
          card.querySelector("button").click()
          const el = card.querySelector("iframe")
          el.loading = "eager"
          return new Promise((resolve,reject) => {
            const timer = setTimeout(()=>reject(Error(card.dataset.id+" 프레임 로드 시간 초과")),30000)
            el.addEventListener("load",()=>{clearTimeout(timer);resolve()},{once:true})
          })
        }))
      },batch)
      await page.waitForTimeout(serial ? 1300 : 750)
      const frames = new Map(page.mainFrame().childFrames().map(f => [new URL(f.url()).hash.slice(1),f]))
      await Promise.all(batch.map(async id => {
        try {
          const frame = frames.get(id)
          if (!frame) return errors.add(id+" 프레임 없음")
          if (!await frame.evaluate(rendered)) await frame.waitForFunction(rendered,undefined,{timeout,polling:150})
        } catch (e) {
          errors.add(id+" "+(e.name === "TimeoutError" ? "빈 화면" : e.message))
        }
      }))
      for (const [id,message] of await page.evaluate(() => {
        for (const el of document.querySelectorAll("article > iframe")) {
          el.closest("article").hidden = true
          el.remove()
        }
        return window.failures.splice(0)
      })) {
        uncaught.delete(message)
        if (knownFailure(file,id,message)) console.warn("기존 예외",file,id,message)
        else errors.add(id+" "+message)
      }
      for (const message of uncaught) errors.add(message)
      uncaught.clear()
    }
    return [...errors]
  } finally { await context.close() }
}

export async function launch() {
  return chromium.launch(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : { channel:"chrome" })
}

async function main() {
  const start = Date.now()
  const line = read("index.html").split("\n").find(s => s.startsWith("const {survey,galleries}="))
  const { galleries } = JSON.parse(line.slice(line.indexOf("=")+1))
  if (!galleries.length) throw Error("ui-work.md 「상태별 미리보기」의 목록을 먼저 생성하세요.")
  const browser = await launch()
  let count = 0
  try {
    for (const {file,count:expected} of galleries) {
      if (!/^[\w-]+\.html$/.test(file)) throw Error("잘못된 미리보기 파일명")
      const errors = await checkGallery(browser,read(file),expected,6000,file)
      if (errors.length) {
        process.exitCode = 1
        console.error(file, errors.join("\n"),"\n→ 기준서 「쓰는 컴포넌트」에 맞춰 실제 부품에 가상 데이터만 연결하고, ui-work.md 「상태별 미리보기」를 확인하세요.")
      }
      count += expected
      console.log(file, expected)
    }
    console.log(`미리보기 ${galleries.length}개 · ${count}개 상태 · ${(Date.now()-start)/1000}초`)
  } finally { await browser.close() }
}
if (resolve(process.argv[1] ?? ".") === fileURLToPath(import.meta.url)) await main()
