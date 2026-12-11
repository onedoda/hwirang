# web/anims — 배포용 레이어 애니 자산

원본: `동화/애니/`. 상세·규칙은 `동화/애니/README.md` 참고.

| 폴더 | 모듈 |
|------|------|
| `banguli/` | `banguli-anim.css` |
| `tori/` | `tori-anim.css` |
| `yoni/` | `yoni-anim.css` |
| `sun-moon/` | `sun-moon.css` + `sun-moon.js` (`ToriSunMoonAnim`) |
| `clouds/` | `cloud-drift.css` |
| `ginkgo/` | `ginkgo-anim.css` + `ginkgo.js` (`ToriGinkgoAnim`) |
| `props/` | 공통 소품 PNG (은행·꽃·향기·눈물 등) |
| `tori-expr/` | 토리 표정 전신 (cry/surprise/happy) |
| `yoni-expr/` | 요니 표정 전신 (worry/smile/eat) |
| (`../title/`) | `tori-title-anim.css/js` (`ToriTitleAnim`) |

## 동기화

원본을 고친 뒤 배포본에 복사:

```bash
node web/assets/_imgtool/sync_anims.js
```

미리보기만: `node web/assets/_imgtool/sync_anims.js --dry`  
빌드 파이프라인에 넣지 않는다 — 필요할 때 수동 실행.
