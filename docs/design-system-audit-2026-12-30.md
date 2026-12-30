# 새 화면도 같은 방식으로 동작하게 하려면

2026-12-30 · 논의용 조사 기록 · `dev`의 `996b9c6` 기준

[디자인 토큰](design-tokens.md)은 창의 모양과 안내를 놓을 자리를 잘 정해 두었다. 남아 있는 큰 차이는 **같은 상황에서 다음에 누를 수 있는 버튼과, 화면을 바꿨을 때 남는 정보**다. 저장 결과를 모를 때 다시 저장할지부터 합의하면 여러 화면의 동작을 한꺼번에 맞출 수 있다.

이 문서의 제안은 아직 적용하지 않았다. [앞선 조사](consistency-audit-2026-12-30.md) 이후 적용된 공용 안내, 창 제목·버튼 줄, 배지는 현재 코드에서 다시 확인했다. 실제 플토나 브라우저에 접속하지 않고 소스, 가상 응답, React 정적 렌더링으로 확인했다. 줄 번호는 조사 시점 기준이다.

## 1. 저장 결과를 모를 때는 무엇을 눌러야 하나

**쇼핑몰 템플릿 설정에서 안내와 주 버튼이 서로 다른 행동을 권한다.**

1. [저장 연결 코드](../src/bridge/shop-template.ts#L120)는 저장 요청 뒤 값을 다시 조회한다. 조회가 실패하거나 값이 맞지 않으면 창을 닫고 상품 목록에서 확인하라고 안내한다.
2. [템플릿 설정 창](../src/ui/ShopTemplateDialog.tsx#L69)은 거절과 결과 미확인을 한 오류 문자열로 받는다. [주 버튼](../src/ui/ShopTemplateDialog.tsx#L119)은 두 경우에 모두 ‘다시 시도’가 되고, 바꿀 상품이 남아 있으면 다시 저장할 수 있다. [닫기](../src/ui/ShopTemplateDialog.tsx#L52)도 고른 값이 남아 있어 저장 전과 같은 폐기 확인을 거친다.
3. [기존 모의 시험](../src/bridge/shop-template.test.ts#L77)의 `stale: true` 조건에서 같은 선택으로 `source.save`를 두 번 호출했다. 같은 내용의 저장 요청 2회와 성공 알림 0회를 확인했다. 이는 사용자가 재시도할 수 있다는 근거다. 자동으로 두 번 전송되거나 실제 데이터가 중복 변경됐다는 뜻은 아니다.

[송장 등록](../src/ui/Shipments.tsx#L281)은 이미 같은 문제를 잘 푼다. 접수 여부를 모르면 재접수를 막고 [송장 반영 조회](../src/ui/Shipments.tsx#L342)를 제공한다. 이 구분을 ‘상태를 알리는 자리’와 ‘한 번 더 묻기’에 함께 반영할 것을 제안한다.

| 결과 | 알릴 내용 | 다음 동작 |
|---|---|---|
| 저장 전 검증에서 막힘 | 고칠 칸과 이유 | 그 칸을 고친다 |
| 반영되지 않았음이 확실함 | 실패 이유와 남아 있는 입력 | 고친 뒤 다시 시도한다 |
| 요청 후 결과를 확인하지 못함 | 반영됐을 수 있는 대상과 확인 방법 | 결과를 조회한다. 조회할 수 없으면 목록으로 돌아가 확인한다 |
| 일부만 확인됨 | 확인한 수, 실패한 수, 모르는 수 | 미확인 건을 먼저 조회하고 실패가 확실한 건만 다시 시도한다 |
| 모두 확인됨 | 반영한 대상과 건수 | 결과를 닫거나 다음 작업으로 간다 |

판정은 요청을 맡은 코드가 반환하고 화면은 그 결과로 문구와 가능한 동작을 함께 정한다. 오류 문장에 들어 있는 단어로 분기하지 않는다. 재조회 전에는 같은 요청을 다시 보낼 수 없어야 한다.

## 2. 닫기와 탭 이동에서 무엇을 지켜야 하나

| 실제 경로 | 현재 동작과 영향 | 제안 |
|---|---|---|
| [주문 보류](../src/ui/OrderStatusDialogs.tsx#L51)와 [창을 내리는 코드](../src/content/takeover-dialogs.tsx#L46) | 보류 사유가 창 안에만 있다. 입력 뒤 Esc·닫기·취소가 모두 바로 창을 내려 사유가 사라진다 | 사유가 남아 있을 때만 기존 `LeaveDialog`를 거친다 |
| [가격 일괄 조정](../src/ui/PriceAdjustDialog.tsx#L267)과 [상품 표](../src/ui/ProductSheet.tsx#L161) | 저장 중에는 닫기를 막는다. 저장 전에는 할인율, 원복일, 창 안에서 고른 상품을 그대로 잃을 수 있다 | 처음 불러온 선택과 사용자가 바꾼 값을 구별한다. 검색만 한 경우와 저장을 준비한 경우를 나눈다 |
| [시스템 관리](../src/ui/SystemSettings.tsx#L123)의 [전화 연동](../src/ui/PhoneSettings.tsx#L25)·[이미지 저장소](../src/ui/ImageStoreSettings.tsx#L59) | 탭 이동 시 자식 화면을 제거한다. 전화기 이름·담당자 초안과 저장소 입력이 사라진다. 전화 저장의 `busy`는 부모의 닫기·탭 잠금에 전달되지 않는다 | 편집 탭이 부모에 변경 여부와 처리 중 여부를 알린다. 일반 값은 창 안에서 유지하고 비밀 입력을 버리기 전에는 묻는다 |
| [통합 출고 관리](../src/ui/Dispatch.tsx#L44) | [탭 전환](../src/ui/Dispatch.tsx#L96)과 상태 칩을 누르면 주문 선택을 비운다. 문서는 탭·칩에서 선택을 지키라고 한다 | 화면에서 사라진 주문이 곧바로 처리 대상이 되면 위험하다. 아래처럼 기억과 실행 범위를 나눈다 |
| [송장 연결 검토](../src/ui/ShipmentReview.tsx#L144)와 [공동 메모](../src/ui/TeamMemos.tsx#L531) | 탭을 바꿀 때 검색어를 지운다. 송장 검토는 펼친 행도 접는다 | 탭별로 돌아왔을 때 검색어를 복원할지 명시한다. 검색어와 작성한 본문에는 서로 다른 기준이 필요하다 |

**권장 기본값**은 작성한 내용과 처리 대상을 분리하는 것이다. [출고 탭 편집](../src/ui/DispatchEditor.tsx#L97)처럼 초기값과 현재값을 비교해 달라졌을 때만 폐기를 묻는다. 처리 중에는 Esc·닫기·취소·탭 전환을 같은 기준으로 막는다. 창을 닫아도 작업이 계속되는 송장 등록의 최소화는 별도 동작으로 둔다.

출고 목록은 탭별 선택을 기억하되 **현재 탭·검색 조건에 속하고 여전히 처리 가능한 주문만** 바로 실행 대상으로 삼는 안을 권한다. 범위 밖까지 처리할 필요가 있다면 숨은 건수와 대상을 검토한 뒤 명시적으로 포함한다. [가격 조정](../src/ui/PriceAdjustDialog.tsx#L189)은 검색을 넘나들며 상품을 모으는 작업이므로 ‘고른 상품’에서 전체 대상을 검토할 수 있다. 두 경우의 차이를 ‘탭과 고르기’에 적어야 한다.

## 3. 처음 조회와 다시 조회를 나누는 기준

[가격 조정 기록](../src/ui/PriceAdjustDialog.tsx#L95)은 15초마다 다시 읽는다. 마지막 목록을 유지하지만 [PriceRuns](../src/ui/PriceRuns.tsx#L60)는 목록이 한 번도 없었을 때만 실패를 보인다. React 정적 렌더링에서 같은 실패값에 `runs=null`을 주면 실패와 ‘다시 불러오기’가 나오고, `runs=[]`를 주면 ‘진행 중인 가격 조정이 없습니다’만 나왔다. 이전 값이 0건일 때 새 조회가 성공한 것으로 오해할 수 있다.

| 상황 | 권장 표시 | 참고 구현 |
|---|---|---|
| 최초 조회 중·실패 | 표 자리표시 또는 `Loading`, 실패하면 `LoadFailed`만 표시한다 | [주문 표](../src/ui/OrderTable.tsx#L1747) |
| 같은 조건으로 다시 조회하다 실패 | 직전 결과와 ‘이전 목록’ 경고를 함께 둔다. 직전 결과가 0건이어도 경고를 유지한다 | [클레임](../src/ui/ClaimMenu.tsx#L63) |
| 다른 조건으로 조회하다 실패 | 이전 조건의 결과를 새 조건의 결과처럼 보여 주지 않는다 | [가격 조정 상품 검색](../src/ui/PriceAdjustDialog.tsx#L158) |
| 조회 성공 후 0건 | 처음부터 없으면 다음 행동을, 필터 때문이면 조건과 해제 동작을 보인다 | [EmptyState](../src/ui/EmptyState.tsx#L15) |

문서의 ‘이미 내용이 있으면 그대로 둔다’와 ‘실패하면 실패만 보인다’는 마지막 성공 결과가 현재 조건과 같은지로 나누면 함께 지킬 수 있다. 이전 결과로 실행하는 동작은 처리 전에 대상을 다시 확인한다.

## 4. 같은 상태를 두 화면에서 다르게 강조한다

[일반 주문 머리말](../src/ui/shell/PageHeader.tsx#L111)은 [needsWork](../src/bridge/order-status.ts#L84)로 대기·주의와 보류·지연을 강조한다. [통합 출고 관리](../src/ui/Dispatch.tsx#L101)는 이름에 ‘보류’가 있는지만 따로 판정한다. 두 곳 모두 [StatusRow](../src/ui/shell/StatusRow.tsx#L45)를 쓴다.

[출고의 여섯 상태](../src/lib/dispatch-job.ts#L3)에 각각 23건을 넣고 두 판정식으로 실제 `StatusRow`를 정적 렌더링했다. 선택 전 결과는 다음과 같다.

| 상태 | 일반 주문 | 통합 출고 |
|---|---|---|
| 신규주문·출고대기 | 노란 점과 굵은 경고색 건수 | 회색 건수, 점 없음 |
| 주문보류·출고보류 | 빨간 점과 굵은 빨간 건수 | 동일 |
| 운송장출력·출고완료 | 회색 건수 | 동일 |

[문서가 정한 기준](design-tokens.md#L102)에 맞추려면 상태 이름에서 의미·색·강조 여부를 한 번에 구하고 각 화면은 건수와 선택 동작만 넘긴다. 출고에서 보류만 강조하려는 의도라면 그 이유와 적용 범위를 문서에 예외로 적어야 한다. [색 미리보기](../previews/status-color-frame.jsx#L25)도 일반 주문 방식으로 직접 조립하므로 지금은 이 차이를 드러내지 못한다.

0건도 구분이 필요하다. [상태 칩](../src/ui/shell/StatusRow.tsx#L49)은 0건일 때 이름을 흐리게 하고 숫자는 일반 건수와 같은 `muted-foreground`를 쓴다. [유형 탭](../src/ui/shell/TypeTabs.tsx#L38)은 숫자만 `subtle-foreground`로 바꾼다. 선택 가능한 이름의 대비를 유지하고 0만 흐리게 하는 쪽이 [글자 규칙](design-tokens.md#L184)에 맞는다. 조회 전의 ‘–’는 0으로 다루지 않는다.

## 5. 평소 색은 맞아도 상호작용하면 대비가 달라진다

[대비 규칙](design-tokens.md#L42)은 읽어야 하는 글자 4.5대 1, 초점 선과 단독 상태 표시 3대 1이다. [app.css](../src/styles/app.css#L51)의 색을 [대비 시험](../src/styles/contrast.test.ts#L9)과 같은 상대 휘도식으로 계산했다. 아래 수치는 브라우저에서 캡처한 픽셀값이 아니다. 반투명 색은 표시한 바탕에 합성했고 소수 둘째 자리까지 반올림했다.

| 실제로 쓰는 조합 | 평소 | 문제가 되는 상태 | 우선 조치 |
|---|---:|---:|---|
| [입력칸](../src/components/ui/input.tsx#L12)의 자리표시 글자 | 일반 면 4.94 | 마우스 올림 **4.28** | `field-hover` 위의 보조 글자를 함께 정한다 |
| [분류 패널 검색](../src/ui/CategoryPanel.tsx#L165)의 자리표시 글자 | 패널 입력 면 4.61 | 마우스 올림 **4.13** | 패널의 `panel-field-hover` 조합도 시험한다 |
| [고르지 않은 상태 칩](../src/components/ui/filter-chip.tsx#L19)의 경고색 건수 | 일반 면 4.57 | 마우스 올림 **3.96** | 건수색이나 올림 면을 조정한다. 고른 칩의 흰 건수는 유지한다 |
| [삭제 버튼](../src/components/ui/button.tsx#L20)의 흰 글자 | 빨간 면 4.83 | 흰 바탕 위에 90% 빨간 면 **약 4.32** | 올림 상태도 흰 글자가 읽히는 값으로 둔다 |
| [읽기 전용 셀 초점](../src/ui/OrderTable.tsx#L425)의 `outline-input` | [현재 행](../src/ui/OrderTable.tsx#L529) **2.02** | 선택한 현재 행 **1.67** | 같은 두 면에서 `ring`은 6.09와 5.03이다. 편집 가능 여부는 별도 단서로 알린다 |
| [메모 칸](../src/ui/OrderTable.tsx#L78)에서 이름 없이 보이는 [미완료 아이콘](../src/ui/MemoImportant.tsx#L32) | 흰 면 **2.80** | 선택한 현재 행 **1.83** | 단독 아이콘에 쓸 주황을 따로 확인한다. 글자 옆 장식 점에는 이 기준을 강제하지 않는다 |

[현재 시험](../src/styles/contrast.test.ts#L24)은 기본 면과 대표 색 쌍을 검사한다. `ring`이 통과해도 셀이 실제로 `input`을 쓰면 놓친다. 화면에서 어떤 색이 만나는지 확인하는 검사와 계산을 함께 둔다. 색을 고치기 전에 글자·면·상태를 한 쌍으로 등록한다.

## 6. 공용 부품에 맡길 동작

| 대상 | 확인한 차이 | 고친 뒤 확인할 것 |
|---|---|---|
| [패널 탭](../src/ui/PanelHeader.tsx#L14) | 일반 버튼을 나열하고 클릭만 처리한다. 3개 탭을 정적 렌더링하면 3개 모두 기본 Tab 순서에 남는다. [주문 상세](../src/ui/DetailPanel.tsx#L587), [문의 등 상세](../src/ui/ServiceSheet.tsx#L70), [공동 메모](../src/ui/TeamMemos.tsx#L531), [이미지 드로어](../src/ui/ImageDrawer.tsx#L66)가 함께 쓴다 | Tab 한 번으로 진입·이탈하고 방향키로 이동한다. 선택과 초점을 구분하고 긴 탭도 가려지지 않게 한다 |
| [입력 공통 스타일](../src/components/ui/input.tsx#L10) | 진한 선은 1px, 바깥은 옅은 3px다. [선택 목록](../src/components/ui/select.tsx#L42)과 [기간 버튼](../src/components/ui/field-trigger.tsx#L6)도 공유한다. [플토 입력칸](../src/content/overlays.ts#L138)은 `info` 테두리와 옅은 링을 쓴다 | 두 경로에서 같은 역할의 진한 2px 선을 쓴다. 오류와 초점이 겹쳐도 둘을 구별한다 |
| [패널 손잡이](../src/components/ui/resizable.tsx#L31)와 [열 폭 손잡이](../src/ui/OrderTable.tsx#L290) | 키보드 초점에서 기본 외곽선을 없애고 `ring-soft` 면만 보인다. 흰색 위 대비는 약 1.53이다 | 마우스 올림은 옅은 면, 키보드 초점은 선으로 구분한다 |
| [체크박스](../src/components/ui/checkbox.tsx#L15) | 실제 버튼이 16px다. [묶음 표](../src/ui/GroupTable.tsx#L32)에서 감싸는 요소는 중앙 정렬용이고 클릭을 대신 받지 않는다. [주문 상세 메모 완료](../src/ui/DetailPanel.tsx#L435)는 표 밖에서 20px다 | 그려진 도형은 유지해도 누르는 영역은 24px 이상으로 확보한다. 큰 라벨이 함께 눌리는 경우는 구별한다 |
| [입력 오류](../src/components/ui/field-error.tsx#L5) | [비공개 메모의 멘션](../src/ui/MemoComposer.tsx#L107)은 오류 문구를 보이지만 칸에 `aria-invalid`가 없다. [상세 메모](../src/ui/DetailPanel.tsx#L472)는 저장 요청 실패까지 `FieldError`로 표시한다 | 입력 오류에는 이름·오류 연결과 `aria-invalid`를 함께 제공한다. 올바른 입력의 저장 실패는 입력을 남겨 두고 작업 오류로 안내한다 |
| [버튼](../src/components/ui/button.tsx#L15) | [보류](../src/ui/OrderStatusDialogs.tsx#L66)·[가격 저장](../src/ui/PriceAdjustDialog.tsx#L411)은 처리할 때 아이콘이 추가되고, [전화 설정](../src/ui/PhoneSettings.tsx#L106)은 글자가 바뀐다. 폭을 유지할 공통 처리가 없다 | 처리 중 상태를 버튼 한 곳에서 다룬다. 이름과 폭, 중복 실행 방지, `aria-busy`를 함께 확인한다 |
| [도움말](../src/content/product-controls.tsx#L152) | 문서는 마우스 동작을 키보드에도 제공하라고 하면서 상품 도움말은 Tab에서 빼도록 한다. 현재 도움말 버튼도 `tabIndex=-1`이다 | 입력 순서를 유지하려면 해당 칸에 초점이 올 때 같은 설명을 읽고 열 수 있게 한다 |

## 7. 같은 표와 창을 쓰는데 달라지는 부분

| 자리 | 코드에서 확인한 차이 | 공통으로 정할 범위 |
|---|---|---|
| 표에서 고친 값과 결과 | [주문 표](../src/ui/OrderTable.tsx#L1773)는 [EditBar](../src/ui/EditBar.tsx#L107) 안에 `FloatingBar`를 띄우고 [표 끝 공간](../src/ui/OrderTable.tsx#L1170)을 확보한다. 같은 표를 쓰는 [상품](../src/ui/ProductSheet.tsx#L138)은 표와 상세 패널 아래에 [결과와 초안 줄](../src/ui/ProductSheet.tsx#L145)을 따로 넣어 표 높이가 달라진다 | [표 안내 줄 규칙](design-tokens.md#L453)에 맞게 위치·마지막 행 여유·닫기를 공유한다. 상품의 다른 탭 초안 안내와 여러 건의 실패 내역은 유지한다 |
| 표의 출발점 | 기본 [Table](../src/components/ui/table.tsx#L12)은 14px 본문, [40px 머리칸](../src/components/ui/table.tsx#L70), 선택 시 `muted`다. 업무 표 기준은 13px, 36px, `row-selected`다. [송장 검토](../src/ui/ShipmentReview.tsx#L193)는 행을 펼치기 위해 직접 그리며 [공용 머리칸](../src/ui/DataTable.tsx#L123)에 좌우 12px을 더 지정한다. 기준은 [8px](../src/styles/app.css#L80)이다 | 작은 목록은 `DataTable`, 묶음은 `GroupTable`, 업무 표는 `OrderTable`을 먼저 고른다. 펼침·비교에 전용 행이 필요해도 머리칸과 셀 여백, 선택, 정렬은 공유한다 |
| 작업 창의 보조 면 | [송장을 펼친 회색 면](../src/ui/ShipmentReview.tsx#L231) 속 [주문 후보](../src/ui/ShipmentReview.tsx#L68), [이미지 정보 패널](../src/ui/ImageLibrary.tsx#L125) 속 [공용 이미지 정보](../src/ui/ImageLibrary.tsx#L290)가 흰 카드를 다시 쓴다 | [현재 허용 범위](design-tokens.md#L209)는 표 옆 상세 패널이다. 일반 정보는 제목과 거리로 나누고, 펼친 행에 새로 생기는 선택 목록의 배경이 꼭 필요하면 그 조건만 따로 기록한다 |
| 비활성과 경고 | [가격 일괄 조정](../src/ui/ProductSheet.tsx#L129)은 표 편집 중 비활성 이유를 `title`로만 준다. [버튼](../src/components/ui/button.tsx#L15)은 비활성일 때 포인터를 받지 않는다. [출고지시](../src/ui/OrderStatusDialogs.tsx#L134)는 묶음번호 변경을 선택지 아래에 두고 [버튼 줄](../src/ui/OrderStatusDialogs.tsx#L63)에는 오류만 둔다 | 먼저 저장하거나 되돌려야 한다는 설명은 편집 안내 줄에 둔다. 선택을 설명하는 글은 선택지 옆에, 실행 결과가 바뀐다는 경고는 버튼 위에 둔다 |
| 글자와 간격 | [업무 탭](../src/ui/shell/WorkTabs.tsx#L103)과 [건수](../src/styles/app.css#L390)는 12px·11px에서 자간을 줄인다. [상세 메모](../src/ui/DetailPanel.tsx#L462), [멘션 빈 목록](../src/ui/MemoComposer.tsx#L136), [업데이트 설명](../src/ui/UpdateDialog.tsx#L40)은 `leading-relaxed`를 쓴다 | 빌드된 CSS의 배수 1.625를 [각 글자 크기](../src/styles/app.css#L204)에 곱하면 줄 높이가 21.125px, 19.5px, 22.75px이다. [글자 단계](design-tokens.md#L174)의 줄 높이를 쓰고 13px 이하 자간은 0으로 맞춘다 |
| 숫자와 날짜 | [카테고리 설정](../src/ui/CategoryTemplateDialog.tsx#L118)은 마스터상품을 ‘건’으로 센다. [보류](../src/ui/OrderStatusDialogs.tsx#L87)는 여러 건도 본문에만 건수를 둔다. 시각은 [전화 신호](../src/ui/PhoneSettings.tsx#L123)에서 기기 설정을 따르고 [상세 메모](../src/ui/DetailPanel.tsx#L441)에서 원문을 자른다 | [문구와 표기](design-tokens.md#L325)에 맞춰 상품은 ‘개’, 여러 건의 실행 버튼에는 정확한 수를 쓴다. 목록 시각은 같은 날짜 함수를 쓴다. [할 일 숫자](../src/ui/WorkCount.tsx#L12)의 99+와 [업무 탭](../src/ui/shell/work-tabs.ts#L43)의 만 단위 축약은 좁은 자리의 예외로 한정한다 |

### 플토가 직접 그리는 부분도 같은 규칙으로 확인한다

- **색의 역할**을 맞춰야 한다. [플토 스타일 시험](../src/content/overlays.test.ts#L13)은 값 차이를 잡는다. 다만 [버튼 초점](../src/content/overlays.ts#L71)은 `neutral-fg`에 연결된 `C.text`, [입력 초점](../src/content/overlays.ts#L138)은 `C.info`와 `ring-soft`에 연결된 `C.ring`을 쓴다. 오늘 같은 회색이어도 초점 색만 바꾸면 일부가 남는다. 초점 선과 바깥 면을 뜻으로 연결하고, 두 경로 모두 같은 상태의 색을 검사한다.
- **겹침 순서**는 어느 영역에 그리는지부터 구별한다. [행 우클릭](../src/ui/RowContextMenu.tsx#L183)은 `--z-context-menu`, [업무 탭 우클릭](../src/ui/shell/WorkTabs.tsx#L296)은 [기본값](../src/components/ui/context-menu.tsx#L105) `z-50`을 쓴다. [공동 메모](../src/ui/TeamMemos.tsx#L513)와 [전화 상담](../src/ui/PhoneDesk.tsx#L97)도 같은 시트에 다른 값을 준다. [문서](design-tokens.md#L381)대로 같은 영역의 기본 순서는 공용 부품에서 정한다. 이 차이만으로 실제로 가려지는지는 알 수 없다.
- **창을 열고 닫는 주체**를 명시한다. [일반 창](../src/ui/DialogFrame.tsx#L33)은 브라우저의 모달과 내부 포털을 쓰고, [편집기 창](../src/ui/LayerFrame.tsx#L6)은 플토 편집 도구가 떠야 해서 뒤 화면을 직접 막는다. [카테고리 설정 연결](../src/content/takeover-dialogs.tsx#L86)은 원본 창을 유지하고 [Esc](../src/ui/CategoryTemplateDialog.tsx#L64)와 [닫기](../src/bridge/category-dialog.ts#L266)를 플토로 넘긴다. 경로마다 처리 중 닫기, 최상단 Esc, 원래 자리로 초점 복귀를 누가 맡는지 적어야 한다.

## 8. 디자인 문서에서 먼저 고칠 문장

[이미 정한 우선순위](design-tokens.md#L334)를 따른 수정안이다. 합의하면 아래의 겹치는 문장을 해당 위치에서 교체한다.

| 위치 | 지금 생기는 두 해석 | 권장 문안 |
|---|---|---|
| [한 번 더 묻기](design-tokens.md#L272) | 한 건이면 팝오버다. 한 건이어도 취소할 수 없으면 확인 창이다 | 되돌릴 수 없거나 여러 건을 바꾸거나 외부로 보내면 대상과 결과를 검토한다. 이미 그 내용을 검토한 창이면 다시 묻지 않는다. 그 밖에 되돌릴 수 있는 공유 작업 한 건은 팝오버, 개인 작업은 실행 후 되돌리기로 처리한다. 큰 값 변경 확인은 검토 안에 둔다 |
| [실패](design-tokens.md#L306)와 [이전 목록](design-tokens.md#L303) | 저장 오류면 다시 시도한다. 결과를 모를 때도 같은 버튼이 남는다. 다시 조회하다 실패한 경우 직전 목록을 지울지 모호하다 | 반영되지 않았음이 확인된 건만 다시 보낸다. 미확인 건은 먼저 조회한다. 같은 조건으로 불러온 직전 결과가 있으면 0건이어도 갱신 실패를 함께 알린다 |
| [탭과 칩](design-tokens.md#L251) | 선택을 유지하면 다른 탭의 대상까지 처리할 수 있다. 비우면 작업 맥락을 잃는다 | 작성한 값과 탭별 선택은 유지한다. 현재 조건 밖의 선택은 별도 검토 없이는 실행하지 않는다. 스크롤로 가려진 같은 목록의 행과 조건 밖의 행을 구별한다 |
| [선택 색](design-tokens.md#L27)과 [표 줄](design-tokens.md#L417) | 선택한 행에 마우스를 올릴 때 색을 바꾸라는 설명과 그대로 두라는 설명이 함께 있다 | [업무 표](../src/ui/OrderTable.tsx#L527)·[작은 표](../src/ui/DataTable.tsx#L160)·[묶음 표](../src/ui/GroupTable.tsx#L29)의 선택 면은 마우스를 올려도 유지한다. 선택한 현재 행, 고칠 수 있는 칸, [긴 카드](../src/components/ui/list-button.tsx#L15)의 올림 면을 따로 정한다 |
| [대비](design-tokens.md#L51)와 [표 칸·도움말](design-tokens.md#L418)·[손잡이](design-tokens.md#L508) | 초점은 2px 선이다. 읽기 전용 칸은 옅은 선이고 손잡이는 옅은 면이다. 도움말에는 Tab이 가지 않는다 | 입력 가능 여부와 무관하게 키보드 초점에는 바탕과 3대 1 이상인 2px 선을 둔다. 도움말을 Tab에서 빼면 연결된 칸에서 같은 내용을 키보드로 열고 읽을 수 있게 한다 |
| [크기](design-tokens.md#L191) | 디자인이 정한 폭과 사용자가 끌거나 자동 측정한 폭을 같은 방법으로 검사하기 어렵다 | 기본값·간격·키보드 증감은 4px 단위로 정한다. [끌기](../src/ui/OrderTable.tsx#L163)와 [자동 맞춤](../src/ui/column-geometry.ts#L75)은 저장 시 4px에 맞추고 플토가 강제하는 끝값 등은 이유를 명시한다. [현재 키보드 증감](../src/ui/OrderTable.tsx#L185)은 10px·50px이다 |
| [배지](design-tokens.md#L457) | 무색 배지는 `neutral`이라고 하지만 [Badge](../src/components/ui/badge.tsx#L6)의 기본 이름은 [muted](../src/ui/tone.ts#L22)다. 색은 `tone`으로만 정하라는 문장과 전용 색도 겹친다 | 일반 배지는 `tone`을 생략하면 중립색이다. 법인과 메모의 전용 색은 [CorpChip](../src/ui/CorpChip.tsx#L18)과 [메모 배지](../src/ui/MemoImportant.tsx#L46)가 맡는다. 화면이 배지 색을 따로 덮지 않는다 |

선택 범위를 설명할 때는 [행 메뉴의 ‘화면 밖 …건 포함’](../src/ui/RowContextMenu.tsx#L191)을 출발점으로 삼을 수 있다. 지금은 [스크롤 밖의 행도 함께 센다](../src/ui/OrderTable.tsx#L1275). 화면 높이에 따라 실행 대상이 바뀌지 않도록 **현재 탭·검색 조건**과 **눈에 보이는 행**을 구분해야 한다.
