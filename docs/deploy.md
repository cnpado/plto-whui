# 사내 배포 (사내망 업데이트)

내 PC에서 **배포하기.cmd**를 더블클릭하면(또는 `npm run release`), 같은 랜의 각 PC가 5분 안에 새 버전을 받아 두고 「플토 UX 업데이트가 있습니다」 알림을 띄웁니다. 알림이나 플토 화면 아래 안내의 **지금 업데이트**를 누르면 새 버전이 적용되고 플토 탭이 새로고침됩니다.

모든 전달은 사내망(내 PC의 공유 폴더)으로만 합니다. npm은 내 PC에서 빌드 명령을 돌리는 데만 쓰고, 인터넷(npm 저장소·크롬 웹스토어)으로 아무것도 올리지 않습니다.

```
내 PC                                   각 PC
배포하기.cmd                             작업 스케줄러(5분마다, 창 없음)
 └ 버전 +1 → 빌드 → 공유 폴더            └ update.ps1: version.txt가 다르면 새 파일을 받아 둠
    \\내PC\PlayautoUX-배포                   (%LOCALAPPDATA%\PlayautoUX\extension, manifest.json은 맨 마지막)
      extension\ · version.txt           Chrome 확장(background.js, 1분마다)
      설치.cmd · 제거.cmd · *.ps1          └ 받아 둔 버전이 지금 버전과 다르면
                                             Windows 알림 + 플토 탭 아래 안내 [지금 업데이트]
                                           └ 누르면 확장을 다시 읽고 플토 탭 새로고침
```

- 크롬 웹스토어나 관리자 권한, 도메인 정책 없이 동작합니다. 대신 각 PC의 Chrome에서 **개발자 모드**를 켜 두어야 합니다(압축해제 확장).
- 누르기 전까지는 이전 버전이 그대로 돕니다(받아 둔 파일은 확장을 다시 읽을 때 적용됨). 「나중에」를 누르면 그 탭에서는 그 버전 안내를 다시 띄우지 않고, Windows 알림은 버전마다 한 번입니다.
- 새로고침 전에 저장하지 않은 표 수정이 있으면 브라우저가 먼저 묻습니다.
- 공유 폴더에 닿지 않으면(내 PC가 꺼져 있는 등) 그냥 지나가고 다음 5분에 다시 봅니다. 기록은 각 PC의 `%LOCALAPPDATA%\PlayautoUX\update.log`.

## 처음 한 번: 배포 폴더 만들기 (내 PC)

1. 폴더를 하나 만듭니다. 예: `D:\PlayautoUX-배포`
2. 폴더 오른쪽 클릭 → 속성 → **공유** 탭 → 고급 공유 → 「선택한 폴더 공유」 → 권한: Everyone **읽기**만. 공유 이름은 `PlayautoUX-배포`.
   - 다른 PC에서 `\\내PC이름\PlayautoUX-배포`로 열리는지 확인합니다(내 PC 이름: 설정 → 시스템 → 정보 → 장치 이름).
   - 공유 폴더 대신 NAS나 사내 공용 폴더, 동기화 드라이브(구글 드라이브·OneDrive 등)를 써도 됩니다. 각 PC가 같은 경로로 읽을 수 있으면 됩니다.
3. 첫 배포:

```powershell
npm run release -- --to "D:\PlayautoUX-배포"
```

폴더 경로는 `.release.local.json`에 기억해 둡니다(커밋하지 않음).

## 처음 한 번: 각 PC에 설치

1. 탐색기 주소창에 `\\내PC이름\PlayautoUX-배포`를 열고 **설치.cmd**를 더블클릭합니다(관리자 권한 필요 없음).
   - 확장 파일을 `%LOCALAPPDATA%\PlayautoUX\extension`으로 복사하고, 5분마다 새 버전을 받아 두는 작업(`PlayautoUX Update`)을 등록합니다.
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

- `src/manifest.json`·`package.json`의 버전 마지막 자리를 1 올리고 빌드해서 배포 폴더에 올립니다. 바뀐 버전 번호는 커밋해 둡니다.
- 버전을 올리지 않고 다시 올리려면 `npm run release -- --no-bump`(설치 스크립트만 고쳤을 때 등). 이 경우 각 PC는 확장을 다시 받지 않고, 업데이트 스크립트만 새것으로 바꿉니다.
- 바로 확인하려면 받는 PC의 `chrome://extensions`에서 버전 번호를 보거나 `update.log`를 봅니다.

## 제거 (각 PC)

배포 폴더의 **제거.cmd** → 업데이트 작업을 지우고 파일 폴더를 엽니다. Chrome에서 확장을 삭제한 뒤 그 폴더를 지웁니다.

## 파일

```
scripts/release.mjs        버전 올리기 → 빌드 → 배포 폴더로 복사(manifest.json·version.txt 마지막)
scripts/deploy/설치.cmd     install.ps1 실행(실행 정책 우회는 이 실행에만)
scripts/deploy/install.ps1  각 PC 설치: 복사, 작업 스케줄러 등록, Chrome 안내
scripts/deploy/update.ps1   각 PC 받아 두기: version.txt 비교 → robocopy /MIR → manifest.json
배포하기.cmd                내 PC에서 더블클릭 배포(npm run release)
scripts/deploy/update.vbs   update.ps1을 창 없이 실행(작업 스케줄러가 부름)
scripts/deploy/제거.cmd · uninstall.ps1
src/background.ts           확장 서비스 워커: 받아 둔 새 버전을 보면 알림·안내, 누르면 chrome.runtime.reload 후 플토 탭 새로고침
```

`.ps1` 파일은 UTF-8(BOM)으로 저장합니다. Windows PowerShell 5.1은 BOM이 없으면 한글을 깨뜨립니다.

## 확인한 것

- 빈 Chrome 프로필(개발자 모드 켬)에 압축해제 확장으로 올린 뒤 폴더의 manifest.json 버전을 바꾸면, 1분 안에 플토 탭 아래 안내가 뜨고 그동안은 이전 버전 그대로. 「지금 업데이트」를 누르면 새 버전으로 바뀌고 플토 탭이 새로고침됨.
  - 개발자 모드가 꺼져 있으면 다시 읽을 때 확장이 꺼집니다. 그래서 설치 안내에 개발자 모드를 넣었습니다.
  - Windows 알림은 화면 없는(headless) 시험이라 눈으로는 확인하지 못했습니다.
- `update.ps1`: 첫 설치 복사, 새 버전 반영(없어진 파일 삭제 포함), 공유 폴더에 닿지 않을 때 기록만 남김.
