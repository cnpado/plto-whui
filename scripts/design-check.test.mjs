import test from "node:test"
import assert from "node:assert/strict"
import { manualErrors } from "./design-check.mjs"

const guide = "# 기준서\n## 쓰는 컴포넌트\n### 창 배치\n| `Box` | 정보 | 표 | `box` |\n"
const sample = new Map([["src/components/ui/box.tsx", { exports:new Set(["Box"]), imports:new Map() }]])
test("작업 표, 문서 링크와 주석은 기준서의 실제 제목을 가리킨다", () => {
  const refs = [["docs/ui-work.md", "| 창 | 「창 배치」 |"], ["README.md", "[창](docs/design-tokens.md#창-배치)"],
    ["src/ui/x.tsx", "// docs/design-tokens.md 「창 배치」, 「쓰는 컴포넌트」"]]
  assert.deepEqual(manualErrors(guide,refs,sample), [])
  assert.equal(manualErrors(guide.replace("창 배치","새 창"),refs,sample).length,3)
})
test("부품 이름과 대표 파일은 한 쌍으로 확인한다", () => {
  assert.deepEqual(manualErrors(guide,[],sample), [])
  for (const s of [guide.replace("Box","TypeOnly"),guide.replace("box","missing"),guide.replace("`Box`","Box")])
    assert.ok(manualErrors(s,[],sample).length)
})

import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { guardErrors, projectFiles } from "./design-check.mjs"

// 실제 컴파일러로 별칭, 타입, 문자열과 중첩 JSX를 구분한다.
test("창·버튼·플토 연결과 공용 부품의 경계를 실제 TSX에서 검사한다", () => {
  const root = mkdtempSync(join(tmpdir(),"whui-rules-"))
  function write(file, source) {
    mkdirSync(join(root,file,".."),{recursive:true})
    writeFileSync(join(root,file),source)
  }
  const limits = { bridge:{"src/ui/Existing.tsx":{ fields:1, branches:1 }}, exceptions:{} }
  try {
    write("tsconfig.json", JSON.stringify({include:["src"], compilerOptions:{noLib:true,jsx:"preserve"}}))
    write("src/bridge/order.ts","export type X = { shop_cd: string, ord_status: string }")
    write("src/components/ui/button.tsx","export function Button(){}; export function Unused(){}")
    write("src/components/ui/box.tsx",'import type { X } from "../../bridge/order"; export const Box = () => null')
    write("src/components/ui/lazy.tsx",'const get = () => import("@/bridge/foo")')
    const prefix = 'import {Button as B,Unused} from "@/components/ui/button"; import {WorkDialog,DialogFrame} from "@/ui/DialogFrame"; '
    const cases = {
      Good:'<WorkDialog size="task"><B size="xs" className="min-h-4 [&_svg]:size-4"><i className="size-4"/></B><div className="w-96"/></WorkDialog>',
      Anchor:'<DialogFrame anchor={cell}/>',
      Wide:'<WorkDialog className={cn(ok && "md:w-[800px]")}/>',
      Inline:'<WorkDialog style={{width: 720}}/>',
      Direct:'<DialogFrame size="review"/>',
      Fake:'<section role="dialog"/>',
      Native:'document.createElement("dialog")',
      Height:'<B className={cn("px-1", active && "h-9")}/>',
      Square:'<B className="size-10"/>',
      Existing:'row.entity.shop_cd',
      NewField:'row["ord_status"]',
      Branch:'grid.isOrderList ? a : b',
      Plain:'<div className="shop_local">{row.shop_local}</div> // row.shop_cd',
    }
    for (const [name, source] of Object.entries(cases)) write("src/ui/"+name+".tsx",prefix+"const view = "+source)
    projectFiles(root, files => {
      const errors = guardErrors(files, limits)
      for (const name of Object.keys(cases)) assert.equal(errors.some(e => e.includes("/"+name+".tsx")),
        !["Good","Anchor","Existing","Plain"].includes(name), name+" "+errors.join("\n"))
      assert.equal(errors.filter(e => e.includes("콜백")).length,2)
      assert.ok(errors.some(e => e.includes("Unused")))
      assert.ok(!errors.some(e => e.includes("button.tsx  Button")))
      const lower = guardErrors(files,{...limits,bridge:{"src/ui/Existing.tsx":{fields:2,branches:1}}})
      assert.ok(lower.some(e => e.includes("낮추세요")))
      const allow = { "src/ui/Square.tsx Button size-10":{count:1,reason:"이미지"} }
      assert.ok(!guardErrors(files,{...limits,exceptions:allow}).some(e=>e.includes("Square.tsx")))
      allow["src/ui/Square.tsx Button size-10"].count++
      assert.ok(guardErrors(files,{...limits,exceptions:allow}).some(e=>e.includes("사라진 예외")))
    })
  } finally { rmSync(root,{recursive:true,force:true}) }
})
