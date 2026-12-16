# 공용 서버 HTTPS 인증서

서버 PC **192.168.0.15**에서 설정한다. 공용 주소는 **apps.khplaza.co.kr**이며 Cloudflare DNS 전용 A 레코드가 이 IP를 가리킨다. 업무 PC에서는 공동 메모 주소로 **https://apps.khplaza.co.kr:8743**을 사용한다.

## 최초 발급

1. 서버 패키지를 C:\PlayautoMemo에 풀고 C:\PlayautoMemo\tls 폴더를 준비한다. Node 메모 서버 작업이 사용하는 **Local Service**에 TLS 폴더 읽기 권한을 부여한다. 인증서 키는 관리자, SYSTEM, 서버 서비스 계정만 읽도록 제한한다.
2. 서버에 [win-acme 플러그인 지원 버전](https://www.win-acme.com/)과 같은 버전·아키텍처의 [Cloudflare DNS 플러그인](https://www.win-acme.com/reference/plugins/validation/dns/cloudflare)을 설치한다. win-acme는 계속 유지할 경로에 압축을 푼다.
3. [Cloudflare API 토큰 설정](https://dash.cloudflare.com/profile/api-tokens)에서 전용 토큰을 만든다. 권한은 **Zone → DNS → Edit**, **Zone → Zone → Read**를 지정하고 리소스는 **khplaza.co.kr**만 포함한다. 발급된 토큰은 서버에서 win-acme 프롬프트에 직접 입력한다.
4. 서버 관리자 권한으로 wacs.exe를 열고 **전체 옵션으로 새 인증서 만들기**를 선택한다. 호스트 이름을 수동 입력하고 apps.khplaza.co.kr 하나를 지정한다. 검증 방식은 **DNS → Cloudflare**로 지정한다.
5. 저장 방식은 **PEM files**, 저장 폴더는 **C:\PlayautoMemo\tls**로 선택한다. 기본 파일 이름을 유지하고 메모 서버가 사용할 PEM 개인 키에는 별도 암호를 지정하지 않는다. 설치 단계는 **외부 스크립트**를 선택하고 **C:\PlayautoMemo\reload-memo-tls.cmd**를 지정한다. 최초 발급 시 아직 서버 작업이 없으면 스크립트가 종료되고, 갱신 시에는 실행 중인 메모 서버 작업을 재시작한다.
6. memos.json의 TLS 경로를 다음 값으로 맞춘다.

~~~json
{
  "cert": "C:/PlayautoMemo/tls/apps.khplaza.co.kr-chain.pem",
  "key": "C:/PlayautoMemo/tls/apps.khplaza.co.kr-key.pem"
}
~~~

## 확인

- 발급 후 Windows 작업 스케줄러에서 win-acme 작업이 등록되어 있고 SYSTEM 계정으로 실행되는지 확인한다. 작업을 수동으로 한 번 실행해 최근 실행 결과를 확인한다. 실제 강제 갱신 대신 기본 실행으로 스케줄만 점검할 수 있다.
- 메모 서버를 설치하고 시작한 뒤 업무 PC 브라우저에서 **https://apps.khplaza.co.kr:8743**을 연다. 서버가 루트 경로에 403을 반환하는 것은 정상이다. 브라우저에서 인증서의 호스트명과 신뢰 상태를 확인하고, 플레이오토의 메모 패널에서 실제 연결을 확인한다.
- 첫 갱신 후 win-acme 실행 결과와 서버가 제공하는 인증서의 만료일을 다시 확인한다. 갱신 중 재시작으로 메모 접속이 잠시 끊길 수 있다.
