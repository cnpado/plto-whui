# 처리 버튼: 행 선택이 필요한가 (2026-12-17)

> 적용: 「필수」는 머리말에서 빼고 표 도구 줄 「선택한 n건 처리 ▾」와 행 우클릭 메뉴의 「처리」 묶음(`ui/SelectionActions.tsx`)에만 둡니다. 「선택 사항」은 머리말과 그 메뉴 양쪽에, 「무관」과 표에 없는 버튼은 머리말에만 둡니다. 코드의 표는 `bridge/row-actions.ts`입니다.

머리말 처리 버튼(ERP `button.pui-order-btn`)마다 연결된 ERP 함수 본문을 읽어 구분했습니다. 버튼은 누르지 않았습니다.
- 확인 방법: 플토 번들 `index_7b02e8fb56b3408aad3c.js`에서 `$scope.함수=` 정의를 찾았습니다.
- 「필수」: 선택이 없으면 「선택된 주문(상품)이 없습니다」 같은 안내만 띄우고 멈춥니다.
- 「선택 사항」: 선택이 없으면 조건에 맞는 전체에 동작합니다.
- 「무관」: 선택과 상관없는 창을 엽니다.

같은 이름의 함수가 여러 화면 컨트롤러에 있으면 첫 정의를 봤습니다(†). 화면마다 다를 수 있습니다.

## 결제완료 (`order_shipment_payment_list`)

| 버튼 | ERP 함수 | 선택 |
|---|---|---|
| 주문확인 | sendOrder | 선택 사항: 없으면 목록 전체 |
| 배송지연전송 | delayedOrder | 필수 |
| 중복의심 주문 | openSuspiciousOrderSetting | 무관 |

## 신규 주문 (`order_shipment_order_list`)

| 버튼 | ERP 함수 | 선택 |
|---|---|---|
| SKU상품매칭 | mappingProd | 필수 |
| 출고지시 | unstoringOrder | 선택 사항: 없으면 출고 가능한 전체 |
| 배송지연전송 | delayedOrder | 필수 |
| 주문보류 | holdOrder | 필수 (신규주문 상태만) |
| 주문보류 해제 | releaseHoldOrder | 필수 (주문보류 상태만) |
| 발주서 발송 | sendPurchaseOrder | 선택 사항: 없으면 신규주문 전체 조건 |
| 중복의심 주문 | openSuspiciousOrderSetting | 무관 (중복의심 목록 창) |
| 배송일 변경 | updateHopeDate | 필수 |

## 출고 관리 (`order_shipment_unstoring_list`)

| 버튼 | ERP 함수 | 선택 |
|---|---|---|
| SKU상품매칭 | mappingProd | 필수 |
| 주문서인쇄 | orderPrint† | 필수 |
| 운송장출력 / 운송장재출력 | printInvoice† | 필수 |
| 출고완료 | orderFinish† | 선택 사항: 없으면 전체 신규주문 중 출고 가능 건 |
| 출고보류 | orderHold | 필수 |
| 출고보류 해제 | orderUnhold | 필수 |
| 배송지연전송 | delayedOrder | 필수 |
| 배송일 변경 | updateHopeDate | 필수 |

## 배송 관리 (`order_shipment_delivery_list`)

| 버튼 | ERP 함수 | 선택 |
|---|---|---|
| SKU상품매칭 | mappingProd | 필수 |
| 주문서인쇄 | orderPrint† | 필수 |
| 운송장 전송 | invoiceSender | 필수로 보임: 선택이 있을 때만 처리하고, 없을 때 분기가 보이지 않음 |
| 운송장재출력 | printInvoice† | 필수 |
| 배송일 변경 | updateHopeDate | 필수 |

## 쇼핑몰 상품 관리 (`online_product_list`)

모두 `prodAction(type)`입니다. `prodLinkageEdit`가 아니면 선택이 없을 때 「선택된 상품이 없습니다」로 멈춥니다.

| 버튼 | type | 선택 |
|---|---|---|
| 상품전송 | prodSend | 필수 |
| 부분수정 | prodEdit | 필수 |
| 판매중지 | prodStop | 필수 |
| 일시품절 | prodSoldOut | 필수 |
| 재판매 | prodStopCancel | 필수 |
| 판매기간변경 | prodExtension | 필수 |
| 상품동기화 | prodSync | 필수 |

## SKU상품 관리 (`prod_product_list`)

| 버튼 | ERP 함수 | 선택 |
|---|---|---|
| SKU 전송 | sendSku | 필수 |

## 처리 버튼이 없는 화면

- 풀필먼트 주문, 전체 주문 조회, 클레임 관리: 머리말 처리 버튼이 없습니다. (처음 조사 때 결제완료도 없다고 적었지만, 다시 보니 위 세 버튼이 있습니다.)
- 문의 관리도 없습니다. 답변·전송·삭제는 이미 행을 고를 때만 표 도구 줄에 나옵니다(`TableToolbar.tsx`).

## 표 도구 줄 (신규 주문)

라이브 화면의 ERP 도구 줄 항목(`row.action()`)이 부르는 함수를, 화면 컨트롤러에서 꺼낸 함수 본문(비동기 함수는 번들에서 괄호를 맞춰 자른 본문)으로 봤습니다.

| 메뉴 | 항목 | ERP 함수 | 선택 |
|---|---|---|---|
| 작업 ▾ | 주문복사 | copyOrder | 필수 |
| 작업 ▾ | 주문삭제 | deleteOrder | 필수 |
| 작업 ▾ | 주문분할 | divideBundle | 필수 |
| 작업 ▾ | 주문 선택분할 | divideBundleSelect | 필수 |
| 작업 ▾ | 주문 상세분할 | divideOrderDetail | 필수 |
| 작업 ▾ | 합포장 | modifyBundle | 필수 (묶음 2개 이상) |
| 작업 ▾ | 주문수량분할 | divideOrder | 필수 |
| 작업 ▾ | 판매금액 복구 | restoreSupplyPrice | 필수 |
| 작업 ▾ | 주문 정보 수정 | editOrder | 필수 |
| 작업 ▾ | SMS 발송 | sendModal | 선택 사항: 선택 건과 검색 결과 전체를 함께 넘긴다 |
| 작업 ▾ | 알림톡 발송 | altalkSend | 선택 사항: 선택 건을 넘기고, 없으면 빈 목록으로 연다 |
| 작업 ▾ | 알림톡 그룹 회원 추가 | altalkGroupMemAdd | 필수 |
| 엑셀 ▾ | 통합 엑셀 다운 | downloadIntegratedExcel | 선택 사항: 없으면 검색 조건 전체 |
| 추가 기능 ▾ | 판매금액 관리 | supplyPriceManager | 선택 사항: 규칙 관리 창. 선택 건이 있으면 넘긴다 |
| 추가 기능 ▾ | 상품명 관리 | prodNameManager | 선택 사항: 규칙 관리 창. 선택 건이 있으면 넘긴다 |
| 추가 기능 ▾ | 사용자태그 관리 | (태그 목록 창) | 무관 |
| 규칙 사은품 ▾ | 전체 분배 | matchingGift("all") | 무관 (전체) |
| 규칙 사은품 ▾ | 선택 분배 | matchingGift("select") | 필수 |
| 규칙 사은품 ▾ | 선택 삭제 | matchingDeleteGift | 필수 |
| 배송처 일괄지정 ▾ | (배송처 목록) | changeDepot | 필수 |
| 데이터 정렬 | | multiSort | 무관 |

작업 ▾의 주문관리·고객관리 항목은 행 우클릭 메뉴의 「주문관리」「고객관리」와 같은 ERP 메뉴입니다.

## 아직 보지 않은 것

다른 화면의 도구 줄 항목은 [action-taxonomy-2026-12-17.md](action-taxonomy-2026-12-17.md) 1장에 정리했습니다.
