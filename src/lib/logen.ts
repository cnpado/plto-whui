import { address, cleanProduct, type Bundle, type Label, type Round } from "./shipment"

const minute = 60_000
const closeTime = 5 * minute
const compact = (value: string) => value.normalize("NFC").replace(/\s/g,"")
const digits = (value: string) => value.replace(/[\s()-]/g,"")

// 파일을 복사하거나 이름을 바꿔도 내부 생성 시각은 그대로다. 한국 시각을 사용한다.
export function fileTime(name: string, created: number) {
  if (Number.isFinite(created)) return created
  const m = name.match(/(20\d{2})-?(\d{2})-?(\d{2})[ _]?(\d{2})(?:시)?(\d{2})(?:분)?(\d{2})/)
  if (!m) return NaN
  return Date.UTC(+m[1], +m[2]-1, +m[3], +m[4]-9, +m[5], +m[6])
}

function printedAt(created: number, time: string) {
  if (!Number.isFinite(created) || !/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time)) return NaN
  const day = new Date(created + 9*60*minute).toISOString().slice(0,10)
  return Date.parse(day + "T" + time + "+09:00")
}

function sameContact(g: Bundle, row: Label) {
  const name = row.name.trim()
  // 양쪽에 동일하게 남은 별표만 허용한다. 별표를 임의의 글자로 해석하지 않는다.
  if (!name || name !== g.name.trim() || (name.includes("*") && name.replace(/[\s*]/g,"").length < 2)) return false
  const tel = digits(row.phone), original = digits(g.phone)
  if (!/^0\d{8,11}$/.test(original)) return false
  if (tel !== original && !(/^0\d{5,7}\*{4}$/.test(tel) && tel.length === original.length &&
      original.startsWith(tel.slice(0,-4)))) return false
  return true
}

// 로젠이 지번을 도로명으로 바꾸면 괄호 안의 법정동이 원본 지번의 동과 대응한다.
// 원본도 도로명인 경우에는 같은 동이라는 이유로 다른 도로를 허용하지 않는다.
function sameParcel(original: string, printed: string) {
  const m = printed.trim().match(/^(.+?)\s+\S+(?:로|길)\s+\*+\s*\(([^\s()]+[동리가])\s+\*+\)\s*\**$/)
  if (!m) return false
  const parcel = original.trim().match(/^(.+?)\s+([^\s()]+[동리가])\s+(?:산\s*)?\d+(?:-\d+)?(?:번지)?(?=\s|,|$)/)
  return !!parcel && address(m[1]) === address(parcel[1]) && m[2] === parcel[2]
}

function sameAddress(g: Bundle, row: Label) {
  const street = address(row.address), full = address(g.address)
  if (street.includes("*")) {
    // 로젠은 도로명 뒤의 번지와 별도로 괄호 안 지번도 가린다.
    const visible = street.split("*")[0]
    if (visible.length < 6 || full.includes("*")) return false
    if (!full.startsWith(visible)) return sameParcel(g.address,row.address)
    const suffix = street.slice(visible.length).replace(/\*/g,"")
    if (suffix && !full.slice(visible.length).includes(suffix)) return false
  } else if (street !== full || street.length < 6 || !/\d/.test(street)) return false
  return true
}

function sameGoods(g: Bundle, row: Label) {
  return !!row.product.trim() && [g.product,...(g.products ?? [])].some(p=>compact(cleanProduct(row.product)) === compact(p)) &&
    (!row.shop || !g.shop || compact(row.shop) === compact(g.shop))
}

export type Assessment = {
  round: Round; ids: string[]; hits: number; delay: number; sameFile: boolean; added: number[]
}

// 상품명이 바뀐 행은 기존 주문에 각각 대표 후보가 확보된 뒤에만 추가한다.
// 로젠이 돌려준 두 행의 표시값까지 대조해 주소 일부만 겹치는 주문을 구분한다.
function attachExtraRows(groups:Bundle[], rows:Label[], ids:string[], candidates:Bundle[][]) {
  const added:number[]=[]
  if (rows.length <= groups.length || new Set(ids.filter(Boolean)).size !== groups.length) return added
  const anchors = new Map<string,Label>()
  ids.forEach((id,i)=>{if(id) anchors.set(id,rows[i])})
  rows.forEach((row,i)=>{
    if (ids[i] || row.problem || !row.product.trim() || candidates[i].length !== 1) return
    const g=candidates[i][0], main=anchors.get(g.id)
    if (!main || !main.product.trim() || sameGoods(g,row) || !g.shop?.trim() ||
        compact(g.shop)!==compact(row.shop ?? "") || row.shop!==main.shop ||
        digits(row.phone)!==digits(main.phone) || address(row.address)!==address(main.address)) return
    ids[i]=g.id
    added.push(i)
  })
  return added
}

// 차수 판별용 일치 건수와 실제 등록 가능한 일대일 연결을 구분한다.
export function assessRounds(order: {groups: Bundle[]; name: string; created: number}, rounds: Round[], exported: number) {
  const byName = new Map<string,Bundle[]>()
  for (const g of order.groups) {
    const name = g.name.trim()
    if (!byName.has(name)) byName.set(name,[])
    byName.get(name)!.push(g)
  }
  const list: Assessment[] = rounds.map(round => {
    const printed = printedAt(exported, round.time)
    const delay = printed - fileTime(order.name,order.created)
    const sameFile = !!round.file && round.file.split(/[\\/]/).pop() === order.name
    const contacts = round.rows.map(row => (byName.get(row.name.trim()) ?? []).filter(g=>sameContact(g,row)))
    const candidates = contacts.map((options,i) => options.filter(g=>sameAddress(g,round.rows[i])))
    const uses = new Map<string,number>()
    const strong = candidates.map((options,i) => {
      const row = round.rows[i]
      const goods = options.filter(g=>sameGoods(g,row))
      const masked = row.name.includes("*") || row.phone.includes("*") || row.address.includes("*")
      const pool = goods.length || masked ? goods : options
      for (const g of pool) uses.set(g.id,(uses.get(g.id) ?? 0)+1)
      return pool
    })
    const ids = strong.map((options,i)=>{
      const g = options[0]
      const split = round.rows.length > order.groups.length && candidates[i].length === 1
      return options.length === 1 && (uses.get(g.id) === 1 || split) && !g.locked && !round.rows[i].problem &&
        (!g.product || !round.rows[i].product || sameGoods(g,round.rows[i])) ? g.id : ""
    })
    const added = attachExtraRows(order.groups,round.rows,ids,candidates)
    // 원본 파일명과 행 수까지 맞으면 주소 변환으로 보류한 행도 차수 식별에는 쓸 수 있다.
    // 개별 송장 연결(ids)에는 여전히 주소 검증을 통과한 후보만 쓴다.
    const hits = candidates.filter((options,i)=>options.length ||
      (sameFile && round.rows.length === order.groups.length && contacts[i].some(g=>sameGoods(g,round.rows[i])))).length
    return { round, ids, added, hits, sameFile, delay: printed > exported + minute ? NaN : delay }
  })
  const count = order.groups.length
  const eligible = (a: Assessment) => a.delay >= 0 && a.hits > 0 &&
    a.hits >= Math.ceil(Math.max(count,a.round.rows.length)*0.75)
  const score = (a: Assessment) => Number(a.sameFile)*2 + a.hits / Math.max(count,a.round.rows.length)
    + new Set(a.ids.filter(Boolean)).size / count
  list.sort((a,b)=>Number(eligible(b))-Number(eligible(a)) || score(b)-score(a) || a.delay-b.delay)
  const [best] = list
  const ambiguous = list.slice(1).some(next => eligible(next) && (
    Math.abs(next.delay-best.delay) <= closeTime ||
    (best.sameFile === next.sameFile && score(best)-score(next)<0.25)
  ))
  const chosen = best && eligible(best) && !ambiguous ? best : undefined
  return {list,chosen}
}
