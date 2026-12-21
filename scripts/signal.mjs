import { sign } from "node:crypto"

export function signedSignal(version,key) {
  const signature=sign(null,Buffer.from("plto-release-v1\n"+version),key).toString("base64")
  return {version,signature}
}
export async function publishSignal(origin,event,send=fetch) {
  for (let i=0;i<3;i++) {
    try {
      const res=await send(origin+"/publish",{method:"POST",redirect:"error",signal:AbortSignal.timeout(8000),
        headers:{"Content-Type":"application/json"},body:JSON.stringify(event)})
      if (res.ok) return true
    } catch {}
    if (i<2) await new Promise(resolve=>setTimeout(resolve,1000*(i+1)))
  }
  return false
}
