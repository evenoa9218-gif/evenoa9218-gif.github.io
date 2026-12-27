/* v57 · 손가락 움직임 12가지 — ① 책 선반: 밀기·두 손가락은 방 화면, 길게 눌러 들었을 때만 자리 바꾸기(저장 키 sol_bookcover_slots_v1 그대로), 꾹 눌렀다 제자리에서 떼면 상세, 놓은 책은 칸으로 미끄러져 앉음 ② 사진·시트·알림: 놓기 직전 0.1초 속도만 봄, 열리는 시트를 잡아도 그 자리, 크게 보기는 넘어가는 중에도 다음 손짓을 받음, 상세 사진은 옆 사진이 함께 따라옴, 크게 보기를 일찍 닫아도 튀지 않음 ③ 방 화면: 확대 중에 잡아도 지금 크기에서, 놓으면 미끄러지고 끝은 무거워짐, 전환 중 뒤로 단추 이어받기, 움직임 줄이기에서는 흐려지기만, SW v57 */
/* v56 · 공방 캐비넷 비우기 + 실제 제품 배치 — ① #atelier 캐비넷 판을 가상 소품을 비운 빈 캐비넷(atelier.webp 1344×756·atelier-portrait.webp 756×1344, WebP q94)으로 교체하고 ?v=3 으로 무효화 ② cabinet.js·cabinet.css: SOL_GEO.atelier.*.zones[].shelf(6칸 선반 바닥·폭) 위에 AT.items의 실제 제품 투명 누끼만 동적 배치 — 북커버 칸 대표 4종(at05 밤비·at06 세이지·at11 하트 도트·at17 핑크 뜨왈), 노트북파우치 칸 실제 케이스 2종(at07 초콜릿·at18 아이보리), 강아지옷·휴지케이스·기타 칸은 해당 카테고리 실제 제품이 생기면 자동 배치, 보관 상자 칸은 빈 채로 ③ 누끼 알파로 본체(가름끈 제외) 영역을 재어 선반 바닥에 접지·drop-shadow, 제품 누끼 누르면 상세(at-item, 터치 고스트 클릭 가드), 빈 여백은 카테고리 목록(at-zone), SW v56 */
/* v55 · '뒷날개 펼침(unfolded)' 4컷 교체 — 도트 at11 초코 브라운(dot-bookcover-unfolded-brown ← 스튜디오 unfolded-brown-v4) · 도트 at11 아이보리(dot-bookcover-unfolded-ivory ← unfolded-ivory-v2) · 로즈 at10(rose-bookcover-unfolded ← unfolded-v2) · 세이지 at06(sage-bookcover-unfolded ← unfolded-v2) — 모두 오른쪽 끈 2개를 안쪽으로 당기고 오른쪽 둥근 날개를 넓힌 보정본, 720×960 투명 RGBA WebP q88(본체 가로 670·x25..695·가운데 360,480·좌우 여백 25px — 높이 353/328/331/335, 가름끈 일자 46px, 네 모서리 alpha 0) — #808080 배경 플러드필 + 경계 블렌드 소프트 알파·디컨태미네이션, 로즈 원본의 진한 드롭섀도(무채색 회색)는 배경 연결분만 제거, 나머지 컷 유지, SW v55 */
/* v54 · 하트 퀼팅 도트 북커버(at11) 상세 4/6 '초코 브라운 뒷날개 펼침'만 교체 — 스튜디오 unfolded-brown-v3(오른쪽 위·아래 모서리를 접혔을 때처럼 둥글게 다듬은 보정본)로 720×960 투명 RGBA WebP q88 재생성(본체 670×352·가운데 360,480·좌우 여백 25px, 가름끈 46px, alpha bbox 672×403, 네 모서리 alpha 0) — #808080 배경 플러드필 + 경계 블렌드 소프트 알파·디컨태미네이션, v53의 선반 누끼·정면·나머지 4컷 유지, SW v54 */
/* v53 · 하트 퀼팅 도트 북커버(at11) 3컷 교체 — 선반 누끼 dot-bookcover-cutout(400×640, 본체 332×468 @34,12)과 상세 정면 dot-bookcover-front(720×960, 본체 높이 620·가운데 360,480)을 스튜디오 front-v4로, 상세 초코 브라운 뒷날개 펼침 dot-bookcover-unfolded-brown(720×960, 본체 가로 670·가운데 360,480)을 스튜디오 unfolded-brown-v2로 교체 — #808080 배경 플러드필 + 경계 블렌드 소프트 알파·디컨태미네이션, 가름끈은 본체 아래로 일자(누끼 52px·정면 69px·펼침 46px), 네 모서리 alpha 0, back·open-brown·open-ivory·unfolded-ivory·room-data.js 유지, SW v53 */
/* v52 · 아이보리 스웨이드 노트북 케이스(at18) 상세 2·3번 슬라이드 교체 — flap(플랩 연 안감)을 스튜디오 flap-v3(오른쪽 단추 아래 스웨이드 선 제거), pocket(뒷면 슬립 포켓)을 스튜디오 pocket-v4(파이핑·주머니 선 일직선)로 각각 720×960 투명 RGBA WebP q86 재생성(내용 700×460 박스·가운데 360,480, alpha bbox flap 457×460·pocket 669×460 유지, 네 모서리 alpha 0) — #808080 플러드필 + 경계 블렌드 소프트 알파·디컨태미네이션, front·cutout·room-data.js 유지, SW v52 */
/* v51 · 아이보리 스웨이드 노트북 케이스(at18) 추가 — 아이보리 스웨이드 노트북 케이스(at18, 노트북파우치, minimal) 등록: 대표 누끼 cutout 800×524 RGBA WebP(내용 765×504, 여백 10px) + 스튜디오 제품컷 3장 720×960 투명 RGBA WebP(정면·플랩 연 안감·뒷면 슬립 포켓, 내용 최대 700×460 안 비율 유지·가운데 (360,480), flap은 v2·pocket은 180° 회전 v3) — #808080 배경 플러드필 제거 + 경계 블렌드 소프트 알파·디컨태미네이션(회색 테두리 0), SW v51 */
/* v50 · 첫 화면 속도 + 코드 리뷰 고침 — ① room-data.js·cabinet.css 에 글자로 들어 있던 사진 7장과 뜨왈 무늬를 assets/ 파일로 떼어 냄(그림 바이트 그대로) ② 글꼴·자료·캐비넷 코드가 첫 그림을 막지 않게 뒤로, 처음에는 열린 방의 그림 한 장만, 사진 보정 모듈은 sol-studio.js 로 나눠 추가·수정 화면에서만 ③ v49 누끼에서 안쪽이 뚫린 사진 2장(도트 '초코 브라운 안감'의 오른쪽 안감, 화이트 부클 '뒷날개 펼친 모습'의 흰 끈 2줄)을 v46 의 원래 스튜디오 컷에서 그 자리만 되살림 ④ 고침: 북커버 상세 '크게 보기' 단추의 깨진 태그, 별점·착향을 누르면 저장 전 메모가 사라지던 것, 수정 화면에서 삭제를 한 번 누르면 고치던 칸이 되돌아가던 것, 전환 중에 누른 방이 버려지던 것, 공방 목록에서 책 선반으로 간 뒤 뒤로가기 헛걸음, 위시를 옷장으로 옮기다 저장 공간이 모자라면 사라지던 것, SW v50 */
/* v49 · 북커버 상세 50컷 전수 재누끼·복구(studio 원본 기반, v47/v48의 행·열 스팬 채우기·비율 강제·LAB 주름 평활화 폐기) — ① 50컷 전부 downloads/*-studio-*.png 원본에서 rembg isnet 마스크 + 내부 불투명 보강·닫힌 구멍만 유지·경계 소프트 알파·배경색 디컨태미네이션으로 다시 추출 → 색감·질감·안감·라벨 디테일 원본 그대로, 둥근 모서리·기울어진 측면 뒤 크림 네모 잔해 0 ② 본체 배치는 등비율 contain(찌그러짐 제거): front/back/side 높이 620, open 640×440·unfolded 670×410 박스 안에 원본 비율 유지 ③ at12 보타니컬 뜨왈 open·unfolded 투시 보정으로 직각 직사각형 정면화 + 안감 구조·레이스·라벨 복원, at16 사슴 퍼 4컷 털결 소프트 매팅 복원, at13/at14/at09 실크·새틴 안감 회색빛·얼룩 제거, dot-open-ivory 안감·밤비 측면 속지 복원, iceblue-back 왼쪽 로프 정리 ④ 가름끈은 일자·평균 길이 유지(front/back/side 69px·open 49px·unfolded 46px·선반 누끼 52px), 선반 누끼 12장 332×468 규격 통일 유지 ⑤ at08 아이스블루 뒷날개 펼친 모습 슬라이드 제거 → 정면·뒷면·펼친 모습 3장, SW v49 */
/* v48 · 가름끈 일자(ㅣ)·평균 길이 통일 + 선반 누끼 alpha>=210 규격 통일 + 상세 컷 확대 + 주름 보정 — ① 상세 50컷·선반 누끼 12장의 가름끈 꼬리를 모두 잘라내고 각 북커버 자신의 질감으로 똑바른 수직 끈으로 다시 그림: 선반 52px(본체 468 기준)·상세 front/back/side 69px·open 49px·unfolded 46px(본체 높이 비례), 원래 없던 컷은 같은 책의 다른 컷 질감 차용(아이스블루 뒷면 왼쪽 고리 제거·사슴 퍼 뒷면·밤비 정면·세이지 측면/펼침·타탄 unfolded) ② 선반 누끼 12장은 alpha>=210 단단한 외곽 기준 정확히 332×468(x34..366, y12..480), 반투명 털·레이스 끝은 2px 이내로 제한 ③ 상세 720×960 캔버스 본체 확대(front/back 440×620·open 640×440·unfolded 670×410·side 높이 620) ④ 상세 히어로 아치 확대(모바일 380px·PC 440px, 제품 높이 113%, 가로 컷 open 108%·unfolded 103%)·translateY(-17px)로 아치 테두리·화살표·인디케이터와 비겹침 ⑤ LAB 밴드패스 평활화로 35컷 주름(새틴 안감·스웨이드·실크) 보정, 원단 결·자수·라벨·퀼팅은 유지, SW v48 */
/* v47 · 북커버 규격 완전 통일 + 상세 50컷 투명 누끼·하늘색 뜨왈 배경 — ① 선반 누끼 12장(at05·at06·at08~at17) 본체를 정확히 332×468px(x34..366, y12..480)·가름끈은 y480 아래로 재정규화(로즈 at10·도트 at11·사슴 퍼 at16 포함 12권 동일 폭), ② 상세 50컷 전부 rembg isnet-general-use 마스크로 배경·바닥 그림자 제거한 720×960 RGBA WebP로 전환(밝은 안감·격자·퀼팅 반점 구멍 0으로 복원, 부클·사슴 퍼 외곽선 유지), 본체 규격 front/back 320×450 · open 560×380 · unfolded 620×380 · side 높이 450, ③ cabinet.js atHeroGalleryHTML 의 깨진 aria-label 태그(따옴표가 esc 안에 들어가 .vt-mat 이 속성으로 먹히던 버그) 수정 + 갤러리 히어로에 하늘색 뜨왈 아치(.vt-mat) 복원, ④ cabinet.css 상세 갤러리 사진의 크림 네모 카드 배경(#f7f3ea)·테두리·그림자를 없애고 투명 누끼만 뜨왈 위에 뜨게(높이 300px·제품 115%·드롭섀도), 인디케이터는 제품과 겹치지 않게 하단 한 줄(점+라벨), 라이트박스의 공방 누끼 액자 테두리 제거, SW v47 */
/* v46 · 북커버 선반 탭=상세 바로 열기·드래그/길게 누름=자리 맞바꾸기 + at11 하트 퀼팅 도트·at13 화이트 부클 완전 정면 교체 — ① 북커버 전용 포인터 처리(cabinet.js bindBookcoverShelfGestures): 10px 미만 이동의 가벼운 탭(가름끈 포함)은 뷰포트 팬에 뺏기지 않고 상세 모달을 즉시 열고, 10px 이상 이동하거나 360ms 이상 누르면 들린 미리보기(고스트)+드롭 칸 하이라이트 후 0~15 빈 칸 포함 두 칸을 맞바꿔 localStorage 'sol_bookcover_slots_v1'에 저장, ② .bc-book img pointer-events:auto·touch-action:none, ③ dot/boucle front 720×960 WebP q86(본체 높이 450px·중심 360,480)·cutout 400×640 RGBA WebP q90(본체 높이 468px·y 12~480·가름끈 480~640, rembg isnet 마스크로 배경·그림자 제거), SW v46 */
/* v45 · 전 북커버 12종(at05·at06·at08~at17) 선반 누끼·상세 4컷 크기 통일 — 가름끈 제외 '책 본체' 기준으로 재정규화: 선반 누끼 12장 400×640 RGBA WebP(본체 높이 468px·y 12~480·가운데 정렬, 가름끈은 480~640에), 상세 50컷 720×960 WebP q86(front/back/side 본체 높이 450px, open min(400/h,580/w), unfolded 본체 가로 640px, 본체 중심 (360,480)·블러 배경 확장), cabinet.css .bc-book img 새 캔버스에 맞춤, SW v45 */
/* v44 · at16 사슴 퍼 북커버 펼친 컷 2장 교체 — '펼친 모습'을 아이보리 스웨이드 안감 주름을 편 open-v3, '뒷날개 펼친 모습'을 unfolded-v3로 각각 720×960 WebP q82 재생성(scale = min(460/obj_h, 640/obj_w), 중앙 정렬·블러 배경 확장, 기존 파일 덮어쓰기), cutout·front·back은 v43 유지, SW v44 */
/* v43 · 북커버 2종 추가 — 사슴 퍼 북커버(at16, slot 10) + 핑크 애니멀 뜨왈 북커버(at17, slot 11), 스튜디오 제품컷 8장 720×960 WebP q82(scale = min(460/obj_h, 640/obj_w), 중앙 정렬·블러 배경 확장), 대표 누끼 WebP 2장(새 파일 10장), 북커버 선반 12권, SW v43 */
/* v42 · 북커버 2종 추가 — 화이트 로즈 자카드 북커버(at14, slot 8) + 브라운 타탄 체크 북커버(at15, slot 9), 스튜디오 제품컷 8장 720×960 WebP q82(scale = min(460/obj_h, 640/obj_w), 중앙 정렬·블러 배경 확장), 대표 누끼 WebP 2장(새 파일 10장), 북커버 선반 10권, SW v42 */
/* v41 · at13 화이트 부클 하트 퀼팅 북커버 상세 3·4번 슬라이드 교체 — '펼친 모습'을 스튜디오 open-v5(밑단 정돈), '뒷날개 펼친 모습'을 unfolded-v4(안감 주름 정돈)로 각각 720×960 WebP q82 재생성(scale = min(460/obj_h, 640/obj_w), 중앙 정렬·블러 배경 확장, 기존 파일 덮어쓰기), cutout·front·back은 v40 유지, SW v41 */
/* v40 · 화이트 부클 하트 퀼팅 북커버(at13, slot 7) 추가 — 스튜디오 제품컷 4장 720×960 WebP q82 (scale = min(460/obj_h, 640/obj_w), 중앙 정렬·블러 배경 확장), 대표 누끼 WebP 1장(새 파일 5장), 북커버 선반 8권, SW v40 */
/* v39 · 보타니컬 애니멀 뜨왈 북커버(at12, slot 6) 추가 + 하트 퀼팅 도트(at11) 수정본 교체·뒷날개 펼침 2장 추가(6장) + 기존 북커버 5종(at05·at06·at08·at09·at10)에 '뒷날개 펼친 모습' 슬라이드 추가 — 스튜디오 컷 14장 720×960 WebP q82 (scale = min(460/obj_h, 640/obj_w), 중앙 정렬·블러 배경 확장), 대표 누끼 WebP 1장(새 파일 11장)
/* v38 · 하트 퀼팅 도트 북커버(at11, slot 5) 추가 — 골지 하트 퀼팅 위에 블랙 도트, 두 가지 안감(초코 브라운·아이보리), 스튜디오 제품컷 4장 720×960 WebP q82·물체 높이 460·중앙 정렬(블러 배경 확장), 대표 누끼 WebP 1장(새 파일 5장)
/* v37 · at09 실버 자카드 실크 북커버 '펼친 모습'을 스튜디오 open-v5로 교체(안감 주름 정돈, 720×960 WebP q82·물체 높이 460·중앙 정렬, 블러 배경 확장 — 기존 파일 덮어쓰기)
   v36 · 북커버 2종 추가 — 실버 자카드 실크 북커버(at09, slot 3) + 로즈 플로럴 테리 북커버(at10, slot 4), 스튜디오 제품컷 6장 720×960·물체 높이 460·중앙 정렬, 대표 누끼 2장 WebP(새 파일 8장)
   v35 · 뜨왈 상세 사진 갤러리 — minimal 상세(at05·at06·at07·at08)의 뜨왈 히어로 자체에서 좌우 스와이프·이전/다음·점 인디케이터로 사진 넘기기(모든 컷 720×960·물체 높이 460(노트북 430) 통일·중앙 정렬) + 아이스블루 실크 레이스 북커버(at08) 등록(북커버 선반 slot 2, 새 파일 4장)
   /* v34 · at07 노트북 케이스 최종 확정 컷 4장 교체(대표 누끼 cutout-v2 800×524 RGBA + 라이트박스 정면 front-v3 1152×864→720×960 · 플랩 연 안감 open-v3 · 뒷면 슬립 포켓 back-v2, WebP q80 data-URI 인라인) + 북커버 선반에서 예시(sample) 북커버 제외·두 북커버 크기 통일(62:100) + 향수 보틀 높이 통일(80%/세로 84%)
/* v33 · 초콜릿 스웨이드 노트북 케이스(at07) 등록 — 공방 노트북파우치, minimal 상세 + 스튜디오 제품컷 3장(정면·플랩 연 안감·뒷면 슬립 포켓) 라이트박스, 이미지 4장은 room-data.js에 WebP data-URI로 인라인(파일 수 유지, 79/80)
   v32 · 세이지 도트 체크 북커버(at06) 등록 — 투명 누끼 대표 이미지 + 스튜디오 제품컷 3장(정면·측면·펼친 안감), 밤비 도트 북커버(at05)와 같은 minimal 상세 · 북커버 책 선반 slot 1
   v31 · 밤비 도트 플리스 북커버 펼친 스튜디오컷(at05 라이트박스 '펼친 안감')을 안감 주름을 정돈한 open-v7로 교체
   v30 · 밤비 도트 플리스 북커버 펼친 스튜디오컷(at05 라이트박스 '펼친 안감')을 안감 주름을 다리고 외곽을 반듯하게 정돈한 open-v4로 교체 · 북커버 선반 바로 진입 링크(#bookcovers, v24 방 해시 라우팅) 확인
   v29 · 밤비 도트 플리스 북커버 펼친 스튜디오컷(at05 라이트박스 '펼친 안감')을 실제 제품 디테일(둥근 날개 모서리 + 두 줄 브레이드 레이스) 반영본으로 교체
   v28 · 책장에서 밤비 북커버를 누르면 바로 뜨왈 배경 상세 페이지(minimal — 제목·한 줄 설명만), 뜨왈 아치를 누르면 스튜디오 제품컷 3장 라이트박스
   v27 · 밤비 도트 플리스 북커버 정면 투명 누끼(WebP)로 책 선반·상세 히어로·공방 카드 대표 이미지 교체(v26 스튜디오 3장 갤러리는 유지)
   v26 · 공방에 실제 작품「밤비 도트 플리스 북커버」 등록 — 스튜디오 제품컷 3장(정면·측면·펼친 안감) WebP, 상세 화면 작품 사진 3장 갤러리 + 라이트박스
   v25 · 360° 턴테이블 뷰어 — 상세 히어로 spinFrames/turntable 프레임을 마우스 드래그·터치 스와이프·화살표 키로 회전, 자동 회전 토글
   v24 · 애플 리뷰 1·4·5·11·14번 — 향수 칸 첫 탭 확대, 방·겹창 기록(뒤로가기), 그림 속 가짜 메뉴 지움, 아틀리에 오타, 전환 0.36초
   La Chambre de Sol — 솔의 방 · lightweight Service Worker (v50)
   - install: only the tiny core shell is precached (fast first load, no network contention)
   - HTML / JS / CSS / manifest: network-first (always fresh when online, cached shell offline)
   - images: cache-first + quiet background refresh, matched by FULL URL (query included)
     so a cache-busted plate (`assets/salon.webp?v=2`) never hits an older unversioned entry
   - audio (mp3/m4a/ogg/wav): not intercepted — the browser streams it directly (Range requests),
     so `<audio>` seeking/looping is never served a partial cached response
   - activate: drops every older cache of this app at once (old versions never stick on the home screen)
   All paths are relative so the app works at the site root and under /la-chambre-de-sol/. */

const PREFIX = 'la-chambre-de-sol-';
const CACHE = PREFIX + 'v57';

/* Core shell only — keep install tiny so the first paint is instant. Everything else is
   cached lazily on its first real fetch below. */
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(
        CORE_ASSETS.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.indexOf(PREFIX) === 0 && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Only handle requests inside this app's own scope (leave other Pages on the account alone).
  const scopePath = new URL('./', self.location.href).pathname;
  if (url.pathname.indexOf(scopePath) !== 0) return;

  const accept = req.headers.get('accept') || '';
  const isHTML = req.mode === 'navigate' || accept.indexOf('text/html') !== -1;
  const ext = (url.pathname.split('.').pop() || '').toLowerCase();
  // Audio streams (salon-ambient.mp3): leave to the browser — Range requests and looping stay native.
  if (ext === 'mp3' || ext === 'm4a' || ext === 'ogg' || ext === 'wav') return;
  const isCode = isHTML || ext === 'js' || ext === 'css' || ext === 'webmanifest' || ext === 'json';

  // HTML navigations + scripts/styles/manifest: network first (fresh content when online),
  // cached copy only when offline. The fresh copy is written back to the cache.
  if (isCode) {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            const putKey = isHTML ? './index.html' : req;
            caches.open(CACHE).then((cache) => cache.put(putKey, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => {
          if (r) return r;
          if (isHTML) return caches.match('./index.html').then((h) => h || caches.match('./'));
          return undefined;
        }))
    );
    return;
  }

  // Static plates (wide/portrait), item images, icons: cache first, refresh quietly in the background.
  // The server fetch revalidates (`no-cache`) so a freshly deployed plate is never shadowed by
  // a still-fresh HTTP-cache copy from before the Service Worker upgrade.
  // Exact URL match (no ignoreSearch): `?v=2` plates are distinct entries and never fall back
  // to a pre-versioning copy of the same path.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
