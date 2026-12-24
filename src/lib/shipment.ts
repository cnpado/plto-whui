export type Row = Record<string, string>
export type Carrier = "CJ대한통운" | "로젠택배"
export type Recipient = { name: string; phone: string; address: string; product: string; shop?: string }
export type Bundle = Recipient & { id: string; locked: boolean; products?: string[]; addOn?: string; cjItem?: { product:string; count:number } }
export type Label = Recipient & { tracking: string; problem: string; sequence?: string; itemCount?:number }
export type Round = { number: string; file: string; time: string; rows: Label[] }

export function validTracking(value: string, carrier: Carrier) {
  return (carrier === "로젠택배" ? /^\d{11,12}$/ : /^\d{12}$/).test(value)
}

export const cleanProduct = (s: string) => s.replace(/^\[판매자스타배송\][ \t]*/, "")
const phone = (s: string) => s.replace(/[\s()-]/g, "")
const text = (s: string) => s.normalize("NFC").trim()
const regions: Record<string, string> = {
  서울특별시: "서울", 부산광역시: "부산", 대구광역시: "대구", 인천광역시: "인천",
  대전광역시: "대전", 광주광역시: "광주", 울산광역시: "울산", 세종특별자치시: "세종",
  경기도: "경기", 강원특별자치도: "강원", 제주특별자치도: "제주",
  충청남도: "충남", 충청북도: "충북", 경상남도: "경남", 경상북도: "경북",
  전북특별자치도: "전북", 전라남도: "전남",
}
export function address(s: string) {
  return text(s).replace(/·/g, " ").replace(/^\S+(?=\s)/, a => regions[a] ?? a)
    .replace(/(\d)[\s(),]+(?=\d)/g, "$1|").replace(/[\s(),]/g, "")
}

function quantity(value?:string) {
  const n = Number(value)
  return /^[1-9]\d*$/.test(value?.trim() ?? "") && Number.isSafeInteger(n) ? n : undefined
}

export function bundles(rows: Row[], carrier: Carrier = "CJ대한통운") {
  const groups = new Map<string, Bundle>()
  for (const r of rows) {
    const id = r.묶음번호?.trim()
    if (!/^\d{16}$/.test(id) || r.택배사?.trim() !== carrier)
      throw Error(carrier + " 양식의 택배사와 16자리 묶음번호를 확인하세요.")
    const item: Bundle = { id, name: r.수령자명, address: r.주소, phone: r.수령자휴대폰번호,
      shop: r.쇼핑몰, product: cleanProduct(carrier === "로젠택배" ? r.온라인상품명 : r["상품명+옵션"]), locked: !!r.운송장번호.trim() }
    if (carrier === "로젠택배" && r.추가구매옵션?.trim()) item.addOn = r.추가구매옵션.trim()
    const count = quantity(r.주문수량)
    if (carrier === "CJ대한통운" && count && !r.추가구매옵션?.trim() && text(item.product))
      item.cjItem = { product:text(item.product), count }
    const group = groups.get(id)
    if (!group) groups.set(id, item)
    else {
      if (group.name !== item.name || group.phone !== item.phone || group.address !== item.address)
        throw Error("같은 묶음번호에 다른 배송지가 있습니다. 원본 주문을 확인하세요.")
      group.locked ||= item.locked
      if (group.cjItem && item.cjItem && group.cjItem.product === item.cjItem.product)
        group.cjItem.count += item.cjItem.count
      else delete group.cjItem
      if (carrier === "로젠택배") {
        group.products ??= [group.product]
        group.products.push(item.product)
      }
      group.product += " / " + item.product
    }
  }
  return [...groups.values()]
}

export function labels(rows: Row[], groups:Bundle[] = []): Label[] {
  const unique = new Map<string, Row>()
  const repeated = new Set<string>()
  const duplicate = "중복 운송장번호가 있습니다. CJ에서 한 송장당 한 행으로 다시 내려받으세요."
  for (const r of rows) {
    const tracking = r.운송장번호.replace(/[\s-]/g, "")
    const prior = unique.get(tracking)
    if (!prior) unique.set(tracking,r)
    else {
      if (Object.keys(prior).length !== Object.keys(r).length || Object.keys(prior).some(k=>prior[k]!==r[k]))
        throw Error(duplicate)
      repeated.add(tracking)
    }
  }
  const results = Array.from(unique, ([tracking,r]) => ({
    name: r.받는분, phone: r.받는분전화번호, address: r.받는분주소, product: r.상품명,
    tracking, itemCount: !r.수량?.trim() || quantity(r.수량) === 1 ? quantity(r.내품수량) : undefined,
    problem: r.상태.trim() !== "출력확정" ? "출력 미확정" : !validTracking(tracking, "CJ대한통운") ? "번호 오류" : "",
  }))
  // 모든 열이 같은 복사 행도 합포장 수량을 검증한 경우에만 한 장으로 센다.
  if (repeated.size) {
    const packs = cjPacks(groups,results)
    for (const tracking of repeated) if (!packs.has(tracking)) throw Error(duplicate)
  }
  return results
}

function key(r: Recipient) {
  const p = phone(r.phone), a = address(r.address), n = text(r.name)
  return /^0\d{8,11}$/.test(p) && n && !n.includes("*") && !a.includes("*") && a.length >= 6 && /\d/.test(a)
    ? JSON.stringify([n, p, a]) : ""
}

export function logenRounds(rows: Row[]): Round[] {
  const rounds = new Map<string, Round>()
  const counts = new Map<string, number>()
  for (const r of rows) {
    if (r["No."].trim() === "합계" && !r.운송장번호 && !r.차수) continue
    const number = r.차수.trim(), file = r.파일명.trim(), sequence = r.순번.trim()
    if (!/^\d+$/.test(number) || !/^\d+$/.test(sequence)) throw Error("로젠 차수와 순번을 확인하세요.")
    const key = JSON.stringify([number, file])
    const round: Round = rounds.get(key) ?? { number, file, time:r.출력시간.trim(), rows:[] }
    rounds.set(key, round)
    const tracking = r.운송장번호.replace(/[\s-]/g, "")
    counts.set(tracking, (counts.get(tracking) ?? 0) + 1)
    round.rows.push({
      tracking, sequence, name:r.수하인이름, phone:r.수하인휴대폰.trim() || r.수하인전화,
      address:[r.수하인주소,r.수하인상세주소].filter(Boolean).join(" "),
      product:r.물품명, shop:r.주문번호,
      problem: !validTracking(tracking, "로젠택배") ? "번호 오류" : !r.출력시간.trim() ? "출력시간 없음" : "",
    })
  }
  if (!rounds.size) throw Error("로젠 출력완료 내역이 없습니다.")
  for (const round of rounds.values()) {
    for (const row of round.rows) {
      if (!row.problem && counts.get(row.tracking)! > 1) row.problem = "중복 운송장번호"
    }
  }
  return [...rounds.values()].sort((a,b)=>Number(b.number)-Number(a.number))
}

// 직접 연결할 때 표시할 후보 순서다. 이 점수만으로 송장을 확정하지 않는다.
export function candidateScore(g: Bundle, row: Label) {
  const prefix = (value: string, other: string, min: number) => {
    const part = value.split("*")[0]
    return part.length >= min && other.startsWith(part)
  }
  return Number(prefix(phone(row.phone),phone(g.phone),6)) * 4 +
    Number(prefix(address(row.address),address(g.address),4)) * 3 +
    Number(prefix(text(row.name),text(g.name),1)) +
    Number(!!row.shop && row.shop === g.shop) +
    Number(!!row.product && cleanProduct(row.product).trim() === g.product.trim()) * 2
}

// 같은 배송지의 일부 주문만 골라 수량을 맞추지 않는다. 송장 한 장과 전체 묶음을 대조한다.
function recipientIndex(groups: Bundle[], results: Label[]) {
  const byKey = new Map<string, Bundle[]>()
  for (const g of groups) {
    const k = key(g)
    if (!k) continue
    if (!byKey.has(k)) byKey.set(k, [])
    byKey.get(k)!.push(g)
  }
  const seen = new Set<string>()
  for (const r of results) {
    const k = key(r)
    if (seen.has(k)) byKey.delete(k)
    seen.add(k)
  }
  return byKey
}

function packsByTracking(index:Map<string,Bundle[]>, results:Label[]) {
  const packs = new Map<string,Bundle[]>()
  for (const r of results) {
    if (!r.itemCount || r.problem || !validTracking(r.tracking,"CJ대한통운")) continue
    const candidates = index.get(key(r))
    if (!candidates || candidates.length < 2) continue
    const product = text(cleanProduct(r.product))
    if (candidates.some(g=>g.locked || g.cjItem?.product !== product)) continue
    if (candidates.reduce((sum,g)=>sum+g.cjItem!.count,0) === r.itemCount)
      packs.set(r.tracking,candidates)
  }
  return packs
}

export function cjPacks(groups:Bundle[], results:Label[]) {
  return packsByTracking(recipientIndex(groups,results),results)
}

export function match(groups: Bundle[], results: Label[]) {
  const byKey = recipientIndex(groups,results)
  const packs = packsByTracking(byKey,results)
  return results.map(r => {
    const candidates = byKey.get(key(r))
    if (!candidates || r.problem || candidates[0].locked) return ""
    // 검토 화면은 송장당 한 행을 유지하고 접수할 때만 각 묶음으로 펼친다.
    return candidates.length === 1 || packs.has(r.tracking) ? candidates[0].id : ""
  })
}

export function reviewOrders(groups:Bundle[],rows:Label[],ids:string[]) {
  const packs = rows.some(r=>r.itemCount) ? cjPacks(groups,rows) : new Map<string,Bundle[]>()
  const reserved = new Set<string>()
  const selected = new Set(ids.filter(Boolean))
  for (const pack of packs.values()) {
    const linked = selected.has(pack[0].id)
    for (const g of pack) {
      reserved.add(g.id)
      if (linked) selected.add(g.id)
    }
  }
  const available = groups.filter(g=>!g.locked)
  const pending = available.filter(g=>!selected.has(g.id))
  return {packs, pending, available, locked:groups.length-available.length, selectedCount:selected.size,
    candidates:pending.filter(g=>!reserved.has(g.id)), byId:new Map(groups.map(g=>[g.id,g]))}
}
