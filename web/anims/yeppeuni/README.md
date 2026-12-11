# 예쁜이 레이어 애니

춤 좋아하는 사자 **예쁜이**.

## 동작
- 기본: 몸 미세 숨쉬기 + 살짝 좌우 기울기 (`yeppeuni-breathe`)
- **춤(`is-dance`)**: 폴짝 홉 + 샤방 반짝 (`yeppeuni-dance-hop` · `yeppeuni-sparkle-twinkle`) — 본문 p02 등

## 레이어
- `assets/layer_yeppeuni.png` — 전신(앉은 포즈, 투명 배경)
- `assets/layer_yeppeuni_dance.png` — 한 발 들고 춤추는 포즈(투명 배경)
- `assets/layer_yeppeuni_sparkle.png` — 샤방 별빛 오버레이(투명 배경)

## 마크업
```html
<!-- 기본 -->
<div class="yeppeuni">
  <img class="yeppeuni-face" src="assets/layer_yeppeuni.png" alt="예쁜이" />
</div>

<!-- 춤 -->
<div class="yeppeuni is-dance">
  <img class="yeppeuni-sparkle" src="assets/layer_yeppeuni_sparkle.png" alt="" />
  <img class="yeppeuni-face" src="assets/layer_yeppeuni_dance.png" alt="예쁜이" />
</div>
```

북 엔진: `"pack": "yeppeuni", "variant": "dance"`

배포 경로: `web/anims/yeppeuni/`

원작 참고: `캐릭터/예쁜이_크래용.jpg`
