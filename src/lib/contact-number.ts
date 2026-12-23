// 서버 phone.dial과 같은 국내 번호 범위만 링크로 제공한다.
export function contactNumber(value:string) {
  const digits=value.trim().replace(/[ ()-]/g,"").replace(/^\+82/,"0")
  return /^(?:010\d{8}|0(?:2|3[1-3]|4[1-4]|5[1-5]|6[1-4])\d{7,8}|070\d{8}|050[2-8]\d{7,8})$/.test(digits)?digits:""
}
