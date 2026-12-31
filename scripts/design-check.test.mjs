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
