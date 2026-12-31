declare module "virtual:app-css" {
  const css: string
  export default css
}
declare module "virtual:property-css" {
  const css: string
  export default css
}
declare module "*.svg" {
  /** data: URL (esbuild dataurl 로더) */
  const url: string
  export default url
}
declare module "virtual:theme" {
  const values: Readonly<Record<string, string>>
  export default values
}
