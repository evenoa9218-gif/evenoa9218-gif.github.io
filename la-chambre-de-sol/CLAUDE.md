# 솔의 방에서 일할 때

이 폴더는 변호사시험 앱과 따로 노는 개인 사이트다. 저장소 뿌리의 `CLAUDE.md` 「화면 규칙」·「교재 원문 규칙」과 `docs/DESIGN.md` 는 여기에 해당하지 않는다. 아래만 따른다.

- 고치기 전에 `DESIGN.md` 를 읽는다. 다른 도구도 이 폴더를 자주 고치니 `git log -5 -- la-chambre-de-sol` 로 최근 것을 먼저 본다.
- 고친 뒤 `/verify-sol`(`.claude/skills/verify-sol`)로 폰·PC 화면을 띄워 확인한다. 속도는 `tools/sol/speed.js`.
- 사진은 `assets/` 에 파일로 넣고 `room-data.js` 에는 주소만 적는다. 북커버 규격은 `tools/sol/spec.json`.
- 화면 파일을 고치면 이 폴더 `sw.js` 의 `CACHE` 판을 하나 올리고 맨 위에 한 줄 메모를 단다. 뿌리의 `sw.js` 는 건드리지 않는다.
- `index.html` 의 `#solStaticLinks` 는 링크 보관함이라 비어 보여도 지우지 않는다.
- `main` 에 올리면 바로 실제 사이트다. 바뀐 화면을 SOL 에게 보여 주고 허락받은 뒤에 올린다.
