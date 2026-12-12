# 1화 나레이션

에피소드당 **언어별 낭독 파일**을 둡니다.

| 파일 | 설명 |
|------|------|
| `narration.mp3` | 한국어 낭독 (배포용) |
| `narration-en.mp3` | 영어 낭독 (배포용 · 녹음 후 반영) |

## 큐 작성

`web/book/manifest.json` → `episodes[ep1].audio`

- 한국어: `src` + `cues` (레거시 flat)
- 영어: `en.src` + `en.cues`

```json
{
  "src": "./audio/ep1/narration.mp3",
  "cues": [{ "t": 0, "page": "p01" }, { "t": 12.4, "page": "p02" }],
  "en": {
    "src": "./audio/ep1/narration-en.mp3",
    "cues": [{ "t": 0, "page": "p01" }, { "t": 12.4, "page": "p02" }]
  }
}
```

- `t`: 해당 언어 오디오 **절대 시각(초)**
- `page`: 그 시각부터 보여줄 페이지 id
- 쪽 순으로 `t`가 증가해야 함
- 더빙 후 실제 타임스탬프로 교체 (지금 값은 placeholder)
- 파일이 없으면 스피커는 보이되 「나레이션 준비 중」

## 제작 팁

1. 쪽 문장 확정(`text` / `textEn`) → 언어별로 한 번에 녹음
2. 편집기에서 쪽 시작 시각 기록
3. `cues` / `en.cues` 갱신 후 `/web/book/?p=p01`에서 가/A·스피커로 확인
4. 원본 wav 등 대용량 raw는 저장소에 넣지 말 것 — 배포는 mp3만
