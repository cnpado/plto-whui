import { bundleMates } from "@/bridge/bundle-products"
import { productSelection } from "@/bridge/product-tree"
import { checkSheetProducts, saveSheetProducts } from "@/bridge/product-edits"
import { priceSelection } from "@/bridge/price-products"
import { RequestError } from "@/lib/submission"

const scenario=location.hash.slice(1)
const spec = (key,title,width,align="left") => ({
  key,title,width,align,cellFilter:null,sortable:true,sort:null,resizable:true,movable:true,
  minWidth:64,maxWidth:640,pinned:false,
})

const orderFields = [
  ["ord_status","주문상태",104],["to_name","수령자",88],["shop_sale_name","상품명",216],
  ["shop_opt_name","옵션",112],["sale_cnt","수량",68,"right"],["shop_name","쇼핑몰",128],
  ["shop_ord_no","주문번호",148],["wdate","주문수집일",152],["bundle_no","묶음번호",160],
]

export class ErpGrid {
  static bindings(source){return [source.options,source.gridEl,{appScope:{}}]}
  constructor(options={},el){
    this.options=options
    this.gridEl=el??document.createElement("div")
    this.wrapper=this.gridEl
    this.isOrderList=options.kind==="order"
    this.serviceKind=options.service
    this.skuProduct=options.kind==="sku"
    this.orderQuery=this.isOrderList?{}:null
    this.productQuery=options.kind==="product"?{}:null
    this.refreshedAt=Date.now()
    this.columns=(options.columns??orderFields).map(args=>spec(...args))
    this.rows=(options.rows??[]).map((entity,i)=>({uid:String(entity.uniq??entity.ol_shop_no??entity.prod_no??i),entity,isSelected:false}))
    this.page=1
    this.pageSize=100
    this.loading=!!options.loading
    this.failure=options.failure
  }
  listeners=new Set()
  version=0
  subscribe=fn=>{this.listeners.add(fn);return()=>this.listeners.delete(fn)}
  getVersion=()=>this.version
  getTableVersion=()=>this.version
  schedule(){this.version++;this.listeners.forEach(fn=>fn())}
  attach(){} detach(){} stillAttached(){return true}
  get resultData(){return this.rows}
  snapshot(){
    const selected=this.rows.filter(r=>r.isSelected)
    const rows=this.rows.slice((this.page-1)*this.pageSize,this.page*this.pageSize)
    return {rows,columns:this.columns,selectedCount:selected.length,hiddenSelected:selected.filter(r=>!rows.includes(r)).length,
      selectedMasters:selected.filter(r=>r.entity.shop_cd==="Z000").length,loading:this.loading,editMode:false,
      totalItems:this.rows.length,totalPages:Math.ceil(this.rows.length/this.pageSize),page:this.page,pageSize:this.pageSize,pageSizes:[20,50,100]}
  }
  seek(page){this.page=page;this.schedule()}
  setPageSize(size){this.pageSize=size;this.seek(1)}
  sort(col){
    const key=typeof col==="string"?col:col.key
    const asc=this.columns.find(c=>c.key===key)?.sort!=="asc"
    this.columns=this.columns.map(c=>({...c,sort:c.key===key?(asc?"asc":"desc"):null}))
    this.rows=[...this.rows].sort((a,b)=>(asc?1:-1)*String(a.entity[key]).localeCompare(String(b.entity[key]),"ko",{numeric:true}))
    this.schedule()
  }
  resizeColumn(key,width){this.columns=this.columns.map(c=>c.key===key?{...c,width}:c);this.schedule()}
  moveColumn(key,target,side){
    const col=this.columns.find(c=>c.key===key)
    if(!col)return
    const list=this.columns.filter(c=>c!==col)
    list.splice(list.findIndex(c=>c.key===target)+Number(side==="after"),0,col)
    this.columns=list;this.schedule()
  }
  fieldColumn(key){return this.columns.find(c=>c.key===key)??spec(key,key,120)}
  plainValue(row,col){return String(row.entity[col.key]??"")}
  cellTemplate(){return null}
  evaluate(){return false}
  interpolate(text){return text}
  canSeePrice(){return true}
  findAction(){return null}
  detailButton(){return null}
  templateButton(_row,key,name){return key==="widget"&&name==="메모"?{disabled:false,click(){}}:null}
  opensDetailOnly(){return false}
  selectedIds(){return this.rows.filter(r=>r.isSelected).map(r=>r.uid)}
  selectedEntities(){return this.rows.filter(r=>r.isSelected).map(r=>r.entity)}
  contextOnly(){return false}
  endContext(){}
  beginContext(){return true}
  prepareContextMenu(){return []}
  setAllSelected(on){for(const row of this.rows)row.isSelected=on;this.schedule()}
  selectRows(rows){for(const row of rows)row.isSelected=true;this.schedule()}
  selectOnly(row){for(const r of this.rows)r.isSelected=r===row;this.schedule()}
  bundleRows(row){return this.isOrderList?bundleMates(this.rows,row):this.productQuery?productSelection(this.rows,[row]):[row]}
  toggleBundle(row){
    const rows=this.bundleRows(row),on=!rows.every(r=>r.isSelected)
    for(const r of rows)r.isSelected=on
    this.schedule()
  }
  toggleRow(row){row.isSelected=!row.isSelected;this.schedule()}
  deselectMasters(){for(const r of this.rows)if(r.entity.shop_cd==="Z000")r.isSelected=false;this.schedule()}
  serviceRow(){return this.service}
  showServiceRow(row){this.service=row;this.schedule()}
  orderEditUnsupported(){return this.options.blocked??null}
  editRows(){return this.rows.map(r=>r.entity)}
  orderEntities(){return new Map(this.editRows().map(e=>[String(e.uniq),e]))}
  reloadData(){this.rows=[...this.rows];this.refreshedAt=Date.now();this.schedule()}
  async reloadAndWait(){this.reloadData()}
  async saveOrderEdits(rows){
    for(const row of rows){
      if(scenario==="order-partial"&&row.uniq==="1002")continue
      Object.assign(this.orderEntities().get(String(row.uniq)),row)
    }
    if(["order-unknown","order-recheck","order-checked","order-mixed"].includes(scenario))
      throw new RequestError("주문 저장 응답이 없습니다.")
  }
  finishEdit(){}
  async bundleProducts(){return []}
  async related(row){return {rows:[row.entity],partial:false}}
  openRelated(){}
  async searchAddress(){return {rows:[],total:0,pages:0}}
  notes=new Map()
  async loadMemos(id){
    if(!this.notes.has(id))this.notes.set(id,[])
    return this.notes.get(id)
  }
  async addMemo(id,content){
    const notes=await this.loadMemos(id)
    const no=1+Math.max(0,...notes.map(m=>m.no))
    notes.unshift({no,writer:"7",author:"예시 담당자",created:"2026-12-30 15:30:00",modified:"",status:"등록",content})
    if(scenario==="memo-unknown")throw new RequestError("메모 등록 결과를 확인하지 못했습니다.")
  }
  async changeMemo(_code,id,memo,change){
    const notes=await this.loadMemos(id)
    if(change.type==="delete")this.notes.set(id,notes.filter(m=>m.no!==memo.no))
    if(change.type==="edit")memo.content=change.text
    if(change.type==="toggle")memo.status=memo.status==="완료"?"등록":"완료"
  }
  async loadLogs(){return []}
  memoActions(){return {edit:true,delete:true,toggle:true}}
  productEditScope=()=>null
  productContext(){return null}
  priceSelection(){return priceSelection(this.selectedEntities())}
  saveProductDrafts(drafts){return saveSheetProducts(drafts,this.productIO())}
  checkProductDrafts(drafts,ids){return checkSheetProducts(drafts,ids,this.productIO())}
}
