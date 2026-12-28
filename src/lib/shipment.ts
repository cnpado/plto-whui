import { carriers, type Carrier } from "./carriers"
import { noSkip, ShipmentIssue, type IssueItem } from "./shipment-issue"

export type { Carrier }
export type Row = Record<string, string>
export type Recipient = { name: string; phone: string; address: string; product: string; shop?: string }
export type Bundle = Recipient & { id: string; locked: boolean; excluded?: boolean; products?: string[]; addOn?: string; cjItem?: { product:string; count:number; equivalent?:number } }
export type Label = Recipient & { tracking: string; problem: string; sequence?: string; itemCount?:number; equivalent?:number; approved?:string[] }
export type Round = { number: string; file: string; time: string; rows: Label[] }

export function validTracking(value: string, carrier: Carrier) {
  return carriers[carrier].tracking.test(value)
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

// 파일 안에서 식별 열 외의 모든 셀이 같은 행만 같은 번호를 준다.
function equivalence(ignore:RegExp) {
  const seen = new Map<string,number>()
  return (row:Row) => {
    const value = JSON.stringify(Object.entries(row).filter(([name])=>!ignore.test(name)))
    if (!seen.has(value)) seen.set(value,seen.size)
    return seen.get(value)!
  }
}

// 뺀 묶음은 지우지 않고 잠가 둔다. 지우면 같은 수령인의 남은 묶음이 유일한 후보가 돼 잘못 연결될 수 있다.
export function bundles(rows: Row[], carrier: Carrier = "CJ대한통운", skip = noSkip) {
  const groups = new Map<string, Bundle>()
  const equivalent = equivalence(/^묶음번호$/)
  const invalid: { item: IssueItem; token: string }[] = []
  const conflicts = new Set<string>()
  const excluded = new Set<string>()
  rows.forEach((r, i) => {
    let id = r.묶음번호?.trim() ?? ""
    const numbered = /^\d{16}$/.test(id)
    const wrong = !numbered || r.택배사?.trim() !== carrier
    if (wrong) {
      const token = numbered ? "bundle:" + id : "row:" + i
      if (!skip.has(token)) {
        invalid.push({ token, item: { name: i + 2 + "행 · " + r.수령자명, details: ["묶음번호 " + (id || "없음"), "택배사 " + (r.택배사?.trim() || "없음")] } })
        return
      }
      // 뺀 행의 수령인도 후보에 남겨야 같은 사람의 다른 주문이 유일해 보이지 않는다.
      if (!numbered) id = "row:" + i
      excluded.add(id)
    }
    const item: Bundle = { id, name: r.수령자명, address: r.주소, phone: r.수령자휴대폰번호,
      shop: r.쇼핑몰, product: cleanProduct(r[carriers[carrier].orderProduct] ?? ""), locked: !!r.운송장번호.trim() }
    if (carrier === "로젠택배" && r.추가구매옵션?.trim()) item.addOn = r.추가구매옵션.trim()
    const count = quantity(r.주문수량)
    if (carrier === "CJ대한통운" && count && !r.추가구매옵션?.trim() && text(item.product))
      item.cjItem = { product:text(item.product), count, equivalent:equivalent(r) }
    const group = groups.get(id)
    if (!group) groups.set(id, item)
    else {
      if (group.name !== item.name || group.phone !== item.phone || group.address !== item.address) conflicts.add(id)
      group.locked ||= item.locked
      if (group.cjItem && item.cjItem && group.cjItem.product === item.cjItem.product) {
        group.cjItem.count += item.cjItem.count
        delete group.cjItem.equivalent
      } else delete group.cjItem
      if (carrier === "로젠택배") {
        group.products ??= [group.product]
        group.products.push(item.product)
      }
      group.product += " / " + item.product
    }
  })
  if (invalid.length) {
    if (invalid.length === rows.length) throw Error(carrier + " 양식의 택배사와 16자리 묶음번호를 확인하세요.")
    throw new ShipmentIssue("택배사나 묶음번호가 다른 행이 있습니다", carrier + " 양식에 맞지 않는 행입니다. 빼고 계속하면 그 행이 속한 묶음은 접수하지 않습니다.",
      invalid.map(v => v.item), [{ label: invalid.length + "행 빼고 계속", skip: invalid.map(v => v.token) }])
  }
  const undecided = [...conflicts].filter(id => !skip.has("bundle:" + id))
  if (undecided.length) throw new ShipmentIssue("같은 묶음번호에 다른 배송지가 있습니다",
    "송장 한 장으로 보낼 수 있는지 원본 주문을 확인하세요. 빼고 계속하면 아래 묶음은 접수하지 않습니다.",
    undecided.map(id => ({ name: "묶음 " + id, details: [...new Set(rows.filter(r => r.묶음번호?.trim() === id).map(r => [r.수령자명, r.수령자휴대폰번호, r.주소].join(" · ")))] })),
    [{ label: undecided.length + "개 묶음 빼고 계속", skip: undecided.map(id => "bundle:" + id) }])
  for (const [id, group] of groups) if (conflicts.has(id) || excluded.has(id)) {
    group.locked = true
    group.excluded = true
    delete group.cjItem
  }
  return [...groups.values()]
}

function duplicates(numbers: string[]) {
  return new ShipmentIssue("중복 운송장번호가 있습니다", "한 송장번호가 여러 행에 있어 어느 주문인지 정할 수 없습니다. CJ에서 한 송장당 한 행으로 다시 내려받거나, 아래 번호를 빼고 계속하세요.",
    numbers.map(n => ({ name: "송장 " + n, details: [] })), [{ label: "송장 " + numbers.length + "건 빼고 계속", skip: numbers.map(n => "tracking:" + n) }])
}

export function labels(rows: Row[], groups:Bundle[] = [], skip = noSkip): Label[] {
  const unique = new Map<string, Row>()
  const repeated = new Set<string>()
  const conflicts = new Set<string>()
  for (const r of rows) {
    const tracking = r.운송장번호.replace(/[\s-]/g, "")
    const prior = unique.get(tracking)
    if (!prior) unique.set(tracking,r)
    else {
      if (Object.keys(prior).length !== Object.keys(r).length || Object.keys(prior).some(k=>prior[k]!==r[k]))
        conflicts.add(tracking)
      repeated.add(tracking)
    }
  }
  const undecided = [...conflicts].filter(n => !skip.has("tracking:" + n))
  if (undecided.length) throw duplicates(undecided)
  const equivalent = equivalence(/^(?:No\.?|접수(?:_x000D_)?\s*순서|운송장번호)$/)
  const results = Array.from(unique, ([tracking,r]) => ({
    name: r.받는분, phone: r.받는분전화번호, address: r.받는분주소, product: r.상품명,
    tracking, equivalent:equivalent(r), itemCount: !r.수량?.trim() || quantity(r.수량) === 1 ? quantity(r.내품수량) : undefined,
    problem: skip.has("tracking:" + tracking) ? "제외한 송장" : r.상태.trim() !== "출력확정" ? "출력 미확정" : !validTracking(tracking, "CJ대한통운") ? "번호 오류" : "",
  }))
  // 모든 열이 같은 복사 행도 합포장 수량을 검증한 경우에만 한 장으로 센다.
  if (repeated.size) {
    const packs = cjPacks(groups,results)
    const unclear = [...repeated].filter(n => !packs.has(n) && !skip.has("tracking:" + n))
    if (unclear.length) throw duplicates(unclear)
  }
  return results
}

function key(r: Recipient) {
  const p = phone(r.phone), a = address(r.address), n = text(r.name)
  return /^0\d{8,11}$/.test(p) && n && !n.includes("*") && !a.includes("*") && a.length >= 6 && /\d/.test(a)
    ? JSON.stringify([n, p, a]) : ""
}

export function logenRounds(rows: Row[], skip = noSkip): Round[] {
  const rounds = new Map<string, Round>()
  const counts = new Map<string, number>()
  const invalid: { item: IssueItem; token: string }[] = []
  for (const [i, r] of rows.entries()) {
    if (r["No."].trim() === "합계" && !r.운송장번호 && !r.차수) continue
    const number = r.차수.trim(), file = r.파일명.trim(), sequence = r.순번.trim()
    if (!/^\d+$/.test(number) || !/^\d+$/.test(sequence)) {
      const token = "row:" + i
      if (!skip.has(token)) invalid.push({ token, item: { name: (r.운송장번호 || "번호 없음") + " · " + r.수하인이름, details: ["차수 " + (number || "없음") + " · 순번 " + (sequence || "없음")] } })
      continue
    }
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
  if (invalid.length && rounds.size) throw new ShipmentIssue("차수나 순번이 없는 행이 있습니다", "빼고 계속하면 아래 송장은 접수하지 않습니다.",
    invalid.map(v => v.item), [{ label: invalid.length + "행 빼고 계속", skip: invalid.map(v => v.token) }])
  if (invalid.length) throw Error("로젠 차수와 순번을 확인하세요.")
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

// 사람이 비교할 때 보여 줄 차이. 가려진 값은 보이는 앞부분만 견준다.
export function differences(g: Bundle, row: Label) {
  const same = (a: string, b: string) => {
    const [x] = a.split("*"), [y] = b.split("*")
    return a.includes("*") || b.includes("*") ? x.startsWith(y) || y.startsWith(x) : a === b
  }
  const goods = (value: string) => text(cleanProduct(value)).replace(/\s/g, "")
  const result: string[] = []
  if (!same(text(row.name), text(g.name))) result.push("수령자")
  if (!same(phone(row.phone), phone(g.phone))) result.push("전화번호")
  if (!same(address(row.address), address(g.address))) result.push("주소")
  if (![g.product, ...(g.products ?? [])].some(p => goods(p) === goods(row.product))) result.push("상품")
  if (row.itemCount && g.cjItem && row.itemCount !== g.cjItem.count) result.push("수량")
  return result
}

// 수령인으로 연결된 송장이라도 내용물이 다르면 사람이 확인한다.
export function goodsDifferences(g: Bundle, row: Label) {
  return differences(g, row).filter(v => v === "상품" || v === "수량")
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
  const candidates = recipientIndex(groups,[])
  const positions = new Map<string,number[]>()
  results.forEach((r,i)=>{
    const k = key(r)
    if (!positions.has(k)) positions.set(k,[])
    positions.get(k)!.push(i)
  })
  const ids = results.map(()=>"")
  for (const [k,indices] of positions) {
    const orders = candidates.get(k)
    if (!orders || orders.length !== indices.length || orders.some(g=>g.locked) || indices.some(i=>results[i].problem)) continue
    if (orders.length > 1) {
      // 같은 배송지에 각각 출력한 송장은 양쪽 모두 식별 열 외에 구별할 차이가 없을 때만 순서대로 연결한다.
      const item = orders[0].cjItem, row = results[indices[0]]
      if (item?.equivalent === undefined || row.equivalent === undefined ||
        orders.some(g=>g.cjItem?.equivalent !== item.equivalent) ||
        indices.some(i=>results[i].equivalent !== row.equivalent || results[i].itemCount !== item.count ||
          text(cleanProduct(results[i].product)) !== item.product)) continue
    }
    indices.forEach((i,j)=>{ids[i]=orders[j].id})
  }
  return ids
}

export function approvedBundles(pack:Bundle[], row:Label, id:string) {
  const approved = row.approved
  if (!approved?.length || approved[0] !== id || new Set(approved).size !== approved.length ||
      approved.some(value=>!pack.some(g=>g.id===value))) return []
  return approved
}

// 추가 출력 단계는 이번에 남긴 묶음과 새 송장만 다룬다. 앞선 접수 파일을 다시 넣어도 재사용하지 않는다.
export function newCjLabels(groups:Bundle[], rows:Label[], used:ReadonlySet<string>) {
  const fresh = rows.filter(r=>!used.has(r.tracking) && r.problem!=="제외한 송장")
  if (!fresh.length) throw Error("이미 접수한 송장입니다. 새로 출력한 CJ 상세내역을 선택하세요.")
  const ids = match(groups,fresh)
  const byId = new Map(groups.map(g=>[g.id,g]))
  const packs = cjPacks(groups,fresh)
  const covered = new Set<string>()
  fresh.forEach((row,i)=>{
    const pack = packs.get(row.tracking)
    if (pack) { pack.forEach(g=>covered.add(g.id)); return }
    const group = byId.get(ids[i])
    if (!group?.cjItem || group.cjItem.product!==text(cleanProduct(row.product)) || group.cjItem.count!==row.itemCount)
      throw Error("추가 출력 대상과 수령인·상품·수량이 일치하는 CJ 상세내역을 선택하세요.")
    covered.add(group.id)
  })
  if (covered.size!==groups.length) throw Error("추가 출력 대상 전체가 포함된 CJ 상세내역을 선택하세요.")
  return fresh
}

export function reviewOrders(groups:Bundle[],rows:Label[],ids:string[]) {
  const packs = rows.some(r=>r.itemCount) ? cjPacks(groups,rows) : new Map<string,Bundle[]>()
  const reserved = new Set<string>()
  const selected = new Set(ids.filter(Boolean))
  const reprint:Bundle[] = []
  let undecided = 0
  rows.forEach((row,i)=>{
    const pack = packs.get(row.tracking)
    if (!pack) return
    const approved = approvedBundles(pack,row,ids[i])
    if (!approved.length) undecided++
    for (const g of pack) {
      reserved.add(g.id)
      if (approved.includes(g.id)) selected.add(g.id)
      else if (approved.length) reprint.push(g)
    }
  })
  const available = groups.filter(g=>!g.locked)
  const excluded = groups.filter(g=>g.excluded).length
  const pending = available.filter(g=>!selected.has(g.id))
  return {packs, pending, reprint, undecided, available, excluded, locked:groups.length-available.length-excluded, selectedCount:selected.size,
    candidates:pending.filter(g=>!reserved.has(g.id)), byId:new Map(groups.map(g=>[g.id,g]))}
}
