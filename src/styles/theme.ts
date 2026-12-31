import theme from "virtual:theme"

/** 숫자가 필요한 곳에서만 단위를 벗긴다. 표의 실제 열 폭이나 스크롤 값은 반올림하지 않는다. */
export function pixels(name: string) {
  const value = theme[name]
  if (!/^\d+px$/.test(value)) throw Error("픽셀 토큰을 확인하세요. " + name)
  return Number(value.slice(0, -2))
}

export const nativeColors = {
  panel: theme.panel, background: theme.background, fg: theme.foreground, muted: theme["muted-foreground"],
  subtle: theme["subtle-foreground"], text: theme["neutral-fg"], border: theme.border, tableLine: theme["table-line"],
  input: theme.input, field: theme.field, fieldHover: theme["field-hover"], accent: theme.accent,
  rowStripe: theme["row-stripe"], rowSelected: theme["row-selected"], ring: theme.ring, ringSoft: theme["ring-soft"],
  primaryHover: theme["primary-hover"], overlay: theme.overlay, elev2: theme["elev-2"], elev3: theme["elev-3"],
  success: theme.success, danger: theme.danger, dangerFg: theme["danger-fg"], dangerBg: theme["danger-bg"],
  warning: theme.warning, info: theme.info, infoFg: theme["info-fg"], infoBg: theme["info-bg"], infoLine: theme["info-line"],
} as const

export const FONT = theme["font-sans"]
export const radius = { surface: theme["radius-lg"], control: theme["radius-md"], tag: theme["radius-tag"] }
const type = (name: string) => theme["text-" + name] + "/" + theme["text-" + name + "--line-height"] + " " + FONT
export const fonts = { title: type("title"), body: type("body"), table: type("table"), label: type("label"), caption: type("caption") }
export const dialog = {
  short: theme["spacing-dialog-short"], review: theme["spacing-dialog-review"], task: theme["spacing-dialog-task"],
  table: theme["spacing-dialog-table"], editor: theme["spacing-dialog-editor"],
} as const
