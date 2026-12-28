/*
 * ERP 작업 창을 뒤 가림막과 동시에 닫기.
 *
 * ERP는 모든 창을 애니메이션 없이 연다(commonSVC.openModal의 animation: false). 닫을 때 가림막은 바로 지우지만
 * 창은 다음 프레임과 화면 정리가 끝나야 지워서, 입력칸이 많은 창일수록 가림막 없이 한참 남는다.
 * 닫기가 확정되면 창을 바로 숨긴다. 지우기와 결과 전달, 포커스 되돌리기는 ERP가 그대로 한다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any

const installed = new WeakSet<object>()

export function installModalClose(services: Any, enabled: () => boolean) {
  const stack = services?.get("$uibModalStack")
  if (typeof stack?.getTop !== "function" || installed.has(stack)) return
  installed.add(stack)
  for (const name of ["close", "dismiss"]) {
    const original = stack[name]
    stack[name] = function (this: unknown, ...args: unknown[]) {
      const top = stack.getTop()
      const modal: HTMLElement | undefined = top?.key === args[0] ? top?.value.modalDomEl?.[0] : undefined
      const closed = original.apply(this, args)
      // 닫기를 막은 창(작성 중 확인 등)과 서서히 사라지는 창은 그대로 둔다.
      if (closed && modal && enabled() && !modal.classList.contains("fade")) modal.style.setProperty("display", "none", "important")
      return closed
    }
  }
}
