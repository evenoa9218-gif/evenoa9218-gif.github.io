#!/usr/bin/env node
/**
 * uiprobe — 다섯 앱을 실제 브라우저(Playwright·Chromium)로 폰 폭에 띄워 화면 규칙을 잰다 (2026-12-19).
 *
 * tools/uilint 는 코드만 읽어서 그려진 크기·뒤로가기는 못 본다. 12-19 점검에서 uilint 는 깨끗한데도
 * 허브 머리 단추 겹침, 확인 창 뒤로가기, 13px 고르기 칸이 나왔다. 그래서 그린 화면을 잰다.
 *
 *   node tools/uiprobe/uiprobe.js --site DIR --pk DIR [--out report.md] [--only MCQ]
 *     --site  허브 파일이 / 에, 앱이 /MCQ/ /Core_Notes/ /CASE_Practice/ /RECORD_Practice/ 에 있는 폴더
 *     --pk    CDN 대신 내줄 npm 꾸러미(react·react-dom 18.2.0/18.3.1, @babel/standalone 7.23.2)를 푼 폴더
 *             (npm pack 한 .tgz 를 <이름>-<판>/ 에 푼 꼴 — .github/workflows/uiprobe.yml 참고)
 *
 * 재는 것(폰 390px·좁은 폰 360px, 손가락 화면 = pointer:coarse)
 *   P1 손끝 단추 높이 36px 미만(화면 규칙 1) — 더 큰 누를 수 있는 상자 안에 든 것·글 속 밑줄 링크는 뺀다
 *   P2 입력·고르기·검색 칸 글자 16px 미만(화면 규칙 4)
 *   P3 화면이 가로로 넘침
 *   P4 단추를 눌러 화면을 덮는 창이 떴는데 기록 칸이 안 생김(화면 규칙 3 — 폰 뒤로가 창을 안 닫고 화면을 떠난다)
 *   P5 오른쪽 아래 떠 있는 의견·「법」 단추가 앱의 고정 단추를 덮음(화면 규칙 2)
 * 일부러 둔 것은 allow.json 에 「앱 경로 + 규칙 + 글자」로 적는다(사용자 뜻으로 줄인 단추 등).
 * 어긴 곳이 있으면 1로 끝난다.
 */
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');

const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; };
const SITE = path.resolve(arg('site') || '.'), PK = path.resolve(arg('pk') || 'pk'), OUT = arg('out'), ONLY = arg('only');
const ALLOW = JSON.parse(fs.readFileSync(path.join(__dirname, 'allow.json'), 'utf8'));

// 띄울 화면 — [이름, 주소, 먼저 누를 것들(글자 또는 css:선택자)]. 누를 것을 못 찾으면 그 화면은 건너뛰고 알린다.
const SCREENS = [
  ['허브', '/', []],
  ['허브·학습 현황', '/', ['학습 현황 보기']],
  ['통합 검색', '/search.html', []],
  ['선택형', '/MCQ/', []],
  ['선택형·과목 설정', '/MCQ/', ['css:.module-name']],
  ['선택형 형사', '/MCQ/criminal.html', []],
  ['선택형 공법', '/MCQ/public-law.html', []],
  ['회차별 풀기', '/MCQ/exam.html', []],
  ['암기장', '/Core_Notes/', []],
  ['암기장·목차', '/Core_Notes/', ['css:.q-home-bname']],
  ['사례형', '/CASE_Practice/', []],
  ['사례형·사례 풀기', '/CASE_Practice/', ['변호사시험 (']],
  ['기록형', '/RECORD_Practice/', []],
  ['기록형·기록 풀기', '/RECORD_Practice/', ['변시 공법 기록형']],
];
const CRAWL = 18;      // 화면마다 눌러 볼 단추 수(P4)

// ── 정적 서버 ──
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8' };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split('?')[0]);
      let f = path.join(SITE, p);
      if (!f.startsWith(SITE)) { r.writeHead(403); return r.end(); }
      try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch (e) { r.writeHead(404); return r.end(); }
      fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); });
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

const PKF = (n, rel) => path.join(PK, n, 'package', rel);
const CDN = [
  [/react-dom(@|\/)18\.3\.1/, PKF('react-dom-18.3.1', 'umd/react-dom.production.min.js')],
  [/react(@|\/)18\.3\.1/, PKF('react-18.3.1', 'umd/react.production.min.js')],
  [/react-dom/, PKF('react-dom-18.2.0', 'umd/react-dom.production.min.js')],
  [/react/, PKF('react-18.2.0', 'umd/react.production.min.js')],
  [/babel/, PKF('babel-standalone-7.23.2', 'babel.min.js')],
];

async function context(browser, base, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
  await ctx.addInitScript(() => {      // 로그인 창·첫 방문 안내를 건너뛴다(서버 저장은 실패해도 화면은 뜬다)
    const uid = 'uiprobe';
    localStorage.setItem('law_auth', JSON.stringify({ uid, name: '점검', token: 'a'.repeat(64) }));
    localStorage.setItem('lawhub_uid', uid); localStorage.setItem('hub_last_uid', uid);
    localStorage.setItem('lawhub_install_guide_v1', 'seen');
    // 앱이 스스로 history.back() 한 것(「← 목록」 같은 단추)은 P4 로 치지 않으려고 센다
    window.__uiBack = 0;
    const b = history.back.bind(history), g = history.go.bind(history);
    history.back = () => { window.__uiBack++; return b(); };
    history.go = n => { if (n < 0) window.__uiBack++; return g(n); };
  });
  await ctx.route(u => !u.href.startsWith(base), async route => {
    const u = route.request().url();
    if (/pretendard|fonts\.(googleapis|gstatic)/.test(u)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    if (/cdnjs|unpkg|jsdelivr/.test(u)) for (const [re, f] of CDN) if (re.test(u)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) });
    return route.fulfill({ status: 503, body: '' });
  });
  return ctx;
}

async function openScreen(ctx, base, url, pre) {
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(String(e).split('\n')[0].slice(0, 160)));
  await p.goto(base + '/__start__.html').catch(() => {});      // 앞 칸 — 뒤로가 앱 밖으로 나가는지 가르는 자리
  await p.goto(base + url, { waitUntil: 'load' });
  await p.waitForTimeout(1800);
  for (const t of pre) {
    const loc = t.startsWith('css:') ? p.locator(t.slice(4)).first() : p.getByText(t, { exact: false }).first();
    await loc.click({ timeout: 4000 });
    await p.waitForTimeout(1000);
  }
  return { p, errs };
}

// P1·P2·P3·P5 — 화면 안에서 잰다
const measure = p => p.evaluate(() => {
  const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0; };
  const label = el => ((el.innerText || el.value || el.getAttribute('aria-label') || el.title || '').trim().replace(/\s+/g, ' ').slice(0, 24));
  const sel = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
  const CLICK = 'button,[role=button],a[href],select,summary,input[type=checkbox],input[type=radio]';
  const out = { P1: [], P2: [], P3: [], P5: [] };
  for (const b of document.querySelectorAll(CLICK)) {
    if (!vis(b)) continue;
    const r = b.getBoundingClientRect();
    if (r.top > innerHeight * 4) continue;
    if (b.tagName === 'A' && getComputedStyle(b).display === 'inline') continue;          // 글 속 링크
    if (b.matches('input[type=checkbox],input[type=radio]') && b.closest('label')) continue;
    const up = b.parentElement && b.parentElement.closest(CLICK);
    if (up && up.getBoundingClientRect().height >= 36) continue;                          // 큰 누를 상자 안의 글
    if (b.closest('[aria-hidden=true]')) continue;
    if (r.height < 35.5) out.P1.push(`${sel(b)} 「${label(b)}」 ${Math.round(r.width)}×${Math.round(r.height)}px`);
  }
  for (const i of document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]),textarea,select')) {
    if (!vis(i)) continue;
    const fz = parseFloat(getComputedStyle(i).fontSize);
    if (fz < 16) out.P2.push(`${sel(i)} 「${label(i) || i.placeholder || ''}」 ${fz}px`);
  }
  const ov = document.documentElement.scrollWidth - innerWidth;
  if (ov > 1) out.P3.push(`가로로 ${ov}px 넘침`);
  // 떠 있는 단추(의견·법)는 shadow 안에 있을 수 있어 화면 점으로 찾는다
  const fl = [];
  for (const h of document.querySelectorAll('body > *')) {
    const roots = [h, ...(h.shadowRoot ? h.shadowRoot.querySelectorAll('*') : [])];
    for (const e of roots) { const s = getComputedStyle(e); if (s.position === 'fixed' && +s.zIndex >= 2147482990 && +s.zIndex <= 2147483000 && vis(e)) { const r = e.getBoundingClientRect(); if (r.width < 200 && r.height < 80) fl.push([e, r]); } }
  }
  for (const b of document.querySelectorAll(CLICK)) {
    if (!vis(b)) continue;
    let fixed = false; for (let e = b; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { fixed = true; break; }
    if (!fixed) continue;
    const r = b.getBoundingClientRect();
    for (const [f, q] of fl) if (!f.contains(b) && r.left < q.right - 2 && r.right > q.left + 2 && r.top < q.bottom - 2 && r.bottom > q.top + 2) out.P5.push(`${sel(b)} 「${label(b)}」 위에 떠 있는 단추`);
  }
  for (const k in out) out[k] = [...new Set(out[k])];
  return out;
});

// P4 — 단추를 하나씩 눌러 「덮는 창이 떴는데 기록 칸이 없음」을 찾는다
const state = p => p.evaluate(() => {
  let ov = 0;
  for (const e of document.querySelectorAll('body *')) {
    const s = getComputedStyle(e); if (s.position !== 'fixed' || s.display === 'none' || s.visibility === 'hidden') continue;
    const r = e.getBoundingClientRect(); if (r.width * r.height > innerWidth * innerHeight * 0.25) ov++;
  }
  return { ov, hl: history.length, path: location.pathname, back: window.__uiBack || 0 };
});
const candidates = p => p.evaluate(n => {
  const vis = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && r.top < innerHeight * 2; };
  const SKIP = /로그아웃|초기화|지우기|삭제|백업|복원|내보내기|불러오기|설치|공유|인쇄|복사|다운로드|새로고침|🔄|낭독|읽어|의견/;
  const seen = new Set(), res = [];
  for (const e of document.querySelectorAll('button,[role=button],summary')) {
    if (!vis(e)) continue;
    const t = (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!t || SKIP.test(t) || seen.has(t)) continue;
    seen.add(t); e.setAttribute('data-uiprobe', res.length); res.push(t);
    if (res.length >= n) break;
  }
  return res;
}, CRAWL);

async function crawl(ctx, base, url, pre) {
  const found = [];
  let o = await openScreen(ctx, base, url, pre).catch(() => null); if (!o) return found;
  const list = await candidates(o.p); await o.p.close();
  for (let i = 0; i < list.length; i++) {
    o = await openScreen(ctx, base, url, pre).catch(() => null); if (!o) continue;
    const { p } = o;
    try {
      await candidates(p);
      const s0 = await state(p);
      await p.locator(`[data-uiprobe="${i}"]`).click({ timeout: 2500 });
      await p.waitForTimeout(700);
      const s1 = await state(p);
      if (s1.path === s0.path && s1.ov > s0.ov && s1.back === s0.back) {
        // 창이 떴다 — 폰 뒤로를 눌러 그 창만 닫히는지 본다(앞 칸 __start__ 로 나가면 칸이 없던 것)
        await p.goBack({ timeout: 3000 }).catch(() => {});
        await p.waitForTimeout(700);
        const s2 = await state(p).catch(() => ({ path: '?' }));
        if (s2.path !== s0.path) found.push(`「${list[i]}」 로 뜬 창에서 폰 뒤로를 누르면 창이 아니라 화면을 떠남(기록 칸 없음)`);
      }
    } catch (e) { /* 못 누른 단추는 넘어간다 */ }
    await p.close();
  }
  return found;
}

(async () => {
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port;
  fs.writeFileSync(path.join(SITE, '__start__.html'), '<!doctype html><title>start</title>');
  const browser = await chromium.launch();
  const rows = [], skipped = [], pageErrs = [];
  const allowed = (url, rule, msg) => ALLOW.some(a => url.startsWith(a.path) && a.rule === rule && msg.includes(a.text));
  const screens = SCREENS.filter(s => !ONLY || s[1].includes('/' + ONLY));
  await Promise.all([390, 360].map(async width => {
    const ctx = await context(browser, base, width);
    for (const [name, url, pre] of screens) {
      let o;
      try { o = await openScreen(ctx, base, url, pre); } catch (e) { skipped.push(`${name}(${width}px): 먼저 누를 「${pre.join(' → ')}」 을 못 찾음`); continue; }
      const m = await measure(o.p);
      o.errs.forEach(e => pageErrs.push(`${name}: ${e}`));
      await o.p.close();
      for (const rule of ['P1', 'P2', 'P3', 'P5']) for (const msg of m[rule]) if (!allowed(url, rule, msg)) rows.push([name, width, rule, msg]);
    }
    if (width === 390) for (const [name, url, pre] of screens) for (const msg of await crawl(ctx, base, url, pre)) if (!allowed(url, 'P4', msg)) rows.push([name, width, 'P4', msg]);
    await ctx.close();
  }));
  await browser.close(); srv.close();
  fs.unlinkSync(path.join(SITE, '__start__.html'));

  const NAME = { P1: '손끝 단추 36px 미만', P2: '입력칸 글자 16px 미만', P3: '가로 넘침', P4: '겹창 기록 칸 없음', P5: '떠 있는 단추가 가림' };
  const uniq = [...new Map(rows.map(r => [r[0] + r[2] + r[3], r])).values()];
  let md = `## 화면 실측 점검(uiprobe)\n\n`;
  md += uniq.length ? `어긴 곳 ${uniq.length}개\n\n| 화면 | 폭 | 규칙 | 내용 |\n|---|---|---|---|\n` + uniq.map(r => `| ${r[0]} | ${r[1]} | ${r[2]} ${NAME[r[2]]} | ${r[3].replace(/\|/g, '\\|')} |`).join('\n') + '\n' : '어긴 곳 없음\n';
  if (skipped.length) md += `\n건너뛴 화면(앱이 바뀌어 누를 단추를 못 찾음 — tools/uiprobe/uiprobe.js 의 SCREENS 를 고칠 것)\n\n` + [...new Set(skipped)].map(s => '- ' + s).join('\n') + '\n';
  if (pageErrs.length) md += `\n화면 스크립트 오류\n\n` + [...new Set(pageErrs)].slice(0, 20).map(s => '- ' + s).join('\n') + '\n';
  console.log(md);
  if (OUT) fs.writeFileSync(OUT, md);
  process.exit(uniq.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
