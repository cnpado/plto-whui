/* 예약한 원복을 마친 탭에 뜨는 알림. 실행은 PriceRestorer가 한다. */
import { CircleCheck, TriangleAlert } from "@/components/icons"
import { Notice } from "@/components/ui/notice"

export function RestoreNotice({ restored, left, onClose }: { restored: number; left: number; onClose: () => void }) {
  return <Notice icon={left ? TriangleAlert : CircleCheck} tone={left ? "warning" : "success"} onClose={onClose}
    title={restored ? `예약한 가격 원복 ${restored}개를 저장했습니다` : "예약한 가격 원복을 확인하세요"}>
    {left > 0 && `되돌리지 않은 쇼핑몰 상품이 ${left}개 있습니다. `}
    {restored > 0 && "쇼핑몰에 반영하려면 상품전송이 필요합니다. "}상품 목록의 ‘가격 일괄 조정’에서 확인하세요.
  </Notice>
}
