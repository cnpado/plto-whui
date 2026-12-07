# 디자인 토큰

새 화면(Shadow DOM 안의 React)이 쓰는 색·글자·크기 규칙입니다. 값은 `src/styles/app.css`에 있고, 코드가 기준입니다. Figma 변수는 이 문서를 따라 맞춥니다.

화면 코드(`src/ui`, `src/components`)는 **역할 이름만** 씁니다. `zinc-500`, `blue-600` 같은 팔레트 이름, `text-sm` 같은 Tailwind 기본 글자 크기, `text-[13px]` 같은 임의 크기는 쓰지 않습니다. `npm run lint:tokens`가 검사합니다.

## 색

바탕은 Tailwind zinc(Figma 변수와 같은 hex)입니다.

| 토큰 | 값 | 쓰는 곳 |
|---|---|---|
| `background` / `foreground` | white / zinc-900 | 바탕, 기본 글자 |
| `card`, `popover` | white | 카드, 메뉴·창 |
| `muted` | zinc-100 | 옅은 면, 표 행 hover |
| `row-alt` | zinc-50 | 표의 짝수 묶음 행 |
| `muted-foreground` | zinc-500 | 보조 글자(라벨, 건수 0) |
| `subtle-foreground` | zinc-400 | 아이콘, 자리표시, 비활성 |
| `accent` | zinc-100 | 메뉴 항목 hover |
| `border` | zinc-200 | 카드 테두리, 구분선 |
| `input` | zinc-300 | 입력칸 테두리 |
| `field` | zinc-200 | 면 입력칸 바탕 |
| `overlay` | 검정 30% | 창 뒤 가림막 |
| `primary` | zinc-900 | 화면의 주 동작 버튼, 선택된 탭 |
| `secondary` | zinc-100 | 보조 버튼 면 |
| `brand` | blue-500 | 건수, 선택 표시, 끌어 놓을 자리 |
| `ring` | blue-500 | 포커스 테두리 |
| `destructive` | red-600 | 오류 글자, 삭제 |
| `edited` / `edited-foreground` | amber-100 / amber-950 | 저장하지 않은 수정 칸 |

### 상태 색조

ERP 셀의 색 계열(`bridge/template.ts`의 `Tone`)과 안내 줄이 같이 씁니다. 색조마다 다섯 단계입니다.

| 단계 | 예 (`success`) | 쓰는 곳 |
|---|---|---|
| `<tone>` | emerald-500 | 점, 채운 면 |
| `<tone>-fg` | emerald-700 | 글자 |
| `<tone>-bg` | emerald-50 | 배지·버튼 면 |
| `<tone>-bg-hover` | emerald-100 | 버튼 hover |
| `<tone>-line` | emerald-200 | 배지·버튼 테두리 |

색조: `success`(emerald), `danger`(red), `warning`(amber), `info`(blue), `violet`, `neutral`(zinc).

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

글꼴은 **Pretendard**(가변, 글자 범위별 조각)입니다. 확장의 `fonts.css`가 문서에 등록합니다(Shadow DOM 안의 `@font-face`는 무시됨). ERP 화면 자체의 글꼴은 바꾸지 않습니다.

| 단계 | 크기 / 줄 높이 | 자간 | 쓰는 곳 |
|---|---|---|---|
| `text-caption` | 11 / 16 | 0 | 배지, 보조 설명, 단축키 |
| `text-label` | 12 / 16 | 0 | 레일 글자, 작은 버튼, 표 머리칸 보조 |
| `text-table` | 13 / 18 | 0 | 표 본문, 상세 패널 값 (Shadow DOM 기본) |
| `text-body` | 14 / 20 | -0.01em | 입력칸, 버튼, 메뉴 |
| `text-title` | 16 / 24 | -0.02em | 화면 제목, 창 제목 |

- 굵기: 400 본문, 500(`font-medium`) 컨트롤·라벨, 600(`font-semibold`) 제목·선택된 항목·강조 숫자.
- 숫자 열과 건수에는 `tabular-nums`를 씁니다.
- 13px 이하에서는 자간을 줄이지 않습니다.

## 크기

- 간격: 4px 단위(Tailwind 기본 spacing).
- 모서리: 카드·창 8px(`rounded-lg`), 컨트롤 6px(`rounded-md`), 배지 4px(`rounded`), 알약 모양(`rounded-full`)은 건수·상태 점에만.
- 컨트롤 높이: 32px(`h-8`, 기본), 28px(`h-7`, 표 위 도구 줄·창 안), 24px(`h-6`, 셀 안 버튼).

입력칸·버튼·드롭다운의 모양(테두리/면, 단계별 쓰임)은 컴포넌트 규칙에서 정합니다(논의 중).
