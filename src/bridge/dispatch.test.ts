import { test } from "node:test"
import assert from "node:assert/strict"
import { DispatchGrid } from "./dispatch"
import { ErpGrid } from "./erp-grid"

class Source extends ErpGrid {
  constructor() {
    const el = {closest: () => null} as unknown as HTMLElement
    super(el,el,{
      rows:[{uid:"native", entity:{uniq:42},isSelected:true}], columns:[], appScope:{
        domestic:{options:{columns:[{key:"shop_name",template:(r:{logo_img:string})=>'<img src="'+r.logo_img+'">' }]}}
      },
      options:{paginationPageSize:2,totalItems:1},
      api:{pagination:{getPage:()=>1,getTotalPages:()=>1}},
    },{get:()=>({})})
    this.isOrderList = true
  }
}

class TestGrid extends DispatchGrid {
  protected schedule() { /* 행 상태를 동기적으로 확인한다. */ }
}

test("원본 표에 없는 다음 페이지 주문에도 쇼핑몰 셀 템플릿을 적용한다",()=>{
  const g = new TestGrid(new Source(),[{uniq:1},{uniq:2},{uniq:3,logo_img:"/assets/images/shop.png"}],false)
  g.seek(2)
  assert.equal(g.cellTemplate(g.snapshot().rows[0],"shop_name"),'<img src="/assets/images/shop.png">')
})

test("통합 출고도 선택 없이 우클릭한 행만 대상으로 쓰고, 다른 페이지에 선택이 있으면 막는다", () => {
  const grid = new TestGrid(new Source(),[{uniq:1},{uniq:2},{uniq:3}],false)
  const [first, second] = grid.snapshot().rows
  assert.equal(grid.beginContext(first),true)
  grid.prepareContextMenu(first)
  assert.deepEqual(grid.selectedIds(),["1"])
  assert.equal(grid.contextOnly(),true)
  assert.equal(grid.beginContext(second),true)
  assert.deepEqual(grid.selectedIds(),[])
  grid.seek(2)
  grid.toggleRow(grid.snapshot().rows[0])
  assert.equal(grid.beginContext(first),false)
  assert.deepEqual(grid.selectedIds(),["3"])
})

test("통합 출고는 모든 결과를 선택해도 원래 표의 선택과 페이지를 유지한다", () => {
  const source = new Source()
  const grid = new TestGrid(source,[{uniq:1},{uniq:2},{uniq:3}],false)
  assert.equal(grid.snapshot().totalPages,2)
  grid.setAllSelected(true)
  grid.seek(2)
  assert.equal(grid.snapshot().hiddenSelected,2)
  grid.toggleRow(grid.snapshot().rows[0])
  assert.deepEqual(grid.selectedIds(),["1","2"])
  assert.equal(source.snapshot().page,1)
  assert.equal(source.snapshot().selectedCount,1)
  grid.setPageSize(3)
  assert.equal(grid.snapshot().hiddenSelected,0)
  assert.equal(grid.snapshot().page,1)
  assert.equal(grid.snapshot().rows.length,3)
  assert.equal(grid.prepareContextMenu(grid.snapshot().rows[2]),null)
  assert.deepEqual(grid.selectedIds(),["1","2","3"])
  assert.equal(source.snapshot().rows[0].isSelected,true)
})

test("통합 출고 수정은 원본 페이지와 독립적으로 재조회하고 같은 묶음의 부분 주소 수정을 막는다", async ()=>{
  const rows = [
    {uniq:1,ord_status:"신규주문",bundle_no:"1000000000000001",to_addr1:"기존",shop_sale_name:"변경된 상품명"},
    {uniq:2,ord_status:"출고대기",bundle_no:"1000000000000001",to_addr1:"기존"},
    {uniq:3,ord_status:"배송중",bundle_no:"1000000000000002"},
  ]
  const model = {list:(_:unknown,done:(state:string,data:unknown)=>void)=>done("success",{recordsTotalCount:rows.length,results:rows})}
  const injector = {get:(key:string)=>key==="shipmentModel" ? model : {user:{sol_no:1,user_m_no:2}}}
  const globals = globalThis as unknown as Record<string,unknown>
  const previous = [globals.window,globals.document]
  globals.window = {angular:{element:()=>({injector:()=>injector})}}
  globals.document = {body:{}}
  try {
    class Editable extends TestGrid {
      get orderQuery() { return {page:"integrated"} }
    }
    const published:string[] = []
    const grid = new Editable(new Source(),[rows[0]],false,[],{
      account:"whui:tabs:1:1:2",publish:data=>published.push(...data.map(r=>r.id)),
    })
    grid.detach()
    grid.attach()
    await grid.reloadAndWait()
    assert.deepEqual([...grid.orderEntities().keys()],["1"])
    assert.equal(grid.orderEntities().get("1")?.shop_sale_name,"변경된 상품명")
    await assert.rejects(grid.saveOrderEdits([{...rows[0],to_addr1:"수정"}]),/같은 묶음/)
    grid.finishEdit()
    assert.deepEqual(published,["1","2"])
    assert.equal(grid.orderEntities().size,0)
  } finally {
    ;[globals.window,globals.document] = previous
  }
})
