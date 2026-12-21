// Only signed public release metadata crosses this relay.
const publicKey = "MCowBQYDK2VwAyEAu24MRwyJCY731VXJtC7TcCWoIDobQ7H/7My0DmSqmIQ="
const bytes = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0))
export async function authenticated(value, key=publicKey) {
  try {
    const {version, signature}=value
    if (typeof version!=="string" || !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version) ||
        typeof signature!=="string" || signature.length!==88) return false
    const verifier=await crypto.subtle.importKey("spki",bytes(key),"Ed25519",false,["verify"])
    return crypto.subtle.verify("Ed25519",verifier,bytes(signature),new TextEncoder().encode("plto-release-v1\n"+version))
  } catch {return false}
}
export default {
  async fetch(request,env) {
    let event
    const path=new URL(request.url).pathname
    if (path==="/publish" && request.method==="POST") {
      if (!(Number(request.headers.get("Content-Length"))>0 && Number(request.headers.get("Content-Length"))<=512)) return new Response(null,{status:413})
      event=await request.json().catch(()=>null)
      if (!await authenticated(event)) return new Response(null,{status:403})
    } else if (path!=="/updates" || request.method!=="GET" || request.headers.get("Upgrade")?.toLowerCase()!=="websocket") {
      return new Response(null,{status:404})
    }
    const room=env.ROOM.get(env.ROOM.idFromName("releases"))
    if (request.method==="GET") return room.fetch(request)
    // The request body was consumed above.
    return room.fetch("https://relay/publish",{method:"POST",body:JSON.stringify(event)})
  }
}
export class ReleaseRoom {
  constructor(ctx) { this.ctx=ctx }
  async fetch(request) {
    if (request.method==="POST") {
      const {version,signature}=await request.json()
      const previous=await this.ctx.storage.get("latest")
      if (previous && version.localeCompare(previous.version,"en",{numeric:true})<=0) return new Response(null,{status:204})
      const event={version,signature}
      await this.ctx.storage.put("latest",event)
      for(const socket of this.ctx.getWebSockets()) {
        try {socket.send(JSON.stringify(event))} catch {socket.close(1011)}
      }
      return new Response(null,{status:204})
    }
    const [client,server]=Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    const last=await this.ctx.storage.get("latest")
    if (last) server.send(JSON.stringify(last))
    return new Response(null,{status:101,webSocket:client})
  }
  webSocketMessage(socket,message) {
    if(message==="ping") socket.send("pong")
    else socket.close(1008)
  }
}
