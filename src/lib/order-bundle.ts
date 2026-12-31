/** 표에서 같은 주문 묶음을 찾을 때만 사용한다. 저장과 원본 대조에는 받은 번호를 그대로 쓴다. */
export function bundleKey(value: unknown) {
  const id = String(value ?? "").trim()
  return id === "0" ? "" : id
}
