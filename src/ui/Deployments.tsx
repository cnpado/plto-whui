import { timeText } from "@/lib/date"
import {StatusBadge} from "./StatusBadge"
import {DataTable, type TableRecord} from "./DataTable"
import {deploymentState,type Device} from "@/lib/deployment"
import { Alert, AlertDescription } from "@/components/ui/alert"

export type Deployment={
  beeper?:{configured?:boolean;api:string;messages:string;seen?:number;running?:string;latest?:string;update:boolean|null;alert?:string}
  now:number
  signal?:{status:string;target:string;received?:number}
  devices:Device[]
}
export function Deployments({data,version,available}:{data?:Deployment;version:string;available?:string|null}) {
  const b=data?.beeper
  const signal=data?.signal
  const target=available || signal?.target || version
  const rows:TableRecord[]=[{
    key:"server",
    cells:[
      {kind:"text",text:"사내 서버"},
      {kind:"text",text:version},
      {kind:"text",text:available ?? "–"},
      {kind:"status",tone:target===version?"success":"info",text:target===version?"최신":"업데이트 대기"},
      {kind:"text",text:"연결됨"},
    ],
  }]
  if (data) for (const device of data.devices) {
    const [label,tone]=deploymentState(device,target,data.now)
    const date=new Date(device.seen)
    rows.push({key:"device:"+device.id,cells:[
      {kind:"node",node:<>
        <div className="truncate" title={device.name}>{device.name}</div>
        <span className="text-caption text-muted-foreground" title={device.id}>{device.id}</span>
      </>},
      {kind:"text",text:device.running},
      {kind:"text",text:device.disk ?? "–"},
      {kind:"status",tone,text:label},
      {kind:"node",node:<span className="tabular-nums" title={date.toLocaleString("ko-KR")}>
        {timeText(+date)}
      </span>},
    ]})
  }
  return <section className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <strong className="font-semibold">배포 버전 {target}</strong>
      <StatusBadge tone={signal?.status==="연결됨"?"success":"muted"}>배포 신호 · {signal?.status ?? "주기 확인"}</StatusBadge>
    </div>
    {b && <section className="space-y-2 rounded-lg border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="font-semibold">Beeper Desktop {b.running}</strong>
        <StatusBadge tone={b.update===null?"muted":b.update?"info":"success"}>{b.update===null?"버전 확인 불가":b.update?"업데이트 가능 · "+b.latest:"최신"}</StatusBadge>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={b.api==="연결됨"?"success":"muted"}>API · {b.api}</StatusBadge>
        <StatusBadge tone={b.messages==="연결됨"?"success":"muted"}>Google Messages · {b.messages}</StatusBadge>
        <span className="text-label text-muted-foreground">마지막 API 응답 {b.seen?timeText(+new Date(b.seen)):"–"}</span>
      </div>
      {b.alert && <Alert variant="destructive"><AlertDescription>{b.alert}</AlertDescription></Alert>}
      {b.update && <p className="text-label">서버 PC에서 Beeper를 업데이트하세요. 재실행 후 연결 상태를 자동 확인합니다.</p>}
    </section>}
    <DataTable label="배포 현황" rows={rows} empty="표시할 기기가 없습니다." columns={[
      {key:"device",title:"대상",width:124},
      {key:"running",title:"실행 중",width:84},
      {key:"disk",title:"다운로드",width:84},
      {key:"status",title:"상태",width:120},
      {key:"seen",title:"마지막 연결",width:132},
    ]}/>
    <p className="text-label text-muted-foreground">{!data?"서버 업데이트 후 직원별 상태를 확인할 수 있습니다.":
      !data.devices.length?"업데이트 후 플토에 연결한 브라우저부터 표시됩니다.":
      "이름 아래 코드는 브라우저 프로필 구분용입니다. 2분간 응답이 없으면 오프라인으로 표시합니다."}</p>
  </section>
}
