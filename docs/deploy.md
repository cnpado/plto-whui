# 사내 배포 (자동 업데이트)

내 PC에서 `npm run release` 한 번이면, 설치해 둔 다른 PC들이 10분 안에 새 버전을 받아 가고 1분 안에 확장이 새 버전으로 바뀝니다. 열려 있는 플토 탭에는 「새로고침하면 적용」 안내가 뜹니다.

```
내 PC                                   각 PC
npm run release                          작업 스케줄러(10분마다, 창 없음)
 └ 버전 +1 → 빌드 → 배포 폴더            └ update.ps1: version.txt가 다르면
    \\내PC\PlayautoUX-배포                   extension\ 을 %LOCALAPPDATA%\PlayautoUX\extension 으로 복사
      extension\ · version.txt              (manifest.json은 맨 마지막)
      설치.cmd · 제거.cmd · *.ps1          Chrome 확장(background.js, 1분마다)
                                           └ 폴더의 manifest.json 버전이 바뀌면 스스로 다시 읽음
                                             → 플토 탭에 「새로고침하면 적용」 안내
```

- 크롬 웹스토어나 관리자 권한, 도메인 정책 없이 동작합니다. 대신 각 PC의 Chrome에서 **개발자 모드**를 켜 두어야 합니다(압축해제 확장).
- 탭을 대신 새로고침하지는 않습니다(ERP에서 하던 작업을 잃을 수 있어서). 새로고침 전까지는 그 탭에서 이전 버전이 계속 동작합니다.
- 배포 폴더에 닿지 않으면(내 PC가 꺼져 있는 등) 그냥 지나가고 다음 10분에 다시 봅니다. 기록은 각 PC의 `%LOCALAPPDATA%\PlayautoUX\update.log`.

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
   - 확장 파일을 `%LOCALAPPDATA%\PlayautoUX\extension`으로 복사하고, 10분마다 업데이트하는 작업(`PlayautoUX Update`)을 등록합니다.
2. 설치 창의 안내대로 Chrome에서 한 번만:
   1. `chrome://extensions` → 오른쪽 위 **개발자 모드** 켜기
   2. 예전에 넣어 둔 「플토 2.0 UX 개편」이 있으면 **삭제**(두 개가 같이 돌지 않게)
   3. **압축해제된 확장 프로그램 로드** → 폴더 주소 칸에 붙여넣기(설치가 클립보드에 넣어 둠) → 폴더 선택
   4. 플토 탭 새로고침

## 업데이트 배포 (내 PC, 매번)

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
scripts/deploy/update.ps1   각 PC 업데이트: version.txt 비교 → robocopy /MIR → manifest.json
scripts/deploy/update.vbs   update.ps1을 창 없이 실행(작업 스케줄러가 부름)
scripts/deploy/제거.cmd · uninstall.ps1
src/background.ts           확장 서비스 워커: 폴더의 새 버전을 보면 chrome.runtime.reload, 플토 탭에 안내
```

`.ps1` 파일은 UTF-8(BOM)으로 저장합니다. Windows PowerShell 5.1은 BOM이 없으면 한글을 깨뜨립니다.

## 확인한 것

- 빈 Chrome 프로필(개발자 모드 켬)에 압축해제 확장으로 올린 뒤 폴더의 manifest.json 버전을 바꾸면, 1분 안에 새 버전으로 다시 읽히고 계속 켜져 있음. 열려 있던 플토 탭에 안내가 뜸.
  - 개발자 모드가 꺼져 있으면 다시 읽을 때 확장이 꺼집니다. 그래서 설치 안내에 개발자 모드를 넣었습니다.
- `update.ps1`: 첫 설치 복사, 새 버전 반영(없어진 파일 삭제 포함), 배포 폴더에 닿지 않을 때 기록만 남김.
