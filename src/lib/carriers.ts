// 택배사마다 다른 값은 여기에만 적는다. 파일 읽기, 매칭, 접수는 이 설정을 함께 쓴다.
export const carriers = {
  "CJ대한통운": { code: 4, tracking: /^\d{12}$/, orderProduct: "상품명+옵션", headerRow: 1,
    resultName: "CJ 파일접수 상세내역", splitParcels: false },
  "로젠택배": { code: 7, tracking: /^\d{11,12}$/, orderProduct: "온라인상품명", headerRow: 3,
    resultName: "로젠 하루치 출력완료 파일", splitParcels: true },
}
export type Carrier = keyof typeof carriers
export const isCarrier = (name = ""): name is Carrier => Object.hasOwn(carriers, name)
