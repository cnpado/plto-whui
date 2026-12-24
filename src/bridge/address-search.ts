/*
 * ERP 주소 검색.
 * - 새 화면에서 열 때(표·상세 패널의 주소 수정): 원본 창을 띄우지 않고 주소 API만 부른다.
 * - ERP 화면이 직접 연 우편번호 검색 창(ptguiZipcodeCtrl): 결과를 기다리는 쪽이 원본 창이므로 고르기와 닫기를 원본 함수에 맡긴다.
 */
import { injector } from "./erp-shell"

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

export interface AddressRow {
  zipNo: string
  roadAddr: string
  jibunAddr: string
}

export interface AddressPage {
  rows: AddressRow[]
  total: number
  pages: number
}

export interface AddressSource {
  search(keyword: string, page: number): Promise<AddressPage>
  pick(row: AddressRow): void
  close(): void
}

const PAGE_SIZE = 10
const text = (value: unknown) => (value == null ? "" : String(value).trim())

function digest(scope: Any, fn: () => void) {
  if ((scope.$root ?? scope).$$phase) fn()
  else scope.$apply(fn)
}

/** 응답 모양이 다르면 「결과 없음」으로 보이지 않게 실패로 다룬다. */
export function readAddressPage(data: Any): AddressPage {
  const results = data?.results
  const total = Number(results?.totalCount ?? NaN)
  if (!Number.isFinite(total) || (total > 0 && !Array.isArray(results.data))) throw new Error("주소 응답을 읽지 못했습니다.")
  const rows = (results.data ?? []).map((r: Any) => ({ zipNo: text(r?.zipNo), roadAddr: text(r?.roadAddr), jibunAddr: text(r?.jibunAddr) }))
  return {
    rows: rows.filter((r: AddressRow) => r.zipNo && r.roadAddr),
    total,
    pages: Math.max(1, Number(results.lastPage) || Math.ceil(total / PAGE_SIZE)),
  }
}

/** 원본 창 없이 주소 API만 부른다. 요청은 ERP의 통신 함수(로그인 확인 포함)로 보낸다. */
export function findAddresses(services: Any, keyword: string, page: number): Promise<AddressPage> {
  return new Promise<AddressPage>((resolve, reject) => {
    digest(services.get("$rootScope"), () => {
      const url = `${services.get("settings").pa20ApiUrl}/app/common/address`
      services.get("commonSVC").sendUrl("GET", url, { keyword, currentPage: page, countPerPage: PAGE_SIZE }, (state: string, data: Any) => {
        if (state !== "success") return reject(new Error("주소 조회에 실패했습니다."))
        try {
          resolve(readAddressPage(data))
        } catch (e) {
          reject(e)
        }
      })
    })
  })
}

/** ERP 화면이 연 검색 창의 원본 컨트롤러를 찾는다. 아직 준비되지 않았거나 모양이 다르면 null. */
export function addressSource(el: Element, services: Any = injector()): AddressSource | null {
  const scope = (window as Any).angular?.element(el).scope?.()
  if (typeof scope?.selectItem !== "function" || typeof scope.close !== "function" || !services) return null
  return {
    search: (keyword, page) => findAddresses(services, keyword, page),
    pick: (row) => digest(scope, () => scope.selectItem(row)),
    close: () => digest(scope, () => scope.close()),
  }
}
