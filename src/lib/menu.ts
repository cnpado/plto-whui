/** 선택·도구 줄·우클릭에서 공유한다. 연결이 넘긴 실행 함수만 호출한다. */
export type MenuEntry =
  | { kind: "separator" }
  | { kind: "label"; text: string }
  | { kind: "item"; text: string; tooltip?: string; badge?: string | null; enabled: boolean; run: (event: Event) => void }
  | { kind: "sub"; text: string; enabled?: boolean; children: MenuEntry[] }

export type ToolCommand = {
  label: string
  disabled: boolean
  run: () => void
  tooltip?: string
  badge?: string | null
}

export type SelectionMenu = {
  entries: MenuEntry[]
  labels: Set<string>
  shortcut?: ToolCommand
}

export type ToolMenu = {
  label: string
  icon?: "file" | "settings" | "message" | "task" | "extra" | "gift" | "warehouse" | "sort"
  items: MenuEntry[]
  disabled?: boolean
}

export type ToolbarActions = {
  selection: SelectionMenu
  stage: ToolCommand[]
  menus: ToolMenu[]
  overflow: ToolMenu[]
  remaining: (ToolMenu | (ToolCommand & Pick<ToolMenu, "icon">))[]
  columnSetting?: ToolCommand[]
  sortTools?: ToolCommand[]
  extra?: ToolCommand
}

export type SelectionSummary = {
  count: number
  total: number
  loading: boolean
  detail?: string
  hidden?: string
  filter?: ToolCommand
}

export type ReadToolbar = (count: number) => ToolbarActions & {
  noun: string
  unit: string
  openLabel: string
  aggregate?: { label: string; value: string; unit: string; active: boolean }
}

export type ToolbarSource = {
  empty: ReadToolbar
  watch: (update: (read: ReadToolbar) => void) => (() => void) | undefined
}
export type RowAction = { label: string; disabled: boolean; click: (event: Event) => void }
