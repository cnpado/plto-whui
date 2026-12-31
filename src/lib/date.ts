const DAY = 86400000

/** 1월 5일(화). 반년 넘게 떨어진 날에만 해를 붙인다. 화면의 날짜는 모두 이 모양으로 적는다. */
export function dayText(at: number, now = Date.now()) {
  const d = new Date(at)
  return (Math.abs(at - now) > 183 * DAY ? d.getFullYear() + "년 " : "") + `${d.getMonth() + 1}월 ${d.getDate()}일(${"일월화수목금토"[d.getDay()]})`
}
/** 1월 5일(화) 15:10 */
export const timeText = (at: number) => dayText(at) + " " + new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at)

/** 좁은 줄에서 쓰는 시각. 오늘이면 15:10, 아니면 1월 5일(화) */
export const shortTime = (at: number, now = Date.now()) => dayText(at) === dayText(now) ? timeText(at).slice(-5) : dayText(at)

/** 플토의 시간대가 생략된 주문·상품 기록은 한국 시각이다. */
export function erpTime(raw?: string) {
  const time = raw?.trim().replace(" ", "T")
  if (!time || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(time)) return NaN
  return Date.parse(/(Z|[+-]\d\d:?\d\d)$/i.test(time) ? time : time + "+09:00")
}

/** 해석할 수 없는 기록은 원문을 남긴다. 표 안의 날짜에는 사용하지 않는다. */
export function erpTimeText(raw?: string) {
  const at = erpTime(raw)
  return Number.isFinite(at) ? timeText(at) : raw?.trim() || "–"
}
