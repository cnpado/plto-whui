import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/*
 * 글자 단계(text-caption …)는 tailwind-merge가 모르는 이름이라 그대로 두면 글자색으로 여겨
 * text-primary-foreground 같은 색 클래스를 지운다. 글자 크기 묶음으로 알려 준다.
 */
/** 글자 역할(app.css의 type-*). 뒤에 온 역할이 앞의 역할·크기·굵기를 대신한다. 따로 준 색과, 역할 뒤에 준 굵기는 남는다. */
const roles = ["title", "section", "label", "body", "table", "help", "item", "control", "control-sm", "control-xs", "status", "badge", "key", "head"]

const twMerge = extendTailwindMerge<"type-role">({
  extend: {
    theme: { spacing: ["related", "group", "section", "panel", "window", "control", "compact", "cell",
      "dialog-short", "dialog-review", "dialog-task", "dialog-table", "dialog-editor"] },
    classGroups: {
      "font-size": [{ text: ["caption", "label", "table", "body", "title"] }],
      "type-role": [{ type: roles }],
    },
    conflictingClassGroups: { "type-role": ["font-size", "font-weight"] },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** 건수 표기: 숫자만 있는 값은 천 단위 쉼표를 넣는다(「8913」→「8,913」). 이미 꾸민 값이나 숫자가 아닌 값은 그대로. */
export function formatCount(v: string | number | null | undefined): string {
  if (v == null) return ""
  const s = String(v).trim()
  return /^\d+$/.test(s) ? Number(s).toLocaleString("ko-KR") : s
}
