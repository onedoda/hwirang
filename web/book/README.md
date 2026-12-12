# 토리와 친구들 — 북 엔진

**기본 작업 방식(확정).** 동화 본문 웹은 사용자가 다시 말하지 않아도 항상 이 구조로 만든다.  
장면마다 HTML을 새로 만들거나 React/웹앱으로 올리지 않는다.

- 표지(`/`)는 `kind: "custom"` — 특수 연출이라 맞춤 HTML 유지
- 본문 장면은 `kind: "scene"` — 레이어·문장·애니만 JSON에 적음
- 셸: `/web/book/?p=페이지id`
- 표지 메뉴「토리 이야기」→ `/web/story/` 편 허브
- 「토리와 예쁜 사자」`/web/book/?p=p01` (`ep1`, `p01`–`p12` + 끝 `p25`). `p01`은 제목 + `pack: "tori"` · `pack: "yeppeuni"`
- 「요니의 꽃향기」`/web/book/?p=p13` (`ep2`, `p13`–`p24` + 끝 `p26`). `p13`은 제목 + `pack: "tori"` · `pack: "yoni"`
- 끝 페이지(`p25`/`p26`): 토리·요니·방울이(`pack: banguli`) 나란히 + 캡션 `끝!`
- 화수 표기 없음. 맨 앞에서 뒤로·맨 끝에서 앞으로 넘기면 `/web/story/`
- 나머지 편은 허브에 자리만 (준비 중)
- 엔진은 `?p=`로 **해당 에피소드 `story[]`만** 로드 (`manifest.episodes`)
- 넘김: 가장자리 탭, 또는 왼쪽/오른쪽 가장자리로 스와이프. 책장이 넘어가는 회전
- 세로(폰·패드)는 한 쪽에 그림과 캡션. 가로(폰·패드)와 PC는 왼쪽 그림, 오른쪽 캡션만 가운데 정렬. 초록 겉표지 없음(세로·홈화면 바로가기 포함). 가로는 세로 높이에 맞춰 9:16 두 쪽(한 번 넘기면 다음 장면)

## 연재 폴더 규칙

| 종류 | 경로 |
|------|------|
| 쪽 이미지 | `assets/ep{n}/{pageId}/` (예: `assets/ep1/p02/`) |
| 나레이션 | `audio/ep{n}/` — `title`·`body`·`end`(+`-en`) mp3 |
| 페이지 JSON | `pages/{pageId}.json` — `assetBase`: `./assets/ep1/pXX/` · `text`/`textEn` |
| 큐·메타 | `manifest.json` → `episodes[].audio.ko|en` (`title`/`body`/`end`) |

나레이션·페이지 싱크는 **페이지 JSON이 아니라 manifest**에만 둔다.

## 한/영 전환 (확정)

- UI: 책 상단 오른쪽 **「가/A」** 버튼(음성 버튼 왼쪽) → 캡션·제목·나레이션 트랙 전환
- 캡션: `pages/{id}.json`의 `text`(한) / `textEn`(영). 제목 쪽은 `heading.lines` / `heading.linesEn`
- 선호 언어: `localStorage` 키 `tori-book-lang` (`ko`|`en`)
- 영어 오디오가 아직 없으면 캡션만 바뀌고 스피커는 「나레이션 준비 중」

## 나레이션 (에피소드 · 한/영 · 3구간)

구간: **타이틀(아이)** · **본문(엄마)** · **끝(아이)**. 언어마다 파일 3개.

```json
"audio": {
  "ko": {
    "title": { "src": "./audio/ep1/title.mp3", "page": "p01" },
    "body": {
      "src": "./audio/ep1/body.mp3",
      "cues": [
        { "t": 0, "page": "p02" },
        { "t": 12.4, "page": "p03" }
      ]
    },
    "end": { "src": "./audio/ep1/end.mp3", "page": "p25" }
  },
  "en": {
    "title": { "src": "./audio/ep1/title-en.mp3", "page": "p01" },
    "body": { "src": "./audio/ep1/body-en.mp3", "cues": [/* … */] },
    "end": { "src": "./audio/ep1/end-en.mp3", "page": "p25" }
  }
}
```

- `body.cues[].t`: **본문 파일** 절대 시각(초). 타이틀·끝은 `page`만
- 재생: 타이틀 끝 → 본문 → 본문 끝 → 끝 쪽 → 정지. 본문이 없으면 타이틀에서 정지, 끝은 끝 쪽에서 재생
- 수동 넘김 시 해당 구간 파일로 바꾸고 그 쪽 큐로 시크
- UI: 가/A + 스피커·속도. 선호 `tori-narration` · 언어 `tori-book-lang`
- 엔진: `engine/narration.js` + `engine/book.js`
- 구간·언어는 준비된 것만 등록(`body` 생략·`en: null` 가능). 없으면 「나레이션 준비 중」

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
| `text` / `textEn` | 캡션 문장 한/영 (상자 프레임 없음 · `.book-caption` 흰 윤곽). 의성어는 꽃무늬 핑크, 의태어는 꽃무늬 하늘색, 글자 위 점(`.book-sound`). `caption.align`: `bottom`(기본) / `sky` / `sky-left` / `sky-split` |
| `heading.lines` / `linesEn` | 제목 쪽 한/영 줄 |
| `caption` | 선택. `{ "align": "sky" }` 하늘 · `sky-left` 좌상단 · `sky-split` 은 전체 `text`/`textEn`을 가로 폭에 맞춰 위 2줄 채운 뒤 나머지는 왼쪽. 필요 시 `full`/`left`(·`fullEn`/`leftEn`)로 수동 지정 |
| `prev` / `next` | 인접 페이지 id (`cover`는 `/`로 이동, `story`는 편 허브) |
| `assetBase` | `./assets/ep{n}/{id}/` |
| `layers[]` | `src`, `role`(bg/char/prop), `pos`, `anims`, `draggable`, `sfx`, `z`, `pack`, `effect`(`spike-burst`=다색 뾰족구름 확산) |

## 공용 자산 (`assets/shared/` · `동화/애니/소품|토리표정|요니표정`)

에피소드마다 다시 그리지 말고 재사용.  
`assetBase`가 `./assets/ep2/pXX/`이면 소스는 `../shared/파일명` (`assets/ep2/shared/` — 원본 `assets/shared/`와 동기).

- 소품: 은행·밟힌은행·발냄새선(`prop_stink_wiggle`+`stink-spread`)·눈물·당황땀방울(`prop_sweat_drop`+`sweat-drip`)·꽃·향기·발향기·충격·하트·관객실루엣(`prop_audience_cheer`)·요니꽃무늬(`prop_yoni_pattern_XX`+`bloom-in`)
- 토리표정: cry / surprise / happy
- 요니표정: worry / smile / eat(`layer_yoni_eat` 몸은 무늬 2개만·나머지는 패턴 오버레이로 피어남)

## 애니 레시피 (`anims.css`)

`breathe` · `tilt-sniff` · `wiggle` · `wiggle-slow` · `cloud-drift` · `sparkle` · `bounce-walk` · `shake-cry` · `pop` · `float-up` · `scurry` · `bloom-in`(+`bloom-d1`…`d10` 순차 딜레이) · `stink-spread` · `point-arrow` · `sweat-drip`(+`sweat-d1`…`d3`) · `effect: spike-burst`(뾰족 다색구름 확산)

표지 전용(왕관 미끄러짐, 귀 띠용, 타이틀 ㅗ 모프 등)은 레시피에 넣지 않고 표지 코드에 둡니다.

## 캐시 버전

`engine/book.js`의 `CACHE_BUST`와 `index.html`의 `?v=`(book/narration/css)를 **같은 값**으로 올린다.

## 원본 작업 경로

- 배포: `web/book/`
- 애니 원본: `동화/애니/{장면}/` (표지는 `동화/애니/표지/`)
