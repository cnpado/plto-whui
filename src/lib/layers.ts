/*
 * 플토 문서에 직접 놓는 것의 겹침 순서. ERP 자체 창(1050)보다 아래에 둔다.
 * editor는 상품 창 위에 띄우는 편집 창이다. 플토 편집기(CKEditor)의 목록과 창(10000)보다는 아래여야 한다.
 * 새 화면 안의 순서는 app.css의 --z-* 를 쓴다. docs/design-tokens.md 「겹침 순서」
 */
export const LAYER = { preview: 1010, detailSearch: 1020, shell: 1030, editor: 9000 } as const
