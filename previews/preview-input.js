// React가 관리하는 입력칸에 실제 입력과 같은 경로로 값을 전달한다.
export function type(field,text) {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),"value").set.call(field,text)
  field.dispatchEvent(new Event("input",{bubbles:true,composed:true}))
}
