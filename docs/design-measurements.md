# 디자인 사용처 측정

시작점 `39f8bcc1e195492d4924ff2ed96117412b93d375`과 현재 소스를 같은 방법으로 센다. `node scripts/design-metrics.mjs --write`로 갱신한다. 실행 빈도와 다른 **정적 사용처**다. src의 시험·미리보기 전용 화면과 주석을 제외한다. 한 위치에서 여러 행을 그려도 한 번으로 센다. 화면 수는 [업무 대장](design-inventory.md)에서 따로 확인한다.

## 전후 비교

| 값 | 시작 | 현재 |
| --- | --- | --- |
| 색 이름 | 94 | 88 |
| 값을 직접 중복 선언한 색 묶음 | 14 | 0 |
| 원본 스타일의 직접 지정색 | 35 | 0 |
| 직접 폭을 적은 창 | 22 | 0 |
| 공용 부품 TSX 파일 | 29 | 31 |
| JSX 부품을 내보내는 파일 | 29 | 30 |
| 공용 JSX 내보내기 | 80 | 74 |
| 정적 JSX 호출이 없는 내보내기 | 7 | 0 |
| 버튼의 높이·정사각 재지정 | 10 | 3 |
| 화면의 플토 표식이 있는 파일 | 25 | 17 |
| 화면의 플토 표식 | 465 | 157 |
| 같은 className이 세 번 이상인 조합 | 54 | 42 |

## 양방향 대조

먼저 직원 동작으로 묶은 뒤 반대로 TSX의 반복 className·상태 부품과 필드, 경로와 분기 표식을 검색했다. 플토 표식은 src/ui의 원본 행·원본 DOM·업무 종류 플래그와 대표적인 필드 이름의 출현 수다. 순수한 설명용 이름이나 단순한 값 전달도 포함할 수 있으므로 중복 부품 수로 해석하지 않는다. 화면은 ui·content의 TSX, 공용 부품은 components/ui의 TSX로 분리했다. 간격과 크기는 이름이 적힌 유틸리티를 세며 조건부 값도 포함한다. 개별 창 폭은 DialogFrame·LayerFrame·dialog의 고정 px 클래스다. 고정색과 치수는 app.css를 뺀 content·styles의 CSS와 상수를 센다. 원본 치수는 속성명과 px 값이 같고 띄어쓰기만 다르면 합산했다. 동작·상태 태그는 같은 이름을 합산하며, 아래 JSX 표는 가져온 모듈로 구분한다.

### 글자 크기·굵기

`font-medium` 81→64 · `font-normal` 26→23 · `font-semibold` 86→67 · `panel-heading` 35→0 · `text-body` 24→20 · `text-caption` 43→35 · `text-label` 220→63 · `text-table` 96→72 · `text-title` 7→0 · `type-body` 0→1 · `type-help` 0→136 · `type-label` 0→16 · `type-section` 0→42 · `type-title` 0→7

### 간격

`gap-0` 1→1 · `gap-1` 93→94 · `gap-2` 186→173 · `gap-3` 47→44 · `gap-4` 19→14 · `gap-5` 1→0 · `gap-6` 9→6 · `gap-group` 0→3 · `gap-related` 0→13 · `gap-section` 0→2 · `gap-x-2` 13→13 · `gap-x-3` 6→6 · `gap-x-4` 4→4 · `gap-y-1` 13→13 · `gap-y-2` 2→2 · `gap-y-4` 1→1 · `m-0` 1→1 · `mb-1` 6→7 · `mb-2` 21→20 · `mb-3` 3→3 · `mb-4` 1→1 · `mb-5` 1→1 · `ml-1` 4→4 · `ml-10` 2→2 · `ml-2` 3→2 · `ml-3` 1→1 · `ml-5` 1→1 · `ml-6` 3→3 · `mr-0` 1→1 · `mr-1` 5→5 · `mr-2` 7→5 · `mt-1` 23→22 · `mt-2` 28→27 · `mt-3` 4→4 · `mt-4` 4→4 · `mt-5` 1→1 · `mt-[2px]` 1→1 · `mx-1` 2→3 · `mx-2` 4→4 · `mx-4` 1→1 · `my-1` 2→2 · `my-2` 1→1 · `my-3` 2→2 · `p-0` 11→11 · `p-1` 9→8 · `p-10` 1→1 · `p-2` 14→14 · `p-3` 26→17 · `p-4` 13→9 · `p-5` 4→0 · `p-8` 1→1 · `p-panel` 0→2 · `p-window` 0→2 · `pb-0` 4→2 · `pb-1` 11→9 · `pb-2` 25→25 · `pb-3` 18→17 · `pb-4` 16→15 · `pb-5` 8→1 · `pb-6` 1→0 · `pb-window` 0→4 · `pl-1` 2→2 · `pl-2` 10→9 · `pl-3` 0→1 · `pl-4` 10→8 · `pl-5` 1→0 · `pl-6` 3→3 · `pl-8` 3→3 · `pl-9` 1→1 · `pl-panel` 0→1 · `pl-window` 0→1 · `pr-1` 6→7 · `pr-16` 1→1 · `pr-2` 7→6 · `pr-3` 8→8 · `pr-4` 4→4 · `pt-0` 1→2 · `pt-1` 13→9 · `pt-2` 8→6 · `pt-3` 9→9 · `pt-4` 3→3 · `px-0` 16→13 · `px-1` 18→19 · `px-2` 62→57 · `px-3` 36→37 · `px-4` 44→40 · `px-5` 29→11 · `px-6` 1→0 · `px-window` 0→12 · `py-0` 8→8 · `py-1` 37→34 · `py-10` 2→2 · `py-12` 8→8 · `py-16` 2→2 · `py-2` 31→31 · `py-3` 28→27 · `py-4` 5→5 · `py-6` 5→5 · `py-8` 3→3 · `space-y-1` 22→21 · `space-y-2` 22→19 · `space-y-3` 8→7 · `space-y-4` 9→6 · `space-y-group` 0→2 · `space-y-related` 0→5

### 모서리

`rounded` 22→20 · `rounded-full` 27→25 · `rounded-lg` 52→35 · `rounded-md` 44→39 · `rounded-sm` 10→10 · `rounded-xl` 1→1

### 높이와 정사각

`h-0` 1→1 · `h-1` 2→2 · `h-10` 4→3 · `h-11` 7→6 · `h-12` 2→3 · `h-20` 1→1 · `h-28` 2→2 · `h-3` 2→2 · `h-32` 1→1 · `h-4` 3→3 · `h-40` 5→5 · `h-44` 1→1 · `h-5` 8→6 · `h-6` 8→8 · `h-7` 17→10 · `h-8` 20→19 · `h-80` 1→1 · `h-9` 10→13 · `h-96` 1→1 · `h-[520px]` 1→0 · `h-[640px]` 1→2 · `h-[760px]` 1→0 · `h-[800px]` 0→1 · `size-1` 1→1 · `size-10` 9→9 · `size-12` 2→2 · `size-2` 10→9 · `size-3` 10→10 · `size-4` 70→64 · `size-5` 17→13 · `size-6` 4→3 · `size-7` 1→1 · `size-9` 1→1

### 개별 창 폭

`1200` 1→0 · `1280` 1→0 · `1440` 1→0 · `340` 1→0 · `480` 5→0 · `600` 8→0 · `840` 4→0 · `984` 1→0

### 공용 부품 안의 글자 조합

`font-medium` 9→6 · `font-normal` 2→2 · `font-semibold` 7→7 · `text-body` 14→6 · `text-caption` 1→1 · `text-label` 7→4 · `text-table` 15→16 · `type-body` 0→1 · `type-help` 0→1 · `type-label` 0→1 · `type-table` 0→1

### 공용 부품 안의 간격

`gap-1` 4→5 · `gap-2` 19→10 · `gap-3` 2→2 · `gap-6` 1→1 · `gap-group` 0→1 · `gap-related` 0→3 · `gap-x-2` 2→2 · `gap-y-1` 2→2 · `mr-2` 1→1 · `mt-1` 3→3 · `mt-4` 2→1 · `mt-[2px]` 1→1 · `my-1` 2→1 · `p-0` 3→3 · `p-1` 6→2 · `p-2` 2→2 · `p-3` 2→2 · `p-4` 1→1 · `p-panel` 0→2 · `pb-2` 1→1 · `pl-2` 2→1 · `pl-3` 2→2 · `pl-8` 6→1 · `pr-2` 4→2 · `pr-8` 2→2 · `pr-9` 1→1 · `pt-1` 1→1 · `px-0` 0→2 · `px-1` 1→1 · `px-2` 15→11 · `px-3` 12→10 · `px-6` 1→1 · `px-window` 0→1 · `py-1` 1→2 · `py-2` 3→3 · `py-3` 1→1

### 공용 부품 안의 높이와 정사각

`h-1` 1→1 · `h-2` 2→2 · `h-5` 1→2 · `h-6` 3→2 · `h-7` 6→1 · `h-8` 15→3 · `h-9` 1→1 · `h-[520px]` 0→1 · `h-cell` 0→1 · `h-compact` 0→4 · `h-control` 0→4 · `size-2` 3→2 · `size-3` 4→4 · `size-4` 30→21 · `size-5` 1→1 · `size-6` 2→1 · `size-7` 1→0 · `size-8` 4→3 · `size-cell` 0→1 · `size-compact` 0→1 · `size-control` 0→1

### 공용 부품 안의 모서리

`rounded` 2→3 · `rounded-[4px]` 1→1 · `rounded-full` 7→7 · `rounded-lg` 10→8 · `rounded-md` 14→9 · `rounded-sm` 1→1

### 창과 패널·표의 틀

`CellContent` 6→6 · `CellEditor` 2→2 · `DataTable` 3→3 · `DetailLayout` 0→3 · `DialogBody` 0→6 · `DialogContent` 0→5 · `DialogFrame` 20→3 · `GroupTable` 2→2 · `InlineEditor` 2→1 · `LayerFrame` 1→1 · `Memos` 3→3 · `MenuItems` 0→5 · `OrderTable` 4→4 · `ReviewDialog` 0→3 · `SheetEditBar` 2→2 · `SupportPanel` 0→27 · `TaskColumns` 0→3

### 원본 CSS 치수

`border-radius: 12px` 5→5 · `border-radius: 12px 12px` 1→1 · `border-radius: 4px` 5→5 · `border-radius: 8px` 12→12 · `font-size: 12px` 2→2 · `font-size: 13px` 3→3 · `font-size: 14px` 2→2 · `gap: 12px 32px` 1→1 · `gap: 16px` 4→4 · `gap: 24px` 2→2 · `gap: 4px` 1→1 · `gap: 4px 16px` 1→1 · `gap: 4px 8px` 2→2 · `gap: 8px` 25→25 · `height: 16px` 3→3 · `height: 1px` 1→1 · `height: 200px` 1→1 · `height: 20px` 3→3 · `height: 24px` 3→3 · `height: 28px` 2→2 · `height: 30px` 2→2 · `height: 32px` 14→14 · `height: 36px` 2→2 · `height: 44px` 1→1 · `height: 48px` 1→1 · `height: 4px` 1→1 · `line-height: 16px` 2→2 · `line-height: 20px` 7→7 · `line-height: 24px` 1→1 · `line-height: 30px` 1→1 · `line-height: 32px` 2→2 · `margin: 12px` 4→4 · `margin: 16px` 2→2 · `margin: 20px` 2→2 · `margin: 24px` 2→2 · `margin: 4px` 4→4 · `margin: 8px` 10→10 · `padding: 12px` 1→1 · `padding: 12px 12px 12px 20px` 1→1 · `padding: 12px 16px` 3→3 · `padding: 12px 16px 12px 32px` 1→1 · `padding: 12px 20px` 1→1 · `padding: 16px` 7→7 · `padding: 16px 24px 24px` 1→1 · `padding: 16px 40px 16px 16px` 1→1 · `padding: 20px` 3→3 · `padding: 24px` 2→2 · `padding: 2px 8px` 1→1 · `padding: 3px` 2→2 · `padding: 3px 8px` 1→1 · `padding: 4px` 4→4 · `padding: 4px 12px` 3→3 · `padding: 4px 8px` 4→4 · `padding: 8px` 5→5 · `padding: 8px 12px` 9→9 · `padding: 8px 12px 8px` 1→1 · `padding: 8px 12px 8px 20px` 1→1 · `padding: 8px 16px` 2→2 · `padding: 8px 4px` 1→1 · `width: 1200px` 2→2 · `width: 144px` 1→1 · `width: 16px` 2→2 · `width: 176px` 1→1 · `width: 1px` 1→1 · `width: 20px` 3→3 · `width: 240px` 1→1 · `width: 24px` 2→2 · `width: 32px` 1→1 · `width: 360px` 2→2 · `width: 448px` 1→1 · `width: 480px` 2→0 · `width: 4px` 1→1

### 원본 CSS 고정색

`#10b981` 1→0 · `#18181b` 1→0 · `#27272a` 1→0 · `#3f3f46` 1→0 · `#4f4f58` 1→0 · `#52525b` 1→0 · `#61616a` 1→0 · `#a1a1aa` 1→0 · `#b91c1c` 1→0 · `#d4d4d8` 2→0 · `#dcdce0` 1→0 · `#e4e4e7` 2→0 · `#ef4444` 1→0 · `#efeff1` 1→0 · `#f4f4f5` 3→0 · `#f59e0b` 1→0 · `#f7f7f8` 1→0 · `#fafafa` 1→0 · `#fef2f2` 1→0 · `#fff` 1→0 · `rgb(0 0 0 / 0.3)` 1→0 · `rgb(24 24 27 / 0.05)` 3→0 · `rgb(24 24 27 / 0.06)` 1→0 · `rgb(24 24 27 / 0.08)` 2→0 · `rgb(24 24 27 / 0.16)` 1→0 · `rgb(24 24 27 / 0.2)` 1→0 · `rgb(24 24 27 / 0.22)` 1→0 · `rgb(24 24 27 / 0.9)` 1→0

### 화면의 동작·상태 태그

`ActivityTabs` 2→2 · `Alert` 67→68 · `Button` 343→335 · `ChangeRow` 2→1 · `ConfirmDialog` 7→7 · `DialogFooter` 16→16 · `DialogTitle` 21→1 · `EmptyMessage` 41→44 · `FieldError` 10→10 · `FilterChip` 7→7 · `ListButton` 39→39 · `LoadFailed` 24→24 · `Loading` 28→28 · `Notice` 12→8 · `PanelHeader` 2→3 · `PanelTabs` 4→4 · `ReloadWarning` 8→8 · `SearchInput` 20→20 · `SearchPopover` 3→3 · `SimpleSelect` 11→10 · `TablePager` 3→3 · `ToggleGroup` 11→11 · `WorkDialog` 0→16

### 화면에서 읽는 플토 구조·분기 표식

`Cell.tsx` 37→0 · `CellEditor.tsx` 14→0 · `DetailPanel.tsx` 115→4 · `Dispatch.tsx` 4→4 · `DispatchEditor.tsx` 10→10 · `EditRow.tsx` 6→0 · `EmptyState.tsx` 4→4 · `HeaderFilter.tsx` 1→1 · `MasterSaveDialog.tsx` 1→1 · `MemoOrderSummary.tsx` 10→10 · `OrderTable.tsx` 117→61 · `PhoneDesk.tsx` 12→12 · `ProductSheet.tsx` 5→1 · `RelatedPopover.tsx` 29→0 · `RowActions.tsx` 18→0 · `ServiceSheet.tsx` 4→0 · `TableToolbar.tsx` 5→0 · `TeamMemos.tsx` 8→8 · `Workspace.tsx` 8→1 · `action-model.ts` 17→0 · `dispatch-mode.ts` 1→1 · `shell/ClaimCenter.tsx` 1→1 · `shell/PageHeader.tsx` 21→21 · `shell/WorkTabs.tsx` 1→1 · `shell/menu-layout.ts` 16→16

### 자주 반복한 배치

각 시점에서 3회 이상 반복된 정적 className 중 상위 12개를 합쳤다. 한쪽에서 순위 밖으로 밀려도 실제 출현 횟수를 표시한다. 공백을 포함해 22자 이상인 첫 문자열을 비교한다.

`divide-y divide-table-line` 7→7 · `flex flex-wrap items-center gap-2` 6→5 · `flex items-center gap-1` 11→11 · `flex items-center gap-2` 23→21 · `flex min-w-0 items-center gap-2` 6→6 · `min-w-0 flex-1 break-words` 5→5 · `min-w-0 flex-1 truncate` 16→16 · `motion-safe:animate-spin` 11→10 · `size-4 text-muted-foreground` 9→7 · `text-label text-muted-foreground` 55→0 · `text-label text-muted-foreground tabular-nums` 9→0 · `text-muted-foreground tabular-nums` 9→9 · `text-subtle-foreground` 7→7 · `truncate text-label text-muted-foreground` 7→0 · `type-help tabular-nums` 0→9

## 색 이름별 참조

유틸리티·var·원본 매핑의 직접 참조를 센다. CSS 안에서만 참조하는 이름은 0으로 보일 수 있다.

`accent` 27→21 · `accent-foreground` 7→0 · `background` 106→72 · `border` 38→38 · `card` 2→8 · `corp-1-fg` 1→1 · `corp-1-fill` 1→1 · `corp-2-fg` 1→1 · `corp-2-fill` 1→1 · `corp-3-fg` 1→1 · `corp-3-fill` 1→1 · `corp-4-fg` 1→1 · `corp-4-fill` 1→1 · `corp-5-fg` 1→1 · `corp-5-fill` 1→1 · `danger` 12→12 · `danger-bg` 18→18 · `danger-bg-hover` 5→5 · `danger-fg` 51→52 · `danger-fill` 6→6 · `danger-line` 2→2 · `destructive` 9→6 · `destructive-foreground` 1→0 · `destructive-hover` 1→1 · `destructive-soft` 1→1 · `edited` 7→7 · `edited-foreground` 2→2 · `field` 41→42 · `field-hover` 46→43 · `foreground` 87→86 · `info` 3→3 · `info-bg` 4→4 · `info-fg` 13→13 · `info-fill` 4→4 · `info-line` 1→1 · `input` 6→6 · `memo-open` 1→1 · `memo-open-fg` 3→3 · `memo-open-fill` 2→2 · `muted` 58→55 · `muted-foreground` 429→258 · `neutral` 6→6 · `neutral-fg` 5→5 · `neutral-fill` 2→2 · `overlay` 7→5 · `panel` 6→6 · `popover` 10→0 · `popover-foreground` 8→0 · `primary` 18→18 · `primary-foreground` 17→18 · `primary-hover` 8→8 · `ring` 47→47 · `ring-soft` 9→9 · `row-current` 1→1 · `row-group-hover` 2→2 · `row-hover` 10→10 · `row-selected` 13→13 · `row-selected-hover` 6→6 · `row-selected-strong` 1→1 · `row-stripe` 4→4 · `secondary` 1→0 · `secondary-foreground` 1→0 · `sidebar` 6→7 · `sidebar-active` 2→5 · `sidebar-active-foreground` 13→13 · `sidebar-border` 1→3 · `sidebar-foreground` 4→5 · `sidebar-foreground-hover` 4→4 · `sidebar-muted-foreground` 3→3 · `sidebar-panel` 3→3 · `sidebar-panel-active` 4→4 · `sidebar-panel-hover` 4→4 · `subtle-foreground` 36→36 · `success` 3→3 · `success-bg` 3→3 · `success-bg-hover` 1→1 · `success-fg` 9→9 · `success-fill` 3→3 · `success-line` 2→2 · `table-head` 1→1 · `table-head-foreground` 1→1 · `table-line` 36→35 · `violet` 1→1 · `violet-bg` 1→1 · `violet-bg-hover` 1→1 · `violet-fg` 3→3 · `violet-fill` 1→1 · `violet-line` 1→1 · `warning` 3→3 · `warning-bg` 4→4 · `warning-bg-hover` 2→2 · `warning-fg` 35→34 · `warning-fill` 4→3 · `warning-line` 3→3

### 시작 시 같은 값

background · card · popover · primary-foreground · destructive-foreground · sidebar-active-foreground

panel · row-hover

foreground · popover-foreground · accent-foreground · primary · secondary-foreground · sidebar · sidebar-panel-active

muted · row-group-hover · accent · field · secondary · info-bg · sidebar-foreground-hover

row-current · border · field-hover · neutral-fill

subtle-foreground · sidebar-foreground

input · info-fill · info-line · neutral

destructive-hover · danger-fg

success-bg-hover · success-fill

danger-bg-hover · danger-fill

warning-bg-hover · warning-fill · edited

info · sidebar-border

info-fg · sidebar-panel

violet-bg-hover · violet-fill

### 현재 같은 값

없음

## 공용 부품별 JSX 사용처

src/components/ui에서 내보낸 부품을 실제로 그린 위치다. esbuild로 타입과 주석을 걷어 내고 가져온 이름과 별칭을 맞춘다. 같은 파일 안에서 합성한 부품도 센다. 런타임에 값으로 넘긴 부품과 외부 라이브러리의 내부 호출은 포함하지 않는다. 함수로 부품을 조립하는 menu-parts는 파일 수에만 포함한다.

| 모듈 | 부품 | 시작 호출 | 현재 호출 | 현재 사용 파일 |
| --- | --- | --- | --- | --- |
| alert | Alert | 68 | 69 | 31 |
| alert | AlertDescription | 64 | 65 | 30 |
| alert | AlertTitle | 29 | 29 | 14 |
| badge | Badge | 10 | 10 | 9 |
| branch-line | BranchLine | 5 | 5 | 3 |
| button | Button | 352 | 344 | 81 |
| calendar | Calendar | 2 | 2 | 2 |
| callout | Callout | 1 | 1 | 1 |
| cell-button | CellIconButton | 3 | 3 | 3 |
| cell-button | CellLink | 4 | 4 | 3 |
| checkbox | Checkbox | 30 | 30 | 16 |
| context-menu | ContextMenu | 2 | 2 | 2 |
| context-menu | ContextMenuCheckboxItem | 0 | — | — |
| context-menu | ContextMenuContent | 2 | 2 | 2 |
| context-menu | ContextMenuGroup | 0 | — | — |
| context-menu | ContextMenuItem | 13 | 10 | 3 |
| context-menu | ContextMenuLabel | 5 | 3 | 2 |
| context-menu | ContextMenuPortal | 1 | — | — |
| context-menu | ContextMenuRadioGroup | 0 | — | — |
| context-menu | ContextMenuRadioItem | 0 | — | — |
| context-menu | ContextMenuSeparator | 7 | 4 | 2 |
| context-menu | ContextMenuShortcut | 3 | 3 | 1 |
| context-menu | ContextMenuSub | 5 | 2 | 1 |
| context-menu | ContextMenuSubContent | 5 | 2 | 1 |
| context-menu | ContextMenuSubTrigger | 5 | 2 | 1 |
| context-menu | ContextMenuTrigger | 2 | 2 | 2 |
| panel | DetailLayout | — | 3 | 3 |
| dropdown-menu | DropdownMenu | 7 | 6 | 5 |
| dropdown-menu | DropdownMenuCheckboxItem | 0 | — | — |
| dropdown-menu | DropdownMenuContent | 7 | 6 | 5 |
| dropdown-menu | DropdownMenuItem | 6 | 3 | 3 |
| dropdown-menu | DropdownMenuLabel | 3 | 1 | 1 |
| dropdown-menu | DropdownMenuSeparator | 6 | 2 | 1 |
| dropdown-menu | DropdownMenuSub | 4 | 1 | 1 |
| dropdown-menu | DropdownMenuSubContent | 4 | 1 | 1 |
| dropdown-menu | DropdownMenuSubTrigger | 4 | 1 | 1 |
| dropdown-menu | DropdownMenuTrigger | 7 | 6 | 5 |
| empty-message | EmptyMessage | 41 | 44 | 24 |
| cell-button | ExpandButton | 2 | 2 | 2 |
| field-error | FieldError | 10 | 10 | 7 |
| field-trigger | FieldTrigger | 4 | 4 | 4 |
| filter-chip | FilterChip | 6 | 6 | 4 |
| floating-bar | FloatingBar | 1 | 1 | 1 |
| input | Input | 24 | 24 | 16 |
| list-button | ListButton | 39 | 39 | 21 |
| load-failed | LoadFailed | 24 | 24 | 17 |
| loading | Loading | 28 | 28 | 19 |
| cell-button | MemoButton | 2 | — | — |
| notice | Notice | 12 | 8 | 7 |
| notice | NoticeProvider | 1 | 1 | 1 |
| popover | Popover | 14 | 14 | 11 |
| popover | PopoverContent | 16 | 16 | 13 |
| popover | PopoverFooter | 3 | 3 | 3 |
| popover | PopoverTrigger | 14 | 14 | 11 |
| radio-item | RadioGroup | 7 | 7 | 6 |
| radio-item | RadioItem | 10 | 10 | 6 |
| load-failed | ReloadWarning | 8 | 8 | 5 |
| resizable | ResizableHandle | 4 | 3 | 3 |
| resizable | ResizablePanel | 8 | 6 | 3 |
| resizable | ResizablePanelGroup | 4 | 3 | 3 |
| input | SearchInput | 21 | 21 | 18 |
| search-popover | SearchPopover | 3 | 3 | 2 |
| select | Select | 5 | 5 | 5 |
| select | SelectContent | 5 | 5 | 5 |
| select | SelectItem | 5 | 5 | 5 |
| select | SelectTrigger | 5 | 5 | 5 |
| select | SelectValue | 5 | 5 | 5 |
| select | SimpleSelect | 11 | 10 | 5 |
| panel | SupportPanel | — | 27 | 18 |
| switch | Switch | 2 | 2 | 2 |
| table | Table | 2 | 2 | 2 |
| table | TableBody | 2 | 2 | 2 |
| table | TableCaption | 0 | — | — |
| table | TableCell | 9 | 9 | 3 |
| table | TableFooter | 0 | — | — |
| table | TableHead | 6 | 6 | 3 |
| table | TableHeader | 3 | 3 | 3 |
| table | TableRow | 7 | 7 | 3 |
| panel | TaskColumns | — | 3 | 3 |
| input | Textarea | 6 | 6 | 5 |
| toggle-group | ToggleGroup | 11 | 11 | 10 |
| toggle-group | ToggleGroupItem | 15 | 15 | 10 |
| tooltip | Tooltip | 2 | 2 | 1 |
