# 소품 (공통)

동화 본문·에피소드에서 자주 쓰는 **투명 PNG 소품**.  
원본 여기, 배포 `web/anims/props/` · 북 공용 `web/book/assets/shared/`.

## 자산

| 파일 | 용도 |
|------|------|
| `prop_ginkgo_fruit.png` | 은행 열매 1개 |
| `prop_ginkgo_fruit_pile.png` | 은행 열매 더미 |
| `prop_ginkgo_leaf_pile.png` | 바닥에 쌓인 은행잎 더미 |
| `prop_ginkgo_squish.png` | 밟힌 은행 열매 |
| `prop_stink.png` | 고악한 냄새 구름(구형·비권장) |
| `prop_stink_wiggle.png` | 발 냄새 산란선(햇님 지그재그 산란광 동형·칙칙한 올리브) |
| `prop_tori_feet.png` | 토리 발 클로즈업 |
| `prop_tears.png` | 큰 눈물(비권장·구형) |
| `prop_tear_dot.png` | 눈가 작은 눈물 한 방울 |
| `prop_sweat_drop.png` | 당황 땀방울(크래용·`sweat-drip`) |
| `prop_flower_pink.png` / `prop_flower_blue.png` | 꽃 |
| `prop_scent.png` | 꽃향기 소용돌이 |
| `prop_scent_feet.png` | 발에서 나는 향기 |
| `prop_impact.png` | 푹! 충격 |
| `prop_hearts.png` | 고마움·우정 |
| `prop_scurry_feet.png` | 지나침 속도선·먼지구름 (글씨·발바닥 없음) |
| `prop_thought_meadow.png` | 생각 구름 — 꽃밭에 나간 예쁜이 상상 |
| `prop_thought_trail.png` | 생각 구름 꼬리(작은 구름 2~3개) |
| `prop_map_arrow.png` | 지도 목적지 화살표 (무대로) |

## 북 JSON

`assetBase`가 `./assets/ep2/pXX/`일 때:

```json
{ "id": "stinkFeet", "src": "../shared/prop_stink_wiggle.png", "role": "prop", "pos": { "left": 30, "top": 58, "width": 26 }, "anims": ["stink-spread"] }
```
