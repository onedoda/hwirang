# 토리와 친구들 — 북 엔진

**기본 작업 방식(확정).** 동화 본문 웹은 사용자가 다시 말하지 않아도 항상 이 구조로 만든다.  
장면마다 HTML을 새로 만들거나 React/웹앱으로 올리지 않는다.

- 표지(`/`)는 `kind: "custom"` — 특수 연출이라 맞춤 HTML 유지
- 본문 장면은 `kind: "scene"` — 레이어·문장·애니만 JSON에 적음
- 셸: `/web/book/?p=페이지id`
- 표지 메뉴「토리 이야기」→ `/web/story/` 편 허브 →「토리와 예쁜 사자」`/web/book/?p=p01`
- 첫 이야기 쪽: `p01`–`p12` (화수 표기 없음). `p01`은 제목 + `pack: "tori"` · `pack: "yeppeuni"`. 맨 앞에서 뒤로 넘기면 `/web/story/`
- 나머지 편은 허브에 자리만 (준비 중)
- 넘김: 가장자리 탭, 또는 왼쪽/오른쪽 가장자리로 스와이프. 책장이 넘어가는 회전
- 모바일은 한 쪽. PC·태블릿은 펼친 두 쪽(한 번 넘기면 다음 두 쪽)

## 연재 폴더 규칙

| 종류 | 경로 |
|------|------|
| 쪽 이미지 | `assets/ep{n}/{pageId}/` (예: `assets/ep1/p02/`) |
| 나레이션 | `audio/ep{n}/narration.mp3` (화당 1파일) |
| 페이지 JSON | `pages/{pageId}.json` — `assetBase`: `./assets/ep1/pXX/` |
| 큐·메타 | `manifest.json` → `episodes[].audio` |

나레이션·페이지 싱크는 **페이지 JSON이 아니라 manifest**에만 둔다.

## 나레이션 (에피소드 단위)

```json
"audio": {
  "src": "./audio/ep1/narration.mp3",
  "cues": [
    { "t": 0, "page": "p01" },
    { "t": 12.4, "page": "p02" }
  ]
}
```

- `t`: 초(에피소드 오디오 절대 시각)
- 재생 중 큐에 도달하면 해당 쪽으로 넘김
- 수동 넘김 시 그 쪽 큐 시각으로 시크
- UI: 책 상단 스피커 on/off + 속도(0.75 / 1 / 1.25), 선호는 `localStorage` (`tori-narration`)
- 엔진: `engine/narration.js` + `engine/book.js`
- mp3가 없으면 컨트롤은 보이되 재생 불가 안내

자세한 제작법: [`audio/ep1/README.md`](./audio/ep1/README.md)

## 새 페이지 추가 순서

1. 정지 컷(9:16) 확정 → 레이어 PNG/JPG 준비
2. `assets/ep{n}/{id}/`에 이미지 넣기
3. `pages/_template.json`을 복사해 `pages/{id}.json` 작성 (`assetBase` 포함)
4. `manifest.json`의 `episodes`·`story`·`pages`에 id 추가
5. 이전/다음 페이지 JSON의 `prev` / `next` 연결
6. 나레이션이 있으면 `episodes[].audio.cues`에 `{ t, page }` 추가
7. `/web/book/?p={id}`로 확인

## 페이지 JSON 요약

| 필드 | 설명 |
|------|------|
| `id` | 파일명과 동일 |
| `kind` | `scene` \| `custom` |
| `text` | 하단 캡션 문장 |
| `prev` / `next` | 인접 페이지 id (`cover`는 `/`로 이동, `story`는 편 허브) |
| `assetBase` | `./assets/ep{n}/{id}/` |
| `layers[]` | `src`, `role`(bg/char/prop), `pos`, `anims`, `draggable`, `sfx`, `z`, `pack` |

## 애니 레시피 (`anims.css`)

`breathe` · `tilt-sniff` · `wiggle` · `wiggle-slow` · `cloud-drift` · `sparkle`

표지 전용(왕관 미끄러짐, 귀 띠용, 타이틀 ㅗ 모프 등)은 레시피에 넣지 않고 표지 코드에 둡니다.

## 캐시 버전

`engine/book.js`의 `CACHE_BUST`와 `index.html`의 `?v=`(book/narration/css)를 **같은 값**으로 올린다.

## 원본 작업 경로

- 배포: `web/book/`
- 애니 원본: `동화/애니/{장면}/` (표지는 `동화/애니/표지/`)
