# 플토 2.0 UX 개편 (PoC)

`app.playauto.io`를 크롬 확장으로 다시 그리는 작업의 첫 단계입니다. 지금은 **신규 주문 화면**(`#!/order/shipment/order_list`)의 국내 주문 표 하나를 shadcn/ui 표로 바꿉니다.

이전 CSS 리스킨(P0/P1/B2)은 `main` 브랜치에 있습니다. 이 브랜치(`ux-overhaul`)는 빈 상태에서 새로 시작했습니다.

## 어떻게 동작하나

ERP 표를 없애지 않습니다. 화면 밖으로 옮겨 숨긴 채 살려 두고, 그 자리에 새 표를 띄워 둘을 이어 줍니다.

```
ERP (AngularJS 1.7 · angular-ui-grid · <pa-ui-grid>)          새 표 (React · TanStack Table/Virtual · shadcn/ui, Shadow DOM)
  grid.options.data / grid.rows / grid.columns ───── 읽기 ────▶ 행·열·선택·페이지 상태
  셀 HTML 템플릿(uiGridColTemplates) ─────────────── 읽기 ────▶ 글자·버튼·배지·점으로 다시 그림
  ui-grid selection API  ◀──────────────────────────── 쓰기 ──── 체크박스·행 클릭
  grid.sortColumn → sortChanged → 서버 재조회  ◀────── 쓰기 ──── 헤더 클릭
  pagination.seek / paginationPageSize  ◀───────────── 쓰기 ──── 페이지 이동·페이지당 행 수
  col.width + colResizable.columnSizeChanged  ◀─────── 쓰기 ──── 머리칸 경계 끌기(열 폭)
  colMovable.moveColumn → columnPositionChanged  ◀──── 쓰기 ──── 머리칸 끌어 놓기(열 순서)
  템플릿의 ng-click 식 ($eval)  ◀───────────────────── 쓰기 ──── 셀 버튼(상세·메모·매칭…)
```

열 폭과 순서는 ERP가 위 두 이벤트를 받아 자기 표 설정으로 저장합니다(`_stateSave`). 그래서 새 표에서 바꾼 폭·순서는 원래 ERP 표와 다음 접속에도 그대로 남습니다.

| 조작 | 방법 |
|---|---|
| 열 폭 | 머리칸 오른쪽 경계를 끕니다. 경계에 포커스를 두고 ←/→(10px), Shift+←/→(50px)로도 됩니다. ERP의 최소 폭(`minWidth`, 기본 30px)을 지킵니다. `도구` 열은 ERP에서 폭 변경이 꺼져 있어 경계가 없습니다. |
| 열 순서 | 머리칸을 끌어 다른 머리칸의 왼쪽·오른쪽 절반에 놓습니다(파란 선이 놓일 자리). 머리칸에 포커스를 두고 Alt+←/→로도 됩니다. 고정 열(`도구`)은 옮기지 않고, 고정 영역으로도 놓을 수 없습니다. |

- 상단 처리 버튼(보류·분할·삭제 등)은 ERP의 선택 상태를 읽으므로 새 표에서 고른 행에 그대로 동작합니다.
- 데이터를 따로 불러오지 않습니다. ERP API를 직접 부르지 않고, 저장하거나 외부로 보내지 않습니다. 권한도 요청하지 않습니다.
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
src/ui/OrderTable.tsx     표: TanStack Table + Virtual, 고정 열, 정렬, 페이지
src/ui/Cell.tsx           셀 렌더러: 버튼·배지·점·이미지·글자
src/components/ui/        shadcn/ui (table, button, checkbox, badge)
src/styles/app.css        Tailwind v4 + shadcn neutral 테마(:host)
scripts/build.mjs         Tailwind → rem→px 변환·@property 분리 → esbuild → dist/
```

빌드 메모:

- ERP의 루트 글자 크기가 14px이라 Tailwind의 rem 값이 작아집니다. 빌드에서 16px 기준 px로 바꿉니다.
- Tailwind v4의 `@property`는 Shadow DOM 안에서 무시되어 문서 쪽에 한 번 등록합니다(`--tw-*` 변수만).

## PoC에 아직 없는 것

- 열 폭 자동 맞춤(경계 더블클릭), 순서 이동 중 열 전체 미리보기(지금은 놓일 자리에 파란 선만)
- Shift 범위 선택, 키보드 행 이동
- 해외 주문 표(`#order_shipment_globalGrid`), 결제 완료 등 다른 화면
- 펼침 행(expandable), 수정 모드(`activateEditMode`)
- ERP 아이콘 폰트 아이콘(상태 점 외에는 생략)
