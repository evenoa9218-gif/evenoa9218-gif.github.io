// 홈 화면 아이콘 — 청회색 바탕 하나가 꽉 차고(바깥 띠 없음), 그 위에 흰 입체 그림이 얹힌 한 벌.
//   허브 「변호사시험 대비.zip」 = 저울  → icon-*.png, apple-touch-icon.png
//   「관리실」                  = 신전  → admin-*.png
// 앱들은 저마다 제 저장소에 한 벌을 둔다(그림 이름과 폴더를 준다):
//   객관식 = 점검표 판(클립보드) → node make_icons.js clipboard ../MCQ
//   암기장 = 펼친 책             → node make_icons.js book      ../Core_Notes
//   사례형 = 책 두 권으로 된 연필 → node make_icons.js pencil    ../CASE_Practice
//   기록형 = 저울이 그려진 문서   → node make_icons.js doc       ../RECORD_Practice
// 쓰는 법:  node make_icons.js   (playwright 필요 — SVG 를 크로미움으로 찍는다)
// 모서리는 iOS·안드로이드가 알아서 깎으므로 바깥 사각은 깎지 않는다.
const { chromium } = require('playwright');
const path = require('path');

const GLYPH = {
  scale: `
    <g stroke="#fff" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M256 170V338" stroke-width="17"/>
      <path d="M172 204Q214 188 256 198Q298 188 340 204" stroke-width="14"/>
      <path d="M174 206L146 274M174 206L202 274M338 206L310 274M338 206L366 274" stroke-width="7"/>
      <path d="M210 346H302" stroke-width="20"/>
    </g>
    <circle cx="256" cy="160" r="12" fill="#fff"/>
    <path d="M134 274H214A40 30 0 0 1 134 274Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>
    <path d="M298 274H378A40 30 0 0 1 298 274Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>`,
  accentScale: ``,
  temple: `
    <path d="M256 154L352 212H160Z" fill="#fff" stroke="#fff" stroke-width="14" stroke-linejoin="round"/>
    <rect x="166" y="230" width="180" height="15" rx="7.5" fill="#fff"/>
    <rect x="182" y="255" width="28" height="68" rx="9" fill="#fff"/>
    <rect x="242" y="255" width="28" height="68" rx="9" fill="#fff"/>
    <rect x="302" y="255" width="28" height="68" rx="9" fill="#fff"/>
    <rect x="166" y="333" width="180" height="15" rx="7.5" fill="#fff"/>
    <rect x="150" y="355" width="212" height="17" rx="8.5" fill="#fff"/>`,
  book: `
    <path d="M162 196Q206 172 250 196V346Q206 322 162 346Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>
    <path d="M250 346Q300 322 350 346V204" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M276 210L318 172V282L276 320Z" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>`,
  accentBook: ``,
  clipboard: `
    <rect x="174" y="164" width="164" height="204" rx="20" fill="#fff"/>
    <rect x="220" y="146" width="72" height="38" rx="11" fill="#fff"/>
    <circle cx="256" cy="148" r="14" fill="#fff"/>`,
  accentClipboard: `<path d="M224 186H288" stroke="#8e9bbd" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M200 226l9 9 17-19M200 268l9 9 17-19M200 310l9 9 17-19" fill="none" stroke="#7f8db3" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M246 228H312M246 270H312M246 312H312" stroke="#8e9bbd" stroke-width="4.5" stroke-linecap="round"/>`,
  pencil: `
    <g transform="rotate(45 256 256) translate(0 14)">
      <path d="M206 290V176L252 130V290a23 23 0 0 1-46 0Z" fill="#fff"/>
      <path d="M260 290V122L306 76V290a23 23 0 0 1-46 0Z" fill="#fff"/>
      <path d="M232 338H280L256 384Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>
    </g>`,
  accentPencil: `<g transform="rotate(45 256 256) translate(0 14)"><path d="M206 194L252 148M260 140L306 94" stroke="#8e9bbd" stroke-width="4.5" stroke-linecap="round"/></g>`,
  doc: `
    <path d="M192 148H294L340 194V346a18 18 0 0 1-18 18H192a18 18 0 0 1-18-18V166a18 18 0 0 1 18-18Z" fill="#fff"/>`,
  accentDoc: `<path d="M294 150V194H338" fill="none" stroke="#8e9bbd" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <g filter="url(#sa)" fill="#a5b0cc" stroke="#a5b0cc" stroke-linecap="round" stroke-linejoin="round" transform="translate(256 226) scale(.74) translate(-256 -240)">
      <path d="M256 206V274M222 216Q239 209 256 214Q273 209 290 216" fill="none" stroke-width="9"/>
      <path d="M222 218L208 250M222 218L236 250M290 218L276 250M290 218L304 250" fill="none" stroke-width="4"/>
      <path d="M204 250H240A18 14 0 0 1 204 250ZM272 250H308A18 14 0 0 1 272 250Z" stroke-width="5"/>
      <path d="M240 278H272" fill="none" stroke-width="10"/>
      <circle cx="256" cy="202" r="6" stroke="none"/>
    </g>
    <path d="M204 282H308M204 302H308M204 322H308M204 342H270" stroke="#8e9bbd" stroke-width="4.5" stroke-linecap="round"/>`,
  accentTemple: `<circle cx="256" cy="192" r="9" fill="none" stroke="#8e9bbd" stroke-width="4"/>`,
};

function svg(kind, inner = 1) {
  const acc = GLYPH['accent' + kind[0].toUpperCase() + kind.slice(1)];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cbd3ea"/><stop offset="1" stop-color="#aab6d6"/></linearGradient>
    <radialGradient id="hl" cx=".3" cy=".18" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3f5fa"/><stop offset="1" stop-color="#e4e8f2"/></linearGradient>
    <filter id="st" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#8f9fc4" flood-opacity=".42"/></filter>
    <linearGradient id="ink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3cce0"/><stop offset="1" stop-color="#8f9dc0"/></linearGradient>
    <filter id="sa" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="3.5" stdDeviation="2.6" flood-color="#7486b3" flood-opacity=".4"/><feDropShadow dx="0" dy="-1.2" stdDeviation=".6" flood-color="#ffffff" flood-opacity=".9"/></filter>
    <filter id="sg" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="8" stdDeviation="7" flood-color="#5d6f9e" flood-opacity=".55"/></filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <rect width="512" height="512" fill="url(#hl)"/>
  <g transform="translate(256 256) scale(${inner * 1.12}) translate(-256 -256)">
    <g filter="url(#sg)">${GLYPH[kind]}</g>
    ${acc}
  </g>
</svg>`;
}

(async () => {
  const b = await chromium.launch();
  const set = (kind, pre) => [[kind, pre + 'apple-touch-icon.png', 180, 1], [kind, pre + 'icon-192.png', 192, 1],
    [kind, pre + 'icon-256.png', 256, 1], [kind, pre + 'icon-512.png', 512, 1], [kind, pre + 'icon-maskable-512.png', 512, 0.84]];
  const [only, dir] = process.argv.slice(2);          // 다른 저장소용: node make_icons.js <그림> <폴더>
  const OUT = dir ? path.resolve(dir) : __dirname;
  const out = only ? set(only, '') : [...set('scale', ''), ...set('temple', 'admin-')];
  for (const [kind, name, size, inner] of out) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>` + svg(kind, inner));
    await p.screenshot({ path: path.join(OUT, name) });
    await p.close();
    console.log(' ', name, size);
  }
  await b.close();
})();
