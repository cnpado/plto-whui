import {test} from "node:test"
import assert from "node:assert/strict"
import {bodyColumns, columnOrigin, columnWidth, previewOffsets, widthByKey} from "./column-geometry"

const columns = [{id:"A",width:80},{id:"B",width:160},{id:"C",width:120}]

test("열을 양쪽으로 옮길 때 사이에 있는 열만 원본 폭만큼 이동한다",()=>{
  assert.deepEqual(Object.fromEntries(previewOffsets(columns,"A",{key:"C",side:"after"})),{A:280,B:-80,C:-80})
  assert.deepEqual(Object.fromEntries(previewOffsets(columns,"C",{key:"A",side:"before"})),{A:120,B:120,C:-240})
  assert.deepEqual(Object.fromEntries(previewOffsets(columns,"A",{key:"C",side:"before"})),{A:160,B:-80})
})

test("제자리, 취소, 사라진 열에는 미리보기를 남기지 않는다",()=>{
  assert.equal(previewOffsets(columns,"B",{key:"A",side:"after"}).size,0)
  assert.equal(previewOffsets(columns,"B",{key:"C",side:"before"}).size,0)
  assert.equal(previewOffsets(columns,"B",null).size,0)
  assert.equal(previewOffsets(columns,"B",{key:"D",side:"after"}).size,0)
})

test("가로 스크롤 중 고정 열과 보이는 열은 남고, 합쳐진 빈 칸까지 더하면 항상 머리칸 수와 같다", () => {
  const cols = Array.from({ length: 60 }, (_, i) => ({ id: String(i), width: 40 + i % 6 * 52, pinned: i < 3 }))
  const fixed = cols.slice(0, 3).reduce((sum, c) => sum + c.width, 0)
  const width = cols.reduce((sum, c) => sum + c.width, 0)
  for (const viewport of [480, 1200, 1920]) {
    for (let left = 0; left <= width - viewport; left += 31) {
      const cells = bodyColumns(cols, columnOrigin(left), viewport)
      let index = 0
      let x = 0
      for (const cell of cells) {
        assert.equal(cell.index, index)
        const count = "span" in cell ? cell.span : 1
        for (let n = 0; n < count; n++) {
          const c = cols[index++]
          if (c.pinned || (x < left + viewport && x + c.width > left + fixed)) {
            assert("column" in cell)
            assert.equal(cell.column, c)
          }
          x += c.width
        }
      }
      assert.equal(index, cols.length)
    }
  }
})

test("화면 밖 편집 칸을 유지하고 열 이동 중에는 전체를 그린다", () => {
  const cols = Array.from({ length: 48 }, (_, i) => ({ id: String(i), width: 120, pinned: i < 4 }))
  const visible = bodyColumns(cols, 0, 1200)
  assert.equal(visible.filter(c => "column" in c).length, 13)
  assert.deepEqual(visible.at(-1), { index: 13, span: 35 })
  const editing = bodyColumns(cols, 0, 1200, "42")
  assert.deepEqual(editing.slice(-3), [{index:13, span:29}, {index:42, column:cols[42]}, {index:43, span:5}])
  assert.equal(bodyColumns(cols, 3200, 0).length, cols.length)
  assert.equal(columnOrigin(159), 0)
  assert.equal(columnOrigin(160), 320)
  assert.equal(columnOrigin(479), 320)
})

test("열 경계를 끌면 가까운 4px, 내용 맞춤은 잘리지 않는 4px로 맞춘다",()=>{
  assert.equal(columnWidth(101.9,30,190,"drag"),100)
  assert.equal(columnWidth(102,30,190,"drag"),104)
  assert.equal(columnWidth(100,30,190,"fit"),100)
  assert.equal(columnWidth(100.1,30,190,"fit"),104)
  assert.equal(columnWidth(189,30,190,"fit"),190)
  assert.equal(columnWidth(25,30,190,"drag"),30)
  assert.equal(columnWidth(200,30,190,"drag"),190)
})

test("열 손잡이에서 방향키로 8px, Shift와 함께 48px를 옮기고 플토 제한을 지킨다",()=>{
  assert.equal(widthByKey(120,30,190,"ArrowLeft",false),112)
  assert.equal(widthByKey(120,30,190,"ArrowRight",false),128)
  assert.equal(widthByKey(120,30,190,"ArrowLeft",true),72)
  assert.equal(widthByKey(120,30,190,"ArrowRight",true),168)
  assert.equal(widthByKey(180,30,190,"ArrowRight",true),190)
  assert.equal(widthByKey(32,30,190,"ArrowLeft",false),30)
  assert.equal(widthByKey(121,30,190,"ArrowRight",false),128)
})
