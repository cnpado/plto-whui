import { useSyncExternalStore } from "react"
import { createRoot } from "react-dom/client"
import { findAddresses } from "@/bridge/address-search"
import { installCategoryDialog, type CategoryDialogSource } from "@/bridge/category-dialog"
import { injector } from "@/bridge/erp-shell"
import { masterChanges, masterResult, masterShops } from "@/bridge/master-save"
import { installModalClose } from "@/bridge/modal-close"
import { installProductAdd } from "@/bridge/product-add"
import { installProductForm } from "@/bridge/product-form"
import { installProductTools } from "@/bridge/product-tools"
import { holdOrders, installTakeover, instructOrders, type Takeover } from "@/bridge/modal-takeover"
import { installTemplateSave } from "@/bridge/template-save"
import { chooseAction, canAsk } from "@/lib/ask"
import { nickOf } from "@/lib/corp"
import { diag } from "@/lib/diag"
import { PortalContainerContext } from "@/lib/portal"
import { AddressSearch } from "@/ui/AddressSearch"
import { CategoryTemplateDialog } from "@/ui/CategoryTemplateDialog"
import { DialogFrame } from "@/ui/DialogFrame"
import { MasterSaveDialog } from "@/ui/MasterSaveDialog"
import { ShopTemplateDialog } from "@/ui/ShopTemplateDialog"
import { HoldDialog, InstructDialog } from "@/ui/OrderStatusDialogs"

import { modalChanges } from "./detail-dialog"

type ShadowParts = (host: HTMLElement) => { container: HTMLElement; portal: HTMLElement }
type Entry = {
  id: number
  takeover: Takeover
  /** 아래에 열려 있는 ERP 창 */
  modal?: { el: Element; scope: { data?: { shop_sale_name?: unknown } } }
}

let entries: Entry[] = []
let seq = 0
const listeners = new Set<() => void>()
function set(next: Entry[]) {
  entries = next
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => { listeners.delete(l) }
}

function View({ id, takeover, modal }: Entry) {
  const { request, services } = takeover
  const leave = () => set(entries.filter((e) => e.id !== id))
  // 창을 먼저 내린 뒤 ERP에 결과를 알린다. ERP가 이어서 띄우는 안내가 가려지지 않는다.
  const finish = (value: unknown) => { leave(); takeover.finish(value) }
  const cancel = () => { leave(); takeover.cancel() }
  switch (request.kind) {
    case "address":
      return <DialogFrame label="주소 검색" onClose={cancel} className="w-[600px]">
        <AddressSearch source={{ search: (keyword, page) => findAddresses(services, keyword, page), pick: finish, close: cancel }} />
      </DialogFrame>
    case "hold":
      return <HoldDialog status={request.status} total={request.orders.length} close={cancel}
        run={async (reason) => { await holdOrders(services, request, reason); finish("success") }} />
    case "instruct":
      return <InstructDialog request={request} close={cancel}
        run={async (choice) => { await instructOrders(services, request, choice); finish("success") }} />
    case "template":
      // 저장을 보냈으면 결과를 몰라도 플토가 목록을 다시 조회하게 한다.
      return <ShopTemplateDialog source={request.source} saved={() => finish("success")} close={() => request.source.attempted() ? finish("success") : cancel()} />
    case "master": {
      const { changes, unsure } = modalChanges(modal?.el)
      return <MasterSaveDialog name={String(modal?.scope.data?.shop_sale_name ?? "")} changes={masterChanges(changes, unsure, request.depot)}
        depot={request.depot} close={cancel} load={async () => masterShops(await request.load(), nickOf)}
        finish={(choice) => finish(choice ? masterResult(choice.shops, choice.items, request.depot) : true)} />
    }
  }
}

function Views() {
  return useSyncExternalStore(subscribe, () => entries).map((e) => <View key={e.id} {...e} />)
}

/** 플토 창 안에 그리는 화면. 창이 사라지면 함께 지운다. */
function mountCategory(host: HTMLElement, source: CategoryDialogSource, shadowParts: ShadowParts) {
  const { container, portal } = shadowParts(host)
  const root = createRoot(container, {
    onUncaughtError: (e) => {
      diag(`카테고리 템플릿 창 오류 ${String(e)}`)
      source.close()
    },
  })
  root.render(<PortalContainerContext.Provider value={portal}><CategoryTemplateDialog source={source} /></PortalContainerContext.Provider>)
  return () => root.unmount()
}

let mounted = false
/** 새 화면이 켜져 있는 동안 맡기로 한 ERP 작업 창을 새 화면으로 띄운다. 여러 번 불러도 한 번만 잇는다. */
export function setupTakeoverDialogs(enabled: () => boolean, shadowParts: ShadowParts) {
  installModalClose(injector(), enabled)
  installCategoryDialog(injector(), enabled, (host, source) => mountCategory(host, source, shadowParts))
  installProductForm(injector(), enabled, (e) => diag(`상품 양식 정리 오류 ${String(e)}`))
  installProductAdd(injector(), enabled, (e) => diag(`상품 등록 양식 정리 오류 ${String(e)}`))
  installProductTools(injector(), enabled, (e) => diag(`상품 작업 창 정리 오류 ${String(e)}`))
  installTemplateSave(injector(), enabled, { ready: canAsk, choose: chooseAction })
  installTakeover(injector(), enabled, (takeover) => {
    if (!mounted) {
      mounted = true
      const host = document.createElement("div")
      document.body.append(host)
      const { container, portal } = shadowParts(host)
      createRoot(container, {
        // 그리지 못하면 기다리는 ERP 화면을 취소로 풀어 준다.
        onUncaughtError: (e) => {
          diag(`작업 창 오류 ${String(e)}`)
          const waiting = entries
          entries = []
          mounted = false
          setTimeout(() => {
            host.remove()
            waiting.forEach((w) => w.takeover.cancel())
          })
        },
      }).render(<PortalContainerContext.Provider value={portal}><Views /></PortalContainerContext.Provider>)
    }
    const top = injector()?.get("$uibModalStack").getTop()?.value
    set([...entries, { id: ++seq, takeover, modal: top?.modalDomEl?.[0] && { el: top.modalDomEl[0], scope: top.modalScope ?? {} } }])
  })
}
