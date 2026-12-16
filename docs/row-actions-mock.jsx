// 가상 표에서만 사용하는 ERP 행 동작
export function attachActions(grid,notify,product=false) {
  grid.prepareContextMenu=function(row){
    row.isSelected=true
    notify()
    return []
  }
  grid.selectOnly=function(row){
    this.resultData.forEach(r=>r.isSelected=r===row)
    notify()
  }
  grid.templateButton=(row,key,label)=>{
    if(key!=="widget"||(!product&&label!=="상세")||(label==="추가"&&row.entity.shop_cd==="Z000"))return null
    return {disabled:false,click:()=>{
      const d=document.createElement("dialog")
      d.style.cssText="margin:auto;border:1px solid #ddd;border-radius:12px;padding:24px;min-width:330px"
      const h=document.createElement("strong")
      h.textContent=(product?"상품 ":"주문 ")+label
      const title=document.createElement("p")
      title.textContent=[row.entity.shop_ord_no||row.entity.account,row.entity.shop_sale_name].join(" · ")
      const close=document.createElement("button")
      close.textContent="닫기"
      close.onclick=()=>d.close()
      d.append(h,title,close)
      document.body.append(d)
      d.onclose=()=>d.remove()
      d.showModal()
    }}
  }
}
