# La Chambre de Sol — 솔의 방

파리지앵 프라이빗 아틀리에, 「La Chambre de Sol — 솔의 방」의 PC 웹 / 아이폰 홈 화면 앱(PWA) 배포 저장소입니다.

- **Live**: https://evenoa9218-gif.github.io/la-chambre-de-sol/
- **입구**: 실사 문을 탭하면 열리며 3연 아치 아카이브로 들어갑니다.
- **방**: 향수장 Le Cabinet · 옷장 L'Armoire · 미싱 공방 L'Atelier
- **아이폰 홈 화면 앱**: Safari에서 위 주소를 연 뒤 **공유 → 홈 화면에 추가**

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 살롱 전체 (입구 · 3연 아치 · 향수장 · 옷장 · 공방, 페이드 전환, 60fps 줌·팬) |
| `manifest.webmanifest` | PWA 매니페스트 (`standalone`, `#F5F0E6`) |
| `sw.js` | 정적 플레이트 캐시 Service Worker (오프라인에서도 열림) |
| `assets/` | WebP 플레이트 6장 + 앰비언트 5장 + PWA 아이콘 3종 |

모든 경로는 상대경로(`./`, `assets/...`)라서 GitHub Pages 하위 경로(`/la-chambre-de-sol/`)와 피클 미니앱 폴더 어디에서나 동일하게 동작합니다.
