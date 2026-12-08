// 홈 화면 아이콘 — 연한 바탕 위에 둥근 타일이 떠 있고, 그 위에 흰 그림이 얹힌 한 벌.
//   허브 「변호사시험 대비.zip」 = 저울  → icon-*.png, apple-touch-icon.png
//   「관리실」                  = 신전  → admin-*.png
// 앱들은 저마다 제 저장소에 한 벌을 둔다(그림 이름과 폴더를 준다):
//   객관식 = 두루마리 OX → node make_icons.js scroll ../MCQ
//   암기장 = LAW 책      → node make_icons.js book   ../Core_Notes
//   사례형 = 연필        → node make_icons.js pencil ../CASE_Practice
//   기록형 = 법봉        → node make_icons.js gavel  ../RECORD_Practice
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
    <path d="M196 146H332a12 12 0 0 1 12 12V354a12 12 0 0 1-12 12H196a28 28 0 0 1-28-28V174a28 28 0 0 1 28-28Z" fill="#fff"/>`,
  accentBook: `<path d="M344 322H198a22 22 0 0 0 0 44M206 344H336" fill="none" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round"/>
    <text x="258" y="252" text-anchor="middle" font-family="Inter, 'Liberation Sans', Arial, sans-serif" font-weight="800" font-size="50" letter-spacing="3" fill="#a3aeca">LAW</text>`,
  scroll: `
    <rect x="190" y="162" width="136" height="186" fill="#fff"/>
    <rect x="164" y="142" width="162" height="38" rx="19" fill="#fff"/>
    <rect x="190" y="330" width="162" height="38" rx="19" fill="#fff"/>`,
  accentScroll: `<path d="M190 180H326M190 330H326" stroke="#b6c0d6" stroke-width="4" stroke-linecap="round"/>
    <circle cx="183" cy="161" r="7" fill="none" stroke="#b6c0d6" stroke-width="4"/>
    <circle cx="333" cy="349" r="7" fill="none" stroke="#b6c0d6" stroke-width="4"/>
    <circle cx="230" cy="255" r="22" fill="none" stroke="#a3aeca" stroke-width="9"/>
    <path d="M268 236L306 274M306 236L268 274" stroke="#a3aeca" stroke-width="9" stroke-linecap="round"/>`,
  pencil: `
    <g transform="rotate(45 256 256)">
      <rect x="236" y="120" width="40" height="46" rx="12" fill="#fff"/>
      <rect x="236" y="150" width="40" height="150" fill="#fff"/>
      <path d="M236 300H276L256 346Z" fill="#fff" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>
    </g>
    <rect x="262" y="340" width="110" height="26" rx="13" fill="#fff"/>`,
  accentPencil: `<g transform="rotate(45 256 256)"><path d="M236 172H276M236 290H276" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round"/></g>`,
  gavel: `
    <g transform="translate(-8 0) rotate(45 256 256)">
      <rect x="194" y="146" width="124" height="60" rx="15" fill="#fff"/>
      <rect x="243" y="196" width="26" height="176" rx="13" fill="#fff"/>
    </g>
    <rect x="262" y="340" width="112" height="28" rx="14" fill="#fff"/>`,
  accentGavel: `<g transform="translate(-8 0) rotate(45 256 256)"><path d="M222 150V202M290 150V202" stroke="#b6c0d6" stroke-width="4.5" stroke-linecap="round"/></g>`,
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
