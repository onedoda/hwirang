# 햇님·달님 레이어 애니

## 동작
- 햇님↔달님 비례 연동 드래그 (숨김=빼꼼 · 하늘에서는 중앙 쪽)
- 햇님 숨김: 왼쪽 두 나무 사이 덤불 위 빼꼼 (`left:24%` / `top:53.8%`)
- 달님 숨김: 맨 오른쪽 초록 덤불 위 빼꼼 (`left:94%` / `top:52.4%`)
- 햇님: 지그재그 크래용 산란광 8개 + 은은한 글로우(밝기 낮음)
- 달님: 번쩍임 없이 옅은 달빛 오라
- 달님은 불투명 초승달만(산란광 없음)
- `layer_horizon_front.png` 뒤에 배치

## 레이어
- `assets/layer_sun.png`
- `assets/layer_moon.png` (좌우 반전 확정본)
- `assets/layer_horizon_front.png`

## API
```js
ToriSunMoonAnim.mount({
  phone: '#cover',
  sun: '#charSun',
  moon: '#charMoon',
  sfx, // unlock/pick/startDrag/stopDrag/drop
  onChange(t), // 0=낮(햇님 뜸) · 1=밤(달님 뜸) — 드래그 중 연속
  onSnap(t, kind), // 드래그가 움직인 뒤 손을 떼면. 끝까지 올려도 호출. 표지는 t가 낮으로 바뀌면 닭울음, 밤으로 바뀌면 부엉이
});
```

표지 세계 상태: `t` → `--night` (하늘 교차·ground 밝기). 스와이프 배경전환 없음.

배포 경로: `web/anims/sun-moon/`
