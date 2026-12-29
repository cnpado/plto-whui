import type { ReactNode } from "react"

import { PhoneLink } from "./ContactActions"

/** 주문자 전화번호 자리에 대신 보이는 휴대폰 번호. 기울임꼴로 원래 값과 구분한다. */
export function FallbackPhone({ value, children }: { value: string; children?: ReactNode }) {
  return (
    <span className="italic" title="주문자 전화번호가 없어 휴대폰 번호를 표시합니다">
      <PhoneLink value={value}>{children}</PhoneLink>
    </span>
  )
}
