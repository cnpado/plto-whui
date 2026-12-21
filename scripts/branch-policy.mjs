import {execFileSync} from "node:child_process"
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs"
import {join,resolve} from "node:path"
import {fileURLToPath} from "node:url"

const git=(...args)=>execFileSync("git",args,{encoding:"utf8"}).trim()
const lines=s=>s.split(/\r?\n/).filter(Boolean)
const work=/^codex\/[a-z0-9]+(?:-[a-z0-9]+)*$/
export function validate(head,base) {
  if (!work.test(head) || (base!=="main" && !work.test(base)) || head===base)
    throw Error("PR 브랜치는 codex/<영문-작업명>, 대상은 main 또는 선행 작업 브랜치여야 합니다.")
}

export function eligible(name,sha,remote,merged,protectedNames) {
  return /^(codex|feat)\//.test(name) && !protectedNames.has(name) &&
    remote.get("origin/"+name)===sha && merged.has(name)
}

const hooks={
  "pre-commit":'#!/bin/sh\nif [ "$(git symbolic-ref --short -q HEAD)" = main ]; then\n  echo "main 직접 커밋 금지" >&2\n  exit 1\nfi\n',
  "pre-push":'#!/bin/sh\nwhile read -r local_ref local_sha remote_ref remote_sha; do\n  if [ "$remote_ref" = refs/heads/main ]; then\n    echo "main 직접 푸시 금지" >&2\n    exit 1\n  fi\ndone\n'
}
function install() {
  const dir=resolve(git("rev-parse","--git-common-dir"),"hooks")
  if (resolve(git("rev-parse","--git-path","hooks"))!==dir) throw Error("기존 hooksPath를 확인하세요.")
  mkdirSync(dir,{recursive:true})
  for(const [name,body] of Object.entries(hooks)) {
    const file=join(dir,name)
    if(existsSync(file) && readFileSync(file,"utf8")!==body) throw Error("기존 훅 보존 "+name)
  }
  for(const [name,body] of Object.entries(hooks)) {
    const file=join(dir,name)
    if(!existsSync(file)) writeFileSync(file,body,{mode:0o755,flag:"wx"})
  }
}
function cleanup(apply) {
  git("fetch","origin","--prune")
  const repo="cnpado/plto-whui"
  if(!/github\.com[:/]cnpado\/plto-whui(?:\.git)?$/.test(git("remote","get-url","origin")) ||
     git("remote","get-url","origin")!==git("remote","get-url","--push","origin")) throw Error("origin 확인 필요")
  const prs=execFileSync("gh",["api","--paginate","repos/"+repo+"/pulls?state=open&per_page=100","--jq",".[] | .head.ref,.base.ref"],{encoding:"utf8"})
  const keep=new Set(lines(prs))
  for(const line of lines(git("worktree","list","--porcelain"))) {
    if(line.startsWith("branch refs/heads/")) keep.add(line.slice("branch refs/heads/".length))
  }
  const refs=type=>new Map(lines(git("for-each-ref","--format=%(refname:short) %(objectname)",type)).map(s=>s.split(" ")))
  const remote=refs("refs/remotes/origin")
  const merged=new Set(lines(git("branch","--merged","origin/main","--format=%(refname:short)")))
  for(const [name,sha] of refs("refs/heads")) {
    if(!eligible(name,sha,remote,merged,keep)) continue
    console.log(name,sha)
    if(apply) {
      const ref="refs/heads/"+name
      git("push","--force-with-lease="+ref+":"+sha,"origin",":"+ref)
      if(git("rev-parse",ref)===sha) git("branch","-d","--",name)
    }
  }
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const mode=process.argv[2]
  if(mode==="install") install()
  else if(mode==="cleanup") cleanup(process.argv[3]==="--apply")
  else if(mode==="check") validate(process.env.GITHUB_HEAD_REF,process.env.GITHUB_BASE_REF)
  else throw Error("check | install | cleanup [--apply]")
}
