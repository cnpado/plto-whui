/*
 * 공용 표에 잇는 플토 표의 목록. 표를 더하려면 여기에 한 줄을 적는다(docs/design-tokens.md 「플토 원본 표」).
 *
 * 잇지 않는 것
 * - 입력칸, 스위치 같은 플토 전용 부품이 든 표: 값을 원본이 직접 다룬다.
 * - 바코드 출고, 중복의심 주문: 스캔 흐름과 묶음 선택이 원본 행 모양에 기댄다.
 * - 태그 목록(바탕색으로 색을 보임), 그룹에 상품 추가(SKU 링크가 별도 처리기에 기댐), 세트상품 구성, 정산 상세(열이 실행 중에 정해짐)
 * - 누르는 줄이나 합계 줄이 있는 표, 도움말 예시 표
 */
export type Kind = "status" | "date" | "number" | "money"

/** 그리드 열 key마다 쓰는 칸 종류. 플토는 화면이 달라도 같은 값에 같은 key를 쓴다. 없으면 글자나 셀 템플릿이다. */
export const KINDS: Record<string, Kind> = {
  wdate: "date", mdate: "date", alarm_time: "date", send_time: "date", com_time: "date",
  cnt: "number", count: "number", use_cnt: "number", sale_cnt: "number", opt_count: "number", apply_cnt: "number",
  stock_cnt: "number", real_stock: "number", stock_cnt_real: "number", stock_cnt_safe: "number",
  link_channel_cnt: "number", linkage_sku_cnt: "number", max_ea_cnt: "number", in_unit_cnt: "number",
  sale_price: "money", sales: "money", street_price: "money",
  sale_status: "status", stock_status: "status", set_status: "status",
}

export interface GridConnection {
  id: string
  label: string
  /** 같은 id를 다른 그리드도 쓸 때, 이 열이 있어야 잇는다 */
  column?: string
  /** 표의 최대 높이. 없으면 창 높이에 맞춘다 */
  maxHeight?: number
}
export const GRIDS: GridConnection[] = [
  { id: "pre_order_grid", label: "이전 주문내역", maxHeight: 400 },
  { id: "order_list_grid", label: "SKU 주문 목록" },
  { id: "add_columns_list", label: "추가 항목" },
  { id: "order_customer_inquiy_answer_template_list_grid", label: "답변 템플릿" },
  { id: "sms_template_grid", label: "문자 템플릿" },
  { id: "altalk_detail_grid", label: "알림톡 발송 상세" },
  { id: "altalk_send_group_manage_grid", label: "발송 그룹" },
  { id: "send_group_detail_grid", label: "발송 그룹 회원" },
  { id: "msg_list_grid", label: "문자 발송 내역" },
  { id: "email_list_grid", label: "메일 발송 내역" },
  { id: "manage_template_group_grid", label: "템플릿 그룹" },
  { id: "add_option_templete_grid", label: "추가구매옵션 템플릿" },
  { id: "addcontent_grid", label: "머리말/꼬리말 템플릿", column: "addcontent_no" },
  { id: "addcontent_apply_prods_grid", label: "템플릿 적용 상품" },
  { id: "prod_info_template_list_grid", label: "상품정보제공고시 템플릿" },
  { id: "prod_cost_template_manage_grid", label: "원가 템플릿" },
  { id: "style_prod_list_grid", label: "스타일 상품" },
  { id: "online_option_grid", label: "추가구매옵션을 불러올 상품" },
  { id: "online_import_set_info_grid", label: "추가항목을 불러올 상품" },
  { id: "prod_package_box_grid", label: "포장 형태" },
  { id: "package_box_linkage_sku_grid", label: "포장 형태 연동 SKU" },
  { id: "product_linkage_ol_grid", label: "연동 온라인상품" },
  { id: "product_linkage_set_grid", label: "연동 세트상품" },
  { id: "trade_prod_grid", label: "거래처 상품" },
  { id: "inventory_stock_allocation_rule_grid", label: "재고할당 규칙" },
  { id: "inventory_stock_reallocation_rule_grid", label: "재고 재할당 규칙" },
  { id: "insight_price_alarm_list_grid", label: "가격 알림" },
  { id: "insight_price_edit_list_grid", label: "가격 수정 예약" },
  { id: "insight_my_online_grid", label: "내 온라인상품" },
]

export interface ListConnection {
  match: string
  label: string
  /** 이 제목이 모두 있는 표만 잇는다 */
  heads: string[]
  /** 열 제목마다 쓰는 칸 종류 */
  kinds?: Record<string, Kind>
}
export const LISTS: ListConnection[] = [
  { match: ".shipment-payment-form table.table-gmp.table-striped", label: "문의내역", heads: ["상태", "문의 수집일", "제목"],
    kinds: { "문의 수집일": "date", "답변 전송일": "date" } },
  { match: "table.table-basic.table-v", label: "템플릿 선택", heads: ["템플릿 코드", "템플릿명", "등록일"], kinds: { 등록일: "date" } },
  { match: "table.table2", label: "알림톡 템플릿 선택", heads: ["템플릿 명", "등록 일"], kinds: { "등록 일": "date" } },
  { match: "table.table-gmp", label: "연동된 플러스친구", heads: ["플러스친구 ID", "연동일", "삭제"], kinds: { 연동일: "date" } },
  { match: ".dataTables_scrollBody > table.table-hover", label: "모델·브랜드 검색 결과", heads: ["적용"] },
  { match: "table.table-gmp", label: "판매자관리코드 중복확인", heads: ["판매자관리코드", "중복확인 결과"], kinds: { 상품상태: "status" } },
  { match: "#online_temporary_save", label: "임시저장 상품", heads: ["임시저장일", "상품명"], kinds: { 임시저장일: "date" } },
  { match: "#preStyleList table.table-gmp", label: "스타일 상품 SKU", heads: ["스타일상품", "SKU코드"], kinds: { 판매가: "money" } },
  { match: "table.table-gmp", label: "옵션 확인", heads: ["옵션명", "옵션값"] },
  { match: "table.modal-table-form", label: "큐텐 송장 출력", heads: ["쇼핑몰명", "주문건수(묶음건수)", "작업"] },
]
