# 디자인 토큰

새 화면(Shadow DOM 안의 React)이 쓰는 색·글자·크기 규칙입니다. 값은 `src/styles/app.css`에 있고, 코드가 기준입니다. Figma 변수는 이 문서를 따라 맞춥니다.

화면 코드(`src/ui`, `src/components`)는 **역할 이름만** 씁니다. `zinc-500`, `blue-600` 같은 팔레트 이름, `text-sm` 같은 Tailwind 기본 글자 크기, `text-[13px]` 같은 임의 크기는 쓰지 않습니다. `npm run lint:tokens`가 검사합니다.

## 색

바탕은 Tailwind zinc(Figma 변수와 같은 hex)입니다.

| 토큰 | 값 | 쓰는 곳 |
|---|---|---|
| `background` / `foreground` | white / zinc-900 | 카드·패널·머리말 바탕, 기본 글자 |
| `canvas` | #ececee | 페이지 바탕(층 0). 머리말 아래, 표 카드 둘레 |
| `card`, `popover` | white | 카드, 메뉴·창 |
| `muted` | zinc-100 | 옅은 면, 표 행 hover |
| `row-alt` | #f5f5f6 | 표 띠(짝수 묶음 행, 불투명). 줄 사이 선이 없어 zinc-50보다 한 단계 짙다 |
| `row-selected` / `-hover` | #e6effd / #d6e4fc | 고른 행(옅은 brand, 회색 띠와 색조로 갈림)과 그 안 칸의 마우스 올림. 체크박스와 면만으로 표시하고 다른 선·색은 더하지 않는다 |
| `muted-foreground` | zinc-500 | 보조 글자(라벨, 건수 0) |
| `subtle-foreground` | zinc-400 | 아이콘, 자리표시, 비활성 |
| `accent` | zinc-100 | 메뉴 항목 hover |
| `border` | zinc-200 | 카드 테두리, 구분선 |
| `input` | zinc-300 | 입력칸 테두리 |
| `field` / `field-hover` | zinc-100 / zinc-200 | 면 입력칸 바탕, 마우스 올림 |
| `overlay` | 검정 30% | 모달 뒤 가림막(모달은 모두 이것 하나) |
| `primary` | zinc-900 | 화면의 주 동작 버튼 |
| `secondary` | zinc-100 | 보조 버튼 면 |
| `brand` | blue-500 | 건수, 선택 표시, 끌어 놓을 자리 |
| `ring` | blue-500 | 포커스 테두리 |
| `destructive` | red-600 | 오류 글자, 삭제 |
| `edited` / `edited-foreground` | amber-100 / amber-950 | 저장하지 않은 수정 칸 |

### 상태 색조

ERP 셀의 색 계열(`bridge/template.ts`의 `Tone`)과 안내 줄이 같이 씁니다. 색조마다 여섯 단계입니다.

| 단계 | 예 (`success`) | 쓰는 곳 |
|---|---|---|
| `<tone>` | emerald-500 | 점, 채운 면 |
| `<tone>-fg` | emerald-700 | 글자 |
| `<tone>-bg` | emerald-50 | 버튼·안내 줄 면 |
| `<tone>-bg-hover` | emerald-100 | 버튼 hover |
| `<tone>-fill` | emerald-100 | 배지·칩 면(테두리 없음). 띠 줄(`row-alt`) 위에서도 보이게 `-bg`보다 한 단계 짙다 |
| `<tone>-line` | emerald-200 | 버튼·안내 줄 테두리 |

색조: `success`(emerald), `danger`(red), `warning`(amber), `info`(blue), `violet`, `neutral`(zinc).

### 판매 상태의 의미와 색

쇼핑몰 상품의 판매 상태는 ERP 색 클래스 대신 실무 의미로 정한 색조를 씁니다. 기준은 「이 상품에 지금 손이 가야 하는가」입니다. 값은 `bridge/sale-status.ts`에 있고, 표의 상품상태 배지와 머리말 판매 상태 칸(점 색, 주의·경고 상태의 건수)이 같이 씁니다. 목록 항목에 마우스를 올리면 아래 「뜻과 할 일」이 보입니다.

| 상태 | 중요도 | 색조 | 뜻과 할 일 |
|---|---|---|---|
| 판매대기 | 낮음 | `neutral` | 등록했지만 아직 쇼핑몰에 보내지 않음. 준비되면 상품전송 |
| 판매중 | 정상(표기) | `success` | 정상 판매 중. 할 일은 없지만 팔리는 상품임을 바로 알아보게 |
| 수정대기 | 예외 | `warning` | 고친 내용이 쇼핑몰에 아직 반영 안 됨. 상품전송(부분수정) |
| 승인대기 | 낮음 | `neutral` | 쇼핑몰 승인 심사 중. 기다리면 되고, 오래 머물 때만 쇼핑몰에서 확인 |
| 종료대기 | 주의 | `warning` | 판매 기간이 끝나 곧 멈춤. 계속 팔면 판매기간변경 |
| 일시품절 | 경고 | `danger` | 재고가 없어 멈춤. 재고를 채우면 재판매 |
| 반려 | 경고 | `danger` | 쇼핑몰이 등록·수정을 거절. 사유 확인 후 고쳐 재전송 |
| 판매중지 | 낮음 | `neutral` | 판매를 멈추고 정리함. 다시 팔 때만 재판매 |

- 예외(수정대기)는 주의와 같은 `warning`(노랑)이지만, 전송하면 바로 풀리는 상태라 상태 칸 건수는 강조하지 않습니다. `info`(파랑)는 선택·링크와 겹쳐 쓰지 않습니다.
- 상태 칸 목록의 건수는 주의·경고 상태에 건이 있을 때만 그 색조 글자 + 굵게 두고, 칸 자체에도 「● 상태 건수」로 덧붙입니다. 주문 상태는 보류·지연·클레임 요청·재확인을 같은 방식(노랑)으로 둡니다. SKU 상품 상태는 품절을 경고(`danger`), 재고부족을 주의(`warning`)로 둡니다.

법인 색: `corp-1`~`corp-5`(cyan·pink·lime·brown·fuchsia), `-fill` 면과 `-fg` 글자만 있습니다. 쇼핑몰 계정 별칭의 `#법인`을 가르는 데만 씁니다. 뜻이 있는 색조(위 여섯)와 brand에 쓰는 색은 넣지 않습니다. 법인은 이름 가나다순으로 1번부터 받고, 다섯이 넘으면 다시 1번부터 씁니다.

- 글자에는 `-fg`만 씁니다. `<tone>`(500)은 흰 바탕 글자로 대비가 부족합니다. 그래서 Figma의 주문보류 건수(yellow-500)는 `warning-fg`(amber-700)로 그립니다.

### 왼쪽 레일과 ☰ 메뉴

| 토큰 | 값 |
|---|---|
| `sidebar` | zinc-900 (레일 바탕) |
| `sidebar-foreground` / `-hover` | zinc-400 / zinc-100 |
| `sidebar-active` / `-active-foreground` | black / white |
| `sidebar-panel` / `-panel-active` | zinc-800 / zinc-900 (☰ 메뉴) |
| `sidebar-border` | zinc-700 |
| `sidebar-muted-foreground` | zinc-500 |

## 글자

글꼴은 **Pretendard**(가변, 글자 범위별 조각)입니다. 확장의 `fonts.css`가 문서에 등록합니다(Shadow DOM 안의 `@font-face`는 무시됨). ERP 화면 자체의 글꼴은 바꾸지 않습니다. Shadow DOM 호스트 요소에는 ERP CSS(`font-family: playauto` 등)가 먼저 걸리므로, `:host`의 글꼴·자간·글자 크기는 `!important`로 둡니다(없으면 ERP 글꼴이 안으로 물려 들어와 「신규  주문」처럼 띄어쓰기·자간이 벌어집니다).

| 단계 | 크기 / 줄 높이 | 자간 | 쓰는 곳 |
|---|---|---|---|
| `text-caption` | 11 / 16 | 0 | 배지, 보조 설명, 단축키 |
| `text-label` | 12 / 16 | 0 | 레일 글자, 작은 버튼, 표 머리칸 보조 |
| `text-table` | 13 / 18 | 0 | 표 본문, 상세 패널 값 (Shadow DOM 기본) |
| `text-body` | 14 / 20 | -0.01em | 입력칸, 버튼, 메뉴 |
| `text-title` | 16 / 24 | -0.02em | 화면 제목, 창 제목 |

- 굵기: 400 본문, 500(`font-medium`) 컨트롤·라벨, 600(`font-semibold`) 제목·선택된 항목·강조 숫자.
- 숫자 열과 건수에는 `tabular-nums`를 씁니다.
- 건수는 모두 천 단위 쉼표(`formatCount`, 업무 탭은 `tabCountLabel`)로 적습니다. 색은 페이지 제목 건수만 `brand`, 탭·업무 탭·판매 상태의 건수는 회색(`subtle-foreground`/`muted-foreground`)입니다.
- 숫자(오른쪽 맞춤) 열의 정렬 아이콘은 머리칸 글자 왼쪽에 둡니다. 글자 끝이 아래 숫자 끝과 맞도록 일부러 뒤집은 것입니다.
- 13px 이하에서는 자간을 줄이지 않습니다.

## 크기

- 간격: 4px 단위(Tailwind 기본 spacing).
- 모서리: 카드·창 8px(`rounded-lg`), 컨트롤 6px(`rounded-md`), 배지 4px(`rounded`), 알약 모양(`rounded-full`)은 건수·상태 점에만.
- 컨트롤 높이: 32px(`h-8`, 기본), 28px(`h-7`, 표 위 도구 줄·창 안), 24px(`h-6`, 셀 안 버튼).

### 면 단계

흰 면 위에 흰 면이 겹치면 1px 테두리(흰 바탕 대비 1.27 : 1)만으로는 구분되지 않습니다. 그래서 층마다 정해진 바탕·그림자 하나를 씁니다.

| 층 | 바탕 | 구분 | 예 |
|---|---|---|---|
| 0 캔버스 | `canvas` | – | 머리말 아래 페이지 바탕 |
| 1 카드 | `background` | `border` | 머리말(아래 `border` 한 줄), 표 카드, 상세 패널 |
| 2 떠 있는 것 | `popover` | `border` + `shadow-elev-2` | 드롭다운·우클릭 메뉴, 팝오버(달력·열 필터·표 설정), 셀 편집 창, 셀 안내, ERP 알림 |
| 3 밀고 들어오는 것 | `background` | `border` + `shadow-elev-3` | 상세검색 드로어, 메모 시트, ☰ 메뉴, 모달 창 본체 |
| 4 모달 뒤 | `overlay` | – | 저장 결과 창, 상품 정보 저장, 시스템 관리, ERP 작업 창 |

- 그림자는 세 겹(가장자리 1px / 가까운 그림자 / 먼 그림자)으로, 색은 검정 대신 글자색(zinc-900)을 낮은 농도로 씁니다. 먼 그림자는 음수 spread로 가장자리에 뭉치지 않고 아래로 퍼지게 합니다.
- 그림자는 `shadow-elev-2`, `shadow-elev-3`만 씁니다(`npm run lint:tokens`). 그 밖에는 칸 왼쪽의 수정 표시, 끌어 놓을 자리 같은 안쪽 선(`shadow-[inset_…]`)만 허용합니다.
- 문서 쪽 CSS(`content/overlays.ts`, `content/main.tsx`)는 변수를 못 쓰므로 `nativeColors.elev2`·`elev3`에 같은 값을 둡니다. 값을 바꿀 때 `app.css`와 함께 바꿉니다.

## 컴포넌트 모양 (A안: 면은 고르고 적는 것, 선은 누르는 것)

| 구분 | 모양 | 예 |
|---|---|---|
| 입력 계열 | `field` 면, 테두리 없음. 마우스 올림 `field-hover`, 포커스 시 배경을 유지하고 `ring` 테두리와 옅은 링만 추가 | 검색어, 검색 항목 선택, 기간, 편집 창 입력칸, 메모 입력 |
| 상세에 띄운 줄 | 맨 앞 칸 왼쪽 3px `brand` 막대(`shadow-[inset_3px_0_0_…]`), 면 색은 바꾸지 않음. 다른 줄을 상세에 띄우면 이전 줄에 남은 칸 포커스는 지운다 | 주문 표, 문의 표 |
| 표 줄 | 줄 사이 선 없음. 묶음 단위 띠(`background` / `row-alt`, 고르면 `row-selected`), 줄 모서리 없음(칸 안 상자·입력칸만 4px). 머리칸은 `background` + 아래 `border` 한 줄. 고정 열 경계선은 옆으로 밀었을 때만 | 주문 표 |
| 표 칸 | 평소엔 줄과 같은 면. 고칠 수 있는 칸은 마우스 올림 시 줄 바탕보다 한 단계 짙은 면(흰 줄 `field`, 띠 줄 `field-hover`, 고른 줄 `row-selected-hover`; `--cell-hover`), 4px 모서리. 포커스는 2px `ring` 테두리(읽기만 하는 칸은 `input` 색). **고치는 중에도 면은 그대로**(흰 면으로 바꾸지 않음) + 같은 2px 포커스 테두리, 오류는 테두리만 `destructive` | 주문 표 |
| 고르기 묶음 | `field` 면 위에 선택된 칸만 흰 면 + `border` 선. 하나만 고르는 것(탭)에만 쓴다. 고르기 묶음을 위아래로 겹쳐 두지 않는다 | 기간 프리셋, 유형 탭 |
| 상태 칸 (`StatusField`) | 주문·판매·상품·문의 상태는 모든 화면에서 날짜 줄의 검색 조건 칸 하나로 고른다. 칸에는 「이름 + 고른 값」, 고르지 않은 주의·경고 상태에 건이 있으면 「● 상태 건수」를 그 색으로 덧붙인다. 목록은 건수 포함, 판매 상태만 체크 상자로 여럿 고른다 | 주문 상태, 판매 상태, 상품 상태, 문의 상태 |
| 선택 처리 (`SelectionActionsButton`) | 표 도구 줄 오른쪽 끝(처리 버튼·엑셀·규칙 관리·⋯ 다음)의 고정 자리. 선택 전에는 「선택한 행 처리」로 비활성, 체크하면 「선택한 n건(개) 처리 ▾」(주 버튼). 메뉴는 등록·상태 변경·발주·인쇄(묶음 제목) → 쇼핑몰 전송 ▸ · 주문(상품) 편집 ▸ · 메시지 발송 ▸. 행 우클릭 메뉴도 같은 목록. 결과 선택 필요 여부는 `bridge/row-actions.ts`, 배치는 docs/action-taxonomy-2026-12-17.md. 표를 가리는 떠 있는 줄은 쓰지 않는다 | 시트가 있는 모든 화면 |
| 머리말 구분선 | 위는 검색 조건(상태 칸 포함), 아래는 화면의 최상위 유형 탭(상품·작업·문의 유형)만. 처리 버튼은 표 도구 줄 오른쪽(메시지 ▾ 왼쪽)에 둔다 | 모든 목록 화면 |
| 탭 두 가지 | 페이지에서 목록을 좁히는 것은 고르기 묶음, 패널·시트 안에서 내용을 바꾸는 것은 밑줄 탭(`PanelTabs variant="underline"`) | 상태 탭 / 문의 패널(답변·요약·로그), 메모 시트(주문·상품) |
| 주 버튼 | `primary` 면. 한 화면에 보이는 것 기준으로 구역마다 하나. 같은 동작이 두 곳에 있으면(머리말 검색과 상세검색 드로어의 검색) 뒤의 것은 보조 버튼 | 주문수집, 검색, 저장, 등록 |
| 보조 버튼 | 흰 면 + `border` 선 | 직접입력 ▾, 주문 동기화, 도구 버튼, ERP 상세 |
| 낮은 버튼 | 글자·아이콘만, 마우스 올림 `accent` 면 | 상세검색, 조건 초기화, 패널 접기 |
| 드롭다운 | 값을 고르면 입력 계열, 동작을 고르면 보조 버튼 | 「전체 ▾」는 면, 「직접입력 ▾」는 선 |
| 펼친 메뉴·창 | 흰 면 + `border` 선 + 면 단계 그림자(메뉴 `elev-2`, 드로어·창 `elev-3`) | 드롭다운 메뉴, 우클릭 메뉴, 편집 창 |
| 표 위 안내 줄 | 색조 `-bg` 면 + `-line` 선, `rounded-lg`, 표 아래쪽 가운데에 겹쳐 띄움(표를 밀지 않음) | 저장하지 않은 수정, 저장 완료 |
| 열 머리 필터 | 머리칸 오른쪽 24px 깔때기(평소 `subtle-foreground`, 걸리면 `field` 면 + 채운 아이콘), 창은 펼친 메뉴와 같음. 걸린 필터는 도구 줄의 `field` 면 칩(24px) | 쇼핑몰(계정)·배송처·매칭 여부 |
| 묶음 줄 | 맨 위 줄만 체크박스. 아래 줄은 `subtle-foreground` 1px 세로선으로 잇고 마지막 줄에서만 꺾음(L). 링크 해제는 묶음에 하나(두 건이면 아래 줄, 세 건 이상이면 가운데 줄). 아이콘 버튼(평소 아이콘만, 올리면 `--cell-hover` 면, 4px 모서리) | 묶음 주문, 주문분할 |
| 배지·칩 | 색조 `-fill` 면 + `-fg` 글자, 테두리 없음, 4px 모서리. 색조가 없으면 `neutral` | 주문상태, 출고가능, 세트, 메모 상태, 강조 값 |
| 법인 칩 | 배지·칩과 같은 모양, 법인 색(`corp-N`). 쇼핑몰 이름과 별칭 사이 | 쇼핑몰(계정) 칸·필터·상세 |
| 상태 | 고친 값 `edited` 면 / 오류 `danger-bg` 면 + `destructive` 선 / 비활성 50% 흐림 | |

입력 계열 면은 흰 바탕 위에서만 씁니다. 회색 면(`muted`, `canvas`) 위에 놓으면 구분되지 않습니다. 그래서 검색·기간·상태 탭은 흰 머리말 안에 둡니다.

고정되어 스크롤 위에 겹치는 면(표 머리칸, 고정 열)은 반투명(`/60` 등)을 쓰지 않습니다. 아래 글자가 비칩니다.

### 쓰는 컴포넌트 (`src/components/ui`)

| 컴포넌트 | 쓰는 곳 |
|---|---|
| `Button` (default·outline·ghost·secondary·destructive·link / 32·28·24px) | 일반 동작과 아이콘 버튼 |
| `ListButton` | 메뉴 및 목록의 좌측 정렬 동작. 어두운 메뉴에는 sidebar 사용 |
| `CellIconButton`, `MemoButton`, `ExpandButton`, `CellLink` | 표 안의 24px·20px 아이콘, 메모, 펼치기, 점선 밑줄 링크 |
| `FieldTrigger`, `RadioItem` | 입력칸 형태의 기간 선택, 단일 선택 필터 |
| `Input`, `Textarea` (`fieldClass`) | 검색어, 편집 창 입력칸, 메모 입력 |
| `Select` / `SimpleSelect` | 검색 항목, 일치 방식, 날짜 종류, 페이지당 행 수 |
| `ToggleGroup` | 기간 프리셋, 상태 탭 |
| `Popover` + `Calendar` (react-day-picker) | 기간 고르기(두 달, 시작·끝 두 번 누르면 검색) |
| `DropdownMenu`, `ContextMenu` | 동작 고르기(직접입력 ▾), 행 우클릭 메뉴 |
| `Table`, `Checkbox`, `Badge` | 주문 표 |
| `StatusField` (`ui/shell`) | 상태 검색 조건 칸(주문·판매·상품·문의 상태) |
| `Resizable` (react-resizable-panels v4) | 표 ↔ 상세 패널, 패널 안 정보 ↕ 메모. 사이는 `border` 1px 선, 올리면 `brand` 3px 선 |

직접 작성한 `<button>`은 [승인된 전용 컴포넌트](component-state-audit.md#승인된-직접-button-사용) 안에서만 허용합니다. `npm run lint:tokens`가 검사합니다.

글자 단계 이름(`text-body` 등)은 `lib/utils.ts`의 `cn`에 글자 크기로 등록되어 있습니다. 새 단계를 만들면 거기에도 넣어야 색 클래스가 지워지지 않습니다.
