import {createDecipheriv} from "node:crypto"
import {readFileSync,writeFileSync} from "node:fs"

try {
  const key=Buffer.from(readFileSync(0,"utf8").trim(),"base64url")
  const file=readFileSync(new URL("./module.bin",import.meta.url))
  const decipher=createDecipheriv("aes-256-gcm",key,file.subarray(0,12))
  decipher.setAuthTag(file.subarray(12,28))
  const ocx=Buffer.concat([decipher.update(file.subarray(28)),decipher.final()])
  writeFileSync(process.argv[2],ocx,{flag:"wx"})
} catch {
  process.exitCode=1
}
