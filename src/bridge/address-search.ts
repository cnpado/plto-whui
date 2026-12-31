/*
 * ERP 주소 검색. 원본 창(ptguiZipcodeCtrl)을 띄우지 않고 같은 주소 API만 부른다.
 * ERP 화면이 여는 우편번호 검색도 새 창이 대신한다(bridge/modal-takeover).
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

import type { AddressRow, AddressPage, AddressSource } from "@/lib/editor"

const PAGE_SIZE = 10
const text = (value: unknown) => (value == null ? "" : String(value).trim())

function digest(scope: Any, fn: () => void) {
  if (scope.$$phase) fn()
  else scope.$apply(fn)
}

/** 응답 모양이 다르면 「결과 없음」으로 보이지 않게 실패로 다룬다. */
export function readAddressPage(data: Any): AddressPage {
  const results = data?.results
  const total = Number(results?.totalCount ?? NaN)
  if (!Number.isFinite(total) || (total > 0 && !Array.isArray(results.data))) throw new Error("주소 응답을 읽지 못했습니다.")
  const rows = (results.data ?? []).map((r: Any) => ({ postalCode: text(r?.zipNo), street: text(r?.roadAddr), lot: text(r?.jibunAddr) }))
  return {
    rows: rows.filter((r: AddressRow) => r.postalCode && r.street),
    total,
    pages: Math.max(1, Number(results.lastPage) || Math.ceil(total / PAGE_SIZE)),
  }
}

/** 요청은 ERP의 통신 함수(로그인 확인 포함)로 보낸다. */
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

/** 원본 창으로 돌려줄 때만 플토 이름과 모양을 복원한다. */
export function addressSource(services: Any, finish: (value: unknown) => void, close: () => void): AddressSource {
  return {
    search: (keyword, page) => findAddresses(services, keyword, page),
    pick: row => finish({ zipNo: row.postalCode, roadAddr: row.street, jibunAddr: row.lot }),
    close,
  }
}
