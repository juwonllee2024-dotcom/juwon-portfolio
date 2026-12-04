# JUPT · 모두를 위한 AI

[JUPT 회원 자료실](https://jupt-prompts.pages.dev)

회원이 로그인하면 오늘의 뉴스, 내 유튜브, 프롬프트를 볼 수 있습니다.

## 프롬프트 수정

1. GitHub의 `juwon-portfolio` 저장소에서 `jupt-prompts` 브랜치를 선택합니다.
2. `prompts.json`에서 해당 단계의 `prompt`를 수정합니다. 제목은 `title`, 화면에서만 읽는 사용 안내는 `instruction`입니다. 장면마다 함께 복사할 공통 지시는 `common`에 있습니다.
3. 같은 브랜치에 커밋합니다. Cloudflare Pages의 `python3 members/build_members.py`가 웹페이지와 TXT를 만들고 회원 인증을 처리하는 Worker에 둘 다 넣습니다.

참조 이미지는 `public/images/`에 있습니다. Pages의 배포 디렉터리는 `member-dist/`입니다.

## 뉴스와 유튜브

Dots 발행 형식은 [뉴스 연결 안내](members/DOTS-NEWS.md)에 있습니다. 사용자용 뉴스 페이지에는 밴쿠버 날짜 기준으로 오늘까지 발행된 최근 30개 소식이 나옵니다.

내 유튜브는 주피티 채널의 최근 영상 피드를 읽습니다. 공개 재생목록이나 기본 영상 목록을 갱신하려면 `python members/refresh_youtube.py`를 실행하고 바뀐 `members/youtube.json`을 커밋하세요.

## 로컬 검증

`python members/build_members.py`를 실행한 뒤 `node --test members/acceptance.mjs`로 테스트하세요. 로컬 Wrangler를 사용할 때는 먼저 `npx wrangler d1 execute jupt-members --local --file members/schema.sql`을 실행해 테스트용 데이터베이스를 준비하세요.
