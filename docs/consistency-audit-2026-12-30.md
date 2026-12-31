# 화면 통일성 전수조사 (2026-12-30)

상태별 미리보기 27개, 상태 483개를 Aside에서 열어 글자색, 바탕, 글자 크기, 창 치수를 읽었습니다. 상황이 같은 약 60개는 나란히 놓고 눈으로 비교했고, 미리보기에 없는 화면은 `src/ui`와 `src/content` 코드로 확인했습니다. 실제 플토 화면과 플토가 직접 그리는 문구는 보지 않았습니다.

이전과 지금은 `previews/panel-rules.html`의 「안내 메시지」와 「창과 배지」에서 비교합니다. **2026-12-30에 모두 적용했습니다.** 아래 표의 「지금」과 줄 번호는 고치기 전 기준입니다.

## 왜 어긋났나

`design-tokens.md`의 「상태를 알리는 자리」는 **어디에** 둘지만 정하고, **무엇으로 그릴지**는 입력칸 오류와 버튼 위 `Alert`만 정했습니다. 불러오기 실패, 확인 창, 버튼 줄은 공용 컴포넌트가 없어 화면마다 새로 만들었습니다. `lint:tokens`도 색 이름만 검사해 이런 차이를 잡지 못합니다.

## 1. 안내 메시지

`role="alert"`를 직접 단 곳이 24개 파일에 46곳입니다. 지정한 색은 `text-destructive` 14, `text-danger-fg` 13, 색 없음 11, 노란 글자 3, 노란 면 3, 회색 1, 붉은 면 1입니다. 글자 크기도 11px, 12px, 13px, 14px가 섞여 있습니다. `Alert`는 28곳에서 쓰고, 그중 아이콘이 있는 곳은 10곳입니다.

### 먼저 고칠 것: 잘못 읽히는 안내 (2026-12-30 적용)

| 문제 | 자리 | 고칠 방향 |
|---|---|---|
| 조회에 실패했는데 표에 「조건에 맞는 주문이 없습니다」가 함께 보임 | `Dispatch.tsx:109` | 실패하면 표 자리에 `LoadFailed`만 보임 |
| 서버에 연결하는 중이거나 실패했는데 「표시할 메모가 없습니다」가 보임 | `TeamMemos.tsx:609` | 목록을 한 번 받은 뒤에만 빈 문구를 보임 |
| 템플릿을 불러오는 중인데 「적용할 준비가 됐습니다」가 보임 | `CategoryTemplateDialog.tsx:95` | `nextStep`이 `busy`와 `opening`을 먼저 확인. 미리보기에서만 봤고 실제 플토에서도 나오는지는 확인하지 않음 |
| 다른 상품 127개가 함께 바뀌는 확인이 검은 글자 한 줄 | `DetailTemplate.tsx:205` | 버튼 위 `Alert` 노랑 |
| 붉은 면 위의 `text-destructive`가 대비 4.41:1로 기준 4.5:1에 못 미침 | `SaveReview.tsx:26`, `EditBar.tsx:267` | `text-danger-fg`(5.91:1) |

### 같은 상황, 다른 모양

| 상황 | 지금 | 제안 |
|---|---|---|
| 불러오지 못함 | 짙은 빨강 글자: `PriceAdjustDialog:364` `PriceRuns:59` `MasterSaveDialog:110` `AddressSearch:106` `RelatedPopover:103`<br>밝은 빨강 글자: `DetailPanel:249,408`<br>검은 글자: `ImageLibrary:134` `ImageDrawer:130` `DetailTemplate:183,249` `ProductReference:34` `ShopTemplateDialog:93,244`<br>회색 글자: `CategoryPanel:126`<br>노란 글자: `Dispatch:109` `TeamMemos:556`<br>노란 면: `ClaimMenu:60` `TeamMemos:523` | `LoadFailed`(새 컴포넌트): 붉은 아이콘, 검은 글자, 「다시 불러오기」. 이전 목록이 남아 있으면 목록 위 `Alert` 노랑 |
| 저장·처리하지 못함 | 직접 만든 붉은 면: `OrderStatusDialogs:64`<br>글자만: `DetailTemplate:209` `PriceAdjustDialog:393` `PriceRuns:219` `ImageLibrary:248,286,347,373,430` `ImageDrawer:78` `DetailImageDesk:54` `DetailPanel:406,467,510` `PhoneDesk:262` `PhoneSettings:75` `EditBar:282,288`<br>노란 글자: `Dispatch:110` | 창과 패널에서는 버튼 바로 위 `Alert` 빨강. 메모 한 건처럼 입력칸 하나에 딸린 실패는 `FieldError` |
| 누르기 전 주의 | 노란 글자: `OrderStatusDialogs:128,137` `ShipmentReview:175` `Shipments:363` `DispatchFlow:67,75` `TeamMemos:768`<br>직접 만든 노란 면: `Shipments:359` `Dispatch:111` `ProductSheet:147` `PhoneSettings:78` `TeamMemos:522` `Recheck:93` | 결과가 달라지면 `Alert` 노랑. 「일부만 처리하려면…」처럼 방법을 알려 주는 글은 회색 참고 글 |
| 처리 결과 | `ProductSheet:144`가 회색 면에 검은 글자와 붉은 글자를 섞음 | 성공과 실패를 `Alert` 두 개로 나눔(`PriceAdjustDialog`의 결과 창처럼) |
| 불러오는 중 | 회전 아이콘 + 「…」, 회전 아이콘 + 「중입니다.」(`ImageLibrary:133` `ImageDrawer:127` `DetailTemplate:248`), 글자만(`ClaimMenu:64` `DetailPanel:248,407` `PhoneDesk:234` `PhoneSettings:77` `TeamMemos:608` `DataTable:171`) | `Loading`(새 컴포넌트): 회전 아이콘 + 「○○을 불러오는 중…」. 표는 지금처럼 자리표시 |
| 다시 불러오는 버튼 | 이름 「다시 시도」(`AddressSearch:110` `MasterSaveDialog:111` `HeaderFilter:124` `OrderTable:690`), 모양 4가지, 아이콘 3가지(없음, `RefreshCw`, `RotateCcw`) | 조회는 「다시 불러오기」, 28px 보조 버튼 + `RefreshCw`. `RotateCcw`는 되돌리기에만 |

입력칸 오류(`CellEditor:166`, `DispatchEditor:119,139,145`, `PriceAdjustDialog:301`)는 이미 규칙과 같습니다. `MemoComposer:149`는 색만 바꿉니다.

### 색의 뜻

| 색 | 뜻 | 글자만 쓰는 곳 |
|---|---|---|
| 빨강 | 하지 못했거나 막혀 있음 | 입력칸 오류, 표의 값과 건수 |
| 노랑 | 할 수 있지만 결과를 먼저 읽어야 함 | 표의 값과 건수 |
| 초록 | 확인까지 끝남 | 없음 |
| 회색 | 참고, 진행 중 | 모두 |

문장을 색 글자로만 쓰는 곳은 입력칸 오류 하나로 줄입니다. 50% 넘게 바뀐 가격의 확인란은 체크하는 문장이므로 지금 모양을 유지합니다.

## 2. 확인 창

| 문제 | 자리 | 제안 |
|---|---|---|
| 저장하지 않고 나갈 때 다른 화면은 가운데 창과 붉은 버튼, 템플릿 창은 버튼 줄의 글자와 검은 「버리기」 | `DetailTemplate.tsx:205` | `LeaveDialog` |
| 같은 확인 창을 따로 만듦 | `DispatchEditor.tsx:46`, `ImageLibrary.tsx:337` | `ConfirmDialog`. 이미지 비교는 `children`으로 받음 |
| 확인 창만 안쪽 여백이 24px, 규칙과 다른 창은 20px | `ConfirmDialog.tsx:21` | 20px |

## 3. 창의 제목과 버튼 줄

버튼 줄이 여섯 가지입니다.

| 모양 | 자리 |
|---|---|
| 회색 면, 위아래 12px | 주문·상품·마스터상품 저장, 송장 등록, 템플릿 설정, 업데이트 안내 |
| 흰 바탕 + 선, 위아래 12px | 머리말·꼬리말 템플릿, 이미지 보관함 |
| 흰 바탕 + 선, 위아래 16px | 주문재확인 처리 |
| 흰 바탕, 선 없음, 위아래 16px | 가격 일괄 조정(회색 패널이 있어 규칙상 선이 있어야 함) |
| 흰 바탕, 아래만 20px | 보류, 출고지시, 출고 탭 수정(패널이 없어 규칙상 회색 면이어야 함) |
| 흰 바탕 + 진한 선(`border`), 위아래 12px | 카테고리 템플릿 설정 |

제안: `DialogFooter`를 만들어 패널이 있는 창(흰 바탕 + `table-line`)과 없는 창(회색 면) 두 가지만 두고 위아래는 12px로 맞춥니다. 안내를 넣는 자리도 이 컴포넌트가 버튼 위에 만듭니다.

제목 줄은 모양이 거의 같지만 `DialogTitle`을 쓰는 곳이 6곳, 직접 만든 곳이 12곳이었습니다. 모두 `DialogTitle`로 바꾸고, 시스템 관리·업데이트 안내·원래 화면으로 바꾸는 이유 창은 `DialogFrame`에 담았습니다.

## 4. 제목과 배지

| 문제 | 자리 | 제안 |
|---|---|---|
| 창 안 구역 제목이 13px(규칙 14px) | `MasterSaveDialog:89,105`, `ProductReference:26`, `ImageLibrary:294`, `DetailTemplate:319` | `panel-heading` |
| 창 제목 아래에 같은 16px 제목이 또 있음 | `ShipmentReview:173`, `ShipmentViews:90` | `panel-heading` |
| 배지 글자가 11px(메모, 저장 결과, 법인, 세트)와 12px(`Badge` 기본값) | `MemoImportant:46`, `EditBar:177,190`, `CorpChip:20`, `DetailPanel:107` | `Badge`에 색조를 받는 `tone`을 두고 11px로 통일. 표에 가장 많이 나오는 법인 배지가 11px |
| 배지 면이 한 단계 옅음(`-bg`) | `CategoryTemplateDialog:304` | `-fill` |
| 메뉴의 건수가 노란 알약, 회색 알약으로 나뉨 | `SelectionActions:70`, `TableToolbar:166` / `Shell:337` | 그대로 둠. 노란 건수는 처리할 일의 수, 회색 건수는 도움말의 읽지 않은 채팅 수로 뜻이 다르다 |

문구는 「하세요」 62줄과 「해 주세요」 36줄이 섞여 있습니다. `src` 안의 문구를 모두 「하세요」로 바꿨습니다. 메모 서버(`server/memos.mjs`)가 보내는 문구는 서버를 따로 배포해야 해 남겨 두었습니다. 이미 배포한 업데이트 안내도 그대로 둡니다.

## 적용한 순서

| 단계 | 내용 | 화면에서 달라진 것 |
|---|---|---|
| 1 | 잘못 읽히는 안내 5건 | 실패를 빈 목록으로 오해하지 않음 |
| 2 | `LoadFailed`를 나머지 화면에도 쓰고 `Loading`, `FieldError`를 만들고 `Alert`가 아이콘을 스스로 붙임 | 안내 모양이 상황마다 하나 |
| 3 | `DialogFooter`, `DialogTitle`, `ConfirmDialog`로 창 통일 | 제목, 버튼 줄, 확인 창이 같음 |
| 4 | `panel-heading`, `Badge`의 `tone`, 「하세요」 | 글자 크기, 배지, 말투가 같음 |
| 5 | `design-tokens.md`의 「창」과 「상태를 알리는 자리」에 상황별 컴포넌트를 적고 `lint:tokens` 규칙 추가 | 다시 어긋나지 않음 |

`lint:tokens`가 막는 것은 다음입니다.

- 공용 컴포넌트 밖의 `role="alert"`와 `text-destructive`(`Alert`에 `role`을 주는 것은 허용)
- `DialogFrame`과 `ConfirmDialog` 밖의 `<dialog>`
- 「불러오는 중입니다」, 이미지 올리기 밖의 「다시 시도」 버튼, 「해 주세요」

배지와 구역 제목의 크기는 검사하지 않습니다.
