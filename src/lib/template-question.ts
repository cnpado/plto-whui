import type { ActionQuestion } from "./ask"

/** 고친 쇼핑몰 템플릿을 저장할 때 묻는 말. count: 템플릿을 쓰는 상품 수, 모르면 null */
export function templateQuestion(count: number | null): ActionQuestion {
  return {
    title: count === null ? "이 템플릿을 쓰는 상품도 수정대기로 바꿀까요?" : `이 템플릿을 쓰는 상품 ${count.toLocaleString("ko-KR")}개도 수정대기로 바꿀까요?`,
    body: "두 방식 모두 템플릿을 저장합니다. 상품을 수정대기로 바꾸면 상품전송 후 새 설정이 반영됩니다. 템플릿만 저장하면 등록된 상품은 이전 설정을 유지합니다.",
    action: "수정대기로 변경",
    secondary: "템플릿만 저장",
  }
}
