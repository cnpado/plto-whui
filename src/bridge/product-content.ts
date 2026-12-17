export function appliedContent(row: Record<string, unknown>) {
  if (row.shop_cd === "Z000") return []
  return [
    { label: "상품명", name: row.shop_sale_name_addcontent_name, no: row.shop_sale_name_addcontent_no },
    { label: "상세", name: row.addcontent_name, no: row.addcontent_no },
  ].map(item => ({
    label: item.label,
    name: String(item.name ?? "").trim(),
    no: Number(item.no),
  })).filter(item => item.name && item.name !== "미지정")
}

export function contentParts(detail: Record<string, unknown>) {
  const filled = (v: unknown) => typeof v === "string" &&
    !!v.replace(/<br\s*\/?>|<\/?(?:div|p|span)\b[^>]*>|&nbsp;|\s/gi, "")
  return { header: filled(detail.header_content), footer: filled(detail.footer_content) }
}
