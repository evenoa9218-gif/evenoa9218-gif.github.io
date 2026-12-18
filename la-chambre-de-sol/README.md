# La Chambre de Sol — 솔의 방

파리지앵 프라이빗 아틀리에, 「La Chambre de Sol — 솔의 방」의 PC 웹 / 아이폰 홈 화면 앱(PWA) 배포 저장소입니다.

- **Live**: https://evenoa9218-gif.github.io/la-chambre-de-sol/
- **입구**: 실사 문을 탭하면 열리며 3연 아치 아카이브로 들어갑니다.
- **방**: 향수장 Le Cabinet · 옷장 L'Armoire · 미싱 공방 L'Atelier
- **아이폰 홈 화면 앱**: Safari에서 위 주소를 연 뒤 **공유 → 홈 화면에 추가**

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 살롱 전체 (입구 · 3연 아치 · 향수장 · 옷장 · 공방, 페이드 전환, 60fps 줌·팬, 세로 화면 전용 프레이밍) |
| `cabinet.css` | 프렌치 살롱 톤의 캐비넷 핫스팟·바텀시트/사이드 드로어 스타일 |
| `cabinet.js` | 3개 캐비넷 상세·관리 (컬렉션·상세·검색/필터·추가/수정/삭제·코디·위시 분석·공방 아카이브·라이트박스) |
| `room-data.js` | 시드 데이터 (향수 2 · 옷장 10 + 위시 3 · 공방 예시 4) — 블로그 자동연동은 이 배열에 추가 |
| `manifest.webmanifest` | PWA 매니페스트 (`standalone`, `#F5F0E6`, 아이콘) |
| `sw.js` | 핵심 셸만 프리캐시 + 첫 요청 시 런타임 캐시 Service Worker |
| `assets/` | WebP 플레이트 6장 + 앰비언트 5장 + PWA 아이콘 3종 |
| `assets/items/` | 향수 보틀 2 · 블로그 갤러리 28장 · 발레복 위시 사진 3장 |

모든 경로는 상대경로(`./`, `assets/...`)라서 GitHub Pages 하위 경로(`/la-chambre-de-sol/`)와 피클 미니앱 폴더 어디에서나 동일하게 동작합니다.

## 저장 키 (localStorage, 아이템별)

- 향수: `lcs.pf.<id>` (삭제 표시 `{id, deleted:true}`) — `status`: `owned`(소장 · 가운데 24칸 돔형 아치) · `wish`(위시 · 오른쪽 선반 6칸) · `sampled`(시향 · 왼쪽 선반 6칸), `slot`: 구역별 칸 번호(소장 0~23, 위시·시향 0~5)
- 옷장: `bc.item.<id>` · `bc.wish.<id>` · `bc.coord.<id>` · `bc.settings` · `bc.current` · `bc.analysis`
- 공방: `at.item.<id>`
