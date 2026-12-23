# 관리자용: 다른 컴퓨터나 새 작업 폴더에서 이어서 하기

이 저장소에 없는 것은 일부러 뺀 것입니다(열쇠, 받은 저장 파일, 게임 이미지와 글꼴).
아래 순서로 전부 되살릴 수 있습니다. Cloudflare에 로그인된 `wrangler`가 필요합니다.

## 1. 열쇠

열쇠는 어디에도 적어 두지 않습니다. 필요할 때 새로 만들어 넣습니다.

| 이름 | 하는 일 | 바꾸면 |
|---|---|---|
| `ADMIN_KEY` | 받은 요청과 문의를 꺼내고, 복구 파일을 올리고, 보낸 사람을 차단 | 아무것도 초기화되지 않음 |
| `PEPPER` | 접속 주소를 알아볼 수 없는 값으로 바꿀 때 섞는 값 | 차단 목록과 하루 횟수 기록이 초기화됨 |
| `SIGN_KEY` | 사람 확인 통과증에 서명 | 발급된 통과증(1시간짜리)이 무효가 됨 |
| `TURNSTILE_SECRET` | Cloudflare Turnstile 비밀 키 | - |
| `NOTIFY_URL` | 새 요청과 문의를 알릴 디스코드 웹후크 주소. 없으면 알림만 꺼짐 | 알림이 새 채널로 감 |

셋 다 32자 이상의 무작위 값이어야 하고, 서로 달라야 합니다. `ADMIN_KEY`가 32자 미만이면 관리 주소는 열리지 않습니다.

새 관리자 열쇠 만들기(값은 화면에 나오지 않습니다):

```sh
mkdir -p secret && openssl rand -hex 32 | tr -d '\n' > secret/admin.key
wrangler pages secret put ADMIN_KEY --project-name sts2-save-rescue --env production < secret/admin.key
wrangler pages secret put ADMIN_KEY --project-name sts2-save-rescue --env preview    < secret/admin.key
```

비밀값은 **다음에 올린 판부터** 적용됩니다. 넣은 뒤 사이트를 한 번 다시 올립니다.

**예전 판을 지워야 옛 열쇠가 죽습니다.** Pages는 올릴 때마다 판마다 주소(`<8자리>.sts2-save-rescue.pages.dev`)를 남기고,
그 판은 올릴 때의 열쇠를 그대로 씁니다. 열쇠를 바꾼 뒤에는 `wrangler pages deployment list`로 보고
지금 판을 뺀 나머지를 `wrangler pages deployment delete <id> --force`로 지웁니다.

관리 주소를 부를 때 열쇠는 주소가 아니라 머리말에 싣습니다: `x-admin: <열쇠>`.

## 2. 올리는 설정

`wrangler.example.jsonc`를 `wrangler.jsonc`로 복사하고 값을 채웁니다. `UPLOAD_KEY`, `BEACON`, `TURNSTILE_SITEKEY`,
저장소(KV) 번호는 Cloudflare의 Pages 프로젝트 설정 화면에 일반 값으로 남아 있습니다.

## 3. 게임 이미지와 글꼴

저장소에는 없지만 실제 사이트에 올라가 있습니다. `site/index.html`이 가리키는 `img/…`, `font/…` 파일을
`https://sts2-save-rescue.pages.dev/fix/` 아래에서 그대로 받아 `site/img`, `site/font`에 둡니다.
(글꼴을 새로 깎으려면 `i18n/fonts.py`.)

## 4. 올리기

```sh
mkdir -p dist/fix && cp -r ../site/* dist/fix/ && cp worker.js dist/_worker.js
wrangler pages deploy ./dist --project-name sts2-save-rescue --branch main
```

먼저 `--branch viewtest`로 올려 `https://viewtest.sts2-save-rescue.pages.dev`에서 확인합니다(실제 저장소를 같이 씁니다).
올리기 전에 `node ../i18n/guard-test.mjs <worker.js 절대 경로>`가 전부 통과해야 합니다.

## 5. 보관해 둔 사본

복구가 끝난 요청에서 Steam 계정 번호와 Windows 사용자 이름을 지운 사본은 사이트 저장소(KV)의 `keep:` 칸에 있습니다.
기한 없이 남고, 사이트 주소로는 열리지 않습니다.

```sh
wrangler kv key list --prefix "keep:" --namespace-id <KV 번호> --remote
wrangler kv key get "keep:<이름>.zip" --namespace-id <KV 번호> --remote > kept.zip
```

새 사본을 넣기 전에 `tools/scrub.py`로 정보를 지우고, 17자리 Steam 번호가 진짜 값으로 남지 않았는지 확인합니다.
정보를 지우지 않은 원본은 넣지 않습니다(방침: 받은 때부터 7일 뒤 삭제).

## 6. 저장소 칸 이름

| 칸 | 내용 | 지워지는 때 |
|---|---|---|
| `up:` | 받은 저장 폴더 | 7일 |
| `info:` | 요청과 함께 받은 답 | 7일 |
| `own:` | 복구 코드 주인 표시 | 7일 |
| `dl:` | 만들어 둔 복구 파일 | 24시간 |
| `msg:` | Contact us로 받은 문의 | 30일 |
| `ban:` | 차단 | 7일 |
| `rl:` | 횟수 기록 | 24시간(코드 틀린 횟수는 1시간) |
| `n:bat:` | 복구 도구 내려받기 횟수(날짜별 숫자) | 남음 |
| `keep:` | 정보를 지운 사본 | 남음 |
