type Account={accountID:string,network?:string,bridge?:{type?:string},status?:string,user?:{phoneNumber?:string,fullName?:string}}
type Chat={id:string,accountID:string,type:string,merge?:unknown,isReadOnly?:boolean,
  participants:{hasMore:boolean,items:{isSelf?:boolean,phoneNumber?:string,cannotMessage?:boolean}[]}}

export function mobile(value="") {
  const n=value.replace(/[ ()-]/g,"").replace(/^010/,"+8210")
  return /^\+8210\d{8}$/.test(n)?n:""
}

export function beeper(token:string,transport=fetch) {
  async function api<T>(path:string,data?:unknown):Promise<T> {
    const res=await transport("http://127.0.0.1:23373/v1/"+path,{
      method:data?"POST":"GET",redirect:"error",credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(12000),
      headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
      body:data?JSON.stringify(data):undefined
    })
    if(!res.ok) throw Error([401,403].includes(res.status)?"Beeper 토큰과 권한을 확인하세요.":"Beeper 요청 실패 ("+res.status+"). 연결 상태와 번호를 확인하세요.")
    return await res.json() as T
  }
  async function accounts() {
    return (await api<Account[]>("accounts")).filter(a=>a.accountID && (!a.status || a.status==="connected") &&
      (a.bridge?.type==="gmessages" || /^Google Messages$/i.test(a.network??"")))
  }
  async function send(accountID:string,phone:string,text:string) {
    const phoneNumber=mobile(phone)
    if(!phoneNumber || !text.trim() || !(await accounts()).some(a=>a.accountID===accountID))
      throw Error("Google Messages 연결과 수신 번호, 내용을 확인하세요.")
    const chat=await api<Chat>("chats/start",{accountID,user:{phoneNumber},allowInvite:false})
    const peers=chat.participants?.items?.filter(p=>!p.isSelf)
    if(!chat.id || chat.accountID!==accountID || chat.type!=="single" || chat.merge || chat.isReadOnly ||
      chat.participants?.hasMore || peers?.length!==1 || peers[0].cannotMessage || mobile(peers[0].phoneNumber)!==phoneNumber)
      throw Error("Beeper에서 상대 번호가 일치하는 1:1 대화를 확인할 수 없어 보내지 않았습니다.")
    try {
      const result=await api<{pendingMessageID:string,chatID:string}>("chats/"+encodeURIComponent(chat.id)+"/messages",{text})
      if(!result.pendingMessageID || result.chatID!==chat.id) throw Error()
    } catch {throw Error("접수 여부가 불확실합니다. 다시 보내기 전에 Beeper에서 확인하세요.")}
  }
  return {accounts,send}
}
