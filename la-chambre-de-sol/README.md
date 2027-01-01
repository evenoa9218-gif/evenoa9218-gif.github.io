# La Chambre de Sol — 솔의 방

파리지앵 프라이빗 아틀리에, 「La Chambre de Sol — 솔의 방」의 PC 웹 / 아이폰 홈 화면 앱(PWA) 배포 저장소입니다.

- **Live**: https://evenoa9218-gif.github.io/la-chambre-de-sol/
- **입구**: 실사 문을 탭하면 열리며 3연 아치 아카이브로 들어갑니다.
- **방**: 향수장 Le Cabinet · 옷장 L'Armoire · 미싱 공방 L'Atelier · 북커버 책 선반 La Bibliothèque de Couvertures
- **아이폰 홈 화면 앱**: Safari에서 위 주소를 연 뒤 **공유 → 홈 화면에 추가**

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 살롱 전체 (입구 · 3연 아치 · 향수장 · 옷장 · 공방 · 북커버 책 선반, 페이드 전환, 60fps 줌·팬, 가로 16:9 ↔ 세로 9:16 자동 전환) |
| `cabinet.css` | 프렌치 살롱 톤의 캐비넷 핫스팟·바텀시트/사이드 드로어 스타일 |
| `cabinet.js` | 3개 캐비넷 + 북커버 책 선반 상세·관리 (컬렉션·상세·검색/필터·추가/수정/삭제·코디·위시 분석·공방 아카이브·북커버 일러스트·라이트박스) |
| `room-data.js` | 시드 데이터 (향수 3 · 옷장 10 + 위시 3 · 공방 18 = 예시 4(`at01`~`at04`, `sample`) + 실제 작품 14(`at05`~`at18` — 북커버 12권 · 노트북 케이스 2종 `at07`·`at18`)) — 블로그 자동연동은 이 배열에 추가 |
| `manifest.webmanifest` | PWA 매니페스트 (`standalone`, `#F5F0E6`, 아이콘) |
| `sw.js` | 핵심 셸만 프리캐시 + HTML/JS/CSS 네트워크 우선, 이미지 런타임 캐시 Service Worker (판 번호는 파일의 `CACHE`) |
| `sol-studio.js` | 사진 보정 모듈 — 추가·수정 화면을 열 때만 받음 (v50) |
| `DESIGN.md` · `CLAUDE.md` | 이 사이트의 화면 원칙 · 작업 안내 (확인 도구는 저장소의 `tools/sol`, `/verify-sol`) |
| `assets/` | WebP 플레이트 7장(가로 1344×756) + 세로 9:16 플레이트 7장(`*-portrait.webp`, 756×1344) + PWA 아이콘 3종 (앰비언트 배경은 `index.html`의 CSS 그라디언트) |
| `assets/atelier/` | 공방 실제 작품 14종의 WebP 70장 — 작품마다 대표 누끼(`*-cutout`) 1장 + 상세 사진 3~6장. 북커버 사진 규격은 저장소의 `tools/sol/spec.json`. `iceblue-bookcover-unfolded.webp`는 v49에서 화면에서 뺀 사진 |
| `assets/audio/` | `salon-ambient.mp3` — 살롱 앰비언트(드뷔시·쇼팽풍 클래식 피아노 61초, 96kbps, 727KB, 시작 1.5초 페이드인 · 끝 2초 페이드아웃 루프) (v23) |
| `assets/items/` | 향수 보틀 3 · 블로그 갤러리 40장 (`g01`~`gNN`, 800px 안팎 · `loading="lazy"`) · 발레복 위시 사진 3장(`wish/`) |

모든 경로는 상대경로(`./`, `assets/...`)라서 GitHub Pages 하위 경로(`/la-chambre-de-sol/`)와 피클 미니앱 폴더 어디에서나 동일하게 동작합니다.

> 피클 미니앱은 페이지(`index.html`)와 함께 폴더 내 파일을 **최대 80개**까지 올립니다. v35에서 **솔의 방 피클 미니앱(`18d87afc-…`)은 삭제**되어 이제 GitHub Pages 웹사이트 전용으로만 운영합니다. v33~v34에서 등록한 노트북 케이스(`at07`) 제품컷 4장은 미니앱 한도 때문에 `room-data.js`에 WebP data-URI로 인라인했고, v35에서 아이스블루 북커버(`at08`)는 `assets/atelier/`에 WebP 파일 4장, v36에서 실버 자카드 실크 북커버(`at09`)·로즈 플로럴 테리 북커버(`at10`) 제품컷 8장, v38에서 하트 퀼팅 도트 북커버(`at11`) 제품컷 5장, v39에서 보타니컬 애니멀 뜨왈 북커버(`at12`) 제품컷 5장 · 도트 북커버 수정본/뒷날개 펼침 2장 · 기존 북커버 5종 뒷날개 펼침 5장, v40에서 화이트 부클 하트 퀼팅 북커버(`at13`) 제품컷 5장을 `assets/atelier/`에 추가했습니다(현재 파일 111개 — 미니앱은 삭제되어 한도와 무관). v32에서 세이지 도트 체크 북커버 제품컷 4장(`sage-bookcover-*.webp`)이 늘었습니다. v23에서 살롱 앰비언트 `assets/audio/salon-ambient.mp3` 1개가 늘었습니다. v21에서 불리 갤러리 사진을 넣으며, 상세 그리드가 340px 썸네일(`tNN.jpg`) 대신 본 사진(`gNN.jpg`, `loading="lazy"`)을 그대로 쓰도록 바꿔 예전 썸네일 28장을 정리했습니다(북커버 플레이트 2장을 넣을 때는 발레복 위시 사진 3장을 data-URI로 옮겨 자리를 만들었습니다).

> **v50부터** `room-data.js`·`cabinet.css`에 data-URI로 들어 있던 사진 7장(발레복 위시 3장 · 노트북 케이스 4장)과 뜨왈 타일을 `assets/` 파일로 떼어 냈습니다. 위아래의 인라인·80개 한도 설명은 지난 기록입니다.

## 애플 디자인 리뷰 반영 (v24)

- **향수 칸 첫 탭 확대:** 폰에서 향수 칸이 손끝(40px)보다 작게 보이면, 첫 탭은 그 칸 둘레로 확대만 하고 칸이 48px이 된 뒤의 탭에서 열립니다. 마우스·키보드는 그대로 바로 엽니다.
- **뒤로가기:** 방마다 주소 끝에 `#archive` `#cabinet` `#armoire` `#atelier` `#bookcovers`가 붙어 기록 한 칸이 됩니다(입구는 비어 있음). 향수 크게 보기·시트·사진 보기·확대 겹창도 하나에 한 칸이고, 앱 단추(✕·닫기·Esc)로 닫으면 그 칸을 지웁니다. 브라우저 뒤로가기·아이폰 가장자리 밀기는 위 겹창부터 닫고, 그다음 앞 방으로 갑니다.
- **그림 속 가짜 메뉴:** 향수장(가로·세로)의 COLLECTIONS · L'ATELIER · HISTOIRE / DÉCOUVRIR · RECHERCHE · PANIER (0), 공방 세로의 ARCHIVE · SAVOIR-FAIRE · WORKSHOP · COLLECTION, 공방 가로의 SEARCH / CART · 메뉴 줄 · FR / KR · DISCOVER THE WORKSHOP ↘, 옷장 가로의 메뉴 줄·돋보기 · EXPLORE THE COLLECTION → · 01 / 04 쪽 표시를 벽 색으로 지웠습니다(위아래 벽 픽셀 세로 보간). 입구 맨 위 띠의 L'ARMOIRE · LE CABINET · L'ATELIER는 지우지 않고 그 자리에 진짜 버튼을 얹어 각 방으로 바로 갑니다.
- **오타:** 향수장 부제 「향수 아틀리애」의 「애」를, 같은 그림 글꼴로 된 공방 세로 판의 「에」 글자를 떼어 크기만 맞춰 옮겨 붙였습니다(가로·세로 둘 다). 공방 가로 판의 깨진 부제(「라뜰리에 — 미싱 공방 이가이브」)는 공방 세로 판의 「라틀리에 — 미싱 공방 아카이브」 줄을 같은 방법으로 옮겨 바로잡았습니다.
- 바뀐 판 5장(`perfume` · `perfume-portrait` · `atelier` · `atelier-portrait` · `armoire`)은 `?v=2`로 옛 캐시를 우회합니다. 파일 수는 그대로입니다.
- **방 전환:** 누르는 순간 아래 방 메뉴·뒤로 단추·방 단추가 먼저 바뀌고, 방 사이 전환은 280+380ms → 200+260ms(겹침 100ms, 약 0.36초), 아치 줌 전환도 약 0.42초로 줄였습니다. 전환 중에 다른 방을 누르면 버리지 않고 끝나는 즉시 그 방으로 이어 갑니다. 입구 문 열림 장면은 그대로입니다.

## 입구·아카이브 타이포그래피

- 입구(살롱)의 「솔의 방 — 프라이빗 아틀리에」와 3연 아치 아카이브의 「솔의 방 — 전체 아카이브」는 플레이트 이미지에서 걷어내고 `.salon-subtitle` · `.archive-subtitle` HTML 텍스트로 얹었습니다. 두 오버레이는 같은 명조 스타일(굵기·자간·브라스 대시)을 공유합니다.
- 웹(GitHub Pages·PWA)은 Google Fonts의 **Noto Serif KR**(입구·아카이브 문구·안내 힌트 글자만 subset 요청, 400·600)로, 피클 미니앱은 내장 명조 **Hahmlet**으로, 오프라인은 기기 명조(AppleMyungjo · Batang)로 렌더됩니다 (`--font-myeongjo`).
- 글자를 걷어낸 플레이트 6장(`salon` · `salon-open` · `salon-portrait` · `salon-open-portrait` · `archive` · `archive-portrait`)은 `?v=2` 쿼리를 붙여 옛 이미지 캐시(HTTP 캐시 · WebView · SW)를 우회합니다. Service Worker는 이미지를 쿼리까지 포함한 전체 URL로 매칭하므로 `?v=2` 요청이 예전 무쿼리 캐시 항목을 집지 않습니다. 혹시 `?v=2` 경로를 파일 이름의 일부로 보는 WebView에서는 이미지 `error` 시 같은 파일을 쿼리 없는 경로로 한 번만 다시 불러오는 폴백이 있습니다.

## 상세 화면 프렌치 살롱 리디자인 (v11)

- 향수장 · 옷장 · 공방의 개별 상세 화면과 컬렉션 목록·카드·폼을 파치먼트 아이보리(`#FBF7F0` / `#F5EFE4`) · 앤틱 브라스(`#A8874D`) 이중 헤어라인 · 파우더 블루(`#8FA8BA`) 실크 매트와 뜨왈(toile) 패턴으로 통일했습니다. 뜨왈·코너 오너먼트는 CSS SVG data-URI라 새 파일이 늘지 않습니다(미니앱 80개 파일 한도 유지).
- 상세 히어로는 세 방 모두 아치형 몰딩 프레임(Atelier Vitrine) + 브라스 테두리 + 파우더 블루 실크 매트, 구분선은 브라스 다이아몬드 플뢰롱 디바이더, 메타 정보는 2열 `Fiche` 명세표로 정리했습니다.
- 한글 제목·라벨·인용·메모는 `--font-myeongjo`(웹 Noto Serif KR `400;500;600` 전체 unicode-range 링크 — 동적 한글까지 명조로 렌더, 미니앱은 내장 Hahmlet)를 쓰고, 라틴 소제목은 `Bodoni Moda` 이탤릭·스몰캡스로 조판했습니다.
- 옷장 상세에는 `착용 기록`(오늘 입은 날 +1, `wear` · `lastWear`를 기존 `bc.item.<id>` 항목에 저장), 공방 상세에는 `만들고싶은것 → 진행중 → 완성` 3단계 진행 표시를 더했습니다.

## 상세 화면 하늘색 흰 뜨왈 패턴 (v12)

- v11의 기하학 다이아몬드 패턴을 **파우더 블루(`#B3C8D9`) 바탕 + 흰 뜨왈(Toile de Jouy) 무늬**로 교체했습니다. 원본 뜨왈 사진의 세로 442px 반복 주기를 떼어 가로 거울 반복(miroir)으로 이어 붙인 1080×354 WebP 타일(약 31KB)을 `cabinet.css`의 `--lc-toile`에 data-URI(base64)로 넣어 새 파일 없이(미니앱 80개 파일 한도 유지) 적용했습니다.
- 대상: 상세 히어로 아치 매트(`.vt-mat` — 향수장·옷장·공방), 향수 카드 아치(`.pf-arch-in`), 옷장 카드 썸네일(`.sol-card .thumb`), 공방 카드 썸네일(`.at-thumb`), 시트 상단 뜨왈 밴드(`.sol-sheet-toile`), 사진 추가/미리보기(`.sol-photo-drop` · `.sol-photo-frame`).
- `.sol-sheet-toile` 밴드는 같은 타일을 `mix-blend-mode:multiply`로 은은하게 얹어 파치먼트 위에 파우더 블루 뜨왈이 엷게 스며든 톤으로 맞췄습니다.
- 타일 크기는 요소 폭에 맞춰 `--lc-tile`로 조절합니다(히어로 675px → PC 950px, 향수 카드 아치 250/390px, 옷장 썸네일 300/430px, 공방 썸네일 200px, 시트 밴드 420/520px). 타일 왼쪽 절반이 원본 한 주기라 좌측 정렬(`0 72%`) 시 아치 안에 거울 대칭축이 들어오지 않습니다.
- `sw.js` 캐시 버전 `v11` → `v12`.

## 화면 방향 (가로 / 세로)

- 뷰포트가 세로(`innerWidth < innerHeight`)면 9:16 세로 플레이트(`assets/*-portrait.webp`, 756×1344)와 `SOL_GEO.<room>.tall` 좌표를 씁니다.
- 가로(PC · 폰 가로 회전)면 기존 16:9 플레이트(1344×756)와 `SOL_GEO.<room>.wide` 좌표를 씁니다.
- 화면이 회전하면 `applyLayout()`이 플레이트·핫스팟·향수 진열 좌표를 그 자리에서 바꿔 끼웁니다(`html[data-layout="portrait|wide"]`).

## 저장 키 (localStorage, 아이템별)

- 향수: `lcs.pf.<id>` (삭제 표시 `{id, deleted:true}`) — `status`: `owned`(소장 · 가운데 24칸 돔형 아치) · `wish`(위시 · 오른쪽 선반 6칸) · `sampled`(시향 · 왼쪽 선반 6칸), `slot`: 구역별 칸 번호(소장 0~23, 위시·시향 0~5)
- 옷장: `bc.item.<id>` · `bc.wish.<id>` · `bc.coord.<id>` · `bc.settings` · `bc.current` · `bc.analysis`
- 공방: `at.item.<id>`

## 북커버 책 선반 La Bibliothèque de Couvertures (v14)

- 공방(`atelier`)의 `북커버` 카테고리(`AT.items` 중 `cat === '북커버'`)를 4단 × 4칸 = 16칸 선반에 **표지 정면**으로 자동 진열하는 방(`data-room="bookcovers"`)을 추가했습니다.
- 플레이트는 확정 디자인 `design-bookcover-shelf-v5-empty.png`(1344×756)와 그것을 `images --edit`으로 9:16 세로(756×1344)로 리컴포즈한 판이며, `assets/bookcovers.webp` · `assets/bookcovers-portrait.webp`로 저장했습니다. 좌표는 `SOL_GEO.bookcovers.{wide,tall}`(cols 4개 · rows 4개 `{y,h}`)로 실측했습니다.
- 사진(`a.photo`)이 있으면 실제 표지 사진을, 없으면 카테고리 팔레트(파우더블루 · 크림골드 · 세이지 · 더스티로즈 · 라벤더 · 파치먼트)와 문양(뜨왈 · 메달리온 · 오지 · 로즈)으로 그린 프렌치 살롱 북커버 SVG(`bcCoverSVG`)를 표시합니다.
- 책을 누르면 스포트라이트로 표지를 크게 보여 주고(아래 캡션 · 「상세 명세 보기」 또는 표지 재탭) 공방 작품 상세(`atDetailHTML`)로 이어집니다. 빈 칸을 누르면 `cat: '북커버'` 새 작품 폼이 열립니다. 공방 방 화면의 「북커버 책 선반 보기」 pill(`#subAction`)과 공방 목록 시트 상단 배너(`.at-shelf-banner`)로 선반에 들어가고, 선반에서는 「북커버 전체 보기」·「＋ 새 북커버 놓기」 pill을 둡니다.
- `sw.js` 캐시 버전 `v13` → `v14`.

## 감각적인 모션 · 스포트라이트 줌 (v15)

- **모션 토큰** — `cabinet.css`·`index.html` `:root`에 `--ease-out` `cubic-bezier(0.23,1,0.32,1)` · `--ease-in-out` · `--ease-drawer` `cubic-bezier(0.32,0.72,0,1)` · `--ease-expo` `cubic-bezier(0.16,1,0.30,1)`와 `--dur-press:140ms` · `--dur-menu:200ms` · `--dur-modal:250ms` · `--dur-sheet-open:480ms` · `--dur-sheet-close:300ms` · `--dur-room:360ms`를 두고, 일회성 `ease`/`.18s` 전환을 모두 토큰으로 바꿨습니다. 터치 기기에서 가짜 호버가 남지 않게 `:hover` 규칙은 `@media (hover:hover) and (pointer:fine)` 안에 두었습니다.
- **상세 시트 열림·닫힘** — 열릴 때 `480ms --ease-drawer`로 묵직하게 올라오고(데스크톱 사이드 드로어 포함), 닫힐 때는 `300ms --ease-out`으로 더 빠르게 내려갑니다. 닫힘 시작과 동시에 `.sol-modal`·시트·`.sol-veil`이 `pointer-events:none`이 되어 뒤 화면 클릭을 삼키지 않습니다. `.sol-veil`도 같은 리듬으로 페이드합니다.
- **방 전환·문 열림** — `fadeThrough`는 짧은 `--ease-out` 크로스페이드(280ms/380ms, 120ms 겹침)에 미세한 `blur(2px)`를 한 스푼 넣어 두 방이 겹칠 때의 어색함을 지웠습니다. 입구 문은 `600ms --ease-expo`로 열립니다. `prefers-reduced-motion`에서는 이동·블러 없이 160–180ms 크로스페이드만 남깁니다.
- **촉각 피드백** — 버튼·칩·탭·카드·핫스팟을 누르면 `140ms --ease-out`으로 `scale(0.97)`. `prefers-reduced-motion`에서는 눌림 축소를 끄고 배경색 변화만 남깁니다.
- **목록→상세** — 화면(view)이 바뀔 때 `.sol-body` 콘텐츠가 살짝 떠오르며 크로스페이드되고, 각 목록을 처음 열 때만 앞 카드 6장에 45–70ms 비균일 스태거가 붙습니다(재방문·필터·검색에는 없음).
- **타이포·마감** — `.sol-h1`·`.sol-title` 큰 명조 제목 자간 `-0.02em` + `text-wrap: balance`, 설명·인용·메모 `text-wrap: pretty`, 숫자 `tabular-nums`.
- **스포트라이트 줌 `.sol-spotlight`** — 향수장(`.pf-niche`·`.pf-shelf`)과 북커버 책 선반(`.bc-slot`)의 **채워진 물건**을 누르면(700ms 고스트 클릭 가드 유지) 시트 대신 그 물건만 화면 중앙에 크게 솟아오릅니다(`--ease-expo` FLIP 줌, 클릭한 물건의 화면 위치에서 확대; 배경은 크림-브라스 비네팅 + `blur(4px)`). 아래 프렌치 캡션에 브랜드·이름·상태 배지·용량/향조(또는 원단/사이즈)와 **「상세 명세 보기」** · **「닫기」**가 있고, 확대된 물건을 한 번 더 탭하거나 배경·✕를 눌러 선반으로 돌아갑니다. 빈 칸은 기존처럼 새 추가 폼이 열립니다. 일러스트 SVG(발레복 등)는 `getBBox()`로 viewBox를 조여 화면 가득 크게 보여 줍니다.
- **상세 히어로 줌** — 상세 시트의 비트리느 히어로(`.sol-detail-hero.vitrine`, 향수·발레복·공방·북커버 공통)는 이제 버튼(`data-act="zoom-hero"`)이라 탭하면 라이트박스 줌(`#solZoom`, z 72)으로 크게 볼 수 있습니다. Escape는 줌 → 스포트라이트 → 블로그 사진 라이트박스 → 시트 순으로 닫습니다.
- **새 파일 없음** — `index.html` · `cabinet.css` · `cabinet.js` · `sw.js` · `README.md`만 수정했습니다(미니앱 파일 수 유지). `sw.js` 캐시 버전 `v14` → `v15`.

## 인앱 스튜디오 사진 보정 SolStudio (v16)

- `work/cutout-lab/`에서 연구·검증한 제품컷 정면·스튜디오 보정 모듈(`SolStudio` v1.0.0, 원본 `work/cutout-lab/web/sol-studio.js`)을 `cabinet.js` 안에 내장했습니다(미니앱 80파일 상한 유지 — 새 파일 없음, 전역 `window.SolStudio`).
- 향수장·옷장·공방 작품 추가/수정 폼에서 **사진을 고르면 바로 자동 보정**됩니다. 종류별 기본: 향수 → 향수병(`bottle`), 공방 북커버·파우치 → 평면(`flat`), 옷장·그 외 공방 → 입체(`object`).
  - **평면**: 4점 원근 펴기 — `SolStudio.suggestQuad`로 모서리를 자동 제안하고, 미리보기 캔버스의 파란 손잡이 4개를 드래그해 미세 조정한 뒤 **「정면 펴기 적용」**(또는 「자동 4점」·「기본 사각형」)을 누릅니다. 자동 제안은 640px 작업 해상도 한계로 2~4px 오차가 있을 수 있어 손잡이 보정을 권장합니다.
  - **입체·향수병**: 자동 조명·화이트밸런스 정돈 + 배경 정리(누끼, 자동 강도 또는 4~60 수동). 배경이 복잡해 누끼가 불규칙 판정되면 자동으로 건너뛰고 **아이보리 스튜디오 카드**(부드러운 접촉 그림자)로 정리합니다.
  - 모든 모드에서 **배경(투명/아이보리 스튜디오)**, **자동 조명·화이트밸런스**, **접촉 그림자**를 켜고 끌 수 있고, 결과는 저장 예산(380,000자) 안의 **고화질 WebP**(미지원 브라우저는 PNG 폴백, 예산 초과 시 해상도 자동 하향)로 저장됩니다. 실패 시 기존 `processPhoto` 방식으로 폴백합니다.
- `sw.js` 캐시 버전 `v15` → `v16`.

## 향수 스포트라이트 종합사진 (v17)

- 향수장 선반(`.pf-niche` · `.pf-shelf`)에서 개별 향수를 누를 때 크게 뜨는 스포트라이트(`.sol-spotlight`) 이미지를 향수병 대신 **해당 블로그 글의 마지막 종합사진**으로 바꿨습니다. `p.summary_image`가 있으면 우선 사용하고, 없으면 `DATA.gallery[p.post_id]` 배열의 마지막 번호를 써서 `assets/items/gallery/<post_id>/g<NN>.jpg`를 띄웁니다(카사블랑카 릴리 → `g20.jpg`, 굿걸곤배드 → `g08.jpg`). 블로그 갤러리가 없는 사용자 직접 추가 향수만 `p.photo` → `p.image` → 누끼 병 SVG 순으로 폴백합니다. 선반의 누끼 향수병과 목록 카드 썸네일은 그대로입니다.
- 종합사진·사용자 사진에는 `.sol-spot-art.is-photo` 스타일을 적용해, 자르지 않고 비율 그대로(`width:auto; height:auto; max-width:100%; max-height:100%; object-fit:contain`) 얇은 앤틱 브라스 테두리(`1px solid rgba(230,207,159,.55)`)·둥근 모서리(`10px`)·깊이감 있는 그림자로 프렌치 살롱 액자처럼 보여 줍니다. 누끼 향수병·북커버 스타일은 기존 그대로입니다.
- 새 파일 없음(`index.html` · `cabinet.css` · `cabinet.js` · `sw.js` · `README.md`만 수정). `sw.js` 캐시 버전 `v16` → `v17`.

## 향수 스포트라이트 종합사진 명시 (v18)

- 굿걸곤배드 스포트라이트가 트레이 단체샷(`g08.jpg`) 대신 블로그 본문 "종합적으로는 이런 느낌의 이미지로 정리!"에 해당하는 세로 콜라주(`g01.jpg`)를 뜨도록 `room-data.js`에 `summary_image`를 명시했습니다(카사블랑카 릴리 → `assets/items/gallery/224508744216/g20.jpg`, 굿걸곤배드 → `assets/items/gallery/224507969971/g01.jpg`). 종합사진이 없는 사용자 추가 향수만 갤러리 마지막 번호 폴백을 씁니다.
- `sw.js` 캐시 버전 `v17` → `v18`.

## 카사블랑카 릴리 스포트라이트 콜라주 교체 (v19)

- 카사블랑카 릴리(`224508744216`) 스포트라이트가 트레이 단체샷(`g20.jpg`) 대신, 가운데 향수병이 들어간 위아래 배열 세로 콜라주(`g01.jpg`)를 뜨도록 `room-data.js`의 `summary_image`를 `assets/items/gallery/224508744216/g01.jpg`로 바꿨습니다(굿걸곤배드 → `g01.jpg`는 v18 그대로).
- `sw.js` 캐시 버전 `v18` → `v19`.

## 전환·팝업 모션 고도화 (v20)

`docs/web-design-motion-playbook.md`(Emil Kowalski · make-interfaces-feel-better · Apple 유체 인터페이스) 기준으로 DM 디자인·모션 자료의 개선안 5가지를 모두 적용했습니다. 새 파일 없이 `index.html` · `cabinet.css` · `cabinet.js` · `sw.js` · `README.md`만 수정했습니다(미니앱 80개 파일 한도 유지).

1. **바텀시트 1:1 손가락 스와이프 닫기 & 인터럽션** — 모바일 바텀시트 상단(손잡이 `.sol-sheet::after`·헤더 `.sol-head`)을 아래로 터치 드래그하면 손가락에 1:1로 `translateY`가 따라오고, 배경 `.sol-veil` 투명도도 드래그 비율(`y / 시트 높이`)만큼 서서히 옅어집니다. 110px 이상 내리거나 빠른 아래 플릭(`vy > 0.55px/ms`)이면 그 자리에서 관성대로 닫히고(300ms `--ease-out`), 그 미만이면 `--ease-expo` 420ms로 제자리 복귀합니다. 위로 끌면 0.22배 탄성 저항. 드래그 도중 다시 잡으면 현재 `translateY`에서 이어가고(인터럽션), 시트 본문 스크롤(`.sol-body`)과는 분리되어(헤더·상단 28px 그립존에서만 시작) `scrollTop > 0`과 충돌하지 않습니다. 헤더 안 버튼(뒤로·닫기)은 드래그를 시작하지 않고 클릭을 그대로 받습니다.
2. **아카이브 → 방 진입 '아치 줌' 전환** (`index.html`) — 아카이브의 3연 아치(`arch-left`/`arch-mid`/`arch-right`)를 누르면 그 아치의 화면 중심(뷰포트 px, `getBoundingClientRect`)을 `transform-origin`으로 삼아, 아카이브가 `scale(1 → 1.06)`으로 아치 속으로 빨려 들어가며 페이드아웃하고 새 방이 같은 원점에서 `scale(1.06 → 1)`로 떠오릅니다. 뒤로가기로 아카이브에 돌아갈 때는 그 방으로 들어갔던 아치 중심을 그대로 써서 역방향(방 1→1.06, 아카이브 1.06→1)으로 복귀합니다. `prefers-reduced-motion: reduce`에서는 위치·확대를 빼고 짧은 크로스페이드만 남깁니다.
3. **시트 내부 전환 + 사진 라이트박스 좌우 스와이프** — 목록↔상세↔수정 폼(및 옷장 탭 전환) 이동 시 옛 내용을 `.sol-view-ghost` 레이어로 옮겨 180ms `ease-out`으로 빼고 새 내용은 `translateY(6px)`에서 180ms `ease-out`으로 떠오르는 크로스페이드를 넣었습니다. 세그먼트(`.sol-statusseg`)와 탭(`.sol-tabs`)은 활성 알약 `.sol-ink`가 FLIP으로 미끄러져 이동합니다(260ms `--ease-out`, `--ease-out` 텍스트 색 전환·위시 로즈/시향 파우더블루 색 유지). 블로그 사진 라이트박스(`.sol-lightbox`)는 좌우 손가락 스와이프를 1:1로 추적하고 50px 이상 또는 빠른 플릭(`|vx| > 0.45px/ms`)이면 이전/다음 사진으로 슬라이드하며, 양 끝에서는 러버밴딩(탄성 저항)으로 제자리에 돌아옵니다. 단순 탭은 배경 닫기로 오인되지 않습니다.
4. **하단 플로팅 바 '리퀴드 글래스' 1곳 정제 적용** — Apple 디자인 가이드의 "한 페이지 한 곳만" 원칙에 따라 하단 플로팅 알약(`.navbar` · `.room-action`)에만 상단 specular 하이라이트 림(`inset 0 1px 0 rgba(255,252,245,.78)`), 깊이감 있는 `backdrop-filter: blur(20px) saturate(1.35)`, 얇은 브라스 외곽선(`rgba(168,135,77,.46)`)과 상단 유리 림 하이라이트를 적용했습니다. 다른 카드·시트에는 장식용 블러를 추가하지 않았습니다.
5. **저장·수정·삭제 프렌치 토스트(`.sol-toast`)** — 상단 안전영역 아래(`top: calc(var(--safe-top) + 12px)`)에서 크림 아이보리 그라디언트 + 브라스 헤어라인 + 명조체(`--font-myeongjo`)로 부드럽게(420ms `--ease-out` / 400ms `ease`) 내려왔다가 들어온 길(위)로 사라집니다. 토스트를 위로 살짝 밀면(18px 이상 또는 위로 플릭) 바로 닫히고, 모자라면 `--ease-expo`로 제자리 복귀합니다.

- 기존 700ms 고스트 클릭 가드, 9:16 세로/16:9 가로 자동 전환(`applyLayout`), 향수 스포트라이트 세로 콜라주(`g01.jpg`), 북커버 책 선반, 인앱 스튜디오 보정(SolStudio)은 그대로입니다.
- `sw.js` 캐시 버전 `v19` → `v20`.

## 불리 오 트리플 페루 헬리오트로프 반영 (v21)

- 블로그 `solely_only` 새 글 **불리 ‘오 트리플 페루 헬리오트로프(Eau Triple Héliotrope du Pérou)’** (`https://m.blog.naver.com/solely_only/224523895704`)를 향수장 소장(가운데 24칸 돔형 선반) 구역에 추가했습니다. `room-data.js` `perfumes` 3번 항목 — 브랜드 `오피신 유니버셀 불리`, 가격 `284,900원 · 75ml`, 노트(헬리오트로프 · 바이올렛 · 플로랄 노트 · 통카빈 / 샌달우드 · 에보니 · 레더 — 불리는 탑·미들·베이스로 나누지 않는 싱글 노트 구성이라 탑은 비워 두고 미들·베이스로 나눠 담았습니다), 향조(플로럴 · 파우더리 · 우디 · 앰버), 리뷰 요약, 원문 링크, 발행일 2026-12-20, `slot: 3`(기존 카사블랑카 릴리 4 · 굿걸곤배드 5 옆, 첫째 줄 3·4·5번 칸).
- **향수병 누끼**: 블로그 본문 보틀 사진(`IMG_0100.JPG`, 900×900)에 `scripts/studio_cutout.py --preset bottle --slug buly-eau-triple-heliotrope-du-perou --status owned`를 적용한 손실 없는 투명 WebP `assets/items/bottles/buly-eau-triple-heliotrope-du-perou.webp` (575×1000, 553KB, 알파 커버리지 67%). 라벨 글씨(`EAU TRIPLE · HÉLIOTROPE DU PÉROU`)와 금장 메달리온·뚜껑 양각을 원본 그대로 보존했습니다.
- **스포트라이트 종합사진**: 사용자가 보정·확정한 5단 세로 콜라주 `downloads/buly-collage-hd-lightleft.png`(672×1459)를 `assets/items/gallery/224523895704/g01.jpg`(품질 90, 174KB)로 저장해 `summary_image`로 연결했습니다.
- **블로그 사진 갤러리**: 본문 사진 12장 가운데 5단 콜라주(글 첫머리·맨 끝 중복 2장)를 빼고, 2-up 실크 사진은 좌·우 두 패널로 나눠 갤러리 `g02`~`g12`(긴 변 800px, 품질 84)로 본문 순서대로 담았습니다 — 보틀 스튜디오 컷 · 실크 위 보틀 정면/기울인 컷 · 브랜드 소개 카드 · Fragrantica 노트 카드 · 무드 콜라주 4장 · 존슨즈 베이비 로션 비교 컷 · 무드 콜라주. `room-data.js` `gallery["224523895704"] = [1..12]`.
- **미니앱 80개 파일 한도**: 새 보틀 WebP + 갤러리 12장을 넣기 위해, 상세 그리드가 340px 썸네일(`tNN.jpg`) 대신 본 사진(`gNN.jpg`)을 `loading="lazy" decoding="async"`로 그대로 쓰도록 바꾸고(`cabinet.js`), 카사블랑카 릴리 20장 · 굿걸곤배드 8장의 옛 썸네일 파일 28장을 정리했습니다. 허용 포맷 파일은 **65개**(페이지 포함, 한도 80개)로 여유가 생겼습니다.
- `sw.js` 캐시 버전 `v20` → `v21`.

## Rawpetal 무드 적용 (v22)

`docs/web-design-motion-playbook.md`의 Rawpetal 감성 5가지 개선안을 프렌치 살롱 톤에 맞게 적용했습니다. 새 파일 없이 `index.html` · `cabinet.css` · `cabinet.js` · `room-data.js` · `sw.js` · `README.md`만 수정했습니다(미니앱 80개 파일 한도 유지 — 허용 포맷 65개 그대로).

1. **선택 집중 아우라 & 배경 블러** — 스포트라이트(`.sol-spotlight`)가 열리면 배경 `.sol-spot-bg`가 `backdrop-filter: blur(10px)`로 물러나고, 오브제(`.sol-spot-art::before`) 뒤로 크림·파우더블루·로즈빛 방사형 후광(radial-gradient)이 천천히 번집니다. 사진·일러스트(`img`·`svg`)는 5.8초 주기로 위아래 2px씩 부유하고, 후광은 7.2초 주기로 호흡합니다(`prefers-reduced-motion`에서는 정지).
2. **로마 숫자 & 시적 한 줄 캡션** — 스포트라이트 캡션과 상세 상단에 컬렉션 순서를 적은 로마 숫자 인덱스(`I · II · III ...`)와 한 줄 인상 캡션을 배치했습니다. 캡션은 `room-data.js` 각 아이템의 `mood` 필드에 담았습니다(리리 `녹진한 꿀에 푹 절인 밤의 꽃`, 굿걸곤배드 `포근한 꽃향이 깃든 청담복숭아`, 불리 `겨울 밤, 극세사 이불 같은 포근한 잔향`, 옷장 13벌·공방 4건도 각각 한 줄). 사용자가 새로 추가한 아이템은 카테고리·상태에 맞는 문장으로 자연스럽게 대신합니다.
3. **'기억의 한 조각' 인장 스탬프** — 상세 명세표(`Fiche de Parfum / Ballet / Atelier`) 아래에 앤틱 브라스·크림 톤의 둥근 인장 SVG(`SOUVENIR DE SOL · 2026` · `LA CHAMBRE DE SOL` · 가운데 *Parfum / Ballet / Atelier* · `MMXXVI`)를 넣고 `기억의 한 조각` 캡션을 달았습니다. 상세가 열릴 때 살짝 크게 시작해 560ms `--ease-expo`로 내려앉습니다.
4. **터치 전 은은한 힌트 마이크로카피** — 방 선반 화면(향수장·옷장·공방·북커버 책 선반)에 처음 들어가면 상단 중앙에 `tap softly · 가까이 보기` 캡슐 힌트(`#tapHint`)가 은은하게(불투명도 .9) 떠 있다가, 물건을 누르거나 9초가 지나면 부드럽게 사라집니다(세션당 방마다 한 번).
5. **선택적 룸 톤(사운드) 토글** — 평소 꺼진 작은 캡슐 버튼(`#soundToggle`, `SOUND OFF`)을 우측 상단(확대 조절 바로 아래, 다른 버튼과 겹치지 않는 자리)에 두었습니다. 누르면 외부 음원 파일 없이 Web Audio API로 만든 따뜻하고 극도로 은은한 살롱 룸 톤 — 낮은 D 메이저 계열의 부드러운 화음 패드(D3 · A3 · E4 · F#4 · A4, 저역 통과 760Hz, 아주 느린 필터·음량 호흡)에 부드러운 대역의 미세한 공기 노이즈를 섞어 — 이 1.8초 페이드인되고, 다시 누르면 0.9초 페이드아웃됩니다. `AudioContext`가 없는 환경(아이폰 피클 WebView 등)에서는 버튼을 자동으로 숨기며, 탭이 백그라운드로 가면 소리를 잠시 멈춥니다.
- `sw.js` 캐시 버전 `v21` → `v22`.

## 불리 보틀 누끼 재생성 · 클래식 피아노 앰비언트 (v23)

1. **불리 보틀 누끼 구멍 제거** — 기존 `buly-eau-triple-heliotrope-du-perou.webp`(575×1000)는 rembg가 라벨 안쪽(금장 메달리온 좌우의 흰/은색 문양)에 큰 구멍을 뚫고 초록/갈색 경계 아티팩트를 남겨, 향수장 선반·상세에서 병이 비쳐 보였습니다. 원본 블로그 스튜디오 컷 `IMG_0100.JPG`(`tmp/buly224523895704/img_01.jpg`, 900×900)에서 `work/make_buly_v23.py`로 다시 만들었습니다: ① rembg(isnet-general-use) 외곽 실루엣 → 최대 연결성분 → `scipy.ndimage.binary_fill_holes` 로 내부 구멍 21,541px을 100% 채움(병 내부 alpha=255, 갇힌 비불투명 픽셀 0), ② RGB는 색 번짐 보정·조명 평탄화 없이 원본 사진 픽셀 그대로 사용해 라벨 좌우 문양과 금장 메달리온을 완벽 보존, ③ 외곽 1.5px 밴드만 안티앨리어싱 알파 → 트림(2% 패딩)·장변 1000px·손실 없는 WebP **572×1000, 466KB**(알파 커버리지 70.8%). 선반(`#pfDisplay`)에서 카사블랑카 릴리·굿걸곤배드 옆 크기·위치·그림자가 자연스러워 `cabinet.css`·`room-data.js` 비율은 그대로 두었습니다.
2. **드뷔시·쇼팽풍 클래식 피아노 앰비언트** — 기존 Web Audio API 합성음(oscillator 패드·노이즈)을 제거하고, `downloads/salon-debussy-chopin.mp3`(60.58초, 48kHz 스테레오 192kbps)을 `ffmpeg`로 시작 1.5초 페이드인(`afade=t=in:st=0:d=1.5`)·끝 2초 페이드아웃(`afade=t=out:st=58.58:d=2.0`)을 넣어 96kbps 스테레오 MP3 `assets/audio/salon-ambient.mp3`(**727,685바이트 ≈ 711KiB, 60.58초**)로 저장했습니다. `index.html`에 `<audio id="salonAudio" loop preload="none" src="assets/audio/salon-ambient.mp3">` 를 두고, `#soundToggle`을 누르면 재생하며 볼륨 0→**0.32**까지 1.5초 페이드인, 다시 누르면 0.9초 페이드아웃 후 일시정지합니다. 일반 `<audio>`라 iPhone Safari · PWA · Pickle WebView 모두에서 동작하므로 **버튼을 항상 표시**합니다(`AudioContext` 유무로 숨기던 코드 제거). 탭이 백그라운드로 가면 잠시 멈추고 돌아오면 이어 재생합니다.
3. **Service Worker** — `sw.js` 캐시 버전 `v22` → `v23`. 오디오(`mp3`·`m4a`·`ogg`·`wav`)는 가로채지 않고 브라우저가 직접 스트리밍(Range 요청)하게 두어 루프·탐색이 부분 캐시 응답에 걸리지 않게 했고, 코어 셸 프리캐시에는 넣지 않았습니다(요청 시 재생). 허용 포맷 파일은 **66개**(페이지 포함, 폴더 65개, 한도 80개).

- 추가 파일: `assets/audio/salon-ambient.mp3`(1개). 보틀 WebP는 같은 경로에서 교체했습니다.

## 360° 턴테이블 뷰어 (v25)

상세 화면 히어로(`.sol-detail-hero.vitrine`)에 360° 회전 제품 뷰어를 추가했습니다. 향수장 · 옷장 · 공방 모두 같은 방식으로 동작합니다. (v24는 애플 디자인 리뷰 반영에 먼저 쓰여, 이 변경은 `sw.js` 캐시 `v24` → `v25`로 올립니다.)

- **데이터** — 항목(`room-data.js` 또는 localStorage 항목)에 `spinFrames: ["frame1.webp", "frame2.webp", ...]` 배열(2장 이상)을 넣으면 상세 히어로가 자동으로 턴테이블 뷰어 `.vt-spin`으로 바뀝니다. `turntable` 필드(배열 또는 `{ frames: [...] }`)와 `{ src: "..." }` 객체 프레임도 받습니다. `spinFrames`가 없는 항목은 기존처럼 정지 이미지·일러스트 히어로와 크게 보기(`zoom-hero`)가 그대로 동작합니다. 기존 항목을 폼에서 수정·저장해도 `spinFrames`는 유지되고, 위시→옷장 이동 시에도 복사됩니다.
- **조작** — PC 마우스 좌우 드래그, 모바일 터치 스와이프(가로 드래그만 잡고 세로 스크롤은 그대로 허용, `touch-action: pan-y`), 히어로에 포커스한 뒤 ←/→ 화살표 키로 한 프레임씩 회전. 손을 떼면 플릭 속도만큼 관성으로 살짝 미끄러지듯 회전하고, 드래그 직후의 클릭은 420ms 막아 크게 보기가 잘못 열리지 않습니다.
- **표시** — 왼쪽 위 `360°` 배지, 아래쪽 `← 좌우로 드래그해 돌려 보기 →` 힌트(첫 드래그 또는 6.5초 뒤 사라짐), 왼쪽 아래 `자동 회전` 토글(8초에 한 바퀴), 오른쪽 아래 크게 보기 버튼(현재 프레임을 기존 `solZoom` 라이트박스로). `prefers-reduced-motion`에서는 자동 회전이 꺼진 상태로 시작합니다.
- **파일 수** — 새 파일 없이 `cabinet.css` · `cabinet.js` · `sw.js` · `README.md`만 수정해 미니앱 파일 수는 v23·v24와 같습니다. 여러 프레임을 파일로 올리면 미니앱 80개 한도에 걸리므로, 프레임 수가 많을 때는 `room-data.js` · localStorage에 data-URI로 넣거나(기존 위시 사진처럼) 적은 수의 파일로 넣는 편이 좋습니다.
- `sw.js` 캐시 버전 `v24` → `v25`.

## 밤비 북커버 상세 심플 개편 (v28)

- **책장 → 바로 상세** — 북커버 책 선반(`bookcovers`, `#bcDisplay`)에서 책을 누르면 스포트라이트(크게 보기 중간 단계)를 건너뛰고 바로 뜨왈 배경 개별 상세 페이지(`atDetailHTML`)가 열립니다. 책장 안내 문구도 `북커버를 누르면 상세 보기 · 빈 칸은 새 북커버 놓기`로 바꿨습니다.
- **밤비 도트 북커버 (`at05`) 데이터** — `name`을 `밤비 도트 북커버`, `mood`를 `포근한 사슴무늬와 함께하는 겨울 책의 온기`로 바꾸고 `minimal: true`를 붙였습니다(대표 `photo`는 투명 누끼 `bambi-bookcover-cutout.webp`, `photos` 스튜디오 3장은 그대로).
- **minimal 상세** — `minimal: true`인 작품의 상세는 뜨왈 아치 히어로(카테고리 배지 없음) 아래에 **제목(`.sol-h1`)과 한 줄 설명(`.mood-line`)만** 남깁니다. 브랜드라인 · 상태 배지 · 3단계 스텝 · Fiche 명세표 · 인장 스탬프 · 제작 메모 · 사진 갤러리 섹션 · 수정/삭제 버튼을 모두 빼고, 모바일 바텀시트(`.sol-sheet.is-minimal`)는 내용 높이에 맞춰 짧게 뜹니다.
- **뜨왈 아치를 누르면 제품컷 3장** — 히어로 버튼이 `at-gal`로 연결되어 라이트박스를 열고, 스튜디오 제품컷 3장(정면 · 측면 · 펼친 안감)을 좌우 버튼 · 스와이프로 넘겨 봅니다. 닫으면 상세 페이지와 한 줄 설명은 그대로 남습니다.
- `sw.js` 캐시 버전 `v27` → `v28`. 새 파일 없음(미니앱 80개 파일 한도 유지).


## 밤비 북커버 펼친 스튜디오컷 교체 (v29)

- `assets/atelier/bambi-bookcover-open.webp`(720×960 WebP q82, 69,254B)를 실제 제품과 동일한 **둥근 날개 모서리 + 두 줄 브레이드 레이스** 디테일을 반영한 새 스튜디오컷(`downloads/bambi-bookcover-studio-open-v3.png` 원본 864×1152 → 720×960)으로 교체했습니다. `at05` 라이트박스의 3번째 사진(`펼친 안감`)이 새 이미지로 보입니다.
- 다른 제품컷(`cutout` · `front` · `side`)과 `at05`의 `minimal: true` 상세 구성, `room-data.js`는 그대로입니다. 새 파일 없음.
- `sw.js` 캐시 버전 `v28` → `v29`.

## 밤비 북커버 펼친컷 주름 정돈 교체 · 북커버 선반 바로 진입 링크 (v30)

- `assets/atelier/bambi-bookcover-open.webp`(720×960 WebP q82, 63,688B)를 안감 주름을 다리고 외곽을 반듯하게 정돈한 새 스튜디오컷(`downloads/bambi-bookcover-studio-open-v4.png` 원본 864×1152 → 720×960, 둥근 날개 모서리 + 두 줄 브레이드 레이스 유지)으로 교체했습니다. `at05` 라이트박스의 3번째 사진(`펼친 안감`)이 새 이미지로 보입니다.
- **북커버 선반 바로 진입 링크** — v24부터 있던 방 해시 라우팅을 그대로 사용합니다. `https://evenoa9218-gif.github.io/la-chambre-de-sol/#bookcovers` 로 열면 입구·아카이브를 거치지 않고 첫 화면부터 북커버 책 선반(`bookcovers`)이 열립니다. 일반 루트 주소(`/la-chambre-de-sol/`)의 기본 진입 화면은 기존과 같습니다. 코드 변경 없음.
- 다른 제품컷(`cutout` · `front` · `side`)과 `at05`의 `minimal: true` 상세 구성, `room-data.js`는 그대로입니다. 새 파일 없음.
- `sw.js` 캐시 버전 `v29` → `v30`.

## 밤비 북커버 펼친컷 주름 정돈본 교체 (v31)

- `assets/atelier/bambi-bookcover-open.webp`(720×960 WebP q82, 53,268B)를 안감 주름을 정돈한 새 스튜디오컷(`downloads/bambi-bookcover-studio-open-v7.png` 원본 864×1152 → 720×960)으로 교체했습니다. `at05` 라이트박스의 3번째 사진(`펼친 안감`)이 새 이미지로 보입니다.
- 다른 제품컷(`cutout` · `front` · `side`)과 `at05`의 `minimal: true` 상세 구성, `room-data.js`는 그대로입니다. 새 파일 없음.
- `sw.js` 캐시 버전 `v30` → `v31`.

## 세이지 도트 체크 북커버 등록 (v32)

- **새 북커버 `at06`** — `세이지 도트 체크 북커버`를 북커버 책 선반(`#bookcovers`)과 공방 아카이브에 추가했습니다. 밤비 도트 북커버(`at05`)와 같은 `minimal: true` 상세(뜨왈 아치 히어로 + 제목 + 한 줄 설명 `잔잔한 체크와 블랙 도트가 어우러진 차분한 북커버`)이며, 히어로를 누르면 스튜디오 제품컷 3장(정면 · 측면 · 펼친 안감)이 라이트박스로 열립니다. `cat: "북커버"` · `slot: 1`이라 선반에서 밤비 옆 칸에 바로 놓입니다.
- **새 이미지 4장** — `assets/atelier/sage-bookcover-cutout.webp`(515×875 RGBA 투명 누끼 WebP, 대표 사진) · `sage-bookcover-front.webp` · `sage-bookcover-side.webp`(각 720×960 WebP q82) · `sage-bookcover-open.webp`(가로 1344×756 펼친 안감 컷을 배경 크림색으로 위아래 패딩해 720×960 WebP q82로 맞춘 이음새 없는 컷).
- **파일 수** — 새 파일 4장이 늘어 허용 포맷 파일 79개(한도 80개).
- `sw.js` 캐시 버전 `v31` → `v32`.

## 초콜릿 스웨이드 노트북 케이스 등록 (v33)

- **새 작품 `at07`** — 진솔님이 보내 주신 **초콜릿 스웨이드 노트북 케이스**를 공방(`atelier`) 아카이브에 `cat: "노트북파우치"`로 추가했습니다. 밤비·세이지 도트 북커버(`at05`·`at06`)와 같은 `minimal: true` 상세(뜨왈 아치 히어로 + 제목 + 한 줄 설명 `세이지 체크 안감과 골드 버튼이 어우러진 스웨이드 파우치`)이며, 공방에서 노트북파우치 칸을 누르면 목록 카드로, 카드를 누르면 바로 상세로 열립니다. 히어로를 누르면 스튜디오 제품컷 3장(정면 · 플랩 연 안감 · 뒷면 슬립 포켓)이 라이트박스로 열립니다. `createdAt: 1798180200000`(2026-12-25 15:30 KST)이라 공방 목록 맨 위에 놓입니다.
- **이미지 4장은 data-URI 인라인** — 미니앱 80개 파일 한도에 거의 닿아 있어(README 기준 79/80) 새 파일을 늘리지 않고, 최적화한 WebP 4장(투명 누끼 800×524 RGBA q80 67KB · 정면 720×960 q80 20KB · 플랩 연 안감 720×960 q80 50KB · 뒷면 720×960 q80 18KB)을 `room-data.js`의 `photo`·`photos`에 `data:image/webp;base64,…`로 넣었습니다. 새 파일 없음 — 미니앱 업로드 파일 수는 그대로 73개(페이지·제외 파일 별도)입니다.
- `sw.js` 캐시 버전 `v32` → `v33`.


## 노트북 케이스 최종 제품컷 반영 (v34)

- **`at07` 이미지 4장 교체** — 진솔님이 최종 확정한 4장으로 `room-data.js`의 `at07` `photo`·`photos`를 모두 바꿨습니다.
  - 대표 누끼(`photo`): `downloads/laptop-case-cutout-v2.png`(946×624 RGBA) → **800×524 RGBA WebP q80** (67KB)
  - 라이트박스 1/3 정면(`photos[0]`): `downloads/laptop-case-studio-front-v3.png`(가로 1152×864) → **720×960 WebP q80** (26KB) · 위아래 절반 여백은 정면 컷의 크림 스튜디오 배경을 이어 붙여 기존 세로 플레이트와 같은 3:4 비율로 맞췄습니다.
  - 라이트박스 2/3 플랩 연 안감(`photos[1]`): `downloads/laptop-case-studio-open-v3.png`(864×1152) → **720×960 WebP q80** (50KB)
  - 라이트박스 3/3 뒷면 슬립 포켓(`photos[2]`): `downloads/laptop-case-studio-back-v2.png`(864×1152) → **720×960 WebP q80** (16KB)
- **북커버 책 선반 정리** — `#bookcovers` 선반에서 초기 예시(`sample: true`) 북커버인 「프렌치 뜨왈 북커버」(`at01`)를 제외해 실제 작품인 밤비 도트 북커버(`at05`)와 세이지 도트 체크 북커버(`at06`) 두 권만 놓입니다(`bcItems()`가 `sample` 제외, 공방 아카이브 목록의 초기 예시는 그대로). 선반의 북커버는 `.bc-book img`에 공통 62:100 비율(`aspect-ratio: 62 / 100; object-fit: fill`)을 적용해 높이와 너비가 나란히 똑같이 보입니다 — 세로(390×844)에서 두 책 모두 68×108(표시 35×56px), 가로(1440×900)에서 48×77px로 측정됐습니다. 「북커버 전체 보기」 배지도 2로 표시됩니다.
- **향수 보틀 높이 통일** — `.pf-bottle img`의 높이를 80%(세로 레이아웃 84%)로 고정하고 세로 레이아웃 `max-width`를 80% → 92%로 넓혀, 선반 위 보틀 3종(오 트리플 페루 헬리오트로프 · 카사블랑카 릴리 · 굿걸곤배드)이 각 병의 비율은 그대로인 채 같은 높이로 나란히 섭니다(세로 390×844에서 세 병 모두 표시 높이 50px, 가로 1440×900에서 45px로 측정).
- 이미지 4장 모두 이전과 같이 data-URI로 인라인해 **새 파일 없음** — 허용 포맷 파일 79개(한도 80개) 유지, 제목·설명·`minimal: true` 상세 구성과 다른 작품은 그대로입니다.
- `sw.js` 캐시 버전 `v33` → `v34`.

## 뜨왈 상세 사진 갤러리 · 아이스블루 실크 레이스 북커버 등록 (v35)

- **뜨왈 상세 히어로 자체가 사진 갤러리** — `minimal: true` 작품(`at05` 밤비 · `at06` 세이지 · `at07` 노트북 케이스 · `at08` 아이스블루)의 뜨왈 배경 상세 화면에서, 별도 전체화면 라이트박스를 열지 않아도 히어로 안에서 **좌우 스와이프 · 이전/다음 버튼(‹ ›) · 점 인디케이터 + `정면 · 1 / 3` 표시**로 앞모습 → 옆모습 → 펼친 모습을 바로 넘겨 봅니다. (양 끝에서 다음/이전은 처음·끝을 순환, 히어로를 탭하거나 오른쪽 아래 전체화면 단추를 누르면 지금 보고 있는 사진부터 라이트박스로 이어집니다. ←/→ 키로도 넘길 수 있습니다.)
- **모든 컷 크기·비율 통일** — 4개 작품의 스튜디오 컷 12장을 모두 **720×960 WebP q82**로 다시 맞췄습니다. 각 컷에서 제품 영역의 경계를 잡아 물체 높이를 북커버 460px(노트북 케이스 430px)로 똑같이 맞추고 720×960 화면 정중앙에 두었습니다(모자란 배경은 번짐 없는 블러 확장으로 채움). 아치 안에서 사진 카드는 항상 같은 크기(`border-radius 6px` · 브라스 헤어라인 · 크림 매트 테두리)로 놓입니다.
  - `assets/atelier/bambi-bookcover-{front,side,open}.webp` · `sage-bookcover-{front,side,open}.webp`(교체) · `at07` data-URI 3장(교체) · `iceblue-bookcover-{front,back,open}.webp`(신규)
- **아이스블루 실크 레이스 북커버 `at08`** — `cat: "북커버"`, `minimal: true`, `slot: 2`, `createdAt: 1798187400000`(2026-12-25 17:30 KST). 이름 `아이스블루 실크 레이스 북커버`, 한 줄 설명 `은은한 아이스블루 실크에 화이트 레이스가 내려앉은 북커버`, 대표 누끼 `assets/atelier/iceblue-bookcover-cutout.webp`(541×871 RGBA WebP, `downloads/iceblue-bookcover-cutout-v3.png`), 사진 3장은 `downloads/iceblue-bookcover-studio-front-v2.png`(정면) · `...-back.png`(뒷면) · `...-open.png`(펼친 모습).
- **북커버 책 선반** — `#bookcovers` 선반에 밤비(`at05`)·세이지(`at06`)·아이스블루(`at08`) 세 권이 초기 예시 없이 나란히, 모두 같은 크기로 놓입니다(세로 390×844에서 세 권 모두 표시 35×56px, `북커버 전체 보기 3`).
- **새 파일 4장** — `assets/atelier/iceblue-bookcover-{cutout,front,back,open}.webp`.
- `sw.js` 캐시 버전 `v34` → `v35`.


## 실버 자카드 실크 · 로즈 플로럴 테리 북커버 등록 (v36)

- **새 북커버 `at09` 실버 자카드 실크 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 3`(첫째 줄 네 번째 칸), `createdAt: 1798191000000`. 한 줄 설명 `은빛 실크 자카드 위에 앤틱 프레임이 내려앉은 북커버`. 대표 누끼 `assets/atelier/silver-bookcover-cutout.webp`(587×927 RGBA WebP, `downloads/silver-bookcover-cutout-v5.png`), 사진 3장은 `downloads/silver-bookcover-studio-front-v5.png`(정면) · `...-studio-back.png`(뒷면) · `...-studio-open-v4.png`(펼친 모습).
- **새 북커버 `at10` 로즈 플로럴 테리 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 4`(둘째 줄 첫 번째 칸), `createdAt: 1798191100000`. 한 줄 설명 `폭신한 테리 코튼 위에 잔잔한 로즈가 피어난 북커버`. 대표 누끼 `assets/atelier/rose-bookcover-cutout.webp`(578×922 RGBA WebP, `downloads/rose-bookcover-cutout.png`), 사진 3장은 `downloads/rose-bookcover-studio-front.png`(정면) · `...-studio-back.png`(뒷면) · `...-studio-open.png`(펼친 모습).
- **물체 크기·비율 통일** — 새 스튜디오 컷 6장을 v35와 같은 방식으로 **720×960 WebP q82**로 정규화했습니다. 각 사진에서 제품 경계를 잡아 물체 높이를 **460px**로 맞춰 720×960 정중앙에 두고, 모자란 배경은 번짐 없는 블러 확장으로 채웠습니다(`work/normalize_v36.py`).
- **북커버 책 선반** — `#bookcovers` 선반 슬롯 0~15(4×4) 중 `slot 3`·`slot 4`에 새 북커버가 앉아, 밤비(`at05` slot 0)·세이지(`at06` slot 1)·아이스블루(`at08` slot 2)·실버(`at09` slot 3)·로즈(`at10` slot 4) **다섯 권**이 모두 같은 크기(세로 390×844에서 35×56px)로 놓입니다(2단 슬롯 높이가 1단보다 10px 커서 `renderBookcoverDisplay()`가 가장 낮은 슬롯 높이에 맞춰 아래로 붙입니다). 배지는 `북커버 전체 보기 5`.
- **새 파일 8장** — `assets/atelier/silver-bookcover-{cutout,front,back,open}.webp` · `rose-bookcover-{cutout,front,back,open}.webp`.
- `sw.js` 캐시 버전 `v35` → `v36`.

## 하트 퀼팅 도트 북커버 등록 (v38)

- **새 북커버 `at11` 하트 퀼팅 도트 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 5`(둘째 줄 두 번째 칸, 로즈 플로럴 테리 `at10` 옆), `createdAt: 1798194600000`. 한 줄 설명 `포근한 골지 하트 퀼팅 위에 도트가 내려앉은 두 가지 안감의 북커버`. 대표 누끼 `assets/atelier/dot-bookcover-cutout.webp`(594×1001 RGBA WebP q82, `downloads/dot-bookcover-cutout.png`).
- **상세 갤러리 4장** — `photos` = `dot-bookcover-front.webp`(정면) · `dot-bookcover-back.webp`(뒷면) · `dot-bookcover-open-brown.webp`(초코 브라운 안감) · `dot-bookcover-open-ivory.webp`(아이보리 안감), `photoLabels: ["정면","뒷면","초코 브라운 안감","아이보리 안감"]`. 누르면 두 안감 버전이 모두 넘겨 보입니다.
- **물체 크기·비율 통일** — 스튜디오 컷 4장을 v36/v37과 같은 방식으로 **720×960 WebP q82**로 정규화했습니다. 각 사진에서 제품 경계를 잡아 물체 높이를 **460px**로 맞춰 720×960 정중앙에 두고, 모자란 배경은 번짐 없는 블러 확장으로 채웠습니다(`work/normalize_v38.py`). 아이보리 안감 컷은 펼친 폭이 넓어(706×451) 높이 460px에서 가로가 720px에 꼭 맞습니다.
- **북커버 책 선반** — `slot 5`에 앉아 밤비(`at05` slot 0)·세이지(`at06` slot 1)·아이스블루(`at08` slot 2)·실버(`at09` slot 3)·로즈(`at10` slot 4)·하트 퀼팅 도트(`at11` slot 5) **여섯 권**(1줄 4권 + 2줄 2권)이 모두 같은 크기(세로 390×844에서 35×56px)로 놓입니다. 배지는 `북커버 전체 보기 6`.
- **새 파일 5장** — `assets/atelier/dot-bookcover-{cutout,front,back,open-brown,open-ivory}.webp`.
- `sw.js` 캐시 버전 `v37` → `v38`.

## 보타니컬 뜨왈 북커버 등록 · 전 북커버 뒷날개 펼침컷 (v39)

- **새 북커버 `at12` 보타니컬 애니멀 뜨왈 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 6`(둘째 줄 세 번째 칸, 하트 퀼팅 도트 `at11` 옆), `createdAt: 1798198200000`. 한 줄 설명 `숲속 동물과 보타니컬 덩굴이 수놓아진 민트 뜨왈 북커버`. 대표 누끼 `assets/atelier/toile-bookcover-cutout.webp`(577×910 RGBA WebP q82, `downloads/toile-bookcover-cutout.png`).
- **`at12` 상세 갤러리 4장** — `toile-bookcover-front.webp`(정면) · `toile-bookcover-back.webp`(뒷면) · `toile-bookcover-open.webp`(펼친 모습) · `toile-bookcover-unfolded.webp`(뒷날개 펼친 모습, 최종 v4 컷).
- **`at11` 하트 퀼팅 도트 북커버 수정본 교체 + 6장으로 확장** — `dot-bookcover-back.webp` · `dot-bookcover-open-brown.webp` · `dot-bookcover-open-ivory.webp`를 v2 수정본으로 교체하고, `dot-bookcover-unfolded-brown.webp`(초코 브라운 뒷날개 펼침) · `dot-bookcover-unfolded-ivory.webp`(아이보리 뒷날개 펼침)를 추가해 `photoLabels: ["정면","뒷면","초코 브라운 안감","초코 브라운 뒷날개 펼침","아이보리 안감","아이보리 뒷날개 펼침"]`.
- **기존 북커버 5종에 4번째 슬라이드 "뒷날개 펼친 모습" 추가** — `at05` → `bambi-bookcover-unfolded.webp` · `at06` → `sage-bookcover-unfolded.webp` · `at08` → `iceblue-bookcover-unfolded.webp` · `at09` → `silver-bookcover-unfolded.webp` · `at10` → `rose-bookcover-unfolded.webp`. 각 작품 `photos` 4장, `photoLabels`에 `뒷날개 펼친 모습` 추가.
- **물체 크기·여백 정규화** — 새/교체 스튜디오 컷 14장 모두 **720×960 WebP q82**, 정중앙 배치, 경계 없는 블러 배경 확장. 높이 최대 460px에 더해 가로 넓은 `open`/`unfolded` 컷은 가로 최대 640px(좌우 40px 이상 여백)을 넘지 않도록 `scale = min(460/obj_h, 640/obj_w)`로 맞췄습니다(`work/normalize_v39.py`).
- **북커버 책 선반** — `slot 6`에 앉아 밤비(`at05` 0)·세이지(`at06` 1)·아이스블루(`at08` 2)·실버(`at09` 3)·로즈(`at10` 4)·하트 퀼팅 도트(`at11` 5)·보타니컬 뜨왈(`at12` 6) **일곱 권**(1줄 4권 + 2줄 3권)이 모두 같은 크기(세로 390×844에서 35×56px)로 놓입니다. 배지는 `북커버 전체 보기 7`.
- **새 파일 12장** — `assets/atelier/toile-bookcover-{cutout,front,back,open,unfolded}.webp` · `dot-bookcover-unfolded-{brown,ivory}.webp` · `{bambi,sage,iceblue,silver,rose}-bookcover-unfolded.webp` (도트 수정본 3장은 기존 파일 덮어쓰기).
- `sw.js` 캐시 버전 `v38` → `v39`.

## 화이트 부클 하트 퀼팅 북커버 등록 (v40)

- **새 북커버 `at13` 화이트 부클 하트 퀼팅 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 7`(둘째 줄 네 번째 칸, 보타니컬 뜨왈 `at12` 옆), `createdAt: 1798201800000`. 한 줄 설명 `포근한 화이트 부클 하트 퀼팅에 실버 실크 안감을 더한 북커버`. 대표 누끼 `assets/atelier/boucle-bookcover-cutout.webp`(496×799 RGBA WebP q82, `downloads/boucle-bookcover-cutout.png`).
- **상세 갤러리 4장** — `boucle-bookcover-front.webp`(정면) · `boucle-bookcover-back.webp`(뒷면) · `boucle-bookcover-open.webp`(펼친 모습, v3 최종 컷) · `boucle-bookcover-unfolded.webp`(뒷날개 펼친 모습, v3 최종 컷), `photoLabels: ["정면","뒷면","펼친 모습","뒷날개 펼친 모습"]`.
- **물체 크기·여백 정규화** — 스튜디오 컷 4장 모두 **720×960 WebP q82**, 정중앙 배치, 경계 없는 블러 배경 확장. `scale = min(460/obj_h, 640/obj_w)` 규칙으로 높이 최대 460px·가로 최대 640px(좌우 40px 이상 여백)을 지켰습니다(`work/normalize_v40.py`). 정면(328×460)·뒷면(323×460)은 세로 기준, 펼친 모습(636×460)은 높이 기준, 가로로 긴 뒷날개 펼친 모습은 가로 기준(640×323)입니다.
- **북커버 책 선반** — `slot 7`에 앉아 밤비(`at05` 0)·세이지(`at06` 1)·아이스블루(`at08` 2)·실버(`at09` 3)·로즈(`at10` 4)·하트 퀼팅 도트(`at11` 5)·보타니컬 뜨왈(`at12` 6)·화이트 부클(`at13` 7) **여덟 권**(1줄 4권 + 2줄 4권)이 모두 같은 크기(세로 390×844에서 35×56px)로 놓입니다. 배지는 `북커버 전체 보기 8`.
- **새 파일 5장** — `assets/atelier/boucle-bookcover-{cutout,front,back,open,unfolded}.webp`.
- `sw.js` 캐시 버전 `v39` → `v40`.

## 화이트 부클 북커버 펼침 컷 2장 보정본 교체 (v41)

- **`at13` 화이트 부클 하트 퀼팅 북커버 상세 3·4번 슬라이드 교체** — `boucle-bookcover-open.webp`(펼친 모습)를 밑단·외곽을 반듯하게 정돈한 스튜디오 `open-v5`(《downloads/boucle-bookcover-studio-open-v5.png》)로, `boucle-bookcover-unfolded.webp`(뒷날개 펼친 모습)를 안감 주름을 다린 `unfolded-v4`(《downloads/boucle-bookcover-studio-unfolded-v4.png》)로 각각 교체했습니다. 정면(`front`)·뒷면(`back`)·대표 누끼(`cutout`)는 v40 그대로 유지합니다.
- **물체 크기·여백 정규화** — 두 장 모두 **720×960 WebP q82**, 정중앙 배치, 경계 없는 블러 배경 확장. `scale = min(460/obj_h, 640/obj_w)` 규칙 그대로입니다(`work/normalize_v41.py`). 펼친 모습은 물체 경계 `(94,329,777,827)`(밑단이 v3보다 약 4px 내려간 만큼 하한 보정) → 631×460, 뒷날개 펼친 모습은 `(222,98,1242,612)` → 640×323입니다.
- **파일 수 변화 없음** — 기존 `assets/atelier/boucle-bookcover-open.webp`·`boucle-bookcover-unfolded.webp` 덮어쓰기(총 111개 유지). `room-data.js` 변경 없음.
- `sw.js` 캐시 버전 `v40` → `v41`.

## 화이트 로즈 자카드 · 브라운 타탄 체크 북커버 등록 (v42)

- **새 북커버 `at14` 화이트 로즈 자카드 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 8`(셋째 줄 첫 번째 칸), `createdAt: 1798205400000`. 한 줄 설명 `입체 장미 자카드 원단에 아이보리 새틴 안감·스캘럽 레이스와 은구슬 가름끈을 더한 수제 북커버`. 대표 누끼 `assets/atelier/whiterose-bookcover-cutout.webp`(486×713 RGBA WebP q82, `downloads/whiterose-bookcover-cutout.png`).
- **새 북커버 `at15` 브라운 타탄 체크 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 9`(셋째 줄 두 번째 칸), `createdAt: 1798209000000`. 한 줄 설명 `베이지·브라운 타탄 체크 원단에 다크 브라운 스웨이드 안감과 화이트 파이핑을 두른 수제 북커버`. 대표 누끼 `assets/atelier/tartan-bookcover-cutout.webp`(540×878 RGBA WebP q82, `downloads/tartan-bookcover-cutout-v2.png` 최종 보정 누끼).
- **상세 갤러리 각 4장** — `whiterose-bookcover-{front,back,open,unfolded}.webp` · `tartan-bookcover-{front,back,open,unfolded}.webp`, `photoLabels: ["정면","뒷면","펼친 모습","뒷날개 펼친 모습"]`. 타탄은 v2 정면·뒷면, v3 펼친 모습·뒷날개 펼친 모습 최종 컷을 사용했습니다.
- **물체 크기·여백 정규화** — 스튜디오 컷 8장 모두 **720×960 WebP q82**, 정중앙 배치, 경계 없는 블러 배경 확장. `scale = min(460/obj_h, 640/obj_w)` 규칙으로 높이 최대 460px·가로 최대 640px을 지켰습니다(`work/normalize_v42.py`). 화이트 로즈: 정면 314×460 · 뒷면 321×460 · 펼친 모습 624×460 · 뒷날개 펼친 모습 640×356. 타탄: 정면 327×460 · 뒷면 320×460 · 펼친 모습 640×458 · 뒷날개 펼친 모습 640×335.
- **북커버 책 선반** — `slot 8`·`slot 9`에 앉아 밤비(`at05` 0)·세이지(`at06` 1)·아이스블루(`at08` 2)·실버(`at09` 3)·로즈(`at10` 4)·하트 퀼팅 도트(`at11` 5)·보타니컬 뜨왈(`at12` 6)·화이트 부클(`at13` 7)·화이트 로즈(`at14` 8)·브라운 타탄(`at15` 9) **열 권**(1줄 4권 + 2줄 4권 + 3줄 2권)이 모두 같은 크기(세로 390×844에서 35×56px)로 놓입니다. 배지는 `북커버 전체 보기 10`.
- **새 파일 10장** — `assets/atelier/{whiterose,tartan}-bookcover-{cutout,front,back,open,unfolded}.webp`.
- `sw.js` 캐시 버전 `v41` → `v42`.

## 사슴 퍼 · 핑크 애니멀 뜨왈 북커버 등록 (v43)

- **새 북커버 `at16` 사슴 퍼 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 10`(셋째 줄 세 번째 칸), `createdAt: 1798212600000`. 한 줄 설명 `보송한 사슴 무늬 페이크 퍼 겉감에 크림 스웨이드 안감과 브레이드 끈을 더한 수제 북커버`. 대표 누끼 `assets/atelier/furdeer-bookcover-cutout.webp`(477×710 RGBA WebP q82, `downloads/furdeer-bookcover-cutout.png`).
- **새 북커버 `at17` 핑크 애니멀 뜨왈 북커버** — `cat: "북커버"`, `minimal: true`, `slot: 11`(셋째 줄 네 번째 칸), `createdAt: 1798216200000`. 한 줄 설명 `파스텔 핑크 애니멀 뜨왈 겉감에 핑크 스트라이프 안감과 크리스탈 참을 단 수제 북커버`. 대표 누끼 `assets/atelier/pinktoile-bookcover-cutout.webp`(404×649 RGBA WebP q82, `downloads/pinktoile-bookcover-cutout.png`).
- **상세 갤러리 각 4장** — `furdeer-bookcover-{front,back,open,unfolded}.webp` · `pinktoile-bookcover-{front,back,open,unfolded}.webp`, `photoLabels: ["정면","뒷면","펼친 모습","뒷날개 펼친 모습"]`. 사슴 퍼의 펼친 모습·뒷날개 펼친 모습은 왼쪽 주머니 세로 털 경계를 다듬고 아이보리 스웨이드 안감 주름을 편 `open-v3`·`unfolded-v3` 최종 컷, 핑크 뜨왈의 뒷날개 펼친 모습은 안감 주름을 편 `unfolded-v2` 최종 컷을 사용했습니다.
- **물체 크기·여백 정규화** — 스튜디오 컷 8장 모두 **720×960 WebP q82**, 정중앙 배치, 경계 없는 블러 배경 확장. `scale = min(460/obj_h, 640/obj_w)` 규칙으로 높이 최대 460px·가로 최대 640px을 지켰습니다(`work/normalize_v43.py`). 사슴 퍼: 정면 369×460 · 뒷면 352×460 · 펼친 모습 640×432 · 뒷날개 펼친 모습 640×354. 핑크 뜨왈: 정면 342×460 · 뒷면 337×460 · 펼친 모습 640×441 · 뒷날개 펼친 모습 640×323.
- **북커버 책 선반** — `slot 10`·`slot 11`에 앉아 밤비(`at05` 0)·세이지(`at06` 1)·아이스블루(`at08` 2)·실버(`at09` 3)·로즈(`at10` 4)·하트 퀼팅 도트(`at11` 5)·보타니컬 뜨왈(`at12` 6)·화이트 부클(`at13` 7)·화이트 로즈(`at14` 8)·브라운 타탄(`at15` 9)·사슴 퍼(`at16` 10)·핑크 애니멀 뜨왈(`at17` 11) **열두 권**(1줄 4권 + 2줄 4권 + 3줄 4권)이 모두 같은 크기(세로 390×844에서 35×56px)로 놓입니다. 배지는 `북커버 전체 보기 12`.
- **새 파일 10장** — `assets/atelier/{furdeer,pinktoile}-bookcover-{cutout,front,back,open,unfolded}.webp`.
- `sw.js` 캐시 버전 `v42` → `v43` → `v44`(v44에서 사슴 퍼 펼친 컷 2장을 `open-v3`·`unfolded-v3`로 덮어쓰기 교체, `room-data.js` 변경 없음).

## 전 북커버 12권 책 본체 크기 통일 (v45)

- **원인** — 선반 누끼와 상세 4컷을 '가름끈까지 포함한 전체 바운딩 박스' 기준으로 맞춰 와서, 가름끈이 길게 내려온 북커버(하트 퀼팅 도트 `at11`·아이스블루 `at08`·화이트 부클 `at13` 등)는 실제 책 본체가 작게, 가름끈이 짧거나 없는 북커버(화이트 로즈 `at14`·화이트 부클 `at13`)는 크게 보였습니다.
- **대표 누끼 12장 재정규화** — `assets/atelier/{bambi,sage,iceblue,silver,rose,dot,toile,boucle,whiterose,tartan,furdeer,pinktoile}-bookcover-cutout.webp` 전부 **400×640 RGBA WebP**(q90). 가름끈을 뺀 **책 본체 높이 468px**, 본체 y=12~480·가로 가운데(x=200)에 오도록 통일하고 가름끈은 y=480~640으로 자연스럽게 내려오게 했습니다(가장 긴 도트 가름끈 끝 y=638로 잘리지 않음). 본체 폭은 원단·비율 그대로 300~365px(밤비 329·세이지 312·아이스블루 354·실버 321·로즈 309·도트 363·뜨왈 339·부클 340·화이트 로즈 317·타탄 329·사슴 퍼 365·핑크 뜨왈 313). `work/normalize_v45_cutouts.py`.
- **선반 표시(`cabinet.css` `.bc-book img`)** — 62:100 비율 고정·`object-fit:fill`(늘림)을 버리고 새 400×640 캔버스 비율(5:8)에 맞춰 `height:136.75%`(=640/468, 슬롯 높이 100%=책 본체 높이) · `bottom:-34.19%`(=160/468) · `left:50%; translateX(-50%)`로 배치. 12권 모두 본체 높이 55.7px(세로 390×844)·77.4px(가로 1440×900)로 같고 본체 밑단은 선반 윗선에 정확히 닿습니다(가름끈은 선반 앞으로 19px 안팎 내려옴).
- **상세 제품컷 50장 재정규화** — 전부 **720×960 WebP q86**, 기존과 같은 경계 없는 크림 스튜디오 배경(가장자리 복제+블러 26px+페더 26px 합성)을 유지하고 책 본체를 캔버스 가운데 (360, 480)에 맞췄습니다.
  - `front`·`back`·`side`(24장): 책 본체 **높이 450px** 고정(폭은 비율대로 128~394px — 측면 2장은 128·276px, 정면·뒷면은 300~394px).
  - `open`(13장, `at11`의 브라운·아이보리 2종 포함): **`min(400/body_h, 580/body_w)`** — 11장은 높이 400px, 폭이 넓은 밤비·핑크 뜨왈·세이지·사슴 퍼는 폭 580px(높이 362~396px).
  - `unfolded`(13장): 본체 **가로폭 640px** 고정(높이는 비율대로 312~472px).
  - `work/normalize_v45.py`.
- **파일 수 변화 없음** — 기존 파일 62장 그대로 덮어쓰기. `room-data.js` 변경 없음(주소·라벨 그대로). `sw.js` 캐시 버전 `v44` → `v45`.
- **검증** — 모바일 390×844 라이브 `#bookcovers`: 선반 12권 누끼 모두 자연 크기 400×640·표시 상자 동일(47.6×76.2px), 본체 높이 55.7px·본체 밑단 y=368.6/467.7/562.6(슬롯 밑단과 일치). 상세 갤러리(화이트 로즈 `at14` vs 타탄 `at15` vs 사슴 퍼 `at16`) 4컷 모두 표시 상자 [108,448,174,232] 동일. 콘솔 오류 0건.

## 북커버 선반 탭 연결·드래그 자리 바꾸기 · 하트 퀼팅 도트/화이트 부클 완전 정면 교체 (v46)
- **탭 → 상세가 끊기던 원인** — 선반은 `.viewport`의 팬 제스처가 포인터를 먼저 가로채는데, 이동 허용치가 7px로 좁아 실제 손가락 탭에서 8~10px만 흔들려도 팬으로 넘어가 상세가 열리지 않았습니다. v45에서 이미지가 슬롯 밖(가름끈)으로 내려온 부분은 클릭 대상이 아니었습니다.
- **북커버 전용 포인터 처리 (`cabinet.js` `bindBookcoverShelfGestures`)** — `.scene[data-room="bookcovers"] .viewport`의 캡처 단계에서 북커버(버튼 또는 `.bc-book img`) 위 포인터를 먼저 잡아 뷰포트 팬·핀치로 넘기지 않습니다.
  - **가벼운 탭(이동 10px 이하, 700ms 미만)**: `handleHotspot`으로 상세 모달을 즉시 엽니다. 가름끈(`img` 하단)을 눌러도 같은 책이 열립니다(`.bc-book img { pointer-events:auto; touch-action:none }`).
  - **드래그(이동 10px 초과) 또는 길게 누름(360ms)**: 들린 미리보기 고스트(`.bc-drag-ghost`, 1.08배·살짝 기울임·그림자)가 손가락을 따라오고, 16칸(0~15, 빈 칸 포함) 중 드롭 대상 칸에 금빛 링(`.hotspot.bc-slot.is-drop`)이 켜집니다. 놓으면 두 칸이 맞바뀌고(빈 칸이면 그 칸으로 이동) `localStorage['sol_bookcover_slots_v1']`(아이템 id → 슬롯)에 저장되어 새로고침 후에도 유지됩니다. `bcAssign()`이 저장 위치 → `slot` → 오래된 순서 순으로 배치합니다. 토스트 `북커버 자리를 바꿨어요`.
- **at11 하트 퀼팅 도트 · at13 화이트 부클 완전 정면 교체** — `downloads/dot-bookcover-studio-front-v3.png`(864×1152) · `downloads/boucle-bookcover-studio-front-v2.png`(864×1152)로
  - `assets/atelier/{dot,boucle}-bookcover-front.webp` **720×960 WebP q86** — 본체 높이 450px·본체 중심 (360,480), v45와 같은 크림 블러 배경 확장(가장자리 복제+블러 26px+페더 26px). 본체 박스 도트 [187,255,533,705]·부클 [196,255,524,705].
  - `assets/atelier/{dot,boucle}-bookcover-cutout.webp` **400×640 RGBA WebP q90** — rembg `isnet-general-use` 마스크(단일 컴포넌트·구멍 0)로 배경·그림자를 지우고 premultiplied-alpha LANCZOS 리샘플. 본체 높이 468px·본체 y=12~480·가로 가운데(도트 x20~380·부클 x30~371), 가름끈은 y=480 아래로(도트 끝 y=629·부클 끝 y=544, 잘림 없음). `work/normalize_v46.py`.
- `sw.js` 캐시 `v45` → `v46`, `room-data.js`·파일 주소 변경 없음.

## 북커버 12권 규격 완전 통일 · 상세 50컷 투명 누끼 + 하늘색 뜨왈 배경 (v47)

진솔님 지적: "로즈 플로럴 테리 북커버만 확연히 작아. 하트 도트 북커버만 너비가 너무 넓고. 규격 다 동일하게 맞추라고. 그리고 상세컷은 하늘색 뜨왈배경에 배경없이 디테일컷 넘어가는 느낌으로."

- **선반 누끼 12장(`*-bookcover-cutout.webp`, 400×640 RGBA WebP q90)** — v46에서 본체 가로폭이 309~365px로 제각각이던 것을 **전부 정확히 332×468px(x=34..366, y=12..480)** 으로 재정규화(가로·세로 배율을 각각 맞추고 premultiplied-alpha LANCZOS로 리샘플, thr128 본체 박스가 정확히 34/12/366/480이 될 때까지 정수 스케일·오프셋 탐색). 가름끈은 y=480 아래로 그대로 내려옴(끝 y=484~630, 잘림 없음). `work/normalize_v47.py cutout`.
  - 수정 전 → 후 본체 폭: 로즈 309→332 · 하트 도트 360→332 · 사슴 퍼 365→332 · 밤비 329→332 · 세이지 312→332 · 아이스블루 355→332 · 실버 321→332 · 뜨왈 339→332 · 부클 341→332 · 화이트 로즈 317→332 · 타탄 330→332 · 핑크 뜨왈 313→332.
- **상세 50컷 전부 투명 누끼 RGBA 720×960 WebP q86** — v46까지의 크림 네모 배경(`#F3EFE6`)을 없애고, rembg `isnet-general-use` 마스크(`isnet-general-use`, 50장)로 원단·레이스·가름끈·참만 남기고 배경·바닥 그림자를 투명화. 마스크 후처리(`work/normalize_v47.py detail`):
  - 내부 구멍 채움 — 타탄 밝은 격자(8,217px)·도트 퀼팅 반점·핑크 뜨왈 open(3,880px)·sage unfolded 등.
  - `open`/`unfolded`/`side`: 본체 행 구간에서 행별 좌우 스팬을 채우고 상·하단 공통선까지 연장 — 밝은 안감이 배경으로 오인돼 뚫린 `dot-open-ivory`(51% 비었던 것 복원)·`pinktoile-open` 복원, `bambi-side`의 흰 책장(페이지) 블록 복원.
  - 부클(`boucle` front/back)·화이트 로즈(`whiterose`)·사슴 퍼(`furdeer`)는 털·부클 외곽선까지 유지(육안 검수: 파란 뜨왈 합성 시트 `tmp/v47/sheets/v47-*.png`).
  - **본체 규격 통일(thr128)**: `front`·`back` 22장 **320×450** (x 200..520, y 255..705) · `open` 13장 **560×380** (x 80..640, y 290..670) · `unfolded` 13장 **620×380** (x 50..670, y 290..670) · `side` 2장 높이 450(비율 유지, 밤비 135×450·세이지 290×450).
- **상세 갤러리 — 하늘색 뜨왈 아치 위에 누끼만** (`cabinet.js` `atHeroGalleryHTML` · `cabinet.css`)
  - v35부터 있던 버그 수정: `aria-label` 닫는 따옴표·`>`가 `esc()` 안에 들어가 태그가 깨져 `<span class="vt-mat">` 이 속성(`vt-mat""`)으로 먹히던 것 → 이제 `.vt-mat` 이 자식으로 붙어 아치 안쪽이 다른 vitrine 히어로와 같은 하늘색 뜨왈(`#bccfdc` + 흰 뜨왈 타일)로 보입니다.
  - `.sol-detail-hero.vitrine .vt-gslide img` 의 `background:#f7f3ea`·`border-radius:6px`·브라스/크림 카드 `box-shadow` 제거 → 누끼만 드롭섀도와 함께 뜨왈 위에 떠서 좌우로 넘어감. 사진은 히어로 높이 300px(PC 360px) 기준 115% 크기로 키워 책이 작아 보이지 않게.
  - 인디케이터(`.vt-gind`)는 점+라벨(`정면 · 1 / 4`)을 하단 한 줄(bottom 7px, 높이 21px)로 낮춰 제품 누끼(가장 긴 도트 가름끈 끝도 y≤245)와 겹치지 않음. `.shelf-line` 은 갤러리에서 숨김.
  - 라이트박스(`.sol-lightbox img[src*="assets/atelier/"]`)의 액자 테두리·그림자를 빼고 어두운 배경 위 누끼만 보이게.
- `room-data.js` 변경 없음(파일 주소·라벨 그대로, 62장 덮어쓰기). `sw.js` 캐시 `v46` → `v47`.

## 가름끈 일자·평균 길이 통일 · 선반 규격(thr210) · 상세 확대 · 주름 보정 (v48)

진솔님 요청(v47 확인 후): "가름끈이 너무 긴건 평균에 맞춰주고, 선반에서 다 일정하게 보이게 해줘. 휘어지거나 너무 늘어져있는것들. 그리고 선반에서 북커버 규격 가로세로 길이 통일해주고. 세부 화면에서 뜨왈 배경 내에 사진이 더 크게 보였으면 좋겠어. 그리고 종종 주름 덜 펴진 것들이 있는데 그것도 보정해주고"

- **가름끈 재정비 (`work/v48_ribbon.py`, 상세 47컷 + 선반 누끼 11장 = 58곳)** — 본체 아래로 이어진 옛 꼬리를 잘라내고, 그 북커버 자신의 꼬리 질감(도트 리본·새틴 리본·브레이드·매듭·금참·비즈)을 행 중심선으로 곧게 편 스트립으로 **똑바른 수직 끈(ㅣ)** 으로 다시 그렸다. 길이는 본체 높이에 비례해 통일:
  - 선반 누끼(400×640, 본체 468) 본체 밑단 아래 **52px**(48~55 범위) · 상세 `front`/`back`/`side`(본체 620) **69px** · `open`(440) **49px** · `unfolded`(410) **46px** — 모든 꼬리 끝이 정확히 그 값(bbox 실측 일치).
  - 길면 끝(매듭·참·비즈)을 보존하고 중간을 잘라내고, 짧으면 중간을 미러 타일로 늘리고 이음새는 5행 교차 페이드. 끝 장식 시작 행은 꼬리 실측 표(`END_IDX`).
  - 질감이 마스크에서 잘렸거나 원래 없던 컷은 같은 책의 다른 컷 질감을 빌림: 밤비 정면←누끼(흰 도트 리본), 사슴 퍼 뒷면←정면, 아이스블루 뒷면←정면(왼쪽 위 모서리에 걸려 왼편으로 길게 휘어 있던 로프 고리는 원본 마스크에서 제거·오른쪽 아래로 이동), 세이지 측면/펼친 안감/뒷날개←정면(브레이드+골드 참, 기존 5px 잘린 꼬리 교체), 타탄 뒷날개←open. 가름끈이 디자인에 없는 밤비 측면·화이트 로즈 정면/뒷면/누끼는 그대로.
- **선반 누끼 12장 alpha>=210 규격 (`work/v48_normalize.py cutout`)** — 반투명 안티앨리어싱을 뺀 **단단한 외곽(alpha≥210) 바운딩 박스가 12권 모두 정확히 332×468 (x 34..366, y 12..480)**. 반투명 털·레이스 끝(alpha 1~209)은 본체 외곽 밖 좌우 1~2px·위 2px 으로 제한(사슴 퍼가 위로 10px 얹혀 있던 것 등 정리) → 선반에서 12권 가로·세로가 눈으로 같음.
- **상세 50컷 캔버스 여백 축소 (`work/v48_normalize.py detail`)** — v46 백업 원본+rembg 마스크에서 한 번만 리샘플해 720×960 캔버스의 본체를 키움: `front`/`back` **440×620**(x140..580, y170..790) · `open` **640×440** · `unfolded` **670×410** · `side` 높이 **620**. WebP q88 RGBA.
- **주름(다리미) 보정 (`work/v48_wrinkle.py`, 35컷)** — LAB 명도 L 에서 중주파(σ2.2~24)만 줄이는 밴드패스 평활화 `L' = L − k·ef·(G_2.2−G_24)`. σ1.0 그래디언트로 라벨·가름끈·트림·자수 윤곽을 보호하고, 고주파 원단 결·퀼팅·격자·프린트는 유지.
  - 강(k 0.55, 새틴 안감): 화이트 로즈 open/unfolded · 실버 open/unfolded · 부클 open/unfolded
  - 중(k 0.35~0.40): 사슴 퍼 open/unfolded · 아이스블루 back · 타탄 open/unfolded · 핑크 뜨왈 open/unfolded · 뜨왈 open/unfolded · 도트 open/unfolded 아이보리 · 세이지 unfolded
  - 약(k 0.25~0.30): 도트 open/unfolded 브라운 · 세이지 open/front · 아이스블루 front/open/unfolded · 뜨왈 front/back · 핑크 뜨왈 front/back · 사슴 퍼 front/back · 타탄 front/back · 로즈 open/unfolded
- **상세 히어로 확대 (`cabinet.css`)** — `.sol-detail-hero.vitrine.vt-gal` 높이 300→**380px**(PC 360→**440px**, ≤359px 폰 340px), `.vt-gslide img` 높이 115→**113%**·`translateY(-17px)`·`max-width:none`, 가로로 넓은 `open` **108%**·`unfolded` **103%**(좌우 `< >` 화살표와 겹치지 않게). 모바일 390×844 전 슬라이드 실측: 본체 184×290px(v47 154×… 대비 약 1.7배), 아치 테두리 여유 최소 5.3px·인디케이터 여유 최소 9.4px·화살표 여유 최소 5.4px·확대버튼 겹침 0.
- `room-data.js`·파일 주소 변경 없음(62장 덮어쓰기). `sw.js` 캐시 `v47` → `v48`. 검증: `work/test_v48_live.py`·`downloads/sol-v48/`.

## 상세 50컷 전수 재누끼·복구 — studio 원본 기반 (v49)

진솔님 요청(v48 라이브 확인 후): "외곽 형태나 누끼, 색상 등이 완전히 이상해진 것들이 몇개 있어. 이것둘은 일단 끄트머리 네모잔해가 붙어있고." · 추가 지침: at12 보타니컬 뜨왈 open/unfolded("안감 디테일이 다 날아갔어", "각도도 정면으로 안맞고"), at16 사슴 퍼 정면·뒷면("누끼가 완전 이상하게 따졌어"), at13/at14/at09 open·unfolded("얘네는 진짜 이상해졌어. 원래대로 되돌려서 보여줘봐"), at15 타탄 unfolded 둥근 모서리 잔해, at08 뒷날개 펼친 모습 슬라이드 제거("이건 빼") — **기준: backup-v46/studio 원본에서 색감 보정·비율 강제 변형·행열 스팬 채우기 없이, 정확한 투명 배경 제거와 정갈한 배치(가름끈만 깔끔히)만.**

- **원인**: v47 `normalize_v47.py clean_mask` 의 행별 좌우 스팬 채우기·상하단 공통선 연장이 둥근 모서리/기울어진 모서리 **바깥 크림 배경(`#F3EFE6`)까지 불투명하게 살려** 네모 잔해 생성 → v48 `v48_normalize.py` 가 이를 계승. v48 `v48_wrinkle.py` LAB 밴드패스 평활화는 새틴·실크 안감(부클·화이트 로즈·실버 등)을 회색빛·얼룩덜룩하게 만들고 레이스·안감 디테일을 뭉갬. v47/v48 의 비율 강제 맞춤(`open 640×440`·`unfolded 670×410` 고정)이 찌그러짐을 만들고, rembg-on-backup-v46 마스크는 털(사슴 퍼)을 깎고 안감(도트 아이보리·밤비 측면)을 뚫었음.
- **50컷 전부 studio 원본(`downloads/*-studio-*.png`, v36~v46에서 쓰인 최종 버전으로 자동 매칭·오버라이드 `work/v49_sources.json`)에서 재추출 (`work/v49_rb.py`, `work/v49_build.py`)**:
  - rembg `isnet-general-use` 소프트 마스크(스튜디오 원본, 864×1152) → 작은 성분 제거 → 닫힌 구멍 `binary_fill_holes` → **내부(erode 2px) alpha 255 보강**(실크·새틴 안감 반투명 얼룩 제거) → 경계 띠는 rembg 소프트 알파 유지 + `F=(C−(1−a)B)/a` 배경색 디컨태미네이션(크림 헤일로 제거).
  - **색감·주름 보정 없음**: v48 LAB 평활화 결과 전부 폐기 → 부클(`boucle`)·화이트 로즈(`whiterose`)·실버(`silver`) 실크/새틴 안감 원본 광택·주름·레이스·자수 그대로.
  - `dot-bookcover-open-ivory`: rembg가 놓친 아이보리 안감을 사진 실측 경계(x 263..559, y 321..764)로 보강(패널 안쪽 닫힌 영역만, 행 스팬 아님) — 라벨 패치·파이핑 복원.
  - `iceblue-bookcover-back`: 책등 왼쪽으로 길게 늘어진 고리형 로프 제거(가름끈은 아래 단계에서 재정비).
  - **등비율 contain 배치**: `front`/`back`/`side` 본체 높이 **620** · `open` 박스 **640×440** · `unfolded` 박스 **670×410** 안에서 **원본 비율 그대로** 확대(찌그러짐 0), 본체 중심 (360,480), 720×960 RGBA WebP q92. 원본 비율이 가로 제한이면 폭 640/670, 세로 제한이면 높이 440/410 에 맞춰 들어감(예: 뜨왈 open 591×440 · 뜨왈 unfolded 670×320 · 부클 unfolded 670×326 · 핑크 뜨왈 unfolded 670×335).
  - **at12 보타니컬 뜨왈 `open`·`unfolded` 투시 보정**(`cv2.getPerspectiveTransform`): `open` 사각형 (84,306)-(776,307)-(774,823)-(84,822) → 692×516, `unfolded` 사다리꼴 (45,391)-(816,376)-(838,753)-(46,761) → 782×373 로 각각 직각 직사각형 정면화(하단은 가름끈 꼬리까지 포함하도록 좌우 변 연장). 안감 구조·레이스·라벨·가름끈·금참 모두 원본 디테일 그대로.
  - **at16 사슴 퍼 4컷**: 스튜디오 원본 rembg 마스크에서 보송한 털 외곽선·보풀까지 살아남(파인 곳 0), at13/at14/at09/at10/at17 등 로즈·부클·레이스 외곽도 동일.
- **가름끈 재정비(`work/v49_ribbon.py`, v48 규격 유지)**: 본체 아래로 이어진 꼬리를 잘라내고 각 북커버 자신의 꼬리 질감으로 곧은 수직 끈을 다시 그림 — 상세 `front`/`back`/`side` **69px** · `open` **49px** · `unfolded` **46px** · 선반 누끼 **52px**(v48 그대로). 밤비 정면·아이스블루 뒷면은 같은 책 다른 컷 질감 차용. `toile` open/unfolded 가름끈(금참 포함)도 49/46px 로 정리.
- **선반 누끼 12장**은 v48 그대로(본체 332×468 · alpha≥210 규격 통일) — 변경 없음.
- **`room-data.js`**: `at08` 아이스블루 실크 레이스 북커버 `photos`·`photoLabels`에서 4번 `뒷날개 펼친 모습`(`iceblue-bookcover-unfolded.webp`) 제거 → **정면·뒷면·펼친 모습 3장**(`1 / 3`), `memo` 4장→3장. 파일 자체는 남겨 둠(미참조).
- `sw.js` 캐시 `v48` → `v49`. 검증: `work/test_v49_live.py` · `downloads/sol-v49/` (하늘색 뜨왈 합성 컷은 `downloads/sol-v49/cuts/`).

## 아이보리 노트북 케이스 · 북커버 사진 교체 · 공방 캐비넷 비우기 (v51~v56)

2026-12-27~28. 판마다 잰 치수와 만든 방법은 `sw.js` 머리에 있습니다.

- **v51** — 아이보리 스웨이드 노트북 케이스(`at18`, 노트북파우치) 등록. 대표 누끼 1장 + 상세 사진 3장(정면 · 플랩 연 안감 · 뒷면 슬립 포켓), `assets/atelier/ivory-laptopcase-*.webp`.
- **v52** — `at18` 상세 2·3번 사진 교체. 플랩 안감의 오른쪽 단추 아래 선을 지우고, 뒷면 포켓의 파이핑·주머니 선을 곧게 폈습니다.
- **v53** — 하트 퀼팅 도트 북커버(`at11`) 사진 3장 교체: 선반 누끼 · 정면 · 초코 브라운 뒷날개 펼침.
- **v54** — `at11` 초코 브라운 뒷날개 펼침 교체. 오른쪽 위·아래 모서리를 둥글게 다듬었습니다.
- **v55** — 뒷날개 펼침 사진 4장 교체: `at11` 초코 브라운·아이보리, 로즈 `at10`, 세이지 `at06`. 오른쪽 끈 2개를 안쪽으로 당기고 오른쪽 날개를 넓혔습니다.
- **v56** — 공방 캐비넷 그림을 빈 캐비넷(`atelier.webp`·`atelier-portrait.webp`, `?v=3`)으로 바꾸고, 실제 작품의 누끼를 선반에 올렸습니다.
  - 북커버 칸은 대표 4종(`at05`·`at06`·`at11`·`at17`), 노트북파우치 칸은 `at07`·`at18`. 강아지옷·휴지케이스·기타 칸은 그 종류의 실제 작품이 생기면 저절로 놓이고, 보관 상자 칸은 비워 둡니다. 선반 자리는 `index.html`의 `SOL_GEO.atelier.*.zones[].shelf`.
  - 작품을 누르면 그 작품 상세, 빈 자리를 누르면 그 종류의 목록이 열립니다.
  - 이어서 두 가지를 고쳤습니다: 선반 위 작품이 눌리지 않던 것, 숨은 책 선반 방의 북커버가 공방 작품 위의 누름을 가로채던 것.
