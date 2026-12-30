import assert from "node:assert/strict"
import { test } from "node:test"
import { parseTemplateName, recommendTemplates, type MatchProduct } from "./template-match"

const product = (name: string, more: Partial<MatchProduct> = {}): MatchProduct => ({ name, brand: "", path: [], category: "", free: null, others: [], ...more })
const names = (list: string[], products: MatchProduct[], picked?: string[]) => recommendTemplates(list.map((name) => ({ name })), products, picked).map((t) => t.name)

test("새 이름과 예전 이름에서 같은 정보를 읽는다", () => {
  const read = { brand: "HP", items: ["프린터", "복합기"], rest: "무료배송 예약판매", fee: "무료배송", dispatch: "예약판매" }
  for (const name of ["[HP>프린터/복합기] 무료배송 예약판매", "#HP>프린터/복합기 무료배송 예약판매", "/HP/프린터 복합기  무료배송 예약판매"]) assert.deepEqual(parseTemplateName(name), read)
  assert.deepEqual(parseTemplateName("[MS>윈도우/오피스 365] 무료배송")?.items, ["윈도우", "오피스 365"])
  const copied = parseTemplateName("/MS/윈도우 무료배송 오늘출발_copy")
  assert.deepEqual([copied?.dispatch, copied?.rest], ["오늘출발", "무료배송 오늘출발_copy"])
  for (const name of ["", "기본 템플릿", "[HP] 무료배송", "/HP/무료배송"]) assert.equal(parseTemplateName(name), null)
})

test("브랜드와 품목이 모두 맞는 것만 추천한다", () => {
  const list = ["[HP>프린터/복합기] 무료배송", "[HP>토너/잉크] 무료배송", "[삼성>토너] 무료배송", "기본"]
  assert.deepEqual(names(list, [product("HP 토너 05A 검정")]), ["[HP>토너/잉크] 무료배송"])
  assert.deepEqual(names(list, [product("삼성전자 토너 가상")]), ["[삼성>토너] 무료배송"])
  assert.deepEqual(names(list, [product("HP 플로터 복합기 36인치")]), [])
  assert.deepEqual(names(list, [product("HP 디자인젯 T100 복합기 36인치 플로터")]), [])
  for (const name of ["HP 잉크젯복합기 가상", "HP 토너포함 흑백레이저프린터"]) assert.deepEqual(names(list, [product(name)]), ["[HP>프린터/복합기] 무료배송"])
  assert.deepEqual(names(list, [product("HP 디자인젯 잉크 검정")]), ["[HP>토너/잉크] 무료배송"])
  assert.deepEqual(names(["[MS>노트북] 무료배송"], [product("MSI 노트북")]), [])
  assert.deepEqual(names(["[로지텍>마우스] 무료배송"], [product("로지텍 마우스패드")]), [])
  assert.deepEqual(names(["[로지텍>마우스] 무료배송"], [product("로지텍 유리 마우스 패드")]), [])
})

test("상품명에 품목이 없으면 분류의 마지막 단계에서 찾고, 같은 뜻의 말을 안다", () => {
  assert.deepEqual(names(["/HP/프린터 무료배송", "/HP/토너 무료배송"], [product("HP CF217A", { category: "주변기기>프린터소모품>토너" })]), ["/HP/토너 무료배송"])
  assert.deepEqual(names(["/MS/윈도우 오피스 무료배송"], [product("Microsoft Windows 11 Home")]), ["/MS/윈도우 오피스 무료배송"])
})

test("사용자 분류와 브랜드 칸을 상품명보다 먼저 본다", () => {
  const list = ["[HP>프린터/복합기] 무료배송", "[HP>토너/잉크] 무료배송"], printer = [list[0]], toner = [list[1]]
  // 상품명에 브랜드가 없거나 딸린 토너가 먼저 나온다.
  assert.deepEqual(names(list, [product("M100 컬러레이저프린터", { brand: "HP" })]), printer)
  assert.deepEqual(names(list, [product("HP M100 + 10A 토너", { path: ["HP", "H/W", "프린터/복합기", "컨슈머"] })]), printer)
  // 끝 단계로 알 수 없으면 위 단계를 보고, 영문 분류도 안다.
  assert.deepEqual(names(list, [product("10A 검정", { path: ["HP", "Toner", "HPS"] })]), toner)
  assert.deepEqual(names(list, [product("10 검정", { path: ["HP", "INK", "플로터잉크 UK"] })]), toner)
  assert.deepEqual(names(list, [product("HP 프린터", { path: ["HP", "H/W", "플로터/라텍스", "라텍스"] })]), [])
  // 분류에 품목이 여럿이면 상품명으로 좁힌다.
  assert.deepEqual(names(["[HP>프린터] 무료배송", "[HP>복합기] 무료배송"], [product("HP 복합기", { path: ["HP", "프린터/복합기"] })]), ["[HP>복합기] 무료배송"])
  // 분류에서 품목을 알 수 없으면 상품명을 본다.
  assert.deepEqual(names(list, [product("HP 토너", { path: ["HP", "기타"] })]), toner)
  // 다른 회사의 호환 상품
  assert.deepEqual(names(list, [product("HP 호환 토너", { brand: "가상상사" })]), [])
  assert.deepEqual(names(["[HP>잉크] 무료배송"], [product("HP LINK 케이블")]), [])
  assert.deepEqual(names(list, [product("HP 프린터헤드")]), [])
})

test("종류가 다른 상품을 함께 고르면 모두에 맞는 것만 추천한다", () => {
  const both = [product("HP 프린터 A"), product("HP 토너 B")]
  assert.deepEqual(names(["[HP>프린터] 무료배송", "[HP>토너] 무료배송"], both), [])
  assert.deepEqual(names(["[HP>프린터/토너] 무료배송"], both), ["[HP>프린터/토너] 무료배송"])
})

test("이 창에서 고른 것, 다른 쇼핑몰에서 쓰는 것, 상품 배송비 순으로 앞에 둔다", () => {
  const today = "[HP>프린터] 무료배송 오늘출발", later = "[HP>프린터] 무료배송 예약판매", paid = "[HP>프린터] 유료배송 오늘출발"
  assert.equal(names([today, later], [product("HP 프린터", { others: [later] })])[0], later)
  assert.equal(names([later, today], [product("HP 프린터", { others: [later] })], [today])[0], today)
  assert.deepEqual(names([today, paid], [product("HP 프린터", { free: false })]), [paid, today])
  assert.deepEqual(names([later, today], [product("HP 프린터")]), [later, today])
})
