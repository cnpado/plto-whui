// 이 파일은 한 미리보기 안에서만 사는 플토 연결부다. 실제 API와 계정은 사용하지 않는다.
export { ErpGrid } from "./table-grid"
export const isDefaultOrderSort = () => false
export const noop = () => {}
const subscribe = () => noop
const empty = () => []
export const workTabKey = scope => scope ? "example:"+scope : "demo"
export const injector = () => ({ get: name => name==="userInfo" ? { user:{m_no:7,sol_no:1} } : undefined })
export const currentState = () => ({name:"main.order_list",title:"주문 관리"})
export const memoIdentity = () => null
export const activeView = () => null
export const openDrawer = noop
export const orderNavigation = () => null
export const dialogOpen = () => false
export const readHelp = () => null
export const watchDetailOpen = noop
export const referenceBlocked = () => "예시 상품입니다."
export const openReference = noop
export const openDestination = noop
export const checkAccount = noop
export const noticePending = () => false
export const canDiscard = () => false
export const requested = () => false
export const readSellers = empty
export const sellerKey = (shop,id) => [shop,id].join("|")
export const openSeller = noop
const actions = /^#action-(menu|context)$/.test(location.hash)
const tool = (label, disabled=false, badge=null) => ({label,disabled,badge,el:{click:noop},items:null})
export const readToolButtons = () => actions ? [tool("출고지시",false,"3"),tool("출고완료",true)] : []
export const toolbarRow = () => null
export const watchToolbar = subscribe
export const readToolbar = () => ({left:actions?[tool("주문복사"),tool("SMS 발송"),tool("주문확인")]:[],right:[],bundle:null})
export const PRODUCT_STATES = new Set(["main.online_product_list","main.prod_product_list"])
export class ErpSearch { static attach(){return null} }
export const DATE_PRESETS=[["TODAY","오늘"],["PREDAY","어제"],["WEEK","1주"],["1MONTH","1개월"],["3MONTH","3개월"],["1YEARS","1년"],["ALL","전체"]].map(([key,label])=>({key,label}))
const assignment = {drag:null,saving:false}
const editing = {}
export const assignButton = () => null
export const subscribeAssign = subscribe, subscribeEdit = subscribe
export const assignState = () => assignment, editState = () => editing
export const assignToCategory = noop, endCategoryDrag = noop, startCategoryDrag = noop, mastersFor = empty
export const addCategory = noop, removeCategory = noop, renameCategory = noop, sortCategories = noop
export class SessionExpired extends Error {}
export const canPrice = () => false
export const priceIO = {}
export const request = async () => { throw Error("예시에서는 실제 요청을 보내지 않습니다.") }
export const priceRequest = request, runAction = request, readJob = request
export const dispatchOrders = async () => []
