import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs"
import { join } from "node:path"

// to를 from과 같게 만든다. 폴더 자체는 지우지 않아 크롬이 불러온 경로가 유지되고, from에 없는 파일은 지운다.
export function syncDir(from, to) {
  mkdirSync(to, { recursive: true })
  cpSync(from, to, { recursive: true, force: true })
  for (const f of readdirSync(to, { recursive: true }).map(String))
    if (!existsSync(join(from, f))) rmSync(join(to, f), { recursive: true, force: true })
}
