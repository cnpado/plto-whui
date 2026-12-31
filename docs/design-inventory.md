# 직원 업무별 화면 대장

2026-12-31 시작점은 `origin/main`을 `dev`로 빨리 감기 병합한 **`39f8bcc1e195492d4924ff2ed96117412b93d375`** 이다. 시작점의 시험 532건, 미리보기 30종 716상태를 기준으로 삼았다. 배포와 PR은 포함하지 않는다.

## 범위와 세는 법

직원의 동작 12가지에 화면·패널·팝오버 등 95개 단위를 연결했다. 메뉴 경로 48개와 등록 경로 1개, 선택 처리·버튼 91종(유형별 패턴 포함), 식별한 원본 컨트롤러 19종, 창 안 표 39개, UI와 연결부의 TSX 파일 110개를 역대조했다. 한 창을 여러 곳에서 열거나 여러 동작을 한 창에서 하므로 이 수들은 더하지 않는다.

‘틀’에는 직원이 보는 배치와 그 자리를 그리는 대표 부품을 적었다. ‘구현’은 src/ui 기준 파일명이며 content·bridge·components는 src 기준이다. 비교 예시는 같은 화면의 대표 상태를 가리킨다. 조사 이력 카드와 로딩·선택·오류 등 상태를 각각 별도 화면으로 세지 않는다. [재조사 결과와 남은 차이](design-decisions.md)에서 확인 범위를 볼 수 있다.

실행 경로는 `erp-shell` → 메뉴·업무 탭, `content/main` → 검색과 표, `row-actions` → 도구 줄·우클릭, `modal-takeover`·`takeover-dialogs` → 작업 창, `detail-dialog` → 원본 양식, `table-connections` → 창 안 표다. 대장은 [정의](../scripts/design-map.mjs)와 이 경로에서 다시 만든다. `node scripts/design-inventory.mjs --write`로 갱신하고 `npm run preview:states`로 예시와 배포 모듈을 대조한다.

확장 프로그램 알림은 `background.ts`가 브라우저 기본 알림으로 표시한다. 업데이트는 적용 동작으로 이어지며 멘션과 클레임은 알림을 보낸 탭의 해당 목록으로 이동한다. 브라우저가 그리는 알림은 별도 whUI 창으로 세지 않고 도착 화면에 여는 경로를 적었다.

권한에 따라 추가되는 미등록 메뉴(가격비교 등), 주소 없는 바로가기, 원격에서 새로 주는 하위 메뉴·행 링크와 다른 주소의 iframe 내부는 저장소로 이름을 열거할 수 없다. 이들은 각각 **원본 이동**, **메뉴에서 골라 실행**, **원본 양식에서 고치기**로 분류한다. 숨겨진 작업을 만들지 않는다. 원본의 일반 창·안내·표 외곽에는 같은 규칙을 적용한다. 확장 코드와 권한 표본의 대조 결과이며 플토 서버의 모든 계정을 직접 방문한 기록은 아니다.

## 동작별 비교

공통은 업무 차이가 없어 하나의 방식을 쓰는 자리다. 플토 연결에 따른 시각 차이와 근거 없는 차이는 없애고, 업무상 필요한 입력·검증은 정해진 본문 또는 원본 슬롯에만 둔다.

| 묶음 | 판단할 것 | 발생 원인과 이전 차이 | 부품·조작·문구·상태 기준 | 업무상 다른 이유 |
| --- | --- | --- | --- | --- |
| 이동 | 어디로 가나 | 플토 연결 · 레일은 링크, 업무 탭은 화면 이름, 행은 원본 메뉴를 직접 읽었다. | 같은 경로·사용 가능 여부·실행 함수를 넘긴다. 메뉴와 탭에서 같은 이름을 표시한다. | 열린 업무의 순서·고정·닫기는 업무 탭만 담당한다. |
| 찾기 | 무엇을 어디에서 찾나 | 이유 없음 · 같은 검색에 입력 지우기, 아이콘과 검색 중 표시가 달랐다. 플토 연결에 따라 검색 범위도 코드에 숨었다. | SearchInput과 검색 대상 이름을 쓴다. 조회 중·결과 없음·실패를 구분한다. | 원격 조회는 기존 제출·페이지 순서를 지킨다. 열린 목록 안에서 거를 때는 즉시 반영한다. |
| 거르기 | 목록에서 무엇을 남기나 | 플토 연결 · 상태, 유형, 날짜와 열 값의 코드가 달라 선택지 렌더링이 갈렸다. | 내용을 바꾸면 밑줄 탭, 범위를 좁히면 전체부터 시작하는 칩, 조건 편집은 팝오버에 둔다. | 여러 계정은 적용 전 임시 선택을 두고 밖에 남은 선택도 센다. 기간은 달력이 필요하다. |
| 고르기 | 무엇을 고르나 | 이유 없음 · 목록 줄, 값 선택과 검색 결과에 서로 다른 배경·간격·선택 표시를 썼다. | 목록 줄은 ListButton, 여러 건은 Checkbox, 값은 ToggleGroup·RadioItem·SimpleSelect, 후보 검색은 SearchPopover로 고른다. | 계층은 가지와 접기, 순서는 끌기, 이미지 선택은 실제 그림이 필요하다. |
| 훑기 | 열과 줄을 어떻게 읽나 | 플토 연결 · 검색 표, 창 안 그리드, HTML 표가 각기 다른 셀·쪽 이동·상태 값을 썼다. | 열 정의와 행, 선택, 상태를 넘긴다. 표 토큰과 페이지 이동·상태·로딩·빈 결과를 공유한다. | 대용량은 가상 행과 폭 저장, 묶음은 대표와 하위 줄, 입력·인쇄·바코드는 원본 구조를 유지한다. |
| 읽기 | 선택한 한 건에서 무엇을 보나 | 플토 연결 · 주문, 상품, 문의·작업 패널의 열기와 접기 및 제목에 플토 판단이 섞였다. | 목록 옆 상세, 머리와 탭, 보조 정보와 로그를 같은 위치에 둔다. 값·작업·내용은 밖에서 넣는다. | 원본 답변 작성·결과 상자와 쇼핑몰별 양식은 바인딩을 유지한 채 지정한 자리에 둔다. |
| 고치기 | 무엇을 입력하거나 바꾸나 | 플토 연결 · 필드와 저장 방식이 달라 셀, 상세 값, 원본 양식마다 라벨·오류·취소가 갈렸다. | 공용 입력·오류·수정 표시, 변경 전후 줄, 하단 저장 줄과 이탈 확인을 쓴다. | 즉시 입력은 칸 안에서, 묶음 범위·주소는 옆에서 고친다. 검증·편집기와 등록 단계는 원본이 맡는다. |
| 비교 | 원래 값과 후보 중 무엇을 쓰나 | 이유 없음 · 좌우 패널 여백, 참고 목록 제목과 비었을 때 위치가 달랐다. | 한 대상의 정보·조건을 한 회색 면에 모으고 주 작업을 흰 면에 둔다. | 송장 분할, 이미지 순서, SKU 대조, 원가·끝수 계산은 각각의 본문에만 둔다. |
| 검토 | 어디까지 바뀌나 | 이유 없음 · 같은 전후 값과 대상 수를 별도 창·목록에서 반복 배치했다. | 제목 다음에 대상 수와 범위, 변경 줄, 실행에 영향을 주는 경고, 취소와 주 동작 순이다. | 다른 페이지 선택, 함께 저장하는 상품, 가격 확인과 분할 포장은 실제 적용 범위 그대로 표시한다. |
| 실행 | 무엇을 실행하나 | 플토 연결 · 같은 동작이 도구 줄, 우클릭, 원본 버튼마다 따로 구성됐다. | 동일한 작업 정의를 메뉴와 버튼에서 사용한다. 되묻기는 ConfirmDialog에 넘기고 처리 중 중복 실행을 막는다. | 계정별 권한·상태와 원본 검사, 묶음 처리 순서, 발송 전 확인은 연결에 남긴다. |
| 결과 | 끝났나, 무엇을 해야 하나 | 이유 없음 · 다시 읽기, 실패와 일부 반영, 처리 중 안내에 크기와 문구 차이가 있었다. | 처음 불러오기·이전 결과·빈 목록·실패를 나눈다. 작업 결과는 건수와 후속 동작, 알림은 Notice로 통일한다. | 반영 여부 미확인은 실패와 다르다. 자동 재전송하지 않고 확인 절차와 수정한 값을 유지한다. |
| 설정 | 다음에도 쓸 값을 어떻게 남기나 | 이유 없음 · 설정 구역 제목, 값 목록, 취소와 저장, 인증 정보 폐기 위치가 달랐다. | 같은 구역 제목, 라벨, 필드·상태와 적용 줄을 쓴다. 표 설정은 보고 있는 표 옆에서 연다. | 권한·비밀 값·주문별 저장 배치와 기존 저장 키를 공유하지 않는다. |

## 전체 메뉴와 업무 탭

| 화면 | 경로 | 동작 | 틀 | 열·연결 |
| --- | --- | --- | --- | --- |
| 결제완료 | main.order_shipment_payment_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 주문 행·우클릭·상세 |
| 신규주문 | main.order_shipment_order_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 주문 행·우클릭·상세 |
| 출고관리 | main.order_shipment_unstoring_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 주문 행·우클릭·상세 |
| 배송관리 | main.order_shipment_delivery_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 주문 행·우클릭·상세 |
| 물류배송 주문 조회 | main.order_shipment_fulfillment_order_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 주문 행·우클릭·상세 |
| 전체 주문 조회 | main.order_shipment_integrated_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 주문 행·우클릭·상세 |
| 클레임주문 관리 | main.order_shipment_claim_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 주문 행·우클릭·상세 |
| 문의 | main.order_customer_inquiry_list | 찾기 거르기 훑기 고르기 읽기 실행 | 업무 목록 | 원본 상세 슬롯 |
| 작업 관리 | main.work | 찾기 거르기 훑기 고르기 읽기 실행 | 업무 목록 | 원본 상세 슬롯 |
| 쇼핑몰 상품 관리 | main.online_product_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 상품·분류·메모 |
| SKU상품 관리 | main.prod_product_list | 찾기 거르기 훑기 고르기 읽기 고치기 실행 | 업무 목록 | 상품·분류·메모 |
| 주문 SKU상품 매칭 | main.order_shipment_mapping | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 매칭규칙 관리 | main.order_shipment_mapping_rule | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 사은품규칙 관리 | main.order_shipment_gift_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| SKU세트 상품 관리 | main.prod_set_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| SKU재고 현황 | main.stock_inventory_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 입/출고 내역 | main.stock_inventory_inout | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 배송처 관리 | main.stock_warehouse_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 매입처 관리 | main.settings_supplier_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 템플릿 관리 | main.setForm_template_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 정산 현황 | main.calculate_state_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 상세내역 | main.calculate_detail_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 주문관리 정산 | main.calculate_order_list | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 사용자 관리 | main.configs_user | 찾기 거르기 훑기 고르기 실행 | 목록 | 공용 검색 표가 있으면 같은 표, 입력이 묶인 행은 원본 |
| 주문 SKU 매칭 내역 | main.log_map_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 삭제 내역 관리 | main.log_del_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 주문 엑셀 다운로드 | main.log_excel_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 상품자동품절 내역 | main.log_auto_soldout_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 재고할당 규칙 내역 | main.log_stock_alloc_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 바코드 출고 내역 | main.log_barcode_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 주문 수동변경 내역 | main.log_order_status_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 환경설정 변경 내역 | main.log_configs_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 스케줄러 변경 내역 | main.log_configs_scheduler | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| 사용자 접속 내역 | main.user_connect_history | 찾기 거르기 훑기 읽기 | 목록 | 내역 열과 원본의 조회 기간 유지 |
| SKU상품 매칭 | main.online_prod_match | 찾기 고르기 비교 실행 | 원본 | 두 표 간 매칭·단계 의존 또는 원본 상세 편집 |
| 쇼핑몰 상품 가져오기 | main.prodScrap_match_list | 찾기 고르기 비교 실행 | 원본 | 두 표 간 매칭·단계 의존 또는 원본 상세 편집 |
| 카테고리 템플릿 관리 | main.settings_category | 찾기 고르기 비교 실행 | 원본 | 두 표 간 매칭·단계 의존 또는 원본 상세 편집 |
| 판매통계 | main.summary | 읽기 훑기 | 원본 | 원본 집계 차트·분석 결과·이용 내역 |
| 키워드 최적화 | main.keyword_analysis | 읽기 훑기 | 원본 | 원본 집계 차트·분석 결과·이용 내역 |
| 카운트 내역 | main.pay_count_list | 읽기 훑기 | 원본 | 원본 집계 차트·분석 결과·이용 내역 |
| 결제 내역 | main.pay_history | 읽기 훑기 | 원본 | 원본 집계 차트·분석 결과·이용 내역 |
| 쇼핑몰 계정관리 | main.settings_shop_account | 찾기 고르기 고치기 설정 | 원본 | 플토 계정·결제·배송·스케줄의 원본 인증과 저장 |
| 택배관리 | main.settings_delivery | 찾기 고르기 고치기 설정 | 원본 | 플토 계정·결제·배송·스케줄의 원본 인증과 저장 |
| 환경설정 | main.configs_system | 찾기 고르기 고치기 설정 | 원본 | 플토 계정·결제·배송·스케줄의 원본 인증과 저장 |
| 회사 정보 관리 | main.configs_admin | 찾기 고르기 고치기 설정 | 원본 | 플토 계정·결제·배송·스케줄의 원본 인증과 저장 |
| 내 정보 관리 | main.configs_master_edit | 찾기 고르기 고치기 설정 | 원본 | 플토 계정·결제·배송·스케줄의 원본 인증과 저장 |
| 스케줄러 | main.scheduler | 찾기 고르기 고치기 설정 | 원본 | 플토 계정·결제·배송·스케줄의 원본 인증과 저장 |
| 결제 수단 관리 | main.pay_method_list | 찾기 고르기 고치기 설정 | 원본 | 플토 계정·결제·배송·스케줄의 원본 인증과 저장 |
| 쇼핑몰 상품 등록 | main.online_product_add | 고르기 고치기 실행 | 원본 양식 | 단계별 등록과 참고 상품 |

## 화면 이동

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 레일과 전체 메뉴·하위 묶음 | 좌측 레일·☰ | 이동 찾기 | 메뉴 · MenuDrawer | shell/Shell shell/Rail shell/MenuDrawer content/main | [order](../previews/menu.html#only-order) [limited](../previews/menu.html#only-limited) [menu](../previews/shell.html#only-menu) | 공통 |
| 화면 찾기 | ☰·화면 찾기 | 찾기 이동 | 찾기 창 · WorkDialog | shell/ScreenSearch | [search-word](../previews/menu.html#only-search-word) [search-none](../previews/menu.html#only-search-none) | 공통 |
| 업무 탭·고정·우클릭·더보기 | 업무 탭 줄 | 이동 설정 | 업무 탭 · WorkTabs | shell/WorkTabs shell/PinButton | [tabs](../previews/shell.html#only-tabs) [tab-return](../previews/shell.html#only-tab-return) | 동시에 연 업무를 고정하고 순서를 바꾼다. |
| 업무 탭 관리·고정 목록·열린 업무 | 업무 탭 더보기 | 찾기 고르기 이동 설정 | 목록 · ListButton | shell/WorkTabs | [manage](../previews/shell.html#only-manage) [manage-empty](../previews/shell.html#only-manage-empty) | 공통 |
| 현재 탭·세션·전환 실패 안내 | 탭 다시 선택·전환 | 결과 | 알림 · TabNotice | shell/TabNotice | [current](../previews/tabs.html#only-current) [session](../previews/tabs.html#only-session) [failed](../previews/tabs.html#only-failed) | 공통 |
| 홈·공지·잠금·로그아웃·이용료 결제 | 레일·계정·설정 | 이동 실행 | 원본 | shell/Shell | 원본 전용 | 로그인 세션과 결제·공지는 외부 페이지 또는 원본이 담당한다. |
| 도움말·영상·채팅·입점·전화·문의·AI | 레일 아래 도움말 | 고르기 이동 | 메뉴 · HelpMenu | shell/Shell | 원본 전용 | 표시 가능한 외부 링크와 읽지 않은 수는 플토가 정한다. |
| 퀵수집·퀵등록 | 바로가기 | 고르기 실행 | 원본 창 | shell/WorkTabs | [quick](../previews/shell.html#only-quick) [quick-off](../previews/shell.html#only-quick-off) | 원본 버튼의 권한·대상 선택과 실행 단계를 그대로 사용한다. |
| 퀵수집 설정 | 퀵수집 옆 톱니바퀴 | 고르기 고치기 | 원본 창 | shell/WorkTabs | [quick](../previews/shell.html#only-quick) [quick-disabled](../previews/shell.html#only-quick-disabled) [quick-hidden](../previews/shell.html#only-quick-hidden) | 계정별 설정 저장과 창 열기는 플토가 맡는다. |
| 판매자센터·계정 즐겨찾기 | 바로가기·주문재확인 | 찾기 거르기 고르기 이동 | 팝오버 · Popover | SellerCenter | [seller](../previews/shell.html#only-seller) [seller-star](../previews/shell.html#only-seller-star) [seller-no-match](../previews/shell.html#only-seller-no-match) | 공통 |
| 원래 화면·원래 표 전환과 의견 | 레일·표 도구·우클릭 | 고르기 고치기 실행 | 입력 창 · WorkDialog | FallbackReason FallbackPhone | [reason](../previews/shell.html#only-reason) [reason-close](../previews/shell.html#only-reason-close) [off](../previews/shell.html#only-off) | 의견 없이 전환과 작성 취소는 다른 결정이다. |
| 버전·업데이트 안내 | 레일·새로고침·브라우저의 업데이트 알림 | 읽기 실행 결과 | 결과 창 · WorkDialog | UpdateDialog | [update](../previews/shell.html#only-update) [update](../previews/settings.html#only-update) | 공통 |

## 조회와 표

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 화면 제목·검색어·상세검색·원본 조건 | 목록 위 | 찾기 거르기 실행 | 검색 줄 · PageHeader | shell/PageHeader | [search](../previews/shell.html#only-search) [search-clear](../previews/shell.html#only-search-clear) | 원본 상세검색은 조건과 조회 결합을 유지한다. |
| 기간·프리셋·시작과 끝 날짜 | 머리말 기간 | 거르기 고르기 | 팝오버 · Calendar | shell/PageHeader | [date](../previews/selection.html#only-date) | 공통 |
| 유형 탭·상태와 건수·쇼핑몰 | 목록 위 | 거르기 훑기 | 목록 · TypeTabs·StatusRow | shell/TypeTabs shell/StatusRow WorkCount | [orders](../previews/tables.html#only-orders) [inquiry](../previews/tables.html#only-inquiry) [status](../previews/dispatch.html#only-status) | 공통 |
| 업무 표·쇼핑몰 계정 표시·고정 열·열 이동과 폭·쪽 이동 | 메뉴·업무 탭 | 훑기 고르기 읽기 | 업무 목록 · OrderTable | Workspace OrderTable TablePager Cell MemoImportant CopyButton bridge/grid-cell | [orders](../previews/tables.html#only-orders) [products](../previews/tables.html#only-products) [inquiry](../previews/tables.html#only-inquiry) [work-detail](../previews/tables.html#only-work-detail) | 가상 스크롤과 저장한 열 배치·폭을 유지한다. |
| 도구 줄·추가 작업·엑셀·관리·메시지·더보기 | 표 위 | 고르기 실행 | 메뉴 · MenuItems | TableToolbar SelectionActions bridge/action-model | [action-menu](../previews/tables.html#only-action-menu) [selected](../previews/tables.html#only-selected) [product-selected](../previews/tables.html#only-product-selected) | 공통 |
| 선택 처리·행 우클릭·하위 메뉴·이 행만 | 표 도구·행 우클릭 | 고르기 검토 실행 | 메뉴 · MenuItems | RowContextMenu SelectionActions bridge/action-model | [action-context](../previews/tables.html#only-action-context) [menu-many](../previews/selection.html#only-menu-many) [menu-product](../previews/selection.html#only-menu-product) [order-pages-menu](../previews/tables.html#only-order-pages-menu) | 공통 |
| 열 필터·숨긴 열·법인·검색 결과 밖 선택 | 열 제목·필터 추가 | 찾기 거르기 고르기 | 팝오버 · Popover | HeaderFilter CorpChip | [order-filter](../previews/tables.html#only-order-filter) [order-filter-search](../previews/tables.html#only-order-filter-search) [order-filter-empty](../previews/tables.html#only-order-filter-empty) | 공통 |
| 표 설정·강조 규칙·주문 열 찾기와 배치 | 표 설정 | 찾기 고르기 설정 | 팝오버 · Popover | TableSettings OrderLayoutSettings | [order-layout](../previews/tables.html#only-order-layout) [order-layout-search](../previews/tables.html#only-order-layout-search) | 공통 |
| 데이터 정렬·노출 항목·수정 모드 | 표 설정·주문 정보 수정 | 고르기 고치기 설정 | 원본 창 | TableSettings | 원본 전용 | 플토가 열과 정렬 값을 저장하고 수정 모드의 실제 입력칸을 읽는다. |
| 함께 배송되는 상품·합포장·연관 상품 | 묶음 표시·연관 링크 | 읽기 비교 | 팝오버 · RelatedPopover | RelatedPopover OrderTable | [related](../previews/tables.html#only-related) [order-bundle](../previews/tables.html#only-order-bundle) | 공통 |
| 칸 전체 내용·도움말·잘린 문구 | 칸·도움 아이콘 | 읽기 | 팝오버 · Hint | Hint Cell | [order-width](../previews/tables.html#only-order-width) | 공통 |
| 상태 점·배지·표시 이름 | 표·상세 | 훑기 읽기 | 표 안 · StatusBadge | StatusBadge | [order-all](../previews/status-colors.html#only-order-all) [sale-all](../previews/status-colors.html#only-sale-all) [stock-all](../previews/status-colors.html#only-stock-all) [inquiry-all](../previews/status-colors.html#only-inquiry-all) [work-all](../previews/status-colors.html#only-work-all) [claim-all](../previews/status-colors.html#only-claim-all) [mixed](../previews/status-marks.html#only-mixed) [waiting](../previews/status-marks.html#only-waiting) | 공통 |
| 조회 중·갱신·빈 목록·실패와 다시 시도 | 조회·쪽 이동 | 훑기 결과 | 목록 · Skeletons·EmptyState | Skeletons EmptyState RefreshButton | [loading](../previews/tables.html#only-loading) [filtered](../previews/tables.html#only-filtered) [empty](../previews/tables.html#only-empty) [failed](../previews/tables.html#only-failed) | 공통 |
| 창 안 결과 표·선택 목록 | 원본 창·시스템 관리 | 훑기 고르기 | 창 안 표 · DataTable | DataTable content/connected-tables bridge/embedded-table | [deployment](../previews/settings.html#only-deployment) | 검색된 원본 행의 동작은 원래 요소에 연결한다. |
| 대표·하위 줄을 묶은 표 | 가격 조정·처리 내역 | 훑기 고르기 비교 | 묶음 표 · GroupTable | GroupTable | [picked](../previews/price-adjust.html#only-picked) [runs](../previews/price-adjust.html#only-runs) | 묶음 전체를 고르거나 하위 줄만 고른다. |

## 주문·상품 고치기

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 주문 정보·상품·구매자·수령자·배송·결제 | 주문 행·상세 열기 | 읽기 비교 고치기 | 옆 패널 · DetailLayout | Workspace DetailPanel PanelHeader | [detail](../previews/tables.html#only-detail) [order-address](../previews/tables.html#only-order-address) | 공통 |
| 상품·SKU 메모와 로그 | 상품 행의 메모 열·접은 뒤 표 도구 줄 | 읽기 고치기 | 옆 패널 · DetailLayout | ProductSheet ActivityPanel PanelHeader bridge/grid-memo | [product-memo](../previews/tables.html#only-product-memo) [product-log](../previews/tables.html#only-product-log) [product-collapsed](../previews/tables.html#only-product-collapsed) [sku-memo](../previews/tables.html#only-sku-memo) [memo](../previews/product-form.html#only-memo) [log](../previews/product-form.html#only-log) | 상품은 메모 열에서 대상을 고른 뒤에만 상세를 붙인다. 상품 전체 양식은 원본 창에서 연다. |
| 문의 본문과 답변·작업 결과 | 문의·작업 행 | 읽기 고치기 결과 | 옆 패널 · DetailLayout | ServiceSheet PanelHeader bridge/grid-workspace | [inquiry-detail](../previews/tables.html#only-inquiry-detail) [inquiry-summary](../previews/tables.html#only-inquiry-summary) [work-detail](../previews/tables.html#only-work-detail) | 원본 답변 전송과 작업 결과 요소를 슬롯으로 옮긴다. |
| 원본 주문 상세·상품·메모·로그 탭 | 주문 상세·우클릭 | 읽기 고치기 검토 실행 | 원본 양식 | content/detail-dialog DetailPanel ActivityPanel | [detail](../previews/tables.html#only-detail) | 수량·금액·배송과 검증을 함께 다루는 원본 창을 유지한다. 예시는 옆 패널이다. |
| 표에서 바로 수정·유효성 안내 | 주문·통합 출고·상품·SKU 칸 | 고치기 | 표 안 · InlineEditor | OrderTable InlineEditor bridge/grid-editing bridge/product-edits | [order-edit](../previews/tables.html#only-order-edit) [product-edit](../previews/tables.html#only-product-edit) [order-invalid](../previews/tables.html#only-order-invalid) [product-invalid](../previews/tables.html#only-product-invalid) [sku-draft](../previews/tables.html#only-sku-draft) | 합포장 대상 수, 상품 가격 권한·저장 보류와 읽기 전용 열 건너뛰기를 입력 방식과 분리한다. |
| 상세 값·주소·합포장 범위 수정 | 상세·표의 수정 | 고치기 검토 | 칸 옆 입력 · CellEditor | CellEditor EditRow bridge/grid-edit | [default](../previews/address.html#only-default) [bundle](../previews/address.html#only-bundle) [empty](../previews/address.html#only-empty) | 공통 |
| 주소·우편번호 검색과 쪽 이동 | 주소 수정·원본 주소 찾기 | 찾기 고르기 | 찾기 창 · WorkDialog | AddressSearch content/takeover-dialogs | [many](../previews/address-search.html#only-many) [moving](../previews/address-search.html#only-moving) [open](../previews/address.html#only-open) | 공통 |
| 수정 건수·저장·취소·결과 다시 열기 | 주문·상품 표 아래 | 검토 실행 결과 | 작업 줄 · SheetEditBar | SheetEditBar EditBar ProductSheet | [order-pages](../previews/tables.html#only-order-pages) [product-draft](../previews/tables.html#only-product-draft) [order-saved](../previews/tables.html#only-order-saved) | 공통 |
| 주문 저장·다른 페이지·묶음 확인 | 주문 수정 저장 | 검토 실행 | 검토 창 · ReviewDialog | EditBar SaveReview | [order](../previews/confirmations.html#only-order) [order-bundle-review](../previews/tables.html#only-order-bundle-review) [order-pages-away](../previews/tables.html#only-order-pages-away) | 공통 |
| 상품 저장·판매가 확인과 개별 되돌리기 | 상품 수정 저장 | 검토 실행 | 검토 창 · ReviewDialog | ProductSaveDialog SaveReview | [product](../previews/confirmations.html#only-product) [product-prices](../previews/tables.html#only-product-prices) | 공통 |
| 반영·일부·미확인·재조회·미확인 행 보호 | 저장 결과 | 결과 검토 | 결과 창 · ReviewDialog·SheetEditBar | EditBar ProductSheet | [mismatch](../previews/confirmations.html#only-mismatch) [unverified](../previews/confirmations.html#only-unverified) [product-partial](../previews/tables.html#only-product-partial) [product-unknown](../previews/tables.html#only-product-unknown) | 주문은 결과 창에서 보류 건을 확인하고 상품은 탭별 작업 줄에서 미확인 행을 확인한다. 두 경로 모두 확인 전까지 초안을 지킨다. |
| 실행·저장 방식·삭제·되돌리기·이탈 확인 | 창·작업 줄·탭 | 검토 실행 | 확인 창 · ConfirmDialog | AskHost ConfirmDialog LeaveDialog DialogFrame DialogTitle DialogFooter | [ask-revert](../previews/confirmations.html#only-ask-revert) [ask-template](../previews/confirmations.html#only-ask-template) [leave](../previews/confirmations.html#only-leave) [notify](../previews/confirmations.html#only-notify) | 공통 |

## 출고·송장·클레임

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 통합 출고 목록·출고 탭과 상태 | 주문 목록 출고 | 거르기 훑기 고르기 | 업무 목록 · OrderTable·DetailLayout | Dispatch DispatchTabs Workspace OrderTable | [all](../previews/dispatch.html#only-all) [stages-filtered](../previews/dispatch.html#only-stages-filtered) [across-pages](../previews/dispatch.html#only-across-pages) | 공통 |
| 출고 탭 추가·수정·조건 값·겹침·삭제 | 출고 탭 관리 | 설정 고르기 검토 실행 | 입력 창 · WorkDialog | DispatchEditor | [add](../previews/dispatch.html#only-add) [conditions](../previews/dispatch.html#only-conditions) [edit-overlap](../previews/dispatch.html#only-edit-overlap) [delete](../previews/dispatch.html#only-delete) | 공통 |
| 주문 상태별 선택·다시 확인·처리 | 출고 선택 작업 | 거르기 검토 실행 결과 | 작업 줄 · DispatchFlow | DispatchFlow | [stages-selected](../previews/dispatch.html#only-stages-selected) [check-changed](../previews/dispatch.html#only-check-changed) [mixed-work](../previews/dispatch.html#only-mixed-work) | 공통 |
| 주문보류·출고보류 사유 | 선택 처리·출고 | 고치기 실행 결과 | 입력 창 · WorkDialog | OrderStatusDialogs | [hold-order](../previews/order-status.html#only-hold-order) [hold-unstoring](../previews/order-status.html#only-hold-unstoring) [hold-unsure](../previews/order-status.html#only-hold-unsure) | 공통 |
| 출고지시·묶음 방식과 기억 | 선택 처리·출고 | 고르기 실행 결과 | 입력 창 · WorkDialog | OrderStatusDialogs | [instruct-selected](../previews/order-status.html#only-instruct-selected) [instruct-all](../previews/order-status.html#only-instruct-all) | 공통 |
| 송장 파일 넣기·차수·직전 엑셀·최소화 | 통합 엑셀·송장 등록 | 고르기 실행 결과 | 단계 패널 · DialogContent | Shipments ShipmentViews | [order](../previews/shipments.html#only-order) [rounds](../previews/shipments.html#only-rounds) [linked](../previews/shipments.html#only-linked) | 공통 |
| 송장 비교·후보 찾기·포장 선택·분할 | 송장 검토 | 비교 찾기 고르기 검토 | 단계 패널 · DialogContent | Shipments ShipmentReview | [review](../previews/shipments.html#only-review) [candidates](../previews/shipments.html#only-candidates) [pack](../previews/shipments.html#only-pack) [split](../previews/shipments.html#only-split) | 택배사마다 필수 값과 포장 단위가 다르다. |
| 접수·미확인·반영 확인·메모 재기록 | 송장 접수 | 실행 결과 | 단계 패널 · DialogContent | Shipments ShipmentViews | [waiting](../previews/shipments.html#only-waiting) [unknown](../previews/shipments.html#only-unknown) [done](../previews/shipments.html#only-done) | 공통 |
| 클레임 목록·미처리와 전체·신규 알림 | 업무 줄·오른쪽 아래·브라우저의 클레임 알림 | 거르기 읽기 이동 결과 | 팝오버 · ClaimMenu | shell/ClaimCenter ClaimMenu | [list](../previews/claims.html#only-list) [list-all](../previews/claims.html#only-list-all) [one](../previews/claims.html#only-one) [group](../previews/claims.html#only-group) [failed](../previews/claims.html#only-failed) [levels](../previews/alerts-levels.html#only-levels) [claim](../previews/alerts.html#only-claim) [claim-calm](../previews/alerts.html#only-claim-calm) [compare](../previews/alerts-bar.html#only-compare) [news-closed](../previews/alerts-news.html#only-news-closed) [news-open](../previews/alerts-news.html#only-news-open) | 공통 |
| 취소·중단 경고와 주문 표시 | 주문·출고·알림 | 읽기 결과 | 알림 · Notice | ClaimStop | [alert-self](../previews/claims.html#only-alert-self) [cancels](../previews/claims.html#only-cancels) | 공통 |
| 재확인 목록·미룬 사유 | 클레임 버튼 안의 재확인 목록 | 고르기 읽기 | 팝오버 · ClaimMenu | ClaimMenu shell/RecheckFlow Recheck | [menu-list](../previews/recheck.html#only-menu-list) [menu-button](../previews/recheck.html#only-menu-button) | 공통 |
| 주문재확인·판매처·배송·나중에 | 재확인 처리 | 비교 고르기 검토 실행 결과 | 조건과 본문 · WorkDialog·TaskColumns | Recheck | [open](../previews/recheck.html#only-open) [pick](../previews/recheck.html#only-pick) [confirm](../previews/recheck.html#only-confirm) [save-failed](../previews/recheck.html#only-save-failed) | 단계와 처리 이력을 함께 본다. |

## 연락·메모

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 전화 걸기·주문자와 수령자·문자 입력·계정 | 전화번호·문자 | 고르기 고치기 검토 실행 | 팝오버 · Popover | ContactActions | [compose](../previews/states.html#only-compose) [accounts](../previews/states.html#only-accounts) [orderer-replaced](../previews/states.html#only-orderer-replaced) | 공통 |
| 문자 전송 결과·재시도·확인 필요 | 문자 전송 | 결과 | 팝오버 · Popover | ContactActions | [sent](../previews/states.html#only-sent) [retryable](../previews/states.html#only-retryable) [unknown](../previews/states.html#only-unknown) | 공통 |
| 업무 줄 메모 버튼·태그·알림·접속 | 업무 탭 옆 | 이동 결과 | 알림 · WorkButton | MemoTabButton MemoImportant WorkCount | [memo-tag](../previews/claims.html#only-memo-tag) [memo-offline](../previews/claims.html#only-memo-offline) [signals](../previews/memos.html#only-signals) | 공통 |
| 공동 메모·일반·전화상담·주문·상품·공지 | 메모 버튼·브라우저의 멘션 알림 | 찾기 거르기 읽기 | 시트 · MemoSheet | TeamMemos MemoSheet | [general](../previews/memos.html#only-general) [calls](../previews/memos.html#only-calls) [orders](../previews/memos.html#only-orders) [products](../previews/memos.html#only-products) [notices](../previews/memos.html#only-notices) [memo](../previews/alerts.html#only-memo) | 공통 |
| 새 메모·비공개·멘션·대화·수정·삭제 | 공동 메모·상세 | 고치기 실행 결과 | 시트 · MemoSheet | TeamMemos MemoComposer MemoActions | [new](../previews/memos.html#only-new) [mention](../previews/memos.html#only-mention) [private](../previews/memos.html#only-private) [edit](../previews/memos.html#only-edit) [delete](../previews/memos.html#only-delete) | 공통 |
| 고정·미완료·완료 확인 | 메모 상태 | 고르기 검토 실행 | 팝오버 · Popover | MemoImportant | [pin](../previews/memos.html#only-pin) [complete-confirm](../previews/memos.html#only-complete-confirm) | 공통 |
| 주문·상품의 메모와 로그·등록 확인 | 상세 패널·원본 상세 탭 | 읽기 고치기 실행 결과 | 옆 패널 · Memos | ActivityPanel bridge/grid-activity | [memo](../previews/product-form.html#only-memo) [log](../previews/product-form.html#only-log) [memo-unknown](../previews/tables.html#only-memo-unknown) [memo-failed](../previews/tables.html#only-memo-failed) | 공통 |
| 주문 연결·여러 줄·접수 설정과 기록 | 공동 메모의 주문 연결 | 찾기 고르기 비교 검토 실행 | 시트 · MemoSheet | TeamMemos MemoOrderSummary | [link](../previews/memos.html#only-link) [link-lines](../previews/memos.html#only-link-lines) [mismatch](../previews/memos.html#only-mismatch) [history](../previews/memos.html#only-history) | 공통 |
| 수신 알림·최근 통화·전화상담·대상 찾기 | 전화·메모 | 찾기 고르기 고치기 비교 실행 결과 | 시트 · MemoSheet | PhoneDesk MemoOrderSummary MemoSheet | [phone](../previews/claims.html#only-phone) [consult](../previews/memos.html#only-consult) [consult-lines](../previews/memos.html#only-consult-lines) [consult-target](../previews/memos.html#only-consult-target) | 통화 중인 직원, 접수 주문과 작성한 연락처를 구별한다. |

## 상품·분류·가격

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 상품 분류 폴더·검색·접기·끌어서 넣기 | 상품 목록 왼쪽 | 찾기 거르기 고르기 실행 | 옆 패널 · CategoryLayout | CategoryFrame CategoryPanel | [all](../previews/categories.html#only-all) [search](../previews/categories.html#only-search) [drag](../previews/categories.html#only-drag) | 상품을 고르는 동안 왼쪽 분류를 유지한다. 폴더 끌어넣기와 접힘 저장이 있는 탐색 패널이다. |
| 폴더 우클릭·상품 분류 지정과 해제 | 폴더·상품 행 우클릭 | 고르기 실행 | 메뉴 · CategoryMenu | CategoryMenu CategoryEdit | [menu](../previews/categories.html#only-menu) [edit-menu](../previews/categories.html#only-edit-menu) | 공통 |
| 분류 관리·추가·이름·순서·삭제 | 관리·폴더 메뉴 | 고치기 검토 실행 결과 | 입력 창 · WorkDialog | CategoryDialog CategoryEdit | [manage](../previews/categories.html#only-manage) [edit-add](../previews/categories.html#only-edit-add) [edit-sort](../previews/categories.html#only-edit-sort) [edit-delete](../previews/categories.html#only-edit-delete) | 공통 |
| 등록 단계·쇼핑몰과 카테고리·옵션·이미지·상세설명 | 쇼핑몰 상품 등록 | 고르기 고치기 검토 실행 | 원본 양식 · ProductForm | ProductForm content/product-dialog content/product-controls | [register-ready](../previews/product-add.html#only-register-ready) [register-detail](../previews/product-add.html#only-register-detail) [register-invalid](../previews/product-add.html#only-register-invalid) | OnlineProductAddCtrl이 단계 전환 때 양식을 준비한다. |
| 참고 상품·검색·이름 선택·넣기·접기 | 등록 창 오른쪽 | 찾기 고르기 비교 실행 | 옆 패널 · SupportPanel | ProductReference | [register-find](../previews/product-add.html#only-register-find) [register-search](../previews/product-add.html#only-register-search) [register-filled](../previews/product-add.html#only-register-filled) | 원본 상품 등록의 단계가 바뀌어도 같은 참고 대상을 유지하고 고른 값만 양식에 넣는다. |
| 일반·단일 쇼핑몰 상품 추가 | 상품 표 선택 처리 | 고르기 고치기 실행 | 원본 양식 · ProductForm | ProductForm content/product-dialog | [add-general](../previews/product-add.html#only-add-general) [add-single](../previews/product-add.html#only-add-single) | GeneralProductAddCtrl·addSingleProdCtrl이 각 단계와 검증을 담당한다. |
| SKU상품 등록·상세·편집 | 업무 탭·상품 상세 | 읽기 고치기 검토 실행 | 원본 양식 · ProductForm | ProductForm content/product-dialog | [sku-page](../previews/product-add.html#only-sku-page) [sku-modal](../previews/product-add.html#only-sku-modal) [sku-edit](../previews/product-add.html#only-sku-edit) | ProdProductDetailCtrl이 원본 입력과 검증을 담당한다. |
| 쇼핑몰·마스터·단일 수정·변경 요약·옵션·SKU 차이 | 상품 상세 | 고치기 비교 검토 실행 | 원본 양식 · ProductForm | ProductForm ProductBranch content/product-dialog | [shop](../previews/product-form.html#only-shop) [master](../previews/product-form.html#only-master) [options](../previews/product-form.html#only-options) [sku-diff](../previews/product-form.html#only-sku-diff) [changed](../previews/product-form.html#only-changed) | 쇼핑몰별 검증과 편집기·선택적 옵션 수정은 원본에 남긴다. |
| 마스터상품 저장 범위·항목·쇼핑몰 | 마스터상품 저장 | 고르기 검토 실행 | 검토 창 · WorkDialog | MasterSaveDialog | [master-changed](../previews/product-tools.html#only-master-changed) [master-unsure](../previews/product-tools.html#only-master-unsure) | 일괄·옵션 전용·카탈로그 매칭은 원본 저장 검사가 필요하다. |
| 일괄 수정·선택 항목 요약 | 선택 처리 | 고르기 고치기 검토 | 원본 양식 | content/product-controls | [batch-empty](../previews/product-tools.html#only-batch-empty) [batch-picked](../previews/product-tools.html#only-batch-picked) | 항목별 입력·검증이 다르다. |
| SKU 매칭·모델·SKU 검색 | 상품 편집·선택 처리 | 찾기 고르기 비교 | 원본 양식 | content/product-controls | [sku-model](../previews/product-tools.html#only-sku-model) [sku-list](../previews/product-tools.html#only-sku-list) | 조회와 매칭 상태를 원본이 유지한다. |
| 쇼핑몰별 템플릿·다른 상품 참조·같은 이름 적용 | 선택 처리·템플릿 설정 | 찾기 고르기 비교 검토 실행 결과 | 조건과 본문 · WorkDialog | ShopTemplateDialog | [picker](../previews/shop-template.html#only-picker) [reference](../previews/shop-template.html#only-reference) [save-partial](../previews/shop-template.html#only-save-partial) | 공통 |
| 쇼핑몰 양식 템플릿 편집·저장 방법 | 템플릿 관리 | 고치기 검토 실행 | 원본 양식 | AskHost | [ask-template](../previews/confirmations.html#only-ask-template) [ask-template-unknown](../previews/confirmations.html#only-ask-template-unknown) | setFormTemplateCtrl은 별도 주소의 양식 값을 저장할 때만 받는다. 확인 창만 대체한다. |
| 카테고리 템플릿·목록·최근·즐겨찾기·새 항목 | 카테고리 설정 | 찾기 거르기 고르기 고치기 | 조건과 본문 · DialogContent | CategoryTemplateDialog | [selected](../previews/category-template.html#only-selected) [list-folded](../previews/category-template.html#only-list-folded) [new](../previews/category-template.html#only-new) | SetCategoryCtrl 상세 양식은 원본 슬롯으로 남긴다. |
| 쇼핑몰별 카테고리·검색 후보·확인 필요·반영 | 템플릿 상세 | 거르기 찾기 고르기 검토 실행 | 팝오버 · SearchPopover | CategoryTemplateDialog | [candidates](../previews/category-template.html#only-candidates) [candidate-search](../previews/category-template.html#only-candidate-search) [pending](../previews/category-template.html#only-pending) | 공통 |
| 카테고리 템플릿 관리 시안 | 미리보기 전용 | 찾기 고르기 읽기 | 옆 패널 · SupportPanel | CategoryTemplateScreen | [screen-selected](../previews/category-template.html#only-screen-selected) [screen-search](../previews/category-template.html#only-screen-search) | 실제 관리 경로는 플토 원본이다. 시안은 배포하지 않는다. |
| 새 가격 조정·끝수·대상과 제외 건·판매가 비교 | 상품 표 가격 조정 | 찾기 거르기 고르기 비교 검토 실행 | 조건과 본문 · WorkDialog·TaskColumns | PriceAdjustDialog | [picked](../previews/price-adjust.html#only-picked) [outside](../previews/price-adjust.html#only-outside) [held](../previews/price-adjust.html#only-held) | 공통 |
| 자동 원복 날짜 | 원복 방법 | 고르기 설정 | 팝오버 · Calendar | RestoreDate | [date](../previews/price-adjust.html#only-date) [dated](../previews/price-adjust.html#only-dated) | 공통 |
| 가격 저장 결과·중지·일부 반영 | 조정 실행 | 검토 결과 | 결과 창 · WorkDialog | PriceAdjustDialog | [saved](../previews/price-adjust.html#only-saved) [partial](../previews/price-adjust.html#only-partial) | 공통 |
| 진행 중·지난 기록·상세·원복·담당 전환 | 가격 조정 탭 | 찾기 읽기 검토 실행 결과 | 조건과 본문 · TaskColumns | PriceRuns | [runs](../previews/price-adjust.html#only-runs) [history](../previews/price-adjust.html#only-history) [ask](../previews/price-adjust.html#only-ask) [runsstale](../previews/price-adjust.html#only-runsstale) | 공통 |
| 원복 알림 | 자동 원복 | 결과 이동 | 알림 · Notice | PriceRestorer RestoreNotice | [notice](../previews/price-adjust.html#only-notice) [noticeleft](../previews/price-adjust.html#only-noticeleft) | 공통 |

## 이미지와 상세설명

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 이미지 넣기·올리기·진행과 실패 | 편집기·상품 이미지 | 고르기 실행 결과 | 작업 줄 · DetailImageBar | DetailImageBar DetailImageDesk content/detail-images | [default](../previews/detail-images.html#only-default) [partial](../previews/detail-images.html#only-partial) | 공통 |
| 본문 이미지 순서·교체·삭제·넣기 | 상세설명 옆 | 찾기 고르기 고치기 | 옆 패널 · SupportPanel | ImageDrawer | [body](../previews/image-drawer.html#only-body) [moved](../previews/image-drawer.html#only-moved) [inserted](../previews/image-drawer.html#only-inserted) | 본문 편집 위치와 이미지 순서가 연결돼 있어 편집기 옆에 둔다. |
| 보관함·슬롯·묶음·고른 이미지·여러 개 관리 | 등록·상세설명·템플릿·설정 | 찾기 거르기 고르기 실행 | 조건과 본문 · WorkDialog | ImageLibrary | [default](../previews/image-library.html#only-default) [slot](../previews/image-library.html#only-slot) [manage](../previews/image-library.html#only-manage) [bulk](../previews/image-library.html#only-bulk) | 공통 |
| 묶음 이름·저장·이미지 바꾸기 확인 | 보관함 아래 | 고치기 검토 실행 | 팝오버 · Popover·ConfirmDialog | ImageLibrary | [saveset](../previews/image-library.html#only-saveset) [replace](../previews/image-library.html#only-replace) | 공통 |
| 머리말·꼬리말·선택·편집·새 템플릿·이미지 | 상세설명·마스터 상품 | 찾기 고르기 고치기 검토 실행 | 조건과 본문 · LayerFrame·DialogContent | DetailTemplate LayerFrame | [t-dialog](../previews/image-drawer.html#only-t-dialog) [t-new](../previews/image-drawer.html#only-t-new) [t-master-dialog](../previews/image-drawer.html#only-t-master-dialog) [t-confirm](../previews/image-drawer.html#only-t-confirm) | 공통 |
| 적용 상품 범위·본문과 이어서 보기 | 템플릿 편집 | 읽기 비교 검토 | 미리보기 창 · WorkDialog | DetailTemplate | [t-preview](../previews/image-drawer.html#only-t-preview) [t-master-confirm](../previews/image-drawer.html#only-t-master-confirm) | 상세설명 원고 폭 860px을 보존한다. |

## 시스템 관리와 공통 안내

| 화면과 세부 동작 | 여는 곳 | 묶음 | 틀 | 구현 | 비교 예시 | 다르게 남기는 이유 |
| --- | --- | --- | --- | --- | --- | --- |
| 관리 권한 확인·서버 상태·이전 자료 | 레일 설정 | 읽기 설정 결과 | 설정 창 · WorkDialog | SystemSettings | [loading](../previews/settings.html#only-loading) [status](../previews/settings.html#only-status) [stale](../previews/settings.html#only-stale) | 공통 |
| 직원과 권한·표시 이름·접근 허용과 중지 | 시스템 관리 | 고르기 고치기 설정 실행 | 설정 창 · WorkDialog | SystemSettings | [roles](../previews/settings.html#only-roles) [name](../previews/settings.html#only-name) | 공통 |
| 배포·백업·연결 키·버전 | 시스템 관리 | 훑기 설정 실행 결과 | 설정 창 · WorkDialog | SystemSettings Deployments | [deployment](../previews/settings.html#only-deployment) | 서버 권한과 인증 값 폐기를 원본대로 지킨다. |
| 전화기·회선·담당자·신호 기록 | 시스템 관리 | 고르기 고치기 설정 결과 | 설정 창 · WorkDialog | SystemSettings PhoneSettings | [phones](../previews/settings.html#only-phones) [phone-edit](../previews/settings.html#only-phone-edit) [phone-secret](../previews/settings.html#only-phone-secret) [phone-unsure](../previews/settings.html#only-phone-unsure) | 공통 |
| 이미지 저장소·연결 확인·키 폐기 | 시스템 관리 | 고치기 설정 결과 | 설정 창 · WorkDialog | SystemSettings ImageStoreSettings | [connected](../previews/image-store.html#only-connected) [checking](../previews/image-store.html#only-checking) [image-leave](../previews/settings.html#only-image-leave) | 공통 |
| 원래 화면 전환 횟수·사유·최근 기록 | 시스템 관리 | 훑기 읽기 | 설정 창 · WorkDialog | SystemSettings | [status](../previews/settings.html#only-status) | 공통 |
| 토스트·단일 알림·양자택일·작업 창 외곽 | 원본의 실행 결과 | 검토 실행 결과 | 원본 창 | content/overlays | 원본 전용 | 플토의 toast·SweetAlert 1과 2·Bootstrap의 콜백과 닫힘을 유지한다. |
| 패널·고르기·입력·안내·아이콘 규칙 예시 | 미리보기 전용 | 읽기 비교 | 비교 예시 | components/icons | [after](../previews/panel-rules.html#only-after) [choices](../previews/panel-rules.html#only-choices) [messages](../previews/panel-rules.html#only-messages) [dialogs](../previews/panel-rules.html#only-dialogs) [all](../previews/icons.html#only-all) [contrast](../previews/selection.html#only-contrast) | 비교용 이전 예시는 현재 기준에서 제외한다. |

## 원본 창과 대체 경로

교체 범위는 [원본 창 판단](native-dialogs.md)을 따른다. 원본이 관장하는 저장·전송·대상 검증과 창 종료 후 재조회는 건드리지 않는다. 요청 형태가 다르면 원본으로 돌아간다.

| 컨트롤러 | 창·패널 | 묶음 | 틀 | 이유 |
| --- | --- | --- | --- | --- |
| ptguiZipcodeCtrl | 주소·우편번호 검색 | 찾기 고르기 | 찾기 창 | 주소 선택 결과를 원본으로 반환 |
| orderHoldCtrl | 주문보류·출고보류 | 고치기 실행 | 입력 창 | 사유와 대상은 요청에서 주입 |
| OrderShipmentOrderUnstoringCtrl | 출고지시 | 고르기 실행 | 입력 창 | 묶음 방식과 대상은 요청에서 주입 |
| SetTemplateCtrl | 쇼핑몰별 템플릿 | 고르기 실행 결과 | 조건과 본문 | 적용 후 재조회 유지 |
| EditMasterProdCtrl | 마스터 저장 | 검토 실행 | 검토 창 | 저장 범위만 반환, 실제 저장은 원본 |
| OnlineCategoryCtrl | 분류 관리와 지정 | 고르기 고치기 | 입력 창 | 분류 지정에 쓰이는 원본 경로 유지 |
| SetCategoryCtrl | 카테고리 템플릿 | 찾기 고르기 검토 | 조건과 본문 | 상세는 원본 쇼핑몰 슬롯 |
| setFormTemplateCtrl | 양식 템플릿 | 고치기 검토 | 원본 양식 | 별도 주소의 양식과 저장 값 유지 |
| OnlineProductAddCtrl | 상품 등록 | 고치기 실행 | 원본 양식 | 단계 이동 때 다음 범위 준비 |
| ProdProductDetailCtrl | SKU 등록·상세 | 고치기 실행 | 원본 양식 | 검증과 바인딩 유지 |
| GeneralProductAddCtrl addSingleProdCtrl | 일반·단일 추가 | 고르기 고치기 실행 | 원본 양식 | 단계와 검증 유지 |
| OnlineProductProdInfoCtrl LoadCateTemplateCtrl | 상품 고시·카테고리 불러오기 | 찾기 고르기 | 원본 창 | 참고 상품 값을 원본 양식에 넣는다. |
| ExcelDownIntegratedCtrl | 통합 엑셀 | 고르기 실행 | 원본 창 | 다운로드·비밀번호·발송과 송장 연결 유지 |
| OrderMultiSort | 정렬 기준 | 고르기 설정 | 원본 창 | 그리드 정렬 키와 저장 유지 |
| OrderShipmentOrderCopy OrderShipmentOrderDelete DivideBundleCtrl | 복사·삭제·선택분할 | 고르기 검토 실행 | 원본 창 | 기존 작업 호출·재고 복구·묶음 선택 유지 |

## 도구 줄과 우클릭에서 이어지는 작업

모두 메뉴 틀을 쓴다. 표에서 선택한 건에 적용할 작업은 같은 항목을 우클릭에서도 쓴다. 이어지는 전용 창은 앞의 영역별 목록을 우선한다. 나머지는 원본 창·확인·직접 실행 중 플토의 기존 처리에 위임한다. ‘선택 또는 전체’는 플토가 선택 없이도 허용한 경우이며 실제 범위는 기존 검사를 따른다.

| 작업 | 선택 조건 | 묶음 | 원본이 정하는 것 |
| --- | --- | --- | --- |
| 주문확인 | 선택 또는 전체 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 출고지시 | 선택 또는 전체 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 출고완료 | 선택 또는 전체 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 주문보류 | 필수 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 주문보류 해제 | 필수 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 출고보류 | 필수 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 출고보류 해제 | 필수 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 확인 처리(일괄) | 필수 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 배송지연전송 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 배송일 변경 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 운송장 전송 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 답변 전송(일괄) | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 상품전송 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 판매중지 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 일시품절 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 재판매 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 판매기간변경 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 상품동기화 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 연동해제 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| [스케줄러] 수정반영 예약 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| [스케줄러] 판매시작 예약 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| SKU 전송 | 필수 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 연동수정 | 선택 또는 전체 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| [스케줄러] 예약 취소 | 선택 또는 전체 | 검토 실행 결과 | 쇼핑몰별 전송·예약 규칙 |
| 주문서인쇄 | 필수 | 고르기 검토 실행 | 인쇄 양식과 바코드 그리기 |
| 운송장출력 | 필수 | 고르기 검토 실행 | 인쇄 양식과 바코드 그리기 |
| 운송장재출력 | 필수 | 고르기 검토 실행 | 인쇄 양식과 바코드 그리기 |
| 바코드 출력 | 필수 | 고르기 검토 실행 | 인쇄 양식과 바코드 그리기 |
| SKU상품매칭 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 주문복사 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 주문삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 주문분할 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 주문 선택분할 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 주문 상세분할 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 합포장 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 주문수량분할 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 판매금액 복구 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 주문 정보 수정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 선택 분배 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 선택 삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 배송처 일괄지정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 상품 복사 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 상품 삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 정보 일괄 수정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 카테고리 템플릿 설정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 템플릿 설정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 추가항목 입력 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 머리말/꼬리말 적용 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 머리말/꼬리말 해제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 마스터상품 임의분류 설정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 마스터상품 임의분류 해제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 판매자관리코드 선택 수정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 부분수정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 안전 재고 수정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 답변 작성(일괄) | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 입고 | 필수 | 고치기 검토 실행 | 입출고 수량·창고 검증 |
| 출고 | 필수 | 고치기 검토 실행 | 입출고 수량·창고 검증 |
| 판매불가 | 필수 | 고치기 검토 실행 | 입출고 수량·창고 검증 |
| 재고이동 | 필수 | 고치기 검토 실행 | 입출고 수량·창고 검증 |
| 재고 일괄 수정 | 없이 실행 | 고르기 실행 결과 | 양식·비밀번호·메일·파일 변환 |
| 작업 취소 | 필수 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 작업 재실행 | 필수 | 검토 실행 결과 | 상태별 선행 검사와 확인 |
| 세트 삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 배송처복사 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 배송처삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 매입처 복사 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 매입처 삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 템플릿 복사 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 템플릿 삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 작업 삭제 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 매칭수정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 사유 수정 | 필수 | 고르기 고치기 검토 실행 | 필드 검증·복사·삭제·분할 단위 |
| 발주서 발송 | 선택 또는 전체 | 고르기 검토 실행 | 매입처별 수신자와 발주서 |
| SMS 발송 | 선택 또는 전체 | 고르기 고치기 검토 실행 | 발송 대상·알림톡 양식·그룹 |
| 알림톡 발송 | 선택 또는 전체 | 고르기 고치기 검토 실행 | 발송 대상·알림톡 양식·그룹 |
| 알림톡 그룹 회원 추가 | 필수 | 고르기 고치기 검토 실행 | 발송 대상·알림톡 양식·그룹 |
| 통합 엑셀 다운 | 선택 또는 전체 | 고르기 실행 결과 | 양식·비밀번호·메일·파일 변환 |
| 선택엑셀 다운로드 | 필수 | 고르기 실행 결과 | 양식·비밀번호·메일·파일 변환 |
| 배송정보 업로드 | 없이 실행 | 고르기 실행 결과 | 양식·비밀번호·메일·파일 변환 |
| 전체엑셀 다운로드 | 없이 실행 | 고르기 실행 결과 | 양식·비밀번호·메일·파일 변환 |
| 판매금액 관리 | 선택 또는 전체 | 찾기 설정 실행 | 원본 규칙·스캔·분배 순서 |
| 상품명 관리 | 선택 또는 전체 | 찾기 설정 실행 | 원본 규칙·스캔·분배 순서 |
| 사용자태그 관리 | 없이 실행 | 찾기 설정 실행 | 원본 규칙·스캔·분배 순서 |
| 전체 분배 | 없이 실행 | 찾기 설정 실행 | 원본 규칙·스캔·분배 순서 |
| 중복의심 주문 | 없이 실행 | 찾기 설정 실행 | 원본 규칙·스캔·분배 순서 |
| 바코드출고매니저 | 없이 실행 | 찾기 설정 실행 | 원본 규칙·스캔·분배 순서 |
| 데이터 정렬 | 없이 실행 | 고르기 설정 | 정렬과 노출 열 저장 |
| 노출항목설정 | 없이 실행 | 고르기 설정 | 정렬과 노출 열 저장 |
| 쇼핑몰상품(유형) 추가 | 필수 | 고르기 고치기 실행 | 유형별 등록과 검증 |
| 쇼핑몰상품(유형)·옵션 다운로드 | 선택 또는 전체 | 실행 결과 | 선택과 전체 범위 |

## 원본 안에서 연결하는 표

그리드의 열과 HTML 표의 제목을 대조한 뒤 일치할 때 DataTable에 연결한다. 표시만 공통으로 맞출 입력·스위치 표, 바코드 출고, 중복의심 묶음, 태그 색, 그룹 상품 추가, 세트 구성, 동적 정산 열, 합계·행 전체 클릭과 도움말 예시 표는 원본 표 틀에서 훑기·고치기를 유지한다.

| 화면 | 종류 | 연결 위치 | 묶음 | 틀 |
| --- | --- | --- | --- | --- |
| 이전 주문내역 | 그리드 | pre_order_grid | 훑기 고르기 | 창 안 표 |
| SKU 주문 목록 | 그리드 | order_list_grid | 훑기 고르기 | 창 안 표 |
| 추가 항목 | 그리드 | add_columns_list | 훑기 고르기 | 창 안 표 |
| 답변 템플릿 | 그리드 | order_customer_inquiy_answer_template_list_grid | 훑기 고르기 | 창 안 표 |
| 문자 템플릿 | 그리드 | sms_template_grid | 훑기 고르기 | 창 안 표 |
| 알림톡 발송 상세 | 그리드 | altalk_detail_grid | 훑기 고르기 | 창 안 표 |
| 발송 그룹 | 그리드 | altalk_send_group_manage_grid | 훑기 고르기 | 창 안 표 |
| 발송 그룹 회원 | 그리드 | send_group_detail_grid | 훑기 고르기 | 창 안 표 |
| 문자 발송 내역 | 그리드 | msg_list_grid | 훑기 고르기 | 창 안 표 |
| 메일 발송 내역 | 그리드 | email_list_grid | 훑기 고르기 | 창 안 표 |
| 템플릿 그룹 | 그리드 | manage_template_group_grid | 훑기 고르기 | 창 안 표 |
| 추가구매옵션 템플릿 | 그리드 | add_option_templete_grid | 훑기 고르기 | 창 안 표 |
| 머리말/꼬리말 템플릿 | 그리드 | addcontent_grid | 훑기 고르기 | 창 안 표 |
| 템플릿 적용 상품 | 그리드 | addcontent_apply_prods_grid | 훑기 고르기 | 창 안 표 |
| 상품정보제공고시 템플릿 | 그리드 | prod_info_template_list_grid | 훑기 고르기 | 창 안 표 |
| 원가 템플릿 | 그리드 | prod_cost_template_manage_grid | 훑기 고르기 | 창 안 표 |
| 스타일 상품 | 그리드 | style_prod_list_grid | 훑기 고르기 | 창 안 표 |
| 추가구매옵션을 불러올 상품 | 그리드 | online_option_grid | 훑기 고르기 | 창 안 표 |
| 추가항목을 불러올 상품 | 그리드 | online_import_set_info_grid | 훑기 고르기 | 창 안 표 |
| 포장 형태 | 그리드 | prod_package_box_grid | 훑기 고르기 | 창 안 표 |
| 포장 형태 연동 SKU | 그리드 | package_box_linkage_sku_grid | 훑기 고르기 | 창 안 표 |
| 연동 온라인상품 | 그리드 | product_linkage_ol_grid | 훑기 고르기 | 창 안 표 |
| 연동 세트상품 | 그리드 | product_linkage_set_grid | 훑기 고르기 | 창 안 표 |
| 거래처 상품 | 그리드 | trade_prod_grid | 훑기 고르기 | 창 안 표 |
| 재고할당 규칙 | 그리드 | inventory_stock_allocation_rule_grid | 훑기 고르기 | 창 안 표 |
| 재고 재할당 규칙 | 그리드 | inventory_stock_reallocation_rule_grid | 훑기 고르기 | 창 안 표 |
| 가격 알림 | 그리드 | insight_price_alarm_list_grid | 훑기 고르기 | 창 안 표 |
| 가격 수정 예약 | 그리드 | insight_price_edit_list_grid | 훑기 고르기 | 창 안 표 |
| 내 온라인상품 | 그리드 | insight_my_online_grid | 훑기 고르기 | 창 안 표 |
| 문의내역 | HTML | .shipment-payment-form table.table-gmp.table-striped | 훑기 고르기 | 창 안 표 |
| 템플릿 선택 | HTML | table.table-basic.table-v | 훑기 고르기 | 창 안 표 |
| 알림톡 템플릿 선택 | HTML | table.table2 | 훑기 고르기 | 창 안 표 |
| 연동된 플러스친구 | HTML | table.table-gmp | 훑기 고르기 | 창 안 표 |
| 모델·브랜드 검색 결과 | HTML | .dataTables_scrollBody > table.table-hover | 훑기 고르기 | 창 안 표 |
| 판매자관리코드 중복확인 | HTML | table.table-gmp | 훑기 고르기 | 창 안 표 |
| 임시저장 상품 | HTML | #online_temporary_save | 훑기 고르기 | 창 안 표 |
| 스타일 상품 SKU | HTML | #preStyleList table.table-gmp | 훑기 고르기 | 창 안 표 |
| 옵션 확인 | HTML | table.table-gmp | 훑기 고르기 | 창 안 표 |
| 큐텐 송장 출력 | HTML | table.modal-table-form | 훑기 고르기 | 창 안 표 |
