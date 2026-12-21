import {createCipheriv,createHash,randomBytes} from "node:crypto"
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from "node:fs"
import {resolve,join} from "node:path"
import {execFileSync} from "node:child_process"

// 사내에서 한 번만 실행한다. 설치 키는 ZIP 및 GitHub 배포물과 분리한다.
const source=readFileSync(process.argv[2])
if (createHash("sha256").update(source).digest("hex")!=="91067999bb25a33bf499d6189db47b2a193fe97029997ac1f3c6c9d27cdad1c8") throw Error("LG 모듈 버전을 확인하세요.")
const parent=resolve("node_modules/.cache/centrex-package")
const dir=join(parent,"installer")
mkdirSync(dir,{recursive:true})
const key=randomBytes(32), iv=randomBytes(12)
const cipher=createCipheriv("aes-256-gcm",key,iv)
const body=Buffer.concat([cipher.update(source),cipher.final()])
writeFileSync(join(parent,"install-key.txt"),key.toString("base64url"),{flag:"wx"})
writeFileSync(join(dir,"module.bin"),Buffer.concat([iv,cipher.getAuthTag(),body]))
for(const file of ["install-centrex.ps1","unpack-centrex.mjs"]) copyFileSync(join("server",file),join(dir,file))
writeFileSync(join(dir,"install.cmd"),'@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0install-centrex.ps1"\r\npause\r\n')
execFileSync("powershell.exe",["-NoProfile","-Command","Compress-Archive -LiteralPath install.cmd,install-centrex.ps1,unpack-centrex.mjs,module.bin -DestinationPath ..\\PLTO-Centrex-Server.zip"],{cwd:dir})
