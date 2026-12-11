# 타이틀 애니 자산 (`동화/애니/타이틀`)

「토리와 친구들」 타이틀 루프 애니를 **다른 페이지에서도 재사용**하기 위한 모듈입니다.

## 포함 동작
- 「토」ㅗ : 일반 → 입꼬리로 휘어짐 (디졸브 없음)
- 「와」왕관 보석 반짝임
- 「친」ㄴ 요니 꿈틀

## 폴더
```
타이틀/
  tori-title-anim.css
  tori-title-anim.js
  index.html          ← 단독 미리보기
  assets/
    title_base_holes.png
    title_o_from_title.png
    title_yoni_from_title.png
    title_layout.json
  README.md
```

## 다른 페이지에서 쓰기

```html
<link rel="stylesheet" href="../타이틀/tori-title-anim.css" />
<div id="titleMount"></div>
<script src="../타이틀/tori-title-anim.js"></script>
<script>
  ToriTitleAnim.mount("#titleMount", {
    assetBase: "../타이틀/assets/",
  });
</script>
```

### API
- `ToriTitleAnim.mount(target, { assetBase })` → `{ el, ready, destroy(), restart() }`
- `target`: 요소 또는 CSS 선택자
- `assetBase`: 이미지 폴더 경로 (기본 `./assets/`)

## 주의
- 타이틀 디자인 잠금 규칙 유지 (`토리와친구들_지침서.md`)
- 표지 페이지(`동화/애니/표지/`)도 이 모듈을 불러 사용합니다
