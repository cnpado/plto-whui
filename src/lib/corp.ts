/*
 * 법인 색인: 쇼핑몰 계정 별칭(ERP seller_nick) 맨 앞의 「#법인명」을 법인으로 읽는다.
 * 예) "#에이상사 메인" → 법인 「에이상사」, 별칭 「메인」. 법인명은 # 다음부터 첫 띄어쓰기 전까지.
 *
 * 법인 색은 ERP 계정 목록($rootScope.use_channel_list) 전체의 법인을 가나다순으로 세워 1번부터 준다.
 * 그래서 표·필터·상세 어디서나 같은 법인은 같은 색이다. 색은 상태·의미 색조가 아닌 corp-1~5만 쓴다.
 */

export interface ParsedNick {
  /** 법인명. 없으면 null */
  corp: string | null
  /** 법인을 뺀 별칭(없으면 "") */
  alias: string
}

export function parseNick(nick: unknown): ParsedNick {
  const s = String(nick ?? "").trim()
  const m = /^#([^\s#]+)\s*(.*)$/.exec(s)
  return m ? { corp: m[1], alias: m[2].trim() } : { corp: null, alias: s }
}

export const CORP_TONES = 5

/** 0부터 CORP_TONES-1까지. known은 가나다순 법인 목록. 목록에 없으면 이름으로 정한다(늘 같은 색). */
export function corpTone(corp: string, known: string[]): number {
  const i = known.indexOf(corp)
  if (i >= 0) return i % CORP_TONES
  let h = 0
  for (let k = 0; k < corp.length; k++) h = (h * 31 + corp.charCodeAt(k)) >>> 0
  return h % CORP_TONES
}

export function sortCorps(names: Iterable<string>): string[] {
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, "ko"))
}

// ---- 고르는 창에서 법인별로 묶기 ------------------------------------------------

type Opt = { value: string; corp?: string }

export interface CorpGroup<T extends Opt = Opt> {
  corp: string | null
  options: T[]
}

/** 법인이 하나라도 있으면 법인(가나다순) → 법인 없음 순으로 묶는다. 없으면 null(묶지 않음). 묶음 안 순서는 받은 순서. */
export function corpGroups<T extends Opt>(options: T[]): CorpGroup<T>[] | null {
  if (!options.some((o) => o.corp)) return null
  const groups: CorpGroup<T>[] = sortCorps(options.flatMap((o) => (o.corp ? [o.corp] : []))).map((corp) => ({
    corp,
    options: options.filter((o) => o.corp === corp),
  }))
  const rest = options.filter((o) => !o.corp)
  if (rest.length) groups.push({ corp: null, options: rest })
  return groups
}

/** 고른 값이 법인 단위로 딱 떨어지면(고른 계정 = 몇 법인의 계정 전부) 그 법인들, 아니면 null */
export function pickedCorps(options: Opt[], selected: string[]): string[] | null {
  const sel = new Set(selected)
  const corps = sortCorps(options.flatMap((o) => (o.corp ? [o.corp] : [])))
  const full = corps.filter((c) => options.filter((o) => o.corp === c).every((o) => sel.has(o.value)))
  if (!full.length) return null
  const covered = new Set(options.filter((o) => o.corp && full.includes(o.corp)).map((o) => o.value))
  return covered.size === sel.size && selected.every((v) => covered.has(v)) ? full : null
}

// ---- ERP 계정 목록 ------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
type Channel = { shop_cd?: unknown; shop_id?: unknown; seller_nick?: unknown }

let cacheList: unknown = null
let cache: { corps: string[]; nick: Map<string, string> } = { corps: [], nick: new Map() }

function channels(): Channel[] {
  try {
    const ng = (window as any).angular
    const inj = ng?.element(document.body).injector?.()
    const list = inj?.get("$rootScope")?.use_channel_list
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

function read() {
  const list = channels()
  if (list === cacheList) return cache
  cacheList = list
  const nick = new Map<string, string>()
  const names: string[] = []
  for (const c of list) {
    const n = String(c.seller_nick ?? "").trim()
    nick.set(`${c.shop_cd}|${c.shop_id ?? ""}`, n)
    const { corp } = parseNick(n)
    if (corp) names.push(corp)
  }
  cache = { corps: sortCorps(names), nick }
  return cache
}

/** ERP 계정 목록의 법인(가나다순) */
export function knownCorps(): string[] {
  return read().corps
}

/** 주문(또는 계정)의 별칭. 값에 seller_nick이 없으면 ERP 계정 목록에서 shop_cd·shop_id로 찾는다(ERP seller_nick_info와 같음). */
export function nickOf(e: Record<string, unknown>): string {
  if (e.seller_nick != null && String(e.seller_nick).trim() !== "") return String(e.seller_nick).trim()
  return read().nick.get(`${e.shop_cd}|${e.shop_id ?? ""}`) ?? ""
}
