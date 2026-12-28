import { strFromU8, strToU8, unzipSync, zipSync } from "fflate"
import { approvedBundles, bundles, cjPacks, cleanProduct, labels, logenRounds, validTracking, type Bundle, type Carrier, type Label, type Row } from "./shipment"
import { carriers, isCarrier } from "./carriers"
import { noSkip } from "./shipment-issue"

const limit = 16 * 1024 * 1024
const sheetPath = "xl/worksheets/sheet1.xml"
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
const cjColumns = ["상품명+옵션", "수령자명", "수령자휴대폰번호", "주소", "운송장번호", "택배사", "묶음번호"]
const resultColumns = ["상태", "운송장번호", "받는분", "받는분전화번호", "받는분주소", "상품명"]
const logenColumns = ["No.", "차수", "순번", "운송장번호", "수하인이름", "수하인주소", "수하인상세주소", "수하인전화", "수하인휴대폰", "물품명", "주문번호", "파일명", "출력시간"]

function xml(input: Uint8Array) {
  if (!input) throw Error("엑셀 첫 시트를 찾을 수 없습니다.")
  const source = strFromU8(input)
  if (/<!DOCTYPE/i.test(source)) throw Error("지원하지 않는 XML입니다.")
  const doc = new DOMParser().parseFromString(source, "application/xml")
  if (doc.querySelector("parsererror")) throw Error("엑셀 내부 문서를 읽을 수 없습니다.")
  return doc
}

function setText(doc: Document, cell: Element, value: string) {
  const v = doc.createElementNS(ns, "v")
  v.textContent = value
  cell.setAttribute("t", "str")
  cell.replaceChildren(v)
}

function read(bytes: Uint8Array, result?: Carrier, replacements?: Map<string,string>) {
  if (bytes.length > limit) throw Error("16MB 이하의 엑셀 파일만 사용할 수 있습니다.")
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw Error("암호가 없는 XLSX 원본 파일을 선택하세요.")
  let total = 0
  const files = unzipSync(bytes, { filter(entry) {
    if ((total += entry.originalSize) > 64 * 1024 * 1024) throw Error("압축을 푼 엑셀이 너무 큽니다.")
    return true
  } })
  const doc = xml(files[sheetPath])
  const shared = files["xl/sharedStrings.xml"]
    ? Array.from(xml(files["xl/sharedStrings.xml"]).getElementsByTagName("si"), s => s.textContent ?? "") : []
  const rows: Row[] = []
  const headers = new Map<string, string>()
  const parents = new Map<string, string>()
  const logen = result === "로젠택배"
  const required = logen ? logenColumns : result ? resultColumns : [...cjColumns,"온라인상품명"]
  const checked = new Set([...required, ...(logen ? [] : result ? ["내품수량","수량"] : ["주문수량","추가구매옵션"])])
  let completed = false
  let changed = false
  for (const row of doc.getElementsByTagName("row")) {
    const index = Number(row.getAttribute("r"))
    const headerRow = carriers[result ?? "CJ대한통운"].headerRow
    const first = index === headerRow
    const data: Row = Object.create(null)
    for (const name of headers.values()) data[name] = ""
    let productCell: Element | undefined
    for (const cell of row.getElementsByTagName("c")) {
      const col = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0]
      if (!col) throw Error("열 위치가 없습니다.")
      const type = cell.getAttribute("t")
      const val = cell.getElementsByTagName("v")[0]?.textContent ?? ""
      const value = type === "s" ? (val ? shared[Number(val)] ?? "" : "") :
        type === "inlineStr" ? cell.getElementsByTagName("is")[0]?.textContent ?? "" : val
      if (index < headerRow) {
        if (index === 1 && col === "A") completed = value.includes("출력완료")
        if (index === 2) parents.set(col, value.trim())
        continue
      }
      if (first) {
        const parent = parents.get(col)
        const title = (parent === "수하인" || parent === "송하인" ? parent : "") + value.trim()
        if (title && [...headers.values()].includes(title) && checked.has(title))
          throw Error("중복된 열이 있습니다. " + title)
        if (title) headers.set(col, title)
        continue
      }
      const name = headers.get(col)
      if (!name) continue
      if (cell.getElementsByTagName("f").length && checked.has(name))
        throw Error("수식이 들어간 주문 정보는 사용할 수 없습니다.")
      if (name === "묶음번호" && value && !["s", "str", "inlineStr"].includes(type ?? ""))
        throw Error("묶음번호가 숫자로 변환됐습니다. 원본 파일을 사용하세요.")
      if (name === "온라인상품명") productCell = cell
      data[name] = value
      if (!result && ["온라인상품명", "상품명+옵션", "쇼핑몰상품명", "상품명"].includes(name)) {
        const clean = cleanProduct(value)
        if (clean !== value) {
          setText(doc, cell, clean)
          data[name] = clean
          changed = true
        }
      }
    }
    const replacement = replacements?.get(data.묶음번호)
    if (replacement && productCell) {
      setText(doc, productCell, replacement)
      data.온라인상품명 = replacement
      changed = true
    }
    if (!first && Object.values(data).some(Boolean)) rows.push(data)
  }
  if (logen && !completed) throw Error("로젠 주문등록의 출력완료 파일을 선택하세요.")
  if (!rows.length) throw Error("첫 시트에 데이터가 없습니다.")
  if (changed) files[sheetPath] = strToU8(new XMLSerializer().serializeToString(doc))
  const props = files["docProps/core.xml"]
  const created = props ? Date.parse(xml(props).getElementsByTagNameNS("*","created")[0]?.textContent ?? "") : NaN
  return { rows, columns:[...headers], created, bytes: changed ? zipSync(files, { level: 3 }) : bytes }
}

function requireColumns(row: Row, names: string[]) {
  const missing = names.filter(n => !(n in row))
  if (missing.length) throw Error("필요한 열이 없습니다. " + missing.join(", "))
}

export function prepareOrders(bytes: Uint8Array, mode: Carrier | "detect" | undefined, replacements?: Map<string,string>, skip = noSkip) {
  const book = read(bytes, undefined, mode === "로젠택배" ? replacements : undefined)
  // 직접 넣은 파일은 첫 행이 잘못돼도 지원하는 택배사를 찾아, 어긋난 행은 bundles에서 묻는다.
  const name = mode === "detect" ? book.rows.map(r => r.택배사?.trim()).find(isCarrier) : mode
  const carrier: Carrier | undefined = isCarrier(name) ? name : undefined
  if (mode && !carrier) throw Error("CJ대한통운 또는 로젠택배 주문 양식을 선택하세요.")
  if (carrier) requireColumns(book.rows[0], [carriers[carrier].orderProduct, ...cjColumns.slice(1)])
  const cj = carrier==="CJ대한통운" ? {columns:book.columns,rows:book.rows} : undefined
  return { rows: book.rows, cj, bytes: book.bytes, groups: carrier ? bundles(book.rows, carrier, skip) : [], count: book.rows.length, carrier, created:book.created }
}

export function readLabels(bytes: Uint8Array, groups:Bundle[], skip = noSkip) {
  const { rows } = read(bytes, "CJ대한통운")
  requireColumns(rows[0], resultColumns)
  return labels(rows,groups,skip)
}

export function readLogen(bytes: Uint8Array, skip = noSkip) {
  const { rows, created } = read(bytes, "로젠택배")
  requireColumns(rows[0], logenColumns)
  return {rounds:logenRounds(rows,skip),created}
}

// 업로드에는 배송지와 수령자를 제외하고 세 열만 담는다. 번호는 전부 문자열로 유지한다.
export function deliveryRows(pairs: [string, string][], carrier: Carrier,
  source?: {groups:Bundle[]; rows:Label[]}) {
  if (!pairs.length || pairs.some(([id, no]) => !/^\d{16}$/.test(id) || !validTracking(no, carrier)) ||
      [0, 1].some(i => new Set(pairs.map(p => p[i])).size !== pairs.length))
    throw Error("묶음번호와 운송장번호를 확인하세요. 같은 번호는 두 번 등록할 수 없습니다.")
  // 송장 한 장에 여러 묶음이 맞아도 사용자가 승인한 묶음만 쓴다.
  const packs = carrier === "CJ대한통운" && source ? cjPacks(source.groups,source.rows) : new Map<string,Bundle[]>()
  const reserved = new Set([...packs.values()].flat().map(g=>g.id))
  const byNumber = new Map(source?.rows.map(r=>[r.tracking,r]))
  const assigned = new Set(pairs.map(([,no])=>no))
  for (const no of packs.keys()) if (!assigned.has(no)) throw Error("CJ 송장에 적용할 묶음을 먼저 선택하세요.")
  const rows: string[][] = []
  for (const [id,no] of pairs) {
    const pack = packs.get(no)
    const row = byNumber.get(no)
    if (!pack && (reserved.has(id) || row?.approved)) throw Error("합포장 송장과 묶음번호를 다시 확인하세요.")
    const selected = pack ? approvedBundles(pack,row!,id) : [id]
    if (!selected.length) throw Error("CJ 송장에 적용할 묶음을 먼저 승인하세요.")
    for (const bundle of selected) rows.push([no,carrier,bundle])
  }
  const ids = rows.map(row=>row[2])
  if (new Set(ids).size !== ids.length || ids.some(id=>!/^\d{16}$/.test(id))) throw Error("합포장 묶음번호를 확인하세요.")
  return rows
}

export function uploadBytes(pairs: [string, string][], carrier: Carrier = "CJ대한통운",
  source?: {groups:Bundle[]; rows:Label[]}) {
  const rows = [["운송장번호", "택배사", "묶음번호"], ...deliveryRows(pairs,carrier,source)]
  return sheetBytes("배송정보",["A","B","C"],rows)
}

export type CjTemplate = {columns:[string,string][]; rows:Row[]}

// 원본의 열 위치를 유지하되 다른 주문이나 공유 문자열이 파일 내부에 남지 않게 새로 쓴다.
export function cjReprint(template:CjTemplate, remaining:Bundle[]) {
  const selected = new Set(remaining.map(g=>g.id))
  const rows = template.rows.filter(r=>selected.has(r.묶음번호.trim()))
  const groups = bundles(rows)
  if (!selected.size || groups.length!==selected.size || groups.some(g=>g.locked))
    throw Error("추가 출력할 묶음과 원본 주문을 확인하세요.")
  const names = template.columns.map(([,name])=>name)
  const bytes = sheetBytes("CJ대한통운",template.columns.map(([col])=>col),
    [names,...rows.map(r=>names.map(name=>r[name] ?? ""))],names.indexOf("주문수량"))
  return {bytes,groups,count:rows.length,cj:{columns:template.columns,rows}}
}

export function sheetBytes(name:string, columns:string[], rows:string[][], numeric=-1) {
  const escape = (s:string)=>s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("\r","&#13;")
  const body = rows.map((values,i)=>'<row r="'+(i+1)+'">'+values.map((v,j)=>{
    const type = i && j===numeric && /^\d+$/.test(v) ? "n" : "str"
    return '<c r="'+columns[j]+(i+1)+'" t="'+type+'"><v>'+escape(v)+'</v></c>'
  }).join("")+"</row>").join("")
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  const link = (type: string, target: string) => strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/' + type + '" Target="' + target + '"/></Relationships>')
  return zipSync({
    "[Content_Types].xml": strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
    "_rels/.rels": link("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8('<workbook xmlns="' + ns + '" xmlns:r="' + rel + '"><sheets><sheet name="'+name+'" sheetId="1" r:id="rId1"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": link("worksheet", "worksheets/sheet1.xml"),
    [sheetPath]: strToU8('<worksheet xmlns="' + ns + '"><sheetData>' + body + '</sheetData></worksheet>'),
  })
}
