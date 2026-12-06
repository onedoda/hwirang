# 토리와 친구들 — 북 엔진

**기본 작업 방식(확정).** 동화 본문 웹은 사용자가 다시 말하지 않아도 항상 이 구조로 만든다.  
장면마다 HTML을 새로 만들거나 React/웹앱으로 올리지 않는다.

- 표지(`/`)는 `kind: "custom"` — 특수 연출이라 맞춤 HTML 유지
- 본문 장면은 `kind: "scene"` — 레이어·문장·애니만 JSON에 적음
- 셸: `/web/book/?p=페이지id`
- 표지 메뉴「토리 이야기」→ `/web/story/` 편 허브 → 1화 `/web/book/?p=p01`
- 1화 쪽: `p01`–`p06`. `p01`은 제목(1화 · 꼬리없는 다람쥐 ‘토리’) + `pack: "tori"` 애니. `p02`–`p06`은 `blank: true`. 맨 앞에서 뒤로 넘기면 `/web/story/`
- 2화·3화는 허브에 자리만 (준비 중)
- 넘김: 가장자리 탭, 또는 왼쪽/오른쪽 가장자리로 스와이프. 책장이 넘어가는 회전
- 모바일은 한 쪽. PC·태블릿은 펼친 두 쪽(한 번 넘기면 다음 두 쪽)

## 새 페이지 추가 순서

1. 정지 컷(9:16) 확정 → 레이어 PNG/JPG 준비
2. `assets/{id}/`에 이미지 넣기
3. `pages/_template.json`을 복사해 `pages/{id}.json` 작성
4. `manifest.json`의 `pages` 배열에 id 추가
5. 이전/다음 페이지 JSON의 `prev` / `next` 연결
6. `/web/book/?p={id}`로 확인

## 페이지 JSON 요약

| 필드 | 설명 |
|------|------|
| `id` | 파일명과 동일 |
| `kind` | `scene` \| `custom` |
| `text` | 하단 캡션 문장 |
| `prev` / `next` | 인접 페이지 id (`cover`는 `/`로 이동) |
| `assetBase` | 기본 `./assets/{id}/` |
| `layers[]` | `src`, `role`(bg/char/prop), `pos`, `anims`, `draggable`, `sfx`, `z` |

## 애니 레시피 (`anims.css`)

`breathe` · `tilt-sniff` · `wiggle` · `wiggle-slow` · `cloud-drift` · `sparkle`

표지 전용(왕관 미끄러짐, 귀 띠용, 타이틀 ㅗ 모프 등)은 레시피에 넣지 않고 표지 코드에 둡니다.

## 원본 작업 경로

- 배포: `web/book/`
- 애니 원본: `동화/애니/{장면}/` (표지는 `동화/애니/표지/`)
