/*
 * 공용 표의 치수. 값은 app.css의 --table-* 와 같다(content/overlays.test.ts가 비교한다).
 * 새 표(ui/OrderTable, ui/DataTable)와 플토 원본 표(content/native-tables)가 함께 쓴다.
 */
export const TABLE = { headHeight: 36, rowHeight: 36, groupGap: 4, cellX: 8, cellY: 4, formX: 16, formY: 12 } as const
