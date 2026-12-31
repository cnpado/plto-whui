import { fonts, nativeColors as C, radius as R } from "@/styles/theme"

// 플토 입력칸과 문서 본문에 따로 뜨는 검색칸이 같은 면과 초점 선을 쓴다.
export const FIELD = `background-color: ${C.field} !important; border: 1px solid transparent !important; border-radius: ${R.control} !important;
  box-shadow: none !important; color: ${C.fg} !important; font: ${fonts.body} !important; letter-spacing: -0.01em !important;`
export const FIELD_FOCUS = `outline: 2px solid ${C.ring} !important; outline-offset: -2px !important; box-shadow: 0 0 0 3px ${C.ringSoft} !important;`
