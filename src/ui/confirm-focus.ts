/** 확인 단계에 들어갈 때만 연결한다. 이후 다시 그려져도 사용자가 옮긴 포커스를 유지한다. */
export const confirmFocus = {
  "data-confirm-focus": "",
  ref(button: HTMLButtonElement | null) {
    if (!button || button.disabled) return
    // 아직 열리지 않았거나 최소화한 창은 다음 showModal() 때 브라우저가 포커스를 준다.
    const dialog = button.closest("dialog")
    if (dialog) button.autofocus = true
    if (!dialog || dialog.open) button.focus()
    return () => { if (dialog) button.autofocus = false }
  },
  onKeyDown(event: Pick<KeyboardEvent, "key" | "repeat" | "preventDefault">) {
    // 창을 연 Enter를 계속 누르고 있어도 다음 단계까지 실행하지 않는다.
    if (event.key === "Enter" && event.repeat) event.preventDefault()
  },
}
