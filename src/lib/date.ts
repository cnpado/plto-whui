const DAY = 86400000

/** 1월 5일(화). 반년 넘게 떨어진 날에만 해를 붙인다. 화면의 날짜는 모두 이 모양으로 적는다. */
export function dayText(at: number, now = Date.now()) {
  const d = new Date(at)
  return (Math.abs(at - now) > 183 * DAY ? d.getFullYear() + "년 " : "") + `${d.getMonth() + 1}월 ${d.getDate()}일(${"일월화수목금토"[d.getDay()]})`
}
/** 1월 5일(화) 15:10 */
export const timeText = (at: number) => dayText(at) + " " + new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at)
