/**
 * 이름을 whUI로 바꾸기 전에 쓰던 저장 키("pa-ux…")를 새 키("whui…")로 옮긴다(표 설정·열 폭·패널 폭·틀 켜고 끄기·저장 전 수정).
 * 다른 모듈이 저장소를 읽기 전에 돌아야 하므로 main.tsx 맨 위에서 가장 먼저 불러온다.
 * 새 키에 이미 값이 있으면 그대로 두고 옛 키만 지운다. 모든 PC가 옮겨지면 이 파일을 지워도 된다.
 */
const OLD = "pa-ux"
const NEW = "whui"

for (const store of [localStorage, sessionStorage]) {
  try {
    const keys: string[] = []
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i)
      if (k?.includes(OLD)) keys.push(k)
    }
    for (const k of keys) {
      const next = k.split(OLD).join(NEW)
      if (store.getItem(next) == null) store.setItem(next, store.getItem(k) ?? "")
      store.removeItem(k)
    }
  } catch {
    // 저장소를 못 쓰는 환경이면 옮기지 않는다(새 키로 처음부터 시작).
  }
}

export {}
