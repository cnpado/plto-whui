import { LoaderCircle, TriangleAlert } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { confirmFocus } from "./confirm-focus"

export type ReceiptStatus = "waiting" | "unknown" | "checking" | "failed" | number

export function ShipmentReceipt({status,total,check}:{
  status:ReceiptStatus; total:number; check:()=>void
}) {
  const waiting = status==="waiting", checking = status==="checking"
  return <Alert variant={waiting || checking ? "default" : "warning"} className="p-4">
    {waiting || checking ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <TriangleAlert />}
    <AlertTitle>{waiting ? "플토 엑셀 작업 접수 응답을 기다리고 있습니다" :
      checking ? "주문에 반영된 송장을 조회하고 있습니다" :
      status==="failed" ? "주문을 조회하지 못했습니다" :
      typeof status==="number" ? "묶음 "+total+"건 중 "+status+"건에서 송장 일치 확인" :
      "송장 접수 여부를 확인하지 못했습니다"}</AlertTitle>
    <AlertDescription className="space-y-2">
      {waiting ? <p>창을 최소화해도 접수는 계속됩니다. 플토 확인 창이 있으면 내용을 확인하세요.</p> :
        <p>같은 송장을 다시 접수하지 마세요. 작업 관리 → 엑셀 작업에서 처리 결과를 확인하세요.</p>}
      {!waiting && <Button {...(!checking && confirmFocus)} size="sm" variant="outline" disabled={checking} onClick={check}>
        {checking ? "조회 중…" : "재접수 없이 송장 조회"}
      </Button>}
    </AlertDescription>
  </Alert>
}
