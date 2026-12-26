#!/usr/bin/env node
/**
 * drive — 고친 화면을 실제 브라우저로 열고 차례로 눌러 보며 단계마다 그림과 오류를 남긴다 (2026-12-27).
 * .claude/skills/verify 가 쓴다. uiprobe 는 정해진 화면을 규칙으로 재고, 이것은 「이번에 고친 그 자리」를 눌러 본다.
 *
 *   node tools/verify/drive.js --site DIR --url /MCQ/criminal.html [단계…] [--shot DIR] [--width 390,360,1280] [--dark] [--pk DIR]
 *     --site   허브가 / 에, 앱이 /MCQ/ /Core_Notes/ /CASE_Practice/ /RECORD_Practice/ 에 있는 폴더
 *     --pk     React·Babel 을 CDN 대신 내줄 폴더(uiprobe 의 --pk 와 같은 꼴). 없으면 CDN 에서 받는다
 *   단계(적은 차례대로 한다)
 *     --click "글자" | --click "css:선택자"   누른다        --type "css:선택자=넣을 글"   글을 넣는다
 *     --back                                    폰 뒤로가기   --reload                      새로 고침
 *     --wait 800                                기다린다(ms)  --offline                     이때부터 내려받기가 모두 실패
 *     --expect "글자"                           이 글이 보여야 한다(없으면 실패)
 *     --absent "글자"                           이 글이 보이면 실패
 * 가짜 계정으로 로그인 창을 건너뛰고, 계정 서버·Firebase 요청은 503 으로 막는다 — 이용자 기록을 건드리지 않는다.
 * 화면 오류(pageerror)·없는 파일(404)·못 누른 단계·어긋난 기대가 하나라도 있으면 1로 끝난다.
 */
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const A = process.argv.slice(2), steps = [], opt = { width: '390,360,1280' };
const VAL = ['site', 'url', 'shot', 'width', 'pk'], STEP1 = ['click', 'type', 'wait', 'expect', 'absent'], STEP0 = ['back', 'reload', 'offline'];
for (let i = 0; i < A.length; i++) {
  const k = A[i].replace(/^--/, '');
  if (VAL.includes(k)) opt[k] = A[++i]; else if (STEP1.includes(k)) steps.push([k, A[++i]]);
  else if (STEP0.includes(k)) steps.push([k]); else if (k === 'dark') opt.dark = true;
  else { console.error('모르는 인자: ' + A[i]); process.exit(2); }
}
if (!opt.site || !opt.url) { console.error('--site 와 --url 이 있어야 한다'); process.exit(2); }
const SITE = path.resolve(opt.site), OUT = path.resolve(opt.shot || 'verify-shots');
fs.mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => {
  let f = path.join(SITE, decodeURIComponent(q.url.split('?')[0]));
  if (f !== SITE && !f.startsWith(SITE + path.sep)) { r.writeHead(403); return r.end(); }
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); const b = fs.readFileSync(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }
  catch (e) { r.writeHead(404); r.end(); }
});
const P = (n, f) => opt.pk && path.join(opt.pk, n, 'package', f);
const CDN = [[/react-dom(@|\/)18\.3\.1/, P('react-dom-18.3.1', 'umd/react-dom.production.min.js')], [/react(@|\/)18\.3\.1/, P('react-18.3.1', 'umd/react.production.min.js')],
  [/react-dom/, P('react-dom-18.2.0', 'umd/react-dom.production.min.js')], [/react/, P('react-18.2.0', 'umd/react.production.min.js')], [/babel/, P('babel-standalone-7.23.2', 'babel.min.js')]];

(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`, browser = await chromium.launch();
  let bad = 0;
  for (const w of opt.width.split(',').map(Number)) {
    const phone = w < 760;
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block', colorScheme: opt.dark ? 'dark' : 'light' });
    await ctx.addInitScript(() => {
      localStorage.setItem('law_auth', JSON.stringify({ uid: 'verify', name: '점검', token: 'a'.repeat(64) }));
      localStorage.setItem('lawhub_uid', 'verify'); localStorage.setItem('hub_last_uid', 'verify'); localStorage.setItem('lawhub_install_guide_v1', 'seen');
    });
    let off = false;
    await ctx.route('**/*', route => {
      const u = route.request().url();
      if (off) return route.abort('internetdisconnected');
      if (u.startsWith(base)) return route.continue();
      if (/workers\.dev|firebasedatabase|law\.go\.kr/.test(new URL(u).hostname)) return route.fulfill({ status: 503, body: '' });
      if (opt.pk) { if (/pretendard|fonts\./.test(u)) return route.fulfill({ status: 200, contentType: 'text/css', body: '' }); for (const [re, f] of CDN) if (re.test(u)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) }); }
      return route.continue();
    });
    const p = await ctx.newPage(), log = [];
    p.on('pageerror', e => log.push('화면 오류: ' + String(e).split('\n')[0].slice(0, 200)));
    p.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400) log.push(`HTTP ${r.status()} ${r.url().slice(base.length)}`); });
    p.on('dialog', d => { log.push(`(확인 창 「${d.message().slice(0, 60)}」 → 취소)`); d.dismiss(); });
    const shot = async n => { await p.screenshot({ path: path.join(OUT, `${w}-${n}.png`) }); };
    const seen = t => p.getByText(t, { exact: false }).filter({ visible: true }).count();
    await p.goto('about:blank'); await p.goto(base + opt.url, { waitUntil: 'load' }); await p.waitForTimeout(1500); await shot('00-처음');
    let i = 0;
    for (const [k, v] of steps) {
      i++; const n = String(i).padStart(2, '0') + '-' + k;
      try {
        if (k === 'click') await (v.startsWith('css:') ? p.locator(v.slice(4)) : p.getByText(v, { exact: false })).filter({ visible: true }).first().click({ timeout: 5000 });
        else if (k === 'type') { const m = v.replace(/^css:/, ''), c = m.lastIndexOf('='); await p.locator(m.slice(0, c)).first().fill(m.slice(c + 1), { timeout: 5000 }); }
        else if (k === 'back') await p.goBack({ timeout: 5000 }).catch(() => {});
        else if (k === 'reload') await p.reload({ waitUntil: 'load' });
        else if (k === 'offline') off = true;
        else if (k === 'wait') await p.waitForTimeout(+v);
        else if (k === 'expect' && !(await seen(v))) throw new Error('안 보임');
        else if (k === 'absent' && (await seen(v))) throw new Error('보이면 안 되는데 보임');
        await p.waitForTimeout(['expect', 'absent', 'wait'].includes(k) ? 0 : 700);
      } catch (e) { log.push(`✗ ${i}단계 ${k} 「${v || ''}」: ${String(e.message).split('\n')[0].slice(0, 120)}`); }
      await shot(n);
    }
    const fail = log.filter(x => !x.startsWith('('));
    if (fail.length) bad = 1;
    console.log(`폭 ${w}: ${fail.length ? '문제 ' + fail.length + '건' : '이상 없음'} (단계 ${steps.length}, 끝 주소 ${p.url().replace(base, '')})`);
    [...new Set(log)].forEach(x => console.log('  ' + x));
    await ctx.close();
  }
  await browser.close(); srv.close();
  console.log('그림: ' + OUT); process.exit(bad);
})().catch(e => { console.error(e); process.exit(2); });
