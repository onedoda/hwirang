# 방울이 레이어 애니

사용자 분리본 기준: `캐릭터/왕관 안쓴 방울이_크래용.jpg` + `캐릭터/방울이 왕관_크래용.jpg` (배경 투명 컷아웃).

## 동작
- 꽃향기 맡듯 살짝 기울임 (`banguli-lean`)
- 왕관이 이마 앞으로 흘러내리되 **눈은 가리지 않음** → 고개 튕겨 다시 쓰기 (`banguli-crown-slip` + `banguli-head-flick`)

## 레이어
- `assets/layer_banguli.png` — 몸(왕관 없음, 얼굴 정원)
- `assets/layer_banguli_crown.png` — 왕관만

## 마크업
```html
<div class="banguli">
  <img class="banguli-body" src="assets/layer_banguli.png" alt="방울이" />
  <img class="banguli-crown" src="assets/layer_banguli_crown.png" alt="" />
</div>
```

## 사용
```html
<link rel="stylesheet" href="banguli-anim.css" />
```

미리보기: `index.html`  
배포 경로: `web/anims/banguli/`

## 재생성
```bash
cd web/assets/_imgtool
node _rebuild_banguli_from_user.mjs
```
