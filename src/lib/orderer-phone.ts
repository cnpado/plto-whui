/* 주문자 전화번호가 없거나 000-000-0000처럼 자리만 채운 값이면 주문자 휴대폰 번호를 대신 보여 준다. 표시와 복사에만 쓰고 주문 값은 바꾸지 않는다. */

/** 숫자가 없거나, 전부 0이거나, 앞 번호(010·02·031 등) 뒤가 전부 0인 값 */
function isMissing(value: string): boolean {
  const digits = value.replace(/\D/g, "")
  return /^(?:(?:010|02|0[3-6]\d|070|080|050\d)?0*)$/.test(digits)
}

/** 대신 보여 줄 휴대폰 번호. 바꿀 필요가 없거나 휴대폰 번호도 쓸 수 없으면 null. */
export function fallbackPhone(tel: unknown, htel: unknown): string | null {
  const mobile = String(htel ?? "").trim()
  return isMissing(String(tel ?? "")) && !isMissing(mobile) ? mobile : null
}
