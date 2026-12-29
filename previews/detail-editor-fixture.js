// 플토 편집기(CKEditor) 대신 쓰는 간단한 편집 영역. 실제 연결과 같은 모양(lib/detail-body.ts)으로 다룬다.
import {imageTag,onlyImages} from "@/lib/detail-image"
import {moveBodyImage,removeBodyImage} from "@/lib/detail-body"

const WIDTH=860
/** root는 contenteditable 영역이나, 소스 보기를 흉내 내는 textarea다. */
export function createEditor(root,{locked=false,changed=()=>{},files=()=>{}}={}) {
  const html=root.tagName==="TEXTAREA",ids=new WeakMap(),listeners=new Set()
  let seq=0,caret=null,before=null,view
  const imgs=()=>html?[]:[...root.querySelectorAll("img")]
  const idOf=el=>{if(!ids.has(el))ids.set(el,"b"+ ++seq);return ids.get(el)}
  const read=()=>{view={mode:locked?"readonly":html?"source":"ready",undo:before!==null,images:imgs().map(el=>({id:idOf(el),url:el.src,width:el.naturalWidth,height:el.naturalHeight}))};listeners.forEach(l=>l())}
  const byId=id=>imgs().find(el=>idOf(el)===id)
  const reveal=el=>{
    root.scrollTo?.({top:root.scrollTop+el.getBoundingClientRect().top-root.getBoundingClientRect().top-16,behavior:"smooth"})
    el.animate?.([{outline:"4px solid #3b82f6",outlineOffset:"-4px"},{outline:"4px solid transparent",outlineOffset:"-4px"}],{duration:1400,easing:"ease-in"})
  }
  const change=run=>{const old=html?root.value:root.innerHTML;run();before=old;read();changed()}
  const insertHtml=code=>change(()=>{
    if(html){root.setRangeText(code,root.selectionStart,root.selectionEnd,"end");return}
    const range=caret&&root.contains(caret.startContainer)?caret:document.createRange()
    if(range!==caret){range.selectNodeContents(root);range.collapse(false)}
    range.deleteContents()
    const part=range.createContextualFragment(code),first=part.firstElementChild,last=part.lastElementChild
    range.insertNode(part)
    range.setStartAfter(last);range.collapse(true);caret=range
    setTimeout(()=>reveal(first),50)
  })
  const onSelect=()=>{
    const place=root.getRootNode(),s=place.getSelection?.()??getSelection()
    if(s?.rangeCount&&root.contains(s.getRangeAt(0).startContainer))caret=s.getRangeAt(0).cloneRange()
  }
  document.addEventListener("selectionchange",onSelect)
  root.addEventListener("input",()=>{before=null;read();changed()})
  root.addEventListener("load",read,true)
  for(const type of ["drop","paste"]) root.addEventListener(type,e=>{
    const data=e.dataTransfer??e.clipboardData,list=[...data.files]
    if(!onlyImages(list,data.getData("text/html"),data.getData("text/plain")))return
    e.preventDefault()
    files(list)
  })
  read()
  return {
    width:WIDTH,subscribe:l=>{listeners.add(l);return()=>listeners.delete(l)},view:()=>view,html:()=>html?root.value:root.innerHTML,insertHtml,
    insert:list=>insertHtml(list.map(i=>imageTag(i.url,Math.min(i.width,WIDTH))).join("")),
    replace:(id,i)=>change(()=>{const old=byId(id),at=document.createElement("div");at.innerHTML=imageTag(i.url,Math.min(i.width,WIDTH));const el=at.firstChild;ids.set(el,id);old.replaceWith(el);setTimeout(()=>reveal(el),50)}),
    move:(from,to)=>{const list=imgs();change(()=>moveBodyImage(list,from,to));setTimeout(()=>reveal(list[from]),50)},
    remove:id=>change(()=>removeBodyImage(byId(id))),
    show:id=>reveal(byId(id)),
    undo(){if(before===null)return;if(html)root.value=before;else root.innerHTML=before;before=null;caret=null;read();changed()},
    dispose(){document.removeEventListener("selectionchange",onSelect);listeners.clear()},
  }
}

/** 템플릿 창의 머리말·꼬리말 편집기 */
export function mountEditor(host,{label,html,changed,focused,files}) {
  const style=document.createElement("style"),root=document.createElement("div")
  style.textContent=".demo-body{box-sizing:border-box;height:100%;overflow:auto;padding:16px 20px;outline:none;font-size:14px;line-height:24px}.demo-body p{margin:0 0 12px}.demo-body img{max-width:100%}"
  root.className="demo-body"
  root.contentEditable="true"
  root.setAttribute("role","textbox")
  root.setAttribute("aria-label",label)
  root.innerHTML=html
  root.addEventListener("focus",focused)
  host.replaceChildren(style,root)
  const editor=createEditor(root,{changed,files})
  return {...editor,dispose(){editor.dispose();host.replaceChildren()}}
}
