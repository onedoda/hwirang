# 은행잎 레이어 애니

## 동작
- 오른쪽 큰 노란 나무에 매달려 **흔들흔들** (은은한 루프)
- 드래그로 떨어뜨리면 **오른쪽 나무 아래 잔디** 고정 위치(`left:84%` / `top:72%`)로 착지 → 흔들림 정지
- 다시 드래그해 나무 수관 근처에 놓으면 걸림 + 흔들림 재개
- 위치·상태 `localStorage` 기억

## 레이어
- `assets/layer_ginkgo_leaf.png` (줄기 위 · 잎몸 아래, 표지 톤 크래용)
- 걸림 위치: `left:90%` / `top:48%` (오른쪽 노란나무)

## 마크업
```html
<div class="ginkgo-leaf is-hung" id="ginkgoLeaf" data-char="ginkgo" aria-label="은행잎">
  <img class="ginkgo-leaf-face" src=".../layer_ginkgo_leaf.png" alt="" draggable="false" />
</div>
```

## API
```js
ToriGinkgoAnim.mount({
  phone: '#cover',
  leaf: '#ginkgoLeaf',
  sfx, // unlock/pick/startDrag/stopDrag/drop
  onChange(state, reason), // state.mode: hung=기본계절·새소리 · fallen=가을·가을 바람
});
```

표지 세계 상태: `hung` → meadow ground, `fallen` → forest ground. 스와이프 배경전환 없음.

배포 경로: `web/anims/ginkgo/`
