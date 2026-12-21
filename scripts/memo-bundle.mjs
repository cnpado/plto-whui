import {execFileSync} from "node:child_process"
import {join} from "node:path"
import {readFileSync} from "node:fs"

// 자동 업데이트가 한 파일만 검증하므로 회선 실행 파일도 서명 범위에 넣는다.
// LG 제공 OCX는 배포하지 않는다.
export function memoBundle(root,work) {
  const source=readFileSync(join(root,"server","memos.mjs"),"utf8")
  const marker='const centrexBinary = ""'
  if(!source.includes(marker)) throw Error("센트릭스 모듈 위치를 확인하세요.")
  const exe=join(work,"CentrexLine.exe")
  execFileSync(join(process.env.SystemRoot,"Microsoft.NET","Framework","v4.0.30319","csc.exe"),
    ["/nologo","/platform:x86","/target:exe","/codepage:65001","/reference:System.Security.dll",
      "/win32manifest:"+join(root,"server","centrex-check.manifest"),"/out:"+exe,join(root,"server","centrex-line.cs")])
  return source.replace(marker,"const centrexBinary = "+JSON.stringify(readFileSync(exe).toString("base64")))
}
