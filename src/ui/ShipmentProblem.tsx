import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import type { Choice, ShipmentIssue } from "@/lib/shipment-issue"

export function ShipmentProblem({ issue, busy, choose, cancel }: {
  issue: ShipmentIssue; busy: boolean; choose: (choice: Choice) => void; cancel: () => void
}) {
  return <Alert variant="warning" className="text-left">
    <AlertTitle>{issue.title}</AlertTitle>
    <AlertDescription className="space-y-3">
      <p>{issue.message}</p>
      {!!issue.items.length && <ul className="face-card max-h-40 divide-y divide-table-line overflow-auto rounded-lg bg-card">
        {issue.items.map((item, i) => <li key={i} className="break-words px-3 py-2 tabular-nums">{item}</li>)}
      </ul>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="ghost" disabled={busy} onClick={cancel}>취소</Button>
        {issue.choices.map((choice, i) => <Button key={choice.label} size="sm" variant={i ? "outline" : "default"} disabled={busy}
          onClick={e => { if (e.nativeEvent.isTrusted) choose(choice) }}>{choice.label}</Button>)}
      </div>
    </AlertDescription>
  </Alert>
}
