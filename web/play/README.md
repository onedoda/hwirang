# 같이 놀기 (`/web/play/`)

표지「시작하기」→「같이 놀기」진입. 9:16 맞춤 HTML (북 엔진과 별도).

| 경로 | 게임 | 주인공 |
|------|------|--------|
| `/web/play/` | 허브 | — |
| `/web/play/scent` | 꽃향기 따라가기 | 방울이 |
| `/web/play/acorn` | 도토리 모으기 | 토리 |
| `/web/play/pattern` | 꽃무늬 입히기 | 요니 |
| `/web/play/color` | 색칠하기 | 스케치 선택 |

자산: `web/assets/layer_*` 재사용. 색칠 스케치: `web/play/coloring/`. SFX: `sfx.js`.  
공통 탭 피드백: `shared.js` (`PlayShared`) → `main.js`에서 로드.

### 색칠하기
- 전용 선화만 사용(본문 배경 JPG 금지). 고른 뒤 **한 장만** 로드
- 페인트=탭 영역 채우기(선=장벽). 크래용=지나간 곳만. 지우개=지나간 곳만 지움. 크래용·지우개는 굵기 4단. 세로는 도구가 아래, 가로·PC는 같은 9:16 창을 오른쪽에 두고 도구를 그 창에. 버퍼 폭 ≤800px · DPR≤2
- 목록: `coloring/catalog.json`
