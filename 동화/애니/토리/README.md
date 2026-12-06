# 토리 레이어 애니

## 동작
- 도토리 든 채 미세 숨쉬기 (`tori-breathe`)
- 양쪽 귀 띠용 (`tori-ear-l/r-twang`)

## 레이어
- `assets/layer_tori.png` — 얼굴·몸(귀 없음)
- `assets/layer_tori_ear_l.png` / `layer_tori_ear_r.png`

## 마크업
```html
<div class="tori">
  <img class="tori-ear tori-ear-l" src="assets/layer_tori_ear_l.png" alt="" />
  <img class="tori-ear tori-ear-r" src="assets/layer_tori_ear_r.png" alt="" />
  <img class="tori-face" src="assets/layer_tori.png" alt="토리" />
</div>
```

배포 경로: `web/anims/tori/`
