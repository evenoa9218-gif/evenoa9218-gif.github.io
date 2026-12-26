#!/usr/bin/env node
/**
 * 솔의 방(la-chambre-de-sol) 속도 — 주소를 연 때부터 첫 화면 그림이 다 보일 때까지 몇 초인지 잰다 (2026-12-27).
 *
 *   node tools/sol/speed.js [--site DIR] [--base DIR] [--live URL] [--runs 5] [--out speed.md]
 *     --site 재려는 저장소 폴더(기본: 이 저장소), --base 견줄 저장소 폴더(main), --live 실제 주소도 같이 잰다
 *
 * 폰 조건: 폭 390px, CPU 4배 느리게, 10Mbps·왕복 60ms(보통 LTE 어림), 첫 방문(캐시·서비스워커 없음).
 *   PC 는 폭 1280px, 같은 인터넷, CPU 그대로. 허브의 tools/perfprobe 와 같은 조건이라 서로 견줄 수 있다.
 * 「보임」 = 지금 방의 큰 그림(선반은 책 그림 전부까지)이 다 내려와 화면에 그려진 때.  「눌림」 = 방·선반 단추가 일하기 시작한 때.
 * 여러 번 번갈아 재서 가운데값을 쓴다. budget.json 의 목표(초)를 넘기면 1로 끝난다.
 */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const serve = require('./serve.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const RUNS = +arg('runs', 5), DIR = '/la-chambre-de-sol/';
const BUDGET = JSON.parse(fs.readFileSync(path.join(__dirname, 'budget.json'), 'utf8'));
const SCENES = [['폰 입구', '', 390, 844], ['폰 북커버 선반', '#bookcovers', 390, 844], ['PC 입구', '', 1280, 800]];

async function once(browser, base, hash, w, h) {
  const phone = w < 760;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block' });
  try {
    await ctx.addInitScript(() => {
      const S = window.__spd = { seen: 0, tap: 0, seenKB: 0, long: 0 };
      try { new PerformanceObserver(l => { for (const e of l.getEntries()) S.long += e.duration - 50; }).observe({ type: 'longtask', buffered: true }); } catch (e) {}
      const done = i => i.complete && i.naturalWidth > 0;
      const tick = () => {
        const sc = document.querySelector('.scene.is-active.is-ready');
        if (!S.tap && window.__sol && window.__solCabinet) S.tap = performance.now();
        if (!S.seen && sc) {
          const plate = sc.querySelector('img.plate:not(.plate-open)');
          const books = sc.dataset.room === 'bookcovers' ? [...sc.querySelectorAll('.bc-book img')] : null;
          if (plate && done(plate) && (!books || (books.length > 0 && books.every(done)))) S.seen = performance.now();
        }
        if (!S.seen || !S.tap) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(String(e).split('\n')[0].slice(0, 140)));
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 });
    if (phone) await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let bytes = 0; cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength; });
    await p.goto(base + DIR + hash, { waitUntil: 'commit', timeout: 60000 });
    await p.waitForFunction(() => window.__spd && window.__spd.seen && window.__spd.tap, null, { timeout: 60000, polling: 50 });
    const at = bytes / 1024;
    await p.waitForLoadState('load'); await p.waitForTimeout(2500);
    const m = await p.evaluate(() => { const f = performance.getEntriesByName('first-contentful-paint')[0]; return { ...window.__spd, fcp: f ? f.startTime : NaN }; });
    return { ...m, at, kb: bytes / 1024, errs };
  } finally { await ctx.close(); }
}
const mid = a => { const s = a.filter(x => !isNaN(x)).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : NaN; };

(async () => {
  const sites = [], close = [];
  for (const [n, d] of [['main', arg('base')], ['지금', arg('site', path.resolve(__dirname, '..', '..'))]]) if (d) { const s = await serve(d); sites.push([n, s.url]); close.push(s.close); }
  if (arg('live')) sites.push(['실제 주소', arg('live').replace(/\/$/, '')]);
  const browser = await chromium.launch(), rows = [], over = [];
  for (const [name, hash, w, h] of SCENES) {
    const got = Object.fromEntries(sites.map(([n]) => [n, []]));
    for (let i = 0; i < RUNS; i++) for (const [n, b] of sites) got[n].push(await once(browser, b, hash, w, h));
    for (const [n] of sites) {
      const g = got[n], m = k => mid(g.map(x => x[k]));
      const r = { name, site: n, seen: m('seen'), min: Math.min(...g.map(x => x.seen)), max: Math.max(...g.map(x => x.seen)), tap: m('tap'), fcp: m('fcp'), long: m('long'), at: m('at'), kb: m('kb'), errs: [...new Set(g.flatMap(x => x.errs))] };
      rows.push(r); console.log(JSON.stringify(r));
      if (n === '지금' && !(r.seen / 1000 <= BUDGET[name])) over.push(`${name} ${(r.seen / 1000).toFixed(2)}초 > 목표 ${BUDGET[name]}초`);
    }
  }
  const s = x => (x / 1000).toFixed(2);
  const md = ['# 솔의 방 속도', '', `폰: 폭 390px · CPU 4배 느리게 · 10Mbps/60ms · 첫 방문. PC: 폭 1280px · 같은 인터넷. ${RUNS}번 재서 가운데값`, '',
    '| 화면 | 글 | 보임(초) | 가장 빠름~느림 | 눌림(초) | 첫 그림(초) | 멈칫(초) | 보일 때까지 받은 양(KB) | 모두 받은 양(KB) | 오류 |', '|---|---|--:|--:|--:|--:|--:|--:|--:|---|',
    ...rows.map(r => `| ${r.name} | ${r.site} | ${s(r.seen)} | ${s(r.min)}~${s(r.max)} | ${s(r.tap)} | ${s(r.fcp)} | ${s(r.long)} | ${Math.round(r.at)} | ${Math.round(r.kb)} | ${r.errs.join(' / ') || '없음'} |`), '',
    over.length ? '## 목표를 넘긴 화면\n\n' + over.map(x => '- ' + x).join('\n') : '모든 화면이 목표 안에 듦'].join('\n');
  if (arg('out')) fs.writeFileSync(arg('out'), md + '\n');
  console.log('\n' + md);
  close.forEach(f => f()); await browser.close();
  process.exit(over.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
