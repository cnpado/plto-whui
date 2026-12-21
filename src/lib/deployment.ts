export type Device={id:string;name:string;running:string;disk:string|null;seen:number}
export function deploymentState(d:Device,target:string,now:number) {
  if(now-d.seen>120000) return ["오프라인","muted"] as const
  if(!d.disk) return ["파일 확인 중","muted"] as const
  if(d.disk!==d.running) return ["적용 대기","warning"] as const
  if(d.running.localeCompare(target,"en",{numeric:true})<0) return ["다운로드 대기","info"] as const
  if(d.running!==target) return ["서버보다 최신","info"] as const
  return ["최신","success"] as const
}
