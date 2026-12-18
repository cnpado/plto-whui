import {test} from "node:test"
import assert from "node:assert/strict"
import {previewOffsets} from "./column-geometry"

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
