import { test } from "node:test"
import assert from "node:assert/strict"
import { appliedContent, contentParts } from "./product-content"

test("상품명과 상세설명의 템플릿을 구분하고 마스터와 미지정은 제외한다",()=>{
  const row = {shop_sale_name_addcontent_no:1,shop_sale_name_addcontent_name:"A",addcontent_no:2,addcontent_name:"B"}
  assert.deepEqual(appliedContent(row),[{label:"상품명",name:"A",no:1},{label:"상세",name:"B",no:2}])
  assert.deepEqual(appliedContent({...row,shop_cd:"Z000"}),[])
  assert.deepEqual(appliedContent({addcontent_name:"미지정"}),[])
})

test("머리말·꼬리말은 한 템플릿 안에서 각각 판정하며 이미지도 포함한다",()=>{
  assert.deepEqual(contentParts({header_content:"<p><img src='a'></p>",footer_content:"<p>&nbsp;<br></p>"}),{header:true,footer:false})
  assert.deepEqual(contentParts({footer_content:"배송 안내"}),{header:false,footer:true})
  assert.deepEqual(contentParts({header_content:"A",footer_content:"B"}),{header:true,footer:true})
})
