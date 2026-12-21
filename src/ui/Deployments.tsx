import {StatusBadge} from "./StatusBadge"
import {deploymentState,type Device} from "@/lib/deployment"

export type Deployment={
  now:number
  signal?:{status:string;target:string;received?:number}
  devices:Device[]
}
export function Deployments({data,version,available}:{data?:Deployment;version:string;available?:string|null}) {
  const signal=data?.signal
  const target=available || signal?.target || version
  return <section className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <strong>배포 버전 {target}</strong>
      <StatusBadge tone={signal?.status==="연결됨"?"success":"muted"}>배포 신호 · {signal?.status ?? "주기 확인"}</StatusBadge>
    </div>
    <table className="w-full text-left text-table">
      <thead className="border-b text-muted-foreground"><tr>
        {["대상","실행 중","다운로드","상태","마지막 연결"].map(label=><th key={label} className="p-2 font-medium">{label}</th>)}
      </tr></thead>
      <tbody className="[&_td]:p-2">
        <tr><td>사내 서버</td><td>{version}</td><td>{available ?? "–"}</td>
          <td><StatusBadge tone={target===version?"success":"info"}>{target===version?"최신":"업데이트 대기"}</StatusBadge></td><td>연결됨</td></tr>
        {data?.devices.map(device=>{
          const [label,tone]=deploymentState(device,target,data.now)
          const date=new Date(device.seen)
          return <tr key={device.id} className="even:bg-muted">
            <td><div className="max-w-28 truncate" title={device.name}>{device.name}</div>
              <span className="text-caption text-muted-foreground">{device.id}</span></td>
            <td>{device.running}</td><td>{device.disk ?? "–"}</td>
            <td><StatusBadge tone={tone}>{label}</StatusBadge></td>
            <td title={date.toLocaleString("ko-KR")}>{date.toLocaleString("ko-KR",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false})}</td>
          </tr>
        })}
      </tbody>
    </table>
    <p className="text-label text-muted-foreground">{!data?"서버 업데이트 후 직원별 상태를 확인할 수 있습니다.":
      !data.devices.length?"업데이트 후 플레이오토에 연결한 브라우저부터 표시됩니다.":
      "이름 아래 코드는 브라우저 프로필 구분용입니다. 2분간 응답이 없으면 오프라인으로 표시합니다."}</p>
  </section>
}
