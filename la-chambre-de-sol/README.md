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
| `room-data.js` | 시드 데이터 (향수 2 · 옷장 10 + 위시 3 · 공방 예시 4) — 블로그 자동연동은 이 배열에 추가 |
| `manifest.webmanifest` | PWA 매니페스트 (`standalone`, `#F5F0E6`, 아이콘) |
| `sw.js` | 핵심 셸만 프리캐시 + HTML/JS/CSS 네트워크 우선, 이미지 런타임 캐시 Service Worker (v19) |
| `assets/` | WebP 플레이트 7장(가로 1344×756) + 세로 9:16 플레이트 7장(`*-portrait.webp`, 756×1344) + PWA 아이콘 3종 (앰비언트 배경은 `index.html`의 CSS 그라디언트) |
| `assets/items/` | 향수 보틀 2 · 블로그 갤러리 28장 (발레복 위시 사진 3장은 `room-data.js`에 data-URI로 인라인) |

모든 경로는 상대경로(`./`, `assets/...`)라서 GitHub Pages 하위 경로(`/la-chambre-de-sol/`)와 피클 미니앱 폴더 어디에서나 동일하게 동작합니다.

> 피클 미니앱은 페이지(`index.html`)와 함께 폴더 내 파일을 **최대 80개**까지 올립니다. 현재 허용 포맷 파일이 정확히 80개(페이지 포함, 폴더 79개)라 새 파일을 더 넣으면 오래된 파일부터 빠집니다 — 북커버 플레이트 2장을 넣으면서 발레복 위시 사진 3장을 data-URI로 옮겨 자리를 만들었습니다.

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
