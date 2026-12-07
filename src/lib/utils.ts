import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/*
 * 글자 단계(text-caption …)는 tailwind-merge가 모르는 이름이라 그대로 두면 글자색으로 여겨
 * text-primary-foreground 같은 색 클래스를 지운다. 글자 크기 묶음으로 알려 준다.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "label", "table", "body", "title"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
