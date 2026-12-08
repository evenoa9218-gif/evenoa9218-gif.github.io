// 홈 화면 아이콘 — 연한 바탕 위에 둥근 타일이 떠 있고, 그 위에 흰 그림이 얹힌 한 벌.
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
  accentScale: `<path d="M142 274H206M306 274H370" stroke="#b6c0d6" stroke-width="4" stroke-linecap="round"/>`,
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
  accentClipboard: `<path d="M224 186H288" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M200 226l9 9 17-19M200 268l9 9 17-19M200 310l9 9 17-19" fill="none" stroke="#a3aeca" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M246 228H312M246 270H312M246 312H312" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round"/>`,
  pencil: `
    <g transform="rotate(45 256 256) translate(0 14)">
      <path d="M206 290V176L252 130V290a23 23 0 0 1-46 0Z" fill="#fff"/>
      <path d="M260 290V122L306 76V290a23 23 0 0 1-46 0Z" fill="#fff"/>
      <path d="M232 338H280L256 384Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>
    </g>`,
  accentPencil: `<g transform="rotate(45 256 256) translate(0 14)"><path d="M206 194L252 148M260 140L306 94" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round"/></g>`,
  doc: `
    <path d="M192 148H294L340 194V346a18 18 0 0 1-18 18H192a18 18 0 0 1-18-18V166a18 18 0 0 1 18-18Z" fill="#fff"/>`,
  accentDoc: `<path d="M294 150V194H338" fill="none" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="none" stroke="#a3aeca" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M256 204V274M224 214H288M244 276H268"/>
      <path d="M224 214L210 246M224 214L238 246M288 214L274 246M288 214L302 246"/>
      <path d="M208 248H240A16 12 0 0 1 208 248ZM272 248H304A16 12 0 0 1 272 248Z"/>
    </g>
    <path d="M206 308H306M206 332H306" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round"/>`,
  accentTemple: `<circle cx="256" cy="192" r="9" fill="none" stroke="#b6c0d6" stroke-width="4"/>`,
};

function svg(kind, inner = 1) {
  const acc = GLYPH['accent' + kind[0].toUpperCase() + kind.slice(1)];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4e9f4"/><stop offset="1" stop-color="#dbe1ef"/></linearGradient>
    <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3f5fa"/><stop offset="1" stop-color="#e4e8f2"/></linearGradient>
    <filter id="st" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="16" stdDeviation="16" flood-color="#8f9fc4" flood-opacity=".42"/></filter>
    <filter id="sg" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="9" stdDeviation="8" flood-color="#8394bd" flood-opacity=".5"/></filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <g transform="translate(256 256) scale(${inner}) translate(-256 -256)">
    <rect x="68" y="68" width="376" height="376" rx="102" fill="url(#tile)" stroke="#fff" stroke-width="4.5" filter="url(#st)"/>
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
