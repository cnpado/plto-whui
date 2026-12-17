type Member = { sol_no?: unknown; m_no?: number; user_m_no?: number; user_id?: unknown; user_name?: unknown }

export function memoMember(user?: Member) {
  if (String(user?.sol_no) !== "1042" || !user?.user_id || !user.m_no ||
      !Number.isSafeInteger(user.m_no) || user.m_no < 1) return
  // 기존 관리자만 서버에 등록된 계정과 작성 이력을 유지한다.
  // 직원 번호는 ERP 메모의 wm_no와 대응한다. 새 키는 기존 계정 번호와 분리한다.
  const legacy = user.m_no === 334061 && user.user_m_no === 2511
  const account = legacy ? "1042:2511" : "1042:9" + String(user.m_no).padStart(16,"0")
  return { account, login:String(user.user_id).trim(), name:String(user.user_name ?? "").trim() }
}
