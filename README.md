# PLTO whUI

플토 2.0 화면을 새 표와 화면 틀로 다듬어 보여 주는 Chrome 확장입니다. 이 저장소에는 사내 PC 설치·자동 업데이트용 빌드 파일만 올립니다.

## 설치 (PC마다 한 번)

1. [plto-whui.zip 받기](https://github.com/cnpado/plto-whui/releases/latest/download/plto-whui.zip) → 압축 풀기 → **설치.cmd** 실행
   - 「Windows의 PC 보호」나 보안 경고가 뜨면 「추가 정보 → 실행」을 누릅니다.
2. 설치 창 안내대로 Chrome에서 한 번만:
   1. `chrome://extensions` → 오른쪽 위 **개발자 모드** 켜기
   2. **압축해제된 확장 프로그램 로드** → 폴더 주소 칸에 붙여넣기(Ctrl+V) → 폴더 선택
   3. 플토 탭 새로고침

## 업데이트

설치한 PC는 5분마다 새 버전을 받아 두고 「PLTO whUI 업데이트가 있습니다」 알림을 띄웁니다. **지금 업데이트**를 누르면 적용되고 플토 탭이 새로고침됩니다.

## 제거

`%LOCALAPPDATA%\PLTO-whUI\제거.cmd` 실행 → Chrome에서 확장 삭제 → 열린 폴더 삭제.
