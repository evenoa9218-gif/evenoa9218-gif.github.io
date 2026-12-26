#!/usr/bin/env node
/**
 * perfprobe — 다섯 앱이 「주소를 연 때부터 첫 화면이 다 보일 때까지」 몇 초 걸리는지 잰다 (2026-12-27).
 *
 *   node perfprobe.js --site DIR [--base DIR] [--runs 5] [--out perf.md] [--only criminal]
 *     --site  재려는 글로 꾸민 사이트 폴더(허브 / · 앱 /MCQ/ …), --base 견줄 글(main)로 꾸민 폴더
 *
 * 조건: 폰 폭 390px, CPU 4배 느리게, 내려받기 10Mbps·왕복 60ms(보통 LTE 어림), 캐시 없음(첫 방문), 서비스워커 끔.
 * 로컬 서버가 GitHub Pages 처럼 gzip 으로 보내고, 글꼴·React·Babel 은 실제 CDN 에서 받는다.
 * 계정 서버·Firebase 요청은 막는다(점검이 이용자 기록이나 서버를 건드리지 않게).
 * 「뜸」 = 화면의 단추·링크·제목 수가 끝값의 80% 에 처음 닿은 때. 여러 번 재서 가운데값을 쓴다.
 * budget.json 의 목표(초)를 넘기면 1로 끝난다.
 */
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib');
const { chromium } = require('playwright');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SITES = [['지금', arg('site', '.')]];
if (arg('base')) SITES.unshift(['main', arg('base')]);
const RUNS = +arg('runs', 5), OUT = arg('out'), ONLY = arg('only');
const BUDGET = JSON.parse(fs.readFileSync(path.join(__dirname, 'budget.json'), 'utf8'));

const PAGES = [
  ['허브', '/'], ['통합 검색', '/search.html'], ['선택형 민사', '/MCQ/'], ['선택형 형사', '/MCQ/criminal.html'],
  ['선택형 공법', '/MCQ/public-law.html'], ['회차별 풀기', '/MCQ/exam.html'], ['암기장', '/Core_Notes/'],
  ['사례형', '/CASE_Practice/'], ['기록형', '/RECORD_Practice/'],
].filter(p => !ONLY || p[1].includes(ONLY));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
function serve(root) {
  root = path.resolve(root);
  const gz = new Map();                                   // 압축은 한 번만 — 재는 시간에 섞이지 않게
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
      if (f !== root && !f.startsWith(root + path.sep)) { r.writeHead(403); return r.end(); }
      try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!gz.has(f)) gz.set(f, zlib.gzipSync(fs.readFileSync(f), { level: 6 })); }
      catch (e) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-encoding': 'gzip', 'cache-control': 'no-store' });
      r.end(gz.get(f));
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

async function once(browser, base, url) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  try {
    await ctx.addInitScript(() => {
      localStorage.setItem('law_auth', JSON.stringify({ uid: 'perfprobe', name: '점검', token: 'a'.repeat(64) }));
      localStorage.setItem('lawhub_uid', 'perfprobe'); localStorage.setItem('hub_last_uid', 'perfprobe');
      localStorage.setItem('lawhub_install_guide_v1', 'seen');
      const S = window.__pp = { log: [], long: 0 };
      try { new PerformanceObserver(l => { for (const e of l.getEntries()) S.long += e.duration - 50; }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
      const tick = () => {
        if (document.body) { const n = [...document.querySelectorAll('button,a[href],h1,h2,h3,[role=button]')].filter(e => e.offsetHeight > 0).length; S.log.push([performance.now(), n]); }
        setTimeout(tick, 50);
      };
      tick();
    });
    await ctx.route(u => /workers\.dev|firebasedatabase|law\.go\.kr/.test(u.hostname), r => r.fulfill({ status: 503, body: '' }));
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', e => errs.push(String(e).split('\n')[0].slice(0, 140)));
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0; cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; });
    await p.goto(base + url, { waitUntil: 'load', timeout: 60000 });
    for (let i = 0; i < 40; i++) {                         // 단추 수가 1.5초 동안 그대로면 다 뜬 것
      await p.waitForTimeout(300);
      const still = await p.evaluate(() => { const l = window.__pp.log, z = l[l.length - 1]; if (!z || !z[1]) return false; const c = l.findLast(x => x[1] !== z[1]); return z[0] - (c ? c[0] : 0) > 1500; });
      if (still) break;
    }
    const m = await p.evaluate(() => {
      const l = window.__pp.log, end = l.length ? l[l.length - 1][1] : 0, hit = l.find(x => x[1] >= end * 0.8 && x[1] > 0);
      const f = performance.getEntriesByName('first-contentful-paint')[0];
      return { ready: hit ? hit[0] : NaN, fcp: f ? f.startTime : NaN, long: window.__pp.long, n: end };
    });
    return { ...m, kb: bytes / 1024, errs };
  } finally { await ctx.close(); }
}
const mid = a => { const s = a.filter(x => !isNaN(x)).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };

(async () => {
  const browser = await chromium.launch();
  const srv = [];
  for (const [n, d] of SITES) { const s = await serve(d); srv.push([n, `http://127.0.0.1:${s.address().port}`, s]); }
  const rows = [], over = [];
  for (const [name, url] of PAGES) {
    const got = Object.fromEntries(srv.map(([n]) => [n, []]));
    for (let i = 0; i < RUNS; i++) for (const [n, b] of srv) got[n].push(await once(browser, b, url));   // 번갈아 재서 기계 사정이 한쪽에 쏠리지 않게
    for (const [n] of srv) {
      const g = got[n], r = { name, url, site: n, ready: mid(g.map(x => x.ready)), min: Math.min(...g.map(x => x.ready)), max: Math.max(...g.map(x => x.ready)), fcp: mid(g.map(x => x.fcp)), long: mid(g.map(x => x.long)), kb: mid(g.map(x => x.kb)), n: mid(g.map(x => x.n)), errs: [...new Set(g.flatMap(x => x.errs))] };
      rows.push(r);
      if (n === '지금' && !(r.ready / 1000 <= (BUDGET[url] || BUDGET['*']))) over.push(`${name} ${(r.ready / 1000).toFixed(2)}초 > 목표 ${BUDGET[url] || BUDGET['*']}초`);
      console.log(JSON.stringify(r));
    }
  }
  const s = x => (x / 1000).toFixed(2);
  const md = ['# 속도 점검', '', `폰 폭 390px · CPU 4배 느리게 · 10Mbps/60ms · 첫 방문 · ${RUNS}번 재서 가운데값`, '', '| 화면 | 글 | 다 뜨기까지(초) | 가장 빠름~느림 | 첫 그림(초) | 멈칫한 시간(초) | 내려받은 양(KB) | 단추·제목 수 | 오류 |', '|---|---|--:|--:|--:|--:|--:|--:|---|',
    ...rows.map(r => `| ${r.name} | ${r.site} | ${s(r.ready)} | ${s(r.min)}~${s(r.max)} | ${s(r.fcp)} | ${s(r.long)} | ${Math.round(r.kb)} | ${r.n} | ${r.errs.join(' / ') || '없음'} |`), '',
    over.length ? '## 목표를 넘긴 화면\n\n' + over.map(x => '- ' + x).join('\n') : '모든 화면이 목표 안에 듦'].join('\n');
  if (OUT) fs.writeFileSync(OUT, md); console.log('\n' + md);
  srv.forEach(x => x[2].close()); await browser.close();
  process.exit(over.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
