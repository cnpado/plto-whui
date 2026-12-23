export const changes = [
  {
    "id": "select-all-shortcut",
    "title": "Ctrl+A로 표의 줄 전체 선택",
    "body": "주문이나 상품 표에서 줄을 클릭한 뒤 Ctrl+A를 누르면 표 머리의 체크박스를 누른 것처럼 모두 선택됩니다. 보통은 지금 보이는 페이지가, 통합 출고 관리에서는 모든 페이지의 검색 결과가 선택됩니다. 칸을 고치는 중에는 평소처럼 입력한 글자만 선택됩니다."
  },
  {
    "id": "group-row-hover",
    "title": "묶음과 지금 보는 줄을 배경으로 구분",
    "body": "주문이나 상품에 마우스를 올리면 함께 묶인 줄이 모두 옅은 배경으로 표시되어 어디까지 한 묶음인지 바로 알 수 있습니다. 칸을 누르면 그 줄이 더 짙게 표시되어 지금 보고 있는 주문이나 상품을 놓치지 않습니다. 체크한 체크박스는 파란색으로 바뀌어 고른 줄과 색이 이어집니다. 줄 사이의 구분선은 없애고, 묶음 사이를 조금 띄운 뒤 한 묶음씩 번갈아 아주 옅은 배경을 넣었습니다."
  },
  {
    "id": "order-status-colors",
    "title": "주문상태 점의 색을 모든 화면에서 통일",
    "body": "같은 주문상태는 어느 화면에서든 같은 색으로 보입니다. 보류·지연·클레임 요청·재확인처럼 손이 가야 하는 상태는 노랑, 배송완료·구매결정·판매완료는 초록, 나머지는 회색입니다. 배송중과 취소완료도 회색으로 바뀌어 처리할 주문을 더 쉽게 찾을 수 있습니다."
  },
  {
    "id": "detail-search-layout",
    "title": "상세검색 창을 두 열로 정리",
    "body": "상세검색을 누르면 조건이 흰 창에 두 열로 나옵니다. 입력칸이 더 또렷하게 구분되고, 검색과 초기화 버튼은 스크롤해도 창 아래에 남아 있습니다."
  },
  {
    "id": "rounded-branch-lines",
    "title": "묶음 주문과 상품을 둥근 선으로 연결",
    "body": "함께 배송되는 주문과 같은 마스터상품의 쇼핑몰 상품을 잇는 선이 더 도톰해지고 꺾이는 곳이 둥글어졌습니다. 펼침 버튼과 주문분할 버튼은 지금처럼 사용하면 됩니다."
  },
  {
    "id": "quick-actions",
    "title": "상단 바로가기와 퀵수집 단축키 F10",
    "body": "업무 탭 줄 오른쪽에 퀵등록·퀵수집·판매자센터를 바로가기로 모았습니다. 퀵수집은 F10으로도 실행할 수 있으며, 작업 창이 떠 있을 때는 단축키가 동작하지 않습니다. 패널을 여닫는 메모 버튼은 맨 오른쪽 끝으로 옮겼습니다."
  },
  {
    "id": "status-row",
    "title": "주문·상품 상태를 한 줄에서 바로 선택",
    "body": "드롭다운에 있던 주문·판매·상품·문의 상태를 표 위에 펼쳐 두었습니다. 상태를 누르면 바로 걸러지며, 판매 상태는 여러 개를 함께 고르고 ‘전체’를 눌러 한 번에 해제할 수 있습니다. 상품·작업·문의 유형은 표 맨 위의 밑줄 탭에서 바꿀 수 있습니다."
  },
  {
    "id": "detail-dialog-safe-close",
    "title": "상세 창 바깥을 눌러 닫기",
    "body": "주문·상품 상세 창은 창 바깥을 눌러 닫을 수 있습니다. 수정한 내용이나 작성 중인 메모가 있으면 닫기 전에 먼저 묻습니다. 창의 최대 폭은 1280px로 줄이고, 메모와 로그는 창 높이에 맞춰 더 길게 보입니다."
  },
  {
    "id": "product-form-layout",
    "title": "상품 상세 입력 화면 정리",
    "body": "상품 상세의 탭이 스크롤해도 위에 고정되고, 옵션 표는 옆으로 밀어도 체크 칸과 옵션명 또는 SKU코드가 왼쪽에 남습니다. 필수 항목은 이름 뒤 빨간 점으로 표시하며, 도움말과 드롭다운의 모양을 통일했습니다."
  },
  {
    "id": "dialog-shared-tables",
    "title": "작업 창의 표를 같은 모양으로 통일",
    "body": "이전 주문내역, 문의내역, 템플릿과 발송 내역 등 작업 창 안의 표를 주문 표와 같은 모양으로 바꿨습니다. 정렬, 선택, 페이지 이동은 기존과 같습니다."
  },
  {
    "id": "phone-consultation-tab",
    "title": "전화상담 메모와 주문 접수 안내",
    "body": "전화 상담에서 작성한 메모와 답글은 전화상담 탭에 모입니다. 주문 메모로 접수되면 탭에 남은 안내를 눌러 연결된 메모를 열 수 있습니다."
  },
  {
    "id": "phone-consultation-history",
    "title": "통화 중 이전 상담 확인",
    "body": "같은 번호의 최근 메모를 관련 주문 위에서 확인하고 이어서 답글을 남길 수 있습니다. 주문 연결·완료 이력을 펼치면 이전에 처리한 내용도 보입니다."
  },
  {
    "id": "order-bundle-latest",
    "title": "최신순에서 합포장 주문 모아 보기",
    "body": "주문을 최신순으로 볼 때 합포장 상품들이 가장 최근에 수집된 주문 위치에 모여 표시됩니다."
  },
  {
    "id": "detail-dialog-memo-log",
    "title": "상세 창에서 메모와 로그 확인",
    "body": "주문·상품 상세 창의 탭과 버튼을 정리하고 공통 작업 창의 최대 폭을 1440px로 넓혔습니다. 상세 창에서 메모와 변경 기록도 확인할 수 있습니다."
  },
  {
    "id": "centrex-consultation",
    "title": "전화 상담과 주문 메모 연결",
    "body": "담당 전화가 연결되면 ‘제가 통화 중’을 눌러 최근 90일의 관련 주문을 확인하세요. 주문이 한 건이면 상세가 펼쳐지며, ‘이 주문에 메모’를 선택해야 해당 주문에 저장됩니다. 주문번호로 직접 찾거나 일반 메모를 남길 수도 있습니다."
  },
  {
    "id": "centrex-recent-calls",
    "title": "최근 통화 다시 열기",
    "body": "메모 패널의 전화 아이콘에서 최근 2시간 동안 담당 회선에 걸려 온 전화를 회선별 최대 20건까지 확인하고 상담을 다시 열 수 있습니다."
  },
  {
    "id": "order-product-log-panel",
    "title": "주문·상품 수정 기록 조회",
    "body": "주문 우측 패널에서 로그를 누르면 선택한 주문의 수정 내용과 작성자, 시각을 최신순으로 볼 수 있습니다. 온라인 상품과 SKU 상품은 표의 메모 버튼으로 우측 패널을 열고 로그를 선택하세요."
  },
  {
    "id": "online-product-search-defaults",
    "title": "쇼핑몰 상품 검색 범위 확대",
    "body": "쇼핑몰 상품 관리에 처음 들어가거나 검색 조건을 초기화하면 기간과 검색 항목이 모두 전체로 설정됩니다."
  },
  {
    "id": "shared-dialog-layout",
    "title": "작업 창 크기와 닫기 버튼 개선",
    "body": "공통 작업 창의 최대 너비를 960px로 조정하고 화면 양쪽에 여백을 뒀습니다. 겹친 테두리와 그림자를 없애고 닫기 버튼의 모양을 통일했습니다."
  },
  {
    "id": "cj-address-middle-dot",
    "title": "CJ 송장 자동 연결 오류 수정",
    "body": "CJ 파일접수 상세내역에서 주소의 가운데점(·)이 공백으로 바뀌어도 이름과 전화번호, 주소가 일치하는 주문이 하나면 송장을 자동으로 연결합니다."
  },
  {
    "id": "dispatch-search-templates",
    "title": "통합 출고 관리 β",
    "body": "통합 출고 관리에서 템플릿 그룹을 만들고 법인, 상품명, 옵션 등 검색 조건을 저장하세요. 중복 주문을 확인하고 주문을 선택하면 현재 상태에 맞는 보류·해제, 송장 등록, 운송장 전송 작업을 실행할 수 있습니다."
  },
  {
    "id": "logen-split-parcels",
    "title": "로젠택배 분할 포장 송장 등록",
    "body": "로젠 결과 파일에서 박스별 상품을 비교하고 대표 송장을 선택하세요. 대표 송장 반영을 확인한 뒤 나머지 송장번호를 주문 메모에 남깁니다."
  },
  {
    "id": "shipment-upload-screen",
    "title": "출고대기 주문의 송장 등록 오류 수정",
    "body": "출고관리에서 송장을 등록하면 출고 전 작업으로 접수됩니다. 배송관리에서 시작한 작업은 기존처럼 배송 정보에 반영됩니다."
  },
  {
    "id": "overlay-scrollbars",
    "title": "스크롤할 때도 화면 정렬 유지",
    "body": "표와 메모, 메뉴에 스크롤바가 생겨도 내용이 밀리지 않습니다. 얇은 막대에 마우스를 올리면 드래그하기 쉽게 넓어집니다."
  },
  {
    "id": "update-dialog",
    "title": "업데이트 안내",
    "body": "업데이트 후 플레이오토가 새로고침되면 이전에 확인한 버전 이후의 변경 사항을 한 번에 볼 수 있습니다."
  },
  {
    "id": "hold-memo-auto-pin",
    "title": "보류 사유 메모 자동 고정",
    "body": "주문·출고 보류 사유를 중요 메모로 고정합니다. 출고 완료나 배송이 확인되면 해당 메모가 자동으로 완료됩니다."
  },
  {
    "id": "memo-mention-ring",
    "title": "멘션 표시 정리",
    "body": "메모 버튼의 @에 마우스를 올리면 확인 요청 건수가 보입니다. 목록에서 나를 호출한 메모는 주황색 고리로 표시됩니다."
  },
  {
    "id": "release-signal-dashboard",
    "title": "업데이트 알림과 배포 현황",
    "body": "새 버전이 배포되면 직원 PC에서 다운로드를 시작하고 준비가 끝나면 업데이트를 알립니다. 관리자는 시스템 관리 → 배포 현황에서 서버와 각 브라우저의 실행 버전, 적용 대기 여부, 마지막 연결 시각을 확인할 수 있습니다."
  },
  {
    "id": "centrex-incoming-alerts",
    "title": "담당 전화 수신 알림",
    "body": "담당 회선에 전화가 오면 화면 오른쪽 아래에 알림이 표시됩니다. 연결 후 ‘제가 통화 중’을 누르면 메모 창이 열립니다. 관리자는 전화 연동에서 최근 신호를 펼쳐 회선별 기록을 확인할 수 있습니다."
  },
  {
    "id": "centrex-phone-lines",
    "title": "센트릭스 전화기 두 대 연결",
    "body": "관리자는 시스템 관리 → 전화 연동에서 전화기별로 로그인 정보를 등록하고 담당 직원을 여러 명 지정할 수 있습니다. 서버 PC에는 최초 한 번 전화 모듈을 설치해 주세요."
  },
  {
    "id": "centrex-line-recovery",
    "title": "전화 연결 상태 확인과 자동 복구",
    "body": "전화 연동에서 회선별 연결 상태와 최근 신호를 확인할 수 있습니다. 통신이 끊기면 자동으로 재연결합니다. 로그인 오류가 표시되면 해당 전화기의 설정에서 로그인 정보를 교체해 주세요."
  }
] as const

export function unreadChanges(seen: string | undefined) {
  const index = changes.findIndex(change => change.id === seen)
  return index < 0 ? changes : changes.slice(0, index)
}

export type ChangeState = { seen?: string; pending?: string }

export function afterInstall(previous: ChangeState, version: string, firstInstall: boolean): ChangeState {
  if (firstInstall || !unreadChanges(previous.seen).length) return { seen: changes[0]?.id }
  return { ...previous, pending: version }
}

// 동시에 새로고침된 탭들이 같은 안내를 가져가지 않도록 읽기와 저장을 직렬화한다.
export function createClaim(read: () => Promise<ChangeState>, save: (state: ChangeState) => Promise<void>) {
  let queue = Promise.resolve()
  return (version: string) => {
    const result = queue.then(async () => {
      const state = await read()
      if (state.pending !== version) return null
      await save({ seen: changes[0]?.id })
      return { version, seen: state.seen }
    })
    queue = result.then(() => {}, () => {})
    return result
  }
}
