# JUPT 데일리 뉴스 연결

Dots가 준비한 뉴스 한 편을 매일 보냅니다. 작성과 발행 시각은 Dots 쪽에서 정합니다. 발행 기준일은 밴쿠버 현지 날짜입니다.

- 주소 `https://jupt-prompts.pages.dev/api/dots/news`
- HTTP 메서드 `POST`
- 헤더 `Content-Type: application/json`
- 헤더 `Authorization: Bearer <Dots에 저장한 JUPT 발행 키>`

```json
{
  "date": "2026-12-03",
  "title": "오늘의 뉴스 제목",
  "body": "첫 문단\n\n두 번째 문단",
  "url": "https://example.com/source"
}
```

`date`는 `YYYY-MM-DD` 형식입니다. 제목은 최대 160자, 본문은 최대 18,000자입니다. `url`은 선택이고 HTTPS 주소를 사용합니다. 같은 날짜를 다시 보내면 그 날짜의 글이 갱신됩니다. 미래 날짜의 글은 해당 날짜가 되면 표시됩니다.

처음 연결할 때 같은 요청을 `/api/dots/news?validate=1`로 보내면 실제 글을 저장하지 않고 인증과 입력값을 확인할 수 있습니다. 성공한 요청은 HTTP 200을 반환합니다. 회원은 [오늘의 뉴스](https://jupt-prompts.pages.dev/news)에서 발행된 글을 읽을 수 있습니다.

발행 키는 Dots의 비밀 값 저장 기능에 넣으세요. 요청 본문, 공유 문서와 GitHub에는 키 값을 기재하지 않습니다.
