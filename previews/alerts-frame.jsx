import {renderPreview,scenario} from "./preview-root"
import {NoticeProvider} from "@/components/ui/notice"
import {Alerts} from "./alerts-panel"

renderPreview(<NoticeProvider><Alerts state={scenario}/></NoticeProvider>,scenario.startsWith("button")?128:/-(notice|callout)$/.test(scenario)?320:712)
