# 플토 2.0 UX 개편 (PoC)

`app.playauto.io`를 크롬 확장으로 다시 그리는 작업의 첫 단계입니다. 모든 화면의 바깥 틀(왼쪽 레일·☰ 메뉴·화면 머리말)을 새로 그리고, **신규 주문 화면**(`#!/order/shipment/order_list`)의 국내 주문 표를 shadcn/ui 표로 바꿉니다.

## 새 화면 틀 (모든 ERP 화면)

ERP 위쪽 헤더, 왼쪽 메뉴, 크롬 탭 줄을 숨기고 그 자리에 새 틀을 띄웁니다. 메뉴와 검색은 ERP가 그린 것을 읽어 다시 그리고, 누르면 ERP 원래 요소를 누르거나 ERP 검색 함수를 부릅니다.

- **왼쪽 레일**: 주문·문의·재고·상품·통계·정산, 아래쪽에 작업·로그·설정·결제. ERP 왼쪽 메뉴(`.a-sidebar .a-sidebar-ul`)에서 읽으므로 권한·솔루션에 따라 ERP가 숨긴 항목은 빠집니다. 지금 화면이 속한 묶음이 검게 표시됩니다.
- **☰ 메뉴(드로어)**: 레일 항목이나 머리말의 ☰을 누르면 그 묶음의 하위 메뉴가 열립니다(Esc·바깥 클릭으로 닫힘). 항목을 누르면 ERP 원래 링크가 실행됩니다(탭 열기·이동). 아래쪽에 홈으로·공지사항·화면 잠금·로그아웃(숨긴 ERP 헤더 버튼을 누름)과 「원래 ERP 화면으로 보기」가 있습니다.
- **화면 머리말**: 공용 검색바(`<left-content id="*_searchbar">`)가 있는 화면이면 어디서나 붙습니다. 제목·전체 건수, ERP 오른쪽 위 동작 버튼(주문수집·직접입력·주문 동기화 등), 검색어 줄(항목·부분/완전일치·검색어), 날짜 줄(날짜 종류·기간·오늘~전체 프리셋), 상세검색·조건 초기화, 상태 탭(전체·신규주문…, 보류 건수는 노란색), 화면별 도구 버튼.
  - ERP 검색 폼(`searchForm`)을 직접 바꾸고 `searchDo()`를 부릅니다. 프리셋·날짜 선택·날짜 종류 변경은 바로 검색합니다(ERP는 날짜만 바꿈).
  - 「상세검색」은 숨긴 ERP 검색바를 오른쪽 위 겹침 창으로 띄웁니다. 머리말과 겹치는 칸은 숨깁니다.
  - 상태 탭·도구 버튼은 ERP 원래 요소를 누릅니다. 원래 줄은 숨깁니다(`data-pa-ux-mirrored`).
  - 해외 주문은 쓰지 않아 ERP의 국내/해외 탭은 그리지 않습니다. ERP가 해외 쪽을 보이고 있으면 국내로 돌립니다.
- **표 도구 줄**: 새 표 위에 선택·합포장 건수와 ERP 표 버튼(작업·엑셀·추가 기능·규칙 사은품 펼침 목록, 배송처 일괄지정·데이터 정렬·노출항목설정)을 다시 그립니다(`bridge/erp-toolbar.ts`). 목록의 제목·구분선·하위 메뉴도 ERP 그대로이고, 누르면 ERP 원래 항목을 누릅니다. ERP 도구 줄은 숨기고, 원래 표나 수정 모드에서는 다시 보입니다.
- 꺼짐/켜짐은 `localStorage` `pa-ux:shell`에 둡니다. 끄면 왼쪽 아래 「새 화면으로 보기」 버튼만 남습니다.
- 메뉴가 아직 없거나 오류가 나면 틀을 띄우지 않고 ERP 화면을 그대로 둡니다(`<html data-pa-ux-shell="on">`일 때만 숨김 CSS가 적용됨).
- 디자인에 없던 것: 레일의 「결제」, 드로어 아래 계정 항목, 도구 버튼. ERP 헤더의 알림·빠른 검색·AI 채팅 진입점은 지금 숨겨져 있습니다.

색·글자(Pretendard)·크기 규칙은 [docs/design-tokens.md](docs/design-tokens.md)에 있습니다. 화면 코드는 역할 토큰만 쓰고 `npm run lint:tokens`로 검사합니다.

이전 CSS 리스킨(P0/P1/B2)은 `main` 브랜치에 있습니다. 이 브랜치(`ux-overhaul`)는 빈 상태에서 새로 시작했습니다.

## 어떻게 동작하나

ERP 표를 없애지 않습니다. 화면 밖으로 옮겨 숨긴 채 살려 두고, 그 자리에 새 표를 띄워 둘을 이어 줍니다.

```
ERP (AngularJS 1.7 · angular-ui-grid · <pa-ui-grid>)          새 표 (React · TanStack Table/Virtual · shadcn/ui, Shadow DOM)
  grid.options.data / grid.rows / grid.columns ───── 읽기 ────▶ 행·열·선택·페이지 상태
  셀 HTML 템플릿(uiGridColTemplates) ─────────────── 읽기 ────▶ 글자·버튼·배지·점으로 다시 그림
  ui-grid selection API  ◀──────────────────────────── 쓰기 ──── 체크박스·Space·Ctrl/Shift+클릭
  grid.sortColumn → sortChanged → 서버 재조회  ◀────── 쓰기 ──── 헤더 클릭
  pagination.seek / paginationPageSize  ◀───────────── 쓰기 ──── 페이지 이동·페이지당 행 수
  col.width + colResizable.columnSizeChanged  ◀─────── 쓰기 ──── 머리칸 경계 끌기(열 폭)
  colMovable.moveColumn → columnPositionChanged  ◀──── 쓰기 ──── 머리칸 끌어 놓기(열 순서)
  템플릿의 ng-click 식 ($eval)  ◀───────────────────── 쓰기 ──── 셀 버튼(상세·메모·매칭…)
  pa-ui-grid 우클릭 처리기 → appScope.contextMenu ── 읽기 ────▶ 행 우클릭 메뉴(shadcn ContextMenu)
  $rootScope.orderListEditStatus ─────────────────── 읽기 ────▶ 「주문 정보 수정」 중이면 원래 표로 전환
  숨긴 열 포함 열 정의·셀 템플릿 ────────────────── 읽기 ────▶ 우측 상세 패널
  memoModel.list / add (POST /app/memos[/list]) ◀─▶ 읽기·쓰기 ── 상세 패널의 메모 보기·등록
  shipmentModel.updateOrder (PATCH /app/order/list-info)  ◀── 쓰기 ──── 표·패널에서 고친 주문 정보 저장
```

### 표에서 바로 고치기

ERP 「주문 정보 수정」 모드를 거치지 않고 새 표(와 상세 패널)에서 고친 뒤 한꺼번에 저장합니다.

- 1차로 고칠 수 있는 값: **쇼핑몰 상품명, 옵션, 수령자 휴대폰·전화, 주소·상세주소**. 우편번호는 ERP에서도 주소 검색으로만 바뀌어 빼 두었습니다. 수량·금액 등은 아직 고치지 않습니다.
- 칸은 입력칸처럼 다룹니다(스프레드시트 방식). 고칠 수 있는 열은 머리칸에 연필이 붙습니다.
  - 기본은 표와 같은 면. 고칠 수 있는 칸에 마우스를 올리면 `field` 면(6px 모서리), 칸을 누르면 그 칸에 2px 포커스 테두리(고칠 수 있으면 `ring`, 읽기만 하면 `input` 색).
  - **Enter·F2·더블클릭**으로 고치기 시작합니다. 값 하나인 칸(상품명·옵션·휴대폰·전화)은 칸 안 입력칸(면은 그대로 두고 같은 2px 포커스 테두리, 흰 면으로 바꾸지 않음), 주소는 칸 아래 작은 창(주소·상세주소, 설명 글 없음).
  - 고치는 중: Enter 적용, Esc 취소, **↑/↓·Tab·Shift+Tab**은 적용하고 그 칸으로 옮기며 옮긴 칸도 고칠 수 있으면 바로 입력칸이 됩니다. **←/→는 글자 사이만** 움직이고 칸을 옮기지 않습니다(글 처음·끝에서도). 값이 규칙에 어긋나면 빨간 테두리와 오류 말풍선이 나오고 옮기지 않습니다. 한글 조합 중 Enter는 받지 않습니다.
  - 포커스만 된 칸에 글자를 쳐도 덮어쓰지 않습니다.
  - 고칠 수 없는 칸(열 자체, 또는 주문 상태·사은품 분할 때문에)은 읽기만 합니다. Enter·더블클릭하면 이유를 잠깐 보입니다.
- 칸 이동: 방향키, Home/End(줄 처음·끝), Ctrl+Home/End(맨 위·아래), PageUp/PageDown, Tab. 포커스가 옮겨 가면 그 주문이 상세 패널에 나옵니다. Ctrl+C는 칸 글자를 복사합니다.
- 행 선택: 칸을 그냥 누르면 선택은 바뀌지 않습니다. 체크박스, **Space**(포커스된 행), **Ctrl(⌘)+클릭**(켜고 끄기), **Shift+클릭**(마지막으로 누른 행부터 범위를 선택에 더함). 고른 행은 옅은 zinc 면만 깔고 다른 선은 더하지 않습니다.
- 수정 가능 주문·입력 규칙은 ERP와 같습니다: 상태가 신규주문·주문보류·출고대기·출고보류이고 사은품 분할 줄이 아닐 것, 바이트 수(코드 128 이상 2바이트)와 허용 문자(상품명 `| #`·이모지 불가, 연락처 숫자와 `-`), 필수값(상품명·휴대폰·주소).
- 수령자 연락처·주소는 같은 묶음의 수정 가능한 주문 전체에 같은 값으로 들어갑니다(ERP와 같음). 같은 묶음의 칸도 함께 노랗게 바뀝니다.
- 고친 칸은 노란 배경으로 남고(마우스를 올리면 원래 값), 표 아래쪽 가운데에 「저장하지 않은 수정 N칸 · 주문 M건 [모두 되돌리기] [저장…]」 줄이 떠서 나옵니다(표를 밀지 않고 겹치며, 표 끝에 그만큼 빈자리를 두어 마지막 행도 가리지 않습니다). 고친 값은 주문별로 보관해 페이지를 넘겨도, 같은 탭에서 다른 화면에 다녀와도 남습니다(`sessionStorage` `pa-ux:order-drafts`). 새로고침·창 닫기 전에는 경고합니다.
- 「저장…」은 주문별 「항목: 전 → 후」 목록과 검사 결과를 보여 줍니다. 저장하면 ERP 「주문 정보 저장」과 같은 `shipmentModel.updateOrder({ editedList })`를 부르고(바뀌지 않은 값도 ERP처럼 원래 값으로 함께 보냄), 성공하면 목록을 다시 불러옵니다. 그사이 상태가 바뀐 주문은 ERP 서버가 반영하지 않습니다.
- ERP 저장 함수 본문에서 주소·연락처·상품명·옵션 필드와 `/app/order/list-info`를 확인하고, 모양이 달라졌으면 편집을 끄고 이유를 보입니다.

### 우측 상세 패널

표에서 마지막으로 누르거나 포커스를 옮긴 주문(칸 클릭·방향키, 체크, 우클릭)을 오른쪽 패널에 보입니다. 선택을 풀어도 남고, 페이지를 넘겨 그 주문이 표에 없으면 마지막 값을 「이 페이지에 없음」 표시와 함께 둡니다.

- 새 표와 한 작업 영역(shadcn Resizable, `react-resizable-panels` v4)에 나란히 둡니다. 새 화면 틀에서는 ERP 표 카드가 둘을 함께 두릅니다(메모 탭 버튼은 숨긴 ERP 검색바에 있어 빠짐).
- 표와 패널 사이 선을 끌거나(포커스 후 ←/→) 패널 폭을 320~720px로 바꿉니다. 끝까지 밀거나 패널의 접기 버튼으로 접으면 표 도구 줄 오른쪽에 「주문 상세 열기」 버튼이 나옵니다.
- 패널 안은 위(주문 정보)·아래(메모) 두 칸이고 사이 선을 끌어 비율을 바꿉니다. 메모 칸은 제목 줄이 고정되고 아래만 스크롤합니다.
- 폭·접힘·위아래 비율은 `localStorage`(`react-resizable-panels:pa-ux:workspace`, `react-resizable-panels:pa-ux:detail-split`)에 둡니다. 오른쪽 아래 고정 버튼(AI 채팅, 채널톡 창)은 옮기지 않고, 메모 칸 아래에 여백을 둬 가리지 않게 합니다.
- 위 칸은 ERP 왼쪽 검색바 「요약」 탭(`leftContentSummary`)과 같은 데이터·구성입니다. 이 주문과 같은 묶음(`bundle_no`, 이 페이지에 있는 것)의 상품별로 이미지·상품명·옵션명·추가구매옵션·수량(2개 이상 강조)·매칭상품(SKU/세트)·사은품·쇼핑몰(계정)·쇼핑몰주문번호·판매자관리코드·주문수집일·기타메세지를, 그다음 한 번만 주문자·수령자·주소·배송메세지·주문금액·택배사·운송장·반송장을 보입니다. 맨 위에는 상태 배지(표 셀 렌더러)를 둡니다. 빈 값은 숨깁니다.
- 주문금액은 ERP와 같은 조건(배송 전용 사용자는 금액 권한이 있을 때만)에서만 보입니다. 운송장·반송장 옆 트럭 버튼은 ERP 배송 조회(`$root.shipmentTrackingView`)를 엽니다.
- 상품명·옵션명·수령자 휴대폰·주소는 더블클릭(또는 연필)으로 칸 아래 편집 창에서 고칩니다.
- 묶음: 상태 배지(주문상태·출고가능여부·매칭여부), 쇼핑몰·주문번호·묶음번호(복사), 상품, 수령자, 주문자, 금액, 배송, 일시, 메모.
- 「ERP 상세」는 셀의 상세 버튼과 같은 `showDetail` 식을, 「메모 탭」은 `leftTabAction(2)`를 실행합니다(둘 다 그 행 템플릿에서 찾은 ERP 식).
- 메모는 ERP 메모 서비스로 읽고(최신순, 미완료 강조), 패널 위쪽 입력칸에서 **새 메모를 등록**할 수 있습니다(Ctrl+Enter). 등록은 왼쪽 「메모」 탭과 같은 `memoModel.add({ content, memo_code: 'uniq', uniq, memo_type: 'ord' })`이고, 줄바꿈은 ERP처럼 `<br>`로, `& < >`는 이스케이프해 보냅니다. 등록 후 ERP처럼 그 주문의 메모 버튼 상태(`setMemoBtnActive`, `setMemoCompleteActive`)를 갱신하고 목록을 다시 읽습니다. 완료 처리·수정·삭제는 아직 「메모 탭」에서 합니다.

### 행 우클릭 메뉴

ERP와 같은 규칙으로 동작합니다. 우클릭한 행을 선택에 **더하고**(기존 선택 유지), 선택된 행 전체에 대해 ERP가 만든 메뉴를 보여 줍니다. 메뉴 내용(상단 「작업」 버튼 묶음 + 화면별 `상태 수동변경`)과 항목별 사용 가능 여부는 ERP 로직이 정합니다.

- ERP의 메뉴 생성 함수(`_setContextMenu`)는 지시자 안에 갇혀 있어 직접 부를 수 없습니다. 숨겨 둔 ERP 표의 왼쪽 고정 영역 캔버스에 임시 행 요소를 넣고 `contextmenu`를 보내 ERP 처리기가 선택·메뉴 생성을 하게 합니다. ERP 메뉴 지시자는 본문 캔버스에만 있어 ERP 메뉴는 뜨지 않습니다.
- 메뉴 위에 「선택 N건에 적용」과, 화면 밖으로 스크롤된 선택이 있으면 「화면 밖 M건 포함」을 표시합니다.
- 여러 건이 선택돼 있으면 「이 행만 선택」으로 바로 한 건만 남길 수 있습니다(메뉴는 열린 채 다시 구성).
- 항목을 누르면 ERP의 원래 함수가 실행됩니다(확인 창도 ERP 그대로).
- 준비에 실패하면 「ERP 메뉴를 불러오지 못했습니다 / 원래 표 보기」를 보여 줍니다.

### 주문 정보 수정

ERP는 수정 모드에서 셀을 입력칸으로 바꾸고 저장할 때 jQuery로 문서의 입력칸을 읽습니다. 새 표는 아직 입력칸을 그리지 않으므로, 수정 모드(`$rootScope.orderListEditStatus`) 동안 자동으로 원래 표를 보여 주고 끝나면 새 표로 돌아옵니다(`data-pa-ux-status="on:edit-mode"`).

열 폭과 순서는 ERP가 위 두 이벤트를 받아 자기 표 설정으로 저장합니다(`_stateSave`). 그래서 새 표에서 바꾼 폭·순서는 원래 ERP 표와 다음 접속에도 그대로 남습니다.

| 조작 | 방법 |
|---|---|
| 열 폭 | 머리칸 오른쪽 경계를 끕니다. 경계에 포커스를 두고 ←/→(10px), Shift+←/→(50px)로도 됩니다. ERP의 최소 폭(`minWidth`, 기본 30px)을 지킵니다. `도구` 열은 ERP에서 폭 변경이 꺼져 있어 경계가 없습니다. |
| 열 순서 | 머리칸을 끌어 다른 머리칸의 왼쪽·오른쪽 절반에 놓습니다(파란 선이 놓일 자리). 머리칸에 포커스를 두고 Alt+←/→로도 됩니다. 고정 열(`도구`)은 옮기지 않고, 고정 영역으로도 놓을 수 없습니다. |

- 상단 처리 버튼(보류·분할·삭제 등)은 ERP의 선택 상태를 읽으므로 새 표에서 고른 행에 그대로 동작합니다.
- 주문 데이터를 따로 불러오지 않습니다. 상세 패널의 메모는 ERP 메모 서비스로 읽고, 고친 주문 정보는 ERP 저장 함수로 보냅니다. 외부로 보내지 않고, 권한도 요청하지 않습니다.
- 셀 HTML은 스크립트가 실행되지 않는 `DOMParser`로 읽은 뒤 허용한 모양만 React로 다시 그립니다. ERP 문자열을 그대로 넣지 않습니다.
- Angular 디버그 정보가 꺼져 있어도 `angular.element(el).controller('uiGrid').grid`로 접근할 수 있습니다.

### 업데이트에 대한 안전장치

`src/bridge/erp-grid.ts`의 `ErpGrid.attach()`가 붙기 전에 구조를 확인합니다. 하나라도 어긋나면 새 표를 띄우지 않고 ERP 표를 그대로 둡니다.

- AngularJS 1.x, 래퍼 안의 `.ui-grid`가 정확히 하나
- `controller('uiGrid').grid`, 배열 데이터, `sortColumn`, selection·pagination API
- 서버 쪽 페이지·정렬(`useExternalPagination`, `useExternalSorting`)
- 플레이오토 래퍼 메서드(`reloadData`, `selectedData`, `setSelectedRow`, `clearSelectedRows`)

실행 중 오류가 나도 새 표를 내리고 ERP 표로 돌아갑니다. ERP 내부에 기대는 코드는 모두 `src/bridge/`에 있습니다.

`<html data-pa-ux-status>`에서 현재 판정을 볼 수 있습니다.

| 값 | 뜻 |
|---|---|
| `on` | 새 표 사용 중 |
| `on:original` | 사용자가 "원래 표 보기"를 고름 |
| `off:hidden` | 해외 주문 탭 등으로 국내 표가 숨겨짐 |
| `off:route` | 대상 화면이 아님 |
| `off:<이유>` | 구조 검사 실패(사이트 업데이트 의심) 또는 오류 |

## 설치 (개발용)

```powershell
npm install
```

```powershell
npm run build
```

`chrome://extensions` → 개발자 모드 → **압축해제된 확장 프로그램을 로드합니다** → `dist` 폴더를 고릅니다. 플토 탭을 새로고침합니다. Chrome 116 이상이 필요합니다.

`main` 브랜치의 이전 확장(플토 가독성)은 끄고 쓰세요. 같은 그리드를 건드립니다.

## 소스

```
src/manifest.json         MV3, MAIN world content script 하나
src/content/main.tsx      화면 판정, Shadow DOM 호스트, 원래 표 숨김·복원
src/bridge/erp-grid.ts    ERP 그리드 어댑터 (읽기·쓰기 전부 여기)
src/bridge/template.ts    ERP 셀 HTML → 노드 트리, 색 계열 추출
src/ui/OrderTable.tsx     표: TanStack Table + Virtual, 고정 열, 정렬, 페이지, 칸 포커스·키보드 이동
src/ui/InlineEditor.tsx   칸 안 입력칸, 칸 아래 말풍선(오류·고칠 수 없는 이유)
src/ui/Cell.tsx           셀 렌더러: 버튼·배지·점·이미지·글자
src/ui/DetailPanel.tsx    우측 상세 패널(정보·메모 위아래 나누기, 메모)
src/ui/CellEditor.tsx     칸 아래 편집 창(표의 주소 칸, 패널 줄)
src/ui/EditBar.tsx        저장 전 수정 안내 줄, 저장 확인 창
src/bridge/order-edit.ts  고치기 규칙(ERP와 같음)과 저장 전 보관
src/ui/RowContextMenu.tsx 행 우클릭 메뉴
src/bridge/erp-shell.ts   ERP 왼쪽 메뉴·현재 화면 읽기
src/bridge/erp-search.ts  ERP 공용 검색바 어댑터(검색 폼·동작 버튼·상태 탭)
src/ui/shell/Shell.tsx    왼쪽 레일, ☰ 메뉴(드로어)
src/ui/shell/PageHeader.tsx 화면 머리말(검색·날짜·상태 탭)
src/components/ui/        shadcn/ui (table, button, checkbox, badge, context-menu, dropdown-menu)
src/styles/app.css        Tailwind v4 + 디자인 토큰(:host)
scripts/build.mjs         Tailwind → rem→px 변환·@property 분리 → esbuild → dist/ (+ Pretendard fonts/)
scripts/lint-tokens.mjs   화면 코드가 디자인 토큰만 쓰는지 검사
```

빌드 메모:

- ERP의 루트 글자 크기가 14px이라 Tailwind의 rem 값이 작아집니다. 빌드에서 16px 기준 px로 바꿉니다.
- Tailwind v4의 `@property`는 Shadow DOM 안에서 무시되어 문서 쪽에 한 번 등록합니다(`--tw-*` 변수만).

## PoC에 아직 없는 것

- 열 폭 자동 맞춤(경계 더블클릭), 순서 이동 중 열 전체 미리보기(지금은 놓일 자리에 파란 선만)
- 해외 주문 표(`#order_shipment_globalGrid`), 결제 완료 등 다른 화면의 표(머리말은 붙지만 표는 ERP 그대로)
- 펼침 행(expandable), 수정 모드(`activateEditMode`)
- ERP 아이콘 폰트 아이콘(상태 점 외에는 생략)
