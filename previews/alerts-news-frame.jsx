import {useState} from "react"
import {Button} from "@/components/ui/button"
import {renderPreview,scenario} from "./preview-root"
import {Alerts} from "./alerts-panel"
import {MarkStyle} from "./status-marks"

/** 새 소식이 온 상태로 다시 시작해 점이 생기고 사라지는 순서를 되풀이해 본다. */
function News(){
  const [round,next]=useState(0)
  return <MarkStyle.Provider value="both">
    <Alerts key={round} state={round?"news-closed":scenario}/>
    <Button variant="outline" size="sm" className="fixed bottom-2 left-3" onClick={()=>next(n=>n+1)}>새 소식 받기</Button>
  </MarkStyle.Provider>
}
renderPreview(<News/>,760)
