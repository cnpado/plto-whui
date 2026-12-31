# 배포 (PR → GitHub 릴리스 → 각 PC)

저장소 [cnpado/plto-whui](https://github.com/cnpado/plto-whui)의 `main`에 PR을 합치면 GitHub Actions가 빌드해서 새 릴리스를 올립니다. 설치한 각 PC는 5분 안에 새 버전을 받아 두고 「PLTO whUI 업데이트가 있습니다」 알림을 띄웁니다. 알림이나 플토 화면 아래 안내의 **지금 업데이트**를 누르면 새 버전이 적용되고 플토 탭이 새로고침됩니다.

저장소는 공개이고 [PolyForm Noncommercial 1.0.0](../LICENSE.md)입니다. 각 PC가 인터넷으로 GitHub에 닿기만 하면 되고, 공유 폴더·계정·토큰은 필요 없습니다.

```
dev → main PR ─ Check(타입 검사·토큰 규칙·빌드)
              └ main에 합치기 ─ Release(Actions, Windows)
                                 버전 = 마지막 릴리스 +1 → 빌드 → 릴리스 v0.1.x
                                   plto-whui.zip · version.txt
                                        │ releases/latest/download/…
각 PC                                   │
작업 스케줄러(5분마다, 창 없음) ◄────────┘
 └ update.ps1: version.txt가 다르면 plto-whui.zip을 받아 풀어 둠
     (%LOCALAPPDATA%\PLTO-whUI\extension, manifest.json은 맨 마지막)
Chrome 확장(background.js, 1분마다)
 └ 받아 둔 버전이 지금 버전과 다르면 Windows 알림 + 플토 탭 아래 안내 [지금 업데이트]
 └ 누르면 확장을 다시 읽고 플토 탭 새로고침
```

- 크롬 웹스토어나 관리자 권한, 도메인 정책 없이 동작합니다. 대신 각 PC의 Chrome에서 **개발자 모드**를 켜 두어야 합니다(압축해제 확장).
- 누르기 전까지는 이전 버전이 그대로 돕니다(받아 둔 파일은 확장을 다시 읽을 때 적용됨). 「나중에」를 누르면 그 탭에서는 그 버전 안내를 다시 띄우지 않고, Windows 알림은 버전마다 한 번입니다.
- 새로고침 전에 저장하지 않은 표 수정이 있으면 브라우저가 먼저 묻습니다.
- GitHub에 닿지 않으면 그냥 지나가고 다음 5분에 다시 봅니다. 기록은 각 PC의 `%LOCALAPPDATA%\PLTO-whUI\update.log`.
- 각 PC는 이 저장소의 최신 릴리스를 그대로 실행합니다. 그래서 `main`에 합칠 수 있는 사람(지금은 `cnpado` 계정)이 곧 모든 PC의 업데이트 열쇠입니다. **2단계 인증**을 켜 두세요.

## 각 PC에 설치 (처음 한 번)

1. [plto-whui.zip](https://github.com/cnpado/plto-whui/releases/latest/download/plto-whui.zip)을 받아 압축을 풀고 **설치.cmd**를 실행합니다(관리자 권한 필요 없음).
   - 인터넷에서 받은 파일이라 보안 경고가 뜨면 「추가 정보 → 실행」 또는 「실행」을 누릅니다.
   - GitHub에서 최신 확장을 받아 `%LOCALAPPDATA%\PLTO-whUI\extension`에 두고, 5분마다 새 버전을 받아 두는 작업(`PLTO whUI Update`)을 등록합니다.
   - 설치가 끝나면 받은 압축 파일과 푼 폴더는 지워도 됩니다.
2. 설치 창의 안내대로 Chrome에서 한 번만:
   1. `chrome://extensions` → 오른쪽 위 **개발자 모드** 켜기
   2. 예전에 넣어 둔 「플토 2.0 UX 개편」이 있으면 **삭제**(두 개가 같이 돌지 않게)
   3. **압축해제된 확장 프로그램 로드** → 폴더 주소 칸에 붙여넣기(설치가 클립보드에 넣어 둠) → 폴더 선택
   4. 플토 탭 새로고침

## 업데이트 배포 (매번)

사용자가 배포를 요청할 때만 진행합니다. 원본은 항상 `dev`, 대상은 `main`입니다. (2026-12-21 사용자 요청)

1. `origin/main...dev` 전체를 검토하고, 아래 「업데이트 안내와 PR 본문」대로 안내를 정리해 `dev`에 커밋합니다.
2. `git push -u origin dev` 후 `dev`에서 `main`으로 배포 PR 하나를 엽니다. 열린 배포 PR이 있으면 같은 PR을 갱신합니다.
3. PR을 생성·갱신하거나 병합하기 직전에 PR의 head SHA가 로컬 `dev`의 최신 커밋(`git rev-parse dev`)과 같은지 확인합니다. PR이 있으면 `gh pr view dev --json headRefOid --jq .headRefOid`, 아직 없으면 `git rev-parse origin/dev`로 봅니다. 추가 변경이 있으면 PR 본문과 검사를 갱신합니다.
4. 최신 커밋의 **check**가 통과하고 사용자가 병합을 요청했을 때만 병합합니다. **Release**가 새 릴리스를 만들고 각 PC에 업데이트 알림이 표시됩니다.
5. 병합 후에도 `dev`를 유지합니다. `git fetch origin --prune` 후 `dev`에서 `git merge origin/main`으로 다음 배포의 기준을 맞춥니다.

### 업데이트 안내와 PR 본문

`src/lib/changelog.ts`는 배포 뒤 플토를 새로고침하면 뜨는 업데이트 안내 창의 내용입니다. PR을 만들거나 갱신하기 전에 이번 PR 전체에서 사용자가 체감하는 변경을 정리해 같은 PR에 커밋합니다.

- 기능 추가, 동작 변경, 오류 수정을 `changes` 맨 앞에 넣습니다. 기존 배포 항목과 순서는 보존하고, 현재 PR의 설명이 바뀌면 같은 항목을 고칩니다.
- 항목마다 고유하고 유지할 수 있는 영문 `id`, 짧은 한글 `title`, 무엇이 달라졌고 어떻게 사용하는지 설명하는 한글 `body`를 씁니다.
- 내부 구현, 테스트 로그, PR 번호, 계정이나 주문 정보는 넣지 않습니다.
- `npm run changelog --silent`로 새 항목을 확인하고 출력을 PR 본문의 `## 사용자 변경 사항`에 그대로 넣습니다. CLI로 PR을 만들 때도 같습니다.
- 사용자에게 보이는 변화가 없는 문서, 테스트, 내부 정리 작업은 항목을 추가하지 않고 그 부분에 `없음 - 구체적인 사유`를 씁니다.

### 버전과 릴리스

- 버전: 마지막 릴리스의 마지막 자리 +1을 자동으로 씁니다. 크게 올리려면(예: 0.2.0) PR에서 `src/manifest.json`의 버전을 그 번호로 바꿉니다. 정한 버전은 빌드에만 쓰고 저장소에 다시 커밋하지 않습니다.
- 문서(`docs/`, `*.md`)만 바꾼 PR은 배포하지 않습니다. `LICENSE.md`는 확장에 같이 들어가므로 배포합니다.
- 같은 코드로 다시 올리려면 Actions → Release → **Run workflow**. 버전이 하나 올라갑니다.
- 릴리스 설명에는 합친 PR 목록이 자동으로 붙습니다.
- 받는 PC에서 바로 확인하려면 `chrome://extensions`의 버전 번호나 `update.log`를 봅니다.

## 제거 (각 PC)

`%LOCALAPPDATA%\PLTO-whUI\제거.cmd` → 업데이트 작업을 지우고 파일 폴더를 엽니다. Chrome에서 확장을 삭제한 뒤 그 폴더를 지웁니다.

## 파일

```
.github/workflows/check.yml    PR 검사: 타입 검사 · 토큰 규칙 · 빌드
.github/workflows/release.yml  main에 합치면: 검사 → npm run release
scripts/release.mjs            버전 정하기 → 빌드 → plto-whui.zip 묶기 → gh release create (Actions에서만)
scripts/deploy/설치.cmd         install.ps1 실행(실행 정책 우회는 이 실행에만)
scripts/deploy/install.ps1     각 PC 설치: 첫 받기, 작업 스케줄러 등록, Chrome 안내
scripts/deploy/update.ps1      각 PC 받아 두기: version.txt 비교 → plto-whui.zip 받기 → robocopy /MIR → manifest.json
scripts/deploy/update.vbs      update.ps1을 창 없이 실행(작업 스케줄러가 부름)
scripts/deploy/제거.cmd · uninstall.ps1
src/background.ts              확장 서비스 워커: 받아 둔 새 버전을 보면 알림·안내, 누르면 chrome.runtime.reload 후 플토 탭 새로고침
```

`.ps1` 파일은 UTF-8(BOM)으로 저장합니다. Windows PowerShell 5.1은 BOM이 없으면 한글을 깨뜨립니다.

## 확인한 것

- 0.1.1을 실제로 릴리스한 뒤, 빈 폴더를 설치 위치로 두고 `update.ps1`을 돌리면 GitHub에서 받아 확장 파일 98개가 풀리고 버전 0.1.1·이름 PLTO whUI가 맞음. 다시 돌리면 아무것도 하지 않음.
- 압축 파일 안 한글 이름(`설치.cmd`, `제거.cmd`)이 그대로 풀림.
- 알림·「지금 업데이트」 흐름(확장 쪽)은 공유 폴더 방식 때와 같은 코드로, 빈 Chrome 프로필에서 확인함: 1분 안에 안내가 뜨고, 누르기 전엔 이전 버전, 누르면 새 버전과 탭 새로고침.
  - 개발자 모드가 꺼져 있으면 다시 읽을 때 확장이 꺼집니다. 그래서 설치 안내에 개발자 모드를 넣었습니다.
  - Windows 알림은 화면 없는(headless) 시험이라 눈으로는 확인하지 못했습니다.
- 확인하지 않은 것: `설치.cmd` 전체(작업 스케줄러 등록 포함)를 다른 PC에서 실행하는 것.
