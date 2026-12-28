import { createRoot } from "react-dom/client"
import { TabNotice, tabMessages } from "@/ui/shell/TabNotice"

const shadow = document.querySelector("main").attachShadow({mode: "open"})
const style = document.createElement("style")
style.textContent = document.querySelector("#production").textContent
const container = document.createElement("div")
shadow.append(style, container)
const id = location.hash.slice(1)
const text = id === "current" ? tabMessages.current("배송관리") : tabMessages[id]
createRoot(container).render(<TabNotice text={text}/>)
parent.postMessage({type:"preview-size", height:144}, "*")
