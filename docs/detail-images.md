# 상세설명 이미지 저장소

상품 상세 창의 상세설명 편집기에서 넣은 이미지를 Cloudflare R2에 올린다. 메모 서버는 파일 하나만 올릴 수 있는 서명을 내주고, 이미지는 브라우저가 R2로 직접 보낸다. 서버 설정이 없거나 구버전 서버면 버튼이 보이지 않고 편집기는 원래대로 동작한다.

MCP-PlayAuto와 같은 버킷을 쓸 수 있다. whUI가 올린 이미지는 `whui/<내용 해시>.jpg`(또는 `.gif`)에 두어 MCP-PlayAuto의 `products/`, `shared/`와 섞이지 않는다.

## 준비

메모 서버를 이 기능이 든 버전으로 업데이트한 다음 아래를 설정한다.

1. Cloudflare R2에서 **이 버킷에만 객체 읽기 및 쓰기**를 허용하는 API 토큰을 만들고 Access Key ID와 Secret Access Key를 받는다. MCP-PlayAuto의 키를 함께 쓰지 않는다. 한쪽을 교체하거나 폐기해도 다른 쪽이 멈추지 않게 하기 위해서다.
2. 버킷의 CORS 정책에 아래 항목을 추가한다. 이미 정책이 있으면 배열에 덧붙인다.

```json
[
  {
    "AllowedOrigins": ["https://app.playauto.io"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["authorization", "cache-control", "content-type", "x-amz-content-sha256", "x-amz-date"],
    "MaxAgeSeconds": 3600
  }
]
```

3. 메모 서버의 SQLite 파일과 같은 폴더에 `r2.json`을 UTF-8로 만든다. 예시 설정에서는 `C:\PlayautoMemo\data\r2.json`이다. 다른 경로를 쓰려면 `memos.json`에 `imageStoreFile`을 절대 경로로 지정하고 서버를 재시작한다.

```json
{
  "accountId": "Cloudflare 계정 ID(32자리)",
  "bucket": "버킷 이름",
  "publicBaseUrl": "https://버킷에 연결한 공개 주소",
  "accessKeyId": "1에서 만든 Access Key ID",
  "secretAccessKey": "1에서 만든 Secret Access Key",
  "detailWidth": 860
}
```

4. 관리자와 메모 서버 실행 계정만 이 파일을 읽도록 NTFS 권한을 제한한다. 키는 채팅, 저장소, 공유 폴더에 올리지 않는다. 내용만 바꿀 때는 서버를 재시작하지 않아도 된다.
5. 상품 상세 창을 다시 열어 상세설명 위에 **이미지 넣기**가 보이는지 확인한다. 보이지 않으면 서버 버전과 `r2.json`의 값을 확인한다.

## 동작과 제한

- JPG, PNG, WebP, GIF를 받는다. `detailWidth`보다 넓으면 줄이고 JPG로 바꾼다. 작은 이미지는 키우지 않는다. 폭이 맞는 JPG와 GIF는 원본 그대로 올린다. 원본을 그대로 올릴 때는 촬영 위치 같은 사진 정보도 남는다.
- 한 장에 10MB, 직원 한 명당 하루 300장까지다. 횟수는 서버 메모리에 두므로 서버를 재시작하면 다시 센다.
- 내용 해시와 크기를 함께 서명하므로 받은 서명으로 다른 파일을 올리거나 다른 이름에 덮어쓸 수 없다. 서명은 약 15분 뒤 만료된다.
- 사내망에서 메모 서버 요청을 직접 구성하면 업로드 서명을 받을 수 있다(「사내 공동 메모」의 계정 확인 한계와 같다).
- 올린 이미지는 공개 주소로 누구나 볼 수 있다. 상품을 저장하지 않고 닫아도 R2에 남고 자동으로 지우지 않는다. 다른 상품이 같은 이미지를 쓸 수 있으므로 지우기 전에 사용처를 확인한다.
- 대표·추가 이미지 칸에는 아직 적용하지 않는다.
