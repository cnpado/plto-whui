# 사내 배포 (GitHub 릴리스 업데이트)

내 PC에서 **배포하기.cmd**를 더블클릭하면(또는 `npm run release`) 공개 저장소 [cnpado/plto-whui](https://github.com/cnpado/plto-whui)에 새 릴리스가 올라갑니다. 설치한 각 PC는 5분 안에 새 버전을 받아 두고 「PLTO whUI 업데이트가 있습니다」 알림을 띄웁니다. 알림이나 플토 화면 아래 안내의 **지금 업데이트**를 누르면 새 버전이 적용되고 플토 탭이 새로고침됩니다.

공개 저장소에는 **빌드 파일만** 올립니다(`plto-whui.zip`, `version.txt`, 설치 안내 README). 소스 코드는 이 PC에만 있습니다. 공유 폴더, 공유용 계정, 네트워크 설정은 필요 없고, 각 PC가 인터넷으로 GitHub에 닿기만 하면 됩니다.

```
내 PC                                   GitHub (cnpado/plto-whui, 공개)
배포하기.cmd                             릴리스 v0.1.x
 └ 버전 +1 → 빌드 → gh release create      plto-whui.zip · version.txt
                                               │
각 PC                                          │ releases/latest/download/…
작업 스케줄러(5분마다, 창 없음) ◄───────────────┘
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
- 각 PC는 이 저장소의 최신 릴리스를 그대로 실행합니다. 그래서 `cnpado` GitHub 계정이 곧 모든 PC의 업데이트 열쇠입니다. **2단계 인증**을 켜 두세요.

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

## 업데이트 배포 (내 PC, 매번)

프로젝트 폴더의 **배포하기.cmd**를 더블클릭합니다. 같은 일을 명령으로 하려면:

```powershell
npm run release
```

- `src/manifest.json`·`package.json`의 버전 마지막 자리를 1 올리고 빌드해서 릴리스 `v<버전>`을 만듭니다. 바뀐 버전 번호는 커밋해 둡니다.
- 이 PC의 `gh` 로그인(`cnpado`)으로 올립니다. 로그인이 풀렸으면 `gh auth login`.
- 버전을 올리지 않고 지금 버전 릴리스의 파일만 바꾸려면 `npm run release -- --no-bump`(설치·업데이트 스크립트만 고쳤을 때 등). 각 PC는 올린 시각이 바뀐 것을 보고 다시 받지만, 확장 버전이 같으므로 알림은 뜨지 않습니다.
- 바로 확인하려면 받는 PC의 `chrome://extensions`에서 버전 번호를 보거나 `update.log`를 봅니다.

## 제거 (각 PC)

`%LOCALAPPDATA%\PLTO-whUI\제거.cmd` → 업데이트 작업을 지우고 파일 폴더를 엽니다. Chrome에서 확장을 삭제한 뒤 그 폴더를 지웁니다.

## 파일

```
scripts/release.mjs          버전 올리기 → 빌드 → plto-whui.zip 묶기 → gh release create
scripts/release-repo/README.md 공개 저장소 첫 화면(설치 안내). 고치면 GitHub 저장소의 README.md에도 반영
scripts/deploy/설치.cmd       install.ps1 실행(실행 정책 우회는 이 실행에만)
scripts/deploy/install.ps1   각 PC 설치: 첫 받기, 작업 스케줄러 등록, Chrome 안내
scripts/deploy/update.ps1    각 PC 받아 두기: version.txt 비교 → plto-whui.zip 받기 → robocopy /MIR → manifest.json
scripts/deploy/update.vbs    update.ps1을 창 없이 실행(작업 스케줄러가 부름)
scripts/deploy/제거.cmd · uninstall.ps1
배포하기.cmd                  내 PC에서 더블클릭 배포(npm run release)
src/background.ts            확장 서비스 워커: 받아 둔 새 버전을 보면 알림·안내, 누르면 chrome.runtime.reload 후 플토 탭 새로고침
```

`.ps1` 파일은 UTF-8(BOM)으로 저장합니다. Windows PowerShell 5.1은 BOM이 없으면 한글을 깨뜨립니다.

## 확인한 것

- 0.1.1을 실제로 릴리스한 뒤, 빈 폴더를 설치 위치로 두고 `update.ps1`을 돌리면 GitHub에서 받아 확장 파일 98개가 풀리고 버전 0.1.1·이름 PLTO whUI가 맞음. 다시 돌리면 아무것도 하지 않음.
- 압축 파일 안 한글 이름(`설치.cmd`, `제거.cmd`)이 그대로 풀림.
- 알림·「지금 업데이트」 흐름(확장 쪽)은 공유 폴더 방식 때와 같은 코드로, 빈 Chrome 프로필에서 확인함: 1분 안에 안내가 뜨고, 누르기 전엔 이전 버전, 누르면 새 버전과 탭 새로고침.
  - 개발자 모드가 꺼져 있으면 다시 읽을 때 확장이 꺼집니다. 그래서 설치 안내에 개발자 모드를 넣었습니다.
  - Windows 알림은 화면 없는(headless) 시험이라 눈으로는 확인하지 못했습니다.
- 확인하지 않은 것: `설치.cmd` 전체(작업 스케줄러 등록 포함)를 다른 PC에서 실행하는 것, `--no-bump` 다시 올리기.
