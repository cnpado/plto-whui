/*
 * 플토 문서에 직접 놓는 것의 겹침 순서. ERP 자체 창(1050)보다 아래에 둔다.
 * 새 화면 안의 순서는 app.css의 --z-* 를 쓴다. docs/design-tokens.md 「겹침 순서」
 */
export const LAYER = { preview: 1010, detailSearch: 1020, shell: 1030 } as const
