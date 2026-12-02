# JUPT · 모두를 위한 AI

[채널 프롬프트 자료실](https://jupt-prompts.pages.dev)

현재 자료는 Grok 과일극 〈이혼했다며?〉입니다. 한국어 제작 단계와 장면별 영문 모션 프롬프트가 들어 있습니다.

## 프롬프트 수정

1. GitHub의 `juwon-portfolio` 저장소에서 `jupt-prompts` 브랜치를 선택합니다.
2. `prompts.json`에서 해당 단계의 `prompt`를 수정합니다. 제목은 `title`, 화면에서만 읽는 사용 안내는 `instruction`입니다. 장면마다 함께 복사할 공통 지시는 `common`에 있습니다.
3. 같은 브랜치에 커밋합니다. Cloudflare Pages가 `python3 build.py`로 웹페이지와 전체 TXT를 함께 갱신합니다.

참조 이미지는 `public/images/`에 있습니다. 로컬에서는 `python build.py`를 실행한 뒤 `public/index.html`을 열면 됩니다.
