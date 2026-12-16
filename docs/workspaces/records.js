import {shops, goods, people, money, time} from "./catalog.js"
const jobs=["상품 정보 수정","신규 주문 수집","운송장 전송","판매가 변경","재고 동기화","문의 수집","상품 등록","주문 상태 동기화"]
const questions=[
  ["MK295 키스킨도 포함되나요?","블랙 색상으로 구매하려고 합니다. 키스킨은 기본 구성품인가요?","키스킨은 별도 구매 상품입니다. 본품과 함께 주문하시면 합배송이 가능합니다."],
  ["오늘 출고가 가능할까요?","방금 결제를 마쳤습니다. 오늘 출고 여부를 확인하고 싶습니다.","주문 내역을 확인한 후 출고 예정일을 안내드리겠습니다."],
  ["키감이 부드럽고 조용해요","사무실에서 쓰기 좋습니다. 배송도 빨랐어요.","소중한 후기 감사합니다. 편하게 사용하세요."],
  ["기본 토너 구성 문의","처음 구매할 때 토너가 함께 오나요?","초기 사용용 토너가 포함되어 있습니다."],
  ["합배송으로 변경 가능한가요?","키스킨을 따로 주문했는데 기존 주문과 같이 받고 싶어요.","출고 전이라면 두 주문번호를 확인해 합배송을 도와드리겠습니다."],
  ["포장이 조금 아쉬웠어요","박스가 눌렸지만 제품은 잘 동작합니다.","포장에 더 신경 쓰겠습니다. 의견 감사합니다."],
]
questions.push(
  ["M750 두 기기에 연결되나요?","회사 PC와 노트북에서 번갈아 쓰려고 해요.","연결 방식과 기기 전환 방법을 안내드리겠습니다."],
  ["배송지 변경 요청","이전 주소로 주문했습니다. 출고 전 변경 부탁드립니다.","주문 상태를 확인하고 변경 가능 여부를 안내드리겠습니다."],
  ["설치가 간편합니다","케이블을 연결하니 바로 인식됐어요.","사용 후기를 남겨 주셔서 감사합니다."],
  ["프린터 양면 인쇄 문의","자동 양면 인쇄가 가능한 모델인가요?","주문하신 모델명을 확인해 기능을 안내드리겠습니다."],
  ["구성품이 하나 빠졌어요","같이 주문한 키스킨이 보이지 않습니다.","포장 내역을 확인하고 안내드리겠습니다."],
  ["마우스 그립감이 좋네요","작은 손에도 잘 맞아요.","제품이 잘 맞으신다니 다행입니다."],
  ["블랙 색상 재입고 일정","다음 주 안에 입고될까요?","입고 일정이 확정되면 안내드리겠습니다."],
  ["주문 취소 확인 부탁드립니다","취소 신청 후 발송 안내가 왔습니다.","출고 진행 상황을 확인하겠습니다."],
  ["조용한 사무실에 추천합니다","키 소리가 작아서 만족합니다.","소중한 후기 감사합니다."],
  ["추가 케이블 구매 가능 여부","기본 케이블 외에 여분이 필요합니다.","호환 규격을 확인해 안내드리겠습니다."],
  ["교환 수거 일정 확인","기사님 방문 날짜를 알고 싶어요.","택배사 수거 요청 내역을 확인하겠습니다."],
  ["빠른 배송 감사합니다","주말 전에 받아서 잘 사용했습니다.","이용해 주셔서 감사합니다."],
)
const config={
  "쇼핑몰 계정관리":shops,
  "택배관리":["CJ대한통운","한진택배","롯데택배","우체국택배"],
  "환경설정":["주문 수집 주기","상품명 길이 초과","작업 완료 알림","합포장 기준","재고 연동","문의 수신 알림"],
  "내 정보 관리":["표시 이름","이메일 수신","담당 부서","작업 알림"],
  "회사 정보 관리":["회사명","기본 출고지","대표 연락처","반품 주소"],
  "사용자 관리":people,
  "결제 수단 관리":["법인카드 •• 2087","법인카드 •• 6012"],
}
const names=["기본 배송","표준 상품 정보","국내 반품","조건부 무료배송","주변기기 공통","교환 안내"]
const policies=["선결제 3,000원","전자제품 공통","회수비 3,000원","5만원 이상 무료","PC 액세서리","왕복 6,000원"]
const cfgValues={
  "환경설정":["15분","등록 보류","사용","수령자·주소","사용","사용 안 함"],
  "내 정보 관리":["김하늘","사용","온라인팀","사용"],
  "회사 정보 관리":["예시상사","본사창고","02-000-0000","물류센터"],
  "사용자 관리":["관리자","주문 관리","상품 관리","조회 전용","정산 담당","온라인팀"],
  "결제 수단 관리":["월 자동 결제","예비 수단"],
}
export function dataset(p,tab){
  const k=p.kind,n=p.name
  const columns={
    work:"작업번호|작업명|쇼핑몰(계정)|상태|처리 건수|시작 시간|작업자",
    order:"주문 상태|쇼핑몰|쇼핑몰 주문번호|주문자|수령자|상품명|옵션|수량",
    claim:"종류|진행 상태|쇼핑몰 주문번호|상품명|사유|접수",
    inquiry:"상태|쇼핑몰|문의 제목|문의자|등록 시간|유형",
    match:"상태|쇼핑몰|"+(n.startsWith("카테고리")?"원본 분류":"상품명")+"|옵션",
    template:"템플릿명|유형|적용 상품|설정 내용|수정자|수정일",
    product:"쇼핑몰(계정)|상품명|상태|판매가|원가|공급가|시중가|관리코드",
    set:"세트명 / 구성 상품|SKU 코드|구성 수량|가용 재고|가능 세트 수",
    sku:"SKU 코드|상품명|분류|상태|옵션|바코드|가용 재고",
    stock:"창고|SKU 코드|상품명|실재고|할당|가용 재고|안전 재고|상태",
    movement:"유형|처리 일시|상품명|창고|변동 전|변동량|변동 후|담당자",
    rule:"상태|규칙명|쇼핑몰|적용 조건|"+(n.startsWith("사은")?"증정 상품":"연결 SKU")+"|우선순위",
    place:n==="배송처 관리"?"구분|배송처명|지역|택배사|담당자|기본 여부":"상태|매입처|주요 상품|담당자|납기|정산 주기",
    schedule:"상태|예약 작업|대상|주기|다음 실행|직전 결과",
    log:"처리 일시|담당자|대상|항목|이전 값|변경 값",
    sales:(tab==="상품명"||tab==="상품"?"상품명":"쇼핑몰")+"|주문 수|판매 수량|매출|매출 비중",
    keyword:(tab==="상품명"?"상품명":"검색어")+"|노출|클릭|주문 수|클릭률|전환율",
    balance:(n==="정산 현황"?(tab==="정산완료일별"?"정산완료일":"계정"):n==="상세내역"?"거래번호":"쇼핑몰 주문번호")+"|상태|판매 금액|수수료|공제액|정산 예정액|입금액|차액",
    import:"상태|쇼핑몰|쇼핑몰 상품코드|상품명|연결 후보|판매가",
    usage:"일시|유형|항목|변동량|잔여 건수",
    billing:"결제일|상태|항목|이용 기간|결제 수단|금액",
    plan:"구분|이용 항목|이용 기간|금액",
    config:"항목|구분|현재 값",
  }[k].split("|")
  if(k==="work"&&tab!=="쇼핑몰 작업")columns[2]=tab==="엑셀 작업"?"파일명":"대상"
  const count=({template:24,product:32,set:18,work:18,inquiry:18,config:config[n]?.length,plan:3,billing:8,sales:tab==="상품"?8:6,balance:n==="정산 현황"?6:16})[k]||16
  const rows=Array.from({length:count},(_,i)=>{
    const shop=shops[i%6],person=people[(i+2)%6],item=goods[i%8],status=p.tabs[i%p.tabs.length],code="SKU-"+(2101+i),order="261216-"+(3408-i),at=time(i),opt=["블랙","화이트","차콜"][i%3],price=39900+i*1000
    const base={id:i,shop,person,item,order,at,category:status}
    function make(values,props){return {...base,values,...props}}
    switch(k){
      case "work":{
        const task=(tab==="엑셀 작업"?["상품 엑셀 일괄 수정","주문 엑셀 다운로드","SKU 엑셀 등록"]:tab==="솔루션 작업"?["SKU 자동 매칭","주문 일괄 변경","재고 할당"]:jobs)
        const title=task[i%task.length],state=["일부 실패","진행중","완료","완료","대기","완료","완료","실패"][i%8]
        const total=[128,84,32,56,12,206,18,4][i%8],failed=state==="일부 실패"?3:state==="실패"?total:0
        const done=state==="진행중"?46:state==="대기"?0:total
        return make([String((tab==="엑셀 작업"?62160:tab==="솔루션 작업"?73510:84920)-i),title,tab==="엑셀 작업"?"목록_"+(i+1)+".xlsx":tab==="솔루션 작업"?"온라인팀":shop,state,done+" / "+total,at,person],{title,state,total,failed,done,category:tab})
      }
      case "inquiry":{
        const q=questions[i],state=i%4<2?"미답변":i%4===2?"답변완료":"보류"
        return make([state,shop,q[0],person,at,status],{q,state,item:[goods[0],goods[1],goods[2],goods[3],goods[4],goods[5],goods[1],goods[3],goods[6],goods[3],goods[4],goods[5],goods[0],goods[1],goods[2],goods[3],goods[4],goods[5]][i]})
      }
      case "order":{
        const child=i===1,st=child?p.tabs[0]:status
        return make([st,child?shops[0]:shop,child?"261216-3408":order,child?people[2]:person,people[child?0:i%6],child?goods[4]:item,child?"투명":opt,1+i%2],{category:st,group:i<2?"합포장 3408":null})
      }
      case "claim":return make([status,["요청","처리중","완료"][i%3],order,item,["주문 변경","단순 변심","색상 변경","주소 확인"][i%4],at])
      case "match":return make([status,shop,n.startsWith("카테고리")?"디지털 > "+["키보드","마우스","프린터"][i%3]:item,n.startsWith("카테고리")?"기본":opt])
      case "template":return make([names[i%6],status,(12+i*7)+"개",policies[i%6],person,"12."+String(16-i%8).padStart(2,"0")],{group:shops[Math.floor(i/6)]+" · 온라인 "+(1+Math.floor(i/6))+"팀"})
      case "product":{
        const j=i%4,f=Math.floor(i/4),group=goods[f],type=p.tabs[[1,1,2,3,4][f%5]],basePrice=39900+f*5000
        return make([j?shops[j-1]:"마스터",group+(j===2?" 무료배송":""),j?["판매중","수정대기","품절"][(j+f-1)%3]:"",money(basePrice+[0,0,2000,1000][j]),money(basePrice-9000),money(basePrice-4500),money(basePrice+6000),"D-"+(8100+i)],{category:type,group,head:!j})
      }
      case "set":{
        const j=i%3,f=Math.floor(i/3),group="사무용 세트 "+(f+1),stock=8+f*2
        return make([j?goods[(f+j)%8]:group,j?code:"SET-"+(501+f),j?j+"개":"구성품 2종",j===1?stock+9:j?stock:"—",j===1?stock+9:stock/2],{group,head:!j})
      }
      case "sku":return make([code,item,status,i%3?"판매중":"판매중지",opt,"88000000"+(12540+i),23+i*5])
      case "stock":{const available=i%4===0?3:18+i*3;return make([status,code,item,available+12,12,available,10,available<10?"부족":"정상"])}
      case "movement":{const d=[12,-4,1][i%3];return make([status,"12.16 "+at,item,i%2?"물류센터":"본사창고",32+i,d>0?"+"+d:d,32+i+d,person])}
      case "rule":return make([status,item+" 규칙",shop,n.startsWith("사은")?"5만원 이상":"상품명 + "+opt,n.startsWith("사은")?"키스킨 1개":code,i+1])
      case "place":return make(n==="배송처 관리"?[status,"온라인 "+(i+1)+"센터",["경기","서울","인천"][i%3],["한진택배","CJ대한통운"][i%2],person,i<2?"기본":"—"]:[status,"협력사 "+(101+i),item,person,i%3+2+"일","월말"])
      case "schedule":return make([status,jobs[i%8],shop,(i%3+1)*15+"분",i%2?"—":"16:"+String(i+10),i%5?"완료":"실패"])
      case "log":if(n==="사용자 접속 내역"&&i%2)return make(["12.16 "+at,person,"온라인팀 "+(i+1),"접속 결과","인증 요청","접속 실패"]);return make(["12.16 "+at,person,n.includes("엑셀")?"주문목록_"+i+".xlsx":n.includes("접속")?"온라인팀 "+(i+1):n.includes("설정")?"온라인팀":n.includes("스케줄러")?jobs[i%8]:n.includes("주문")?order:item,p.change.key,p.change.from,p.change.to])
      case "sales":return make([tab==="상품"?item:shop,84-i*9,106-i*10,924000-i*108000,0])
      case "keyword":return make([tab==="상품명"?item:item.split(" ")[0]+" "+opt,4000+i*80,200+i*3,18+i,((200+i*3)/(4000+i*80)*100).toFixed(1)+"%",((18+i)/(200+i*3)*100).toFixed(1)+"%"])
      case "balance":{const total=price*10,fee=price,deduct=3000,due=total-fee-deduct;return make([n==="정산 현황"?(tab==="정산완료일별"?"12."+String(16-i):shop):n==="상세내역"?"TX-"+(8206-i):order,i%2?"입금완료":"정산예정",total,fee,deduct,due,i%2?due:0,i%2?0:due])}
      case "import":return make([status,shop,"P"+(7800+i),item,i%3===2?"—":code,money(price)])
    case "usage":return make(["12.16 "+at,i%2?"충전":"사용",tab,i%2?"+100":"-20",1500-Math.floor(i/2)*80+(i%2?20:0)])
      case "billing":return make(["2026."+String(12-i).padStart(2,"0")+".01",status,"서비스 이용료",(12-i)+"월","법인카드 •• 2087",i%2?0:99000])
      case "plan":return make([["기본","추가","할인"][i],["온라인 판매 관리","계정 추가","장기 이용 할인"][i],"2027.01.01 ~ 01.31",[99000,10000,-5000][i]])
      case "config":return make([config[n][i],status,cfgValues[n]?.[i]||"온라인 "+(i+1)+"팀"])
    }
  })
  return {columns,rows}
}
