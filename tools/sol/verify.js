#!/usr/bin/env node
/**
 * 솔의 방(la-chambre-de-sol) 확인 — 실제 브라우저로 폰(390·360)과 PC(1280)에 띄워 직접 누르며 잰다 (2026-12-27).
 * .claude/skills/verify-sol 이 쓴다. 변호사시험 앱은 tools/verify·tools/uiprobe 가 따로 본다.
 *
 *   node tools/sol/verify.js [--site DIR] [--out DIR] [--width 390,360,1280] [--only files,shelf,detail,back,memo,add,health,gesture]
 *
 *  files   북커버 사진 파일이 규격(spec.json)대로인가: 캔버스·본체 크기·자리, 배경이 투명한가(네모 잔해), 책 안쪽이 뚫리지 않았나(누끼가 안감·끈까지 지운 것)
 *  shelf   선반의 책이 모두 같은 크기인가, 밑단이 선반에 닿는가, 화면 밖으로 잘리지 않는가
 *  detail  책마다 눌러 열고 사진을 끝까지 넘기며: 사진이 아치 밖으로 잘리는가, 화살표·아래 표시와 겹치는가
 *  back    뒤로가기 한 번에 겹창 하나, 그다음 앞 방. 전환 중에 누른 방이 버려지지 않는가
 *  memo    적던 메모·고치던 칸이 다른 단추를 눌러도 남는가
 *  add     사진을 넣어 새 북커버를 만들고(보정 모듈 포함) 새로 고친 뒤에도 남는가
 *  gesture 손가락 움직임(gesture.js): 밀기·벌리기·길게 누르기·튕기기·중간에 잡기·움직임 줄이기
 *  health  화면 오류, 없는 파일(404), 가로 넘침, 깨진 태그
 * 결과는 --out 에 report.md·report.json 과 그림으로 남긴다. 어긋난 것이 하나라도 있으면 1로 끝난다.
 * 서비스워커는 끄고 띄운다. 저장은 띄운 브라우저 안에만 남아 SOL 의 기록을 건드리지 않는다.
 */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const serve = require('./serve.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SITE = path.resolve(arg('site', path.resolve(__dirname, '..', '..'))), OUT = path.resolve(arg('out', 'sol-verify'));
const WIDTHS = arg('width', '390,360,1280').split(',').map(Number), HEIGHT = { 390: 844, 360: 740, 1280: 800 };
const ONLY = (arg('only', 'files,shelf,detail,back,memo,add,health,gesture')).split(',');
const SPEC = JSON.parse(fs.readFileSync(path.join(__dirname, 'spec.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true });
const bad = [], good = [], note = [];
const check = (ok, where, msg) => { (ok ? good : bad).push(`${where}: ${msg}`); return ok; };
const r1 = n => Math.round(n * 10) / 10;

/* 화면 안에서 쓰는 도구: 사진의 본체(가름끈 뺀 몸통)와 보이는 범위를 잰다 */
const PAGE_TOOLS = () => {
  const memo = {};
  window.__bodyOf = src => memo[src] || (memo[src] = (async () => {
    const im = new Image(); im.src = src; await im.decode();
    const c = document.createElement('canvas'), W = c.width = im.naturalWidth, H = c.height = im.naturalHeight;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, W, H).data, A = (i, j) => d[(j * W + i) * 4 + 3];
    const row = new Array(H).fill(0), col = new Array(W).fill(0); let ex = [W, H, 0, 0];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = A(i, j); if (a >= 210) row[j]++; if (a > 8) { if (i < ex[0]) ex[0] = i; if (j < ex[1]) ex[1] = j; if (i + 1 > ex[2]) ex[2] = i + 1; if (j + 1 > ex[3]) ex[3] = j + 1; } }
    const span = v => { const m = Math.max(...v) / 2; let a = v.findIndex(n => n >= m), b = v.length - 1; while (v[b] < m) b--; return [a, b + 1]; };
    const [y0, y1] = span(row);
    for (let j = y0; j < y1; j++) for (let i = 0; i < W; i++) if (A(i, j) >= 210) col[i]++;
    const [x0, x1] = span(col);
    let hole = 0, sum = 0;                                  // 본체 안쪽에 뚫린 구멍: 줄마다 왼끝~오른끝 사이의 투명한 점
    for (let j = y0; j < y1; j++) { let a = 0, b = W - 1; while (a < W && A(a, j) < 210) a++; while (b > a && A(b, j) < 210) b--; for (let i = a; i <= b; i++) { sum++; if (A(i, j) < 128) hole++; } }
    return { W, H, x0, y0, x1, y1, ex, hole: hole / sum * 100, corner: [A(0, 0), A(W - 1, 0), A(0, H - 1), A(W - 1, H - 1)] };
  })());
  /* 본체·보이는 범위를 화면 좌표로 */
  window.__onScreen = async img => { const b = await window.__bodyOf(img.getAttribute('src')), r = img.getBoundingClientRect(), sx = r.width / b.W, sy = r.height / b.H; return { body: [r.left + b.x0 * sx, r.top + b.y0 * sy, r.left + b.x1 * sx, r.top + b.y1 * sy], all: [r.left + b.ex[0] * sx, r.top + b.ex[1] * sy, r.left + b.ex[2] * sx, r.top + b.ex[3] * sy] }; };
};
const books = p => p.evaluate(() => window.SOL_ROOM_DATA.atelierItems.filter(a => a.cat === '북커버' && !a.sample).map(a => ({ id: a.id, name: a.name, slot: a.slot, photo: a.photo, photos: a.photos.map(x => ({ src: x.src || x, label: x.label || '' })) })));
const settle = p => p.waitForFunction(() => window.__sol && window.__solCabinet && !window.__sol.busy, null, { timeout: 15000 });
const room = p => p.evaluate(() => window.__sol.room);
const layers = p => p.evaluate(() => window.__solCabinet.openCount());
const press = async (p, sel, phone) => { const l = p.locator(sel).filter({ visible: true }).first(); if (phone) await l.tap({ timeout: 5000 }); else await l.click({ timeout: 5000 }); };

(async () => {
  const srv = await serve(SITE), URL0 = srv.url + '/la-chambre-de-sol/', browser = await chromium.launch();
  for (const w of WIDTHS) {
    const phone = w < 760, W = `폭 ${w}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: HEIGHT[w] || 800 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1, serviceWorkers: 'block' });
    await ctx.addInitScript(PAGE_TOOLS);
    const log = [];
    const open = async hash => {
      const p = await ctx.newPage();
      p.on('pageerror', e => log.push('화면 오류 ' + String(e).split('\n')[0].slice(0, 160)));
      p.on('response', r => { if (r.url().startsWith(srv.url) && r.status() >= 400) log.push(`없는 파일 ${r.status()} ${r.url().slice(srv.url.length)}`); });
      await p.goto(URL0 + hash, { waitUntil: 'load' }); await settle(p); await p.waitForTimeout(700); return p;
    };
    /* 한 가지가 중간에 멈춰도 나머지는 이어서 본다 */
    const part = async (k, f) => { if (!ONLY.includes(k)) return; try { await f(); } catch (e) { check(false, `${W} ${k}`, '점검이 중간에 멈춤 — ' + String(e.message).split('\n').slice(0, 3).join(' ').slice(0, 200)); } };
    const shot = (p, n) => p.screenshot({ path: path.join(OUT, `${w}-${n}.png`) });

    /* ── 사진 파일 ── */
    if (w === WIDTHS[0]) await part('files', async () => {
      const p = await open('#bookcovers');
      for (const b of await books(p)) {
        const one = async (src, kind, label) => {
          const m = await p.evaluate(s => window.__bodyOf(s), src), S = SPEC[kind], t = S['허용'], bw = m.x1 - m.x0, bh = m.y1 - m.y0, at = `${b.name} ${label}`;
          check(m.W === S['캔버스'][0] && m.H === S['캔버스'][1], at, `캔버스 ${m.W}×${m.H} (규격 ${S['캔버스'].join('×')})`);
          check(m.corner.every(a => a === 0), at, `네 귀퉁이 투명 (${m.corner.join(',')})`);
          check(m.hole <= 1, at, `안쪽에 뚫린 구멍 ${m.hole.toFixed(1)}% (1% 까지)`);
          if (S['본체']) check(Math.abs(bw - S['본체'][0]) <= t && Math.abs(bh - S['본체'][1]) <= t && Math.abs(m.x0 - S['자리'][0]) <= t && Math.abs(m.y0 - S['자리'][1]) <= t, at, `본체 ${bw}×${bh} 자리 (${m.x0},${m.y0}) (규격 ${S['본체'].join('×')}, (${S['자리'].join(',')}), ±${t})`);
          if (S['높이']) check(Math.abs(bh - S['높이']) <= t, at, `본체 높이 ${bh} (규격 ${S['높이']} ±${t})`);
          if (S['안에']) check(bw <= S['안에'][0] + t && bh <= S['안에'][1] + t && (bw >= S['안에'][0] - t || bh >= S['안에'][1] - t), at, `본체 ${bw}×${bh} (${S['안에'].join('×')} 안에 한 변이 꽉 차게, ±${t})`);
          if (S['가운데']) check(Math.abs((m.x0 + m.x1) / 2 - S['가운데'][0]) <= t && Math.abs((m.y0 + m.y1) / 2 - S['가운데'][1]) <= t, at, `가운데 (${(m.x0 + m.x1) / 2},${(m.y0 + m.y1) / 2})`);
        };
        await one(b.photo, '선반 누끼', '선반');
        for (const f of b.photos) await one(f.src, /-unfolded/.test(f.src) ? '뒷날개 컷' : /-open/.test(f.src) ? '펼친 컷' : '세로 컷', f.label);
      }
      await p.close();
    });

    /* ── 선반 ── */
    await part('shelf', async () => {
      const p = await open('#bookcovers');
      await p.waitForFunction(() => { const l = [...document.querySelectorAll('.bc-book img')]; return l.length && l.every(i => i.complete && i.naturalWidth); }, null, { timeout: 20000 });
      await p.waitForTimeout(1200);
      const L = await p.evaluate(async () => { const o = []; for (const e of document.querySelectorAll('.bc-book')) { const i = e.querySelector('img'), s = document.querySelector(`.hotspot.bc-slot[data-slot="${e.dataset.slot}"]`).getBoundingClientRect(); o.push({ slot: +e.dataset.slot, ...(await window.__onScreen(i)), floor: s.bottom }); } return { o, vw: innerWidth, vh: innerHeight }; });
      const ws = L.o.map(x => x.body[2] - x.body[0]), hs = L.o.map(x => x.body[3] - x.body[1]), sp = a => (Math.max(...a) - Math.min(...a)) / Math.max(...a) * 100;
      const want = (await books(p)).length;
      check(L.o.length === want, W + ' 선반', `책 ${L.o.length}권 (자료 ${want}권)`);
      check(sp(ws) <= 6 && sp(hs) <= 4, W + ' 선반', `책 크기 차이 폭 ${r1(sp(ws))}% 높이 ${r1(sp(hs))}% (폭 6%, 높이 4% 안)`);
      const off = L.o.filter(x => Math.abs(x.body[3] - x.floor) > 3 + (x.body[3] - x.body[1]) * 0.03);
      check(!off.length, W + ' 선반', '책 밑단이 선반에 닿음' + (off.length ? ` — 어긋난 칸 ${off.map(x => x.slot + 1)}` : ''));
      const cut = L.o.filter(x => x.body[0] < 0 || x.body[1] < 0 || x.body[2] > L.vw || x.body[3] > L.vh);
      check(!cut.length, W + ' 선반', '화면 밖으로 잘린 책 없음' + (cut.length ? ` — 잘린 칸 ${cut.map(x => x.slot + 1)}` : ''));
      const hit = L.o.filter(a => L.o.some(b => b.slot === a.slot + 1 && a.slot % 4 !== 3 && b.body[0] < a.body[2] - 1));
      check(!hit.length, W + ' 선반', '옆 책과 겹치지 않음' + (hit.length ? ` — 겹친 칸 ${hit.map(x => x.slot + 1)}` : ''));
      await shot(p, 'shelf'); await p.close();
    });

    /* ── 책 상세 사진 ── */
    await part('detail', async () => {
      const p = await open('#bookcovers'), tiles = [];
      for (const b of await books(p)) {
        const slot = await p.evaluate(id => { const m = window.__solCabinet.bcAssign(); return Object.keys(m).find(k => m[k].id === id); }, b.id);
        await press(p, `.hotspot.bc-slot[data-slot="${slot}"]`, phone);
        const opened = await p.waitForSelector('#solModal.is-open .vt-gal', { timeout: 5000 }).then(() => true, () => false);
        if (!check(opened, `${W} ${b.name}`, '선반에서 누르면 상세가 열림')) { await p.keyboard.press('Escape'); continue; }
        await p.waitForTimeout(650);
        for (let i = 0; i < b.photos.length; i++) {
          await p.waitForFunction(() => { const m = document.querySelector('.vt-gslide.is-active img'); return m && m.complete && m.naturalWidth; }, null, { timeout: 15000 });
          await p.waitForTimeout(420);
          const m = await p.evaluate(async () => {
            const R = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, q = s => document.querySelector('.vt-gal ' + s);
            const img = q('.vt-gslide.is-active img');
            return { ...(await window.__onScreen(img)), stage: R(q('.vt-gal-stage')), prev: R(q('.vt-gnav.prev span')), next: R(q('.vt-gnav.next span')), ind: R(q('.vt-gind')), zoom: q('.spin-zoom-disc') ? R(q('.spin-zoom-disc')) : null };
          });
          const at = `${W} ${b.name} ${b.photos[i].label}`, lap = (a, c) => Math.min(Math.min(a[2], c[2]) - Math.max(a[0], c[0]), Math.min(a[3], c[3]) - Math.max(a[1], c[1]));
          const over = [m.stage[0] - m.all[0], m.stage[1] - m.all[1], m.all[2] - m.stage[2], m.body[3] - m.stage[3]].map(r1);
          check(Math.max(...over) <= 1, at, `아치 안에 다 들어옴 (넘친 px 왼 ${over[0]} 위 ${over[1]} 오른 ${over[2]} 아래 ${over[3]})`);
          const ar = r1(Math.max(lap(m.body, m.prev), lap(m.body, m.next))), id = r1(lap(m.body, m.ind));
          check(ar <= 6, at, `화살표와 겹침 ${Math.max(0, ar)}px (6px 까지)`);
          check(id <= 4, at, `아래 표시와 겹침 ${Math.max(0, id)}px (4px 까지)`);
          const f = path.join(OUT, `${w}-tile-${b.id}-${i}.png`); await p.locator('.vt-gal').screenshot({ path: f }); tiles.push([f, `${b.name} · ${b.photos[i].label}`]);
          if (i < b.photos.length - 1) await press(p, '.vt-gnav.next', phone);
        }
        check(await p.evaluate(() => !!document.querySelector('.vt-gzoom .spin-zoom-disc svg')), `${W} ${b.name}`, '크게 보기 단추가 제 모양(동그라미)');
        await press(p, '#solClose', phone); await p.waitForTimeout(480);
      }
      const s = await ctx.newPage();                      // 한눈에 보는 모음 그림
      await s.setViewportSize({ width: 1240, height: 800 });
      await s.setContent('<body style="margin:12px;font:12px sans-serif;display:grid;grid-template-columns:repeat(6,1fr);gap:8px">' + tiles.map(([f, t]) => `<div><img style="width:100%" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"><br>${t}</div>`).join(''));
      await s.waitForTimeout(500); await s.screenshot({ path: path.join(OUT, `${w}-details.png`), fullPage: true }); await s.close();
      tiles.forEach(([f]) => fs.unlinkSync(f)); await p.close();
    });

    /* ── 뒤로가기 ── */
    await part('back', async () => {
      const at = W + ' 뒤로가기', p = await open(''), back = async () => { await p.goBack({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(700); await settle(p).catch(() => {}); };
      await shot(p, 'entrance');
      await p.evaluate(() => window.__sol.goTo('archive')); await p.waitForTimeout(1700); await settle(p); await shot(p, 'archive');
      await press(p, '.navbtn[data-nav="cabinet"]', phone); await p.waitForTimeout(900); await settle(p); await shot(p, 'cabinet');
      await p.evaluate(() => { const h = [...document.querySelectorAll('.hotspot.pf-niche.has-item')][0]; window.__solCabinet.handleHotspot(h); }); await p.waitForTimeout(700);
      check(await layers(p) === 1, at, '향수를 누르면 크게 보기가 열림'); await shot(p, 'spotlight');
      await press(p, '#solSpotlight .sol-btn[data-spot="detail"]', phone); await p.waitForTimeout(700);
      check(await layers(p) === 1 && await p.locator('#solModal.is-open').count() === 1, at, '상세 시트로 바뀜'); await shot(p, 'perfume-detail');
      await p.evaluate(() => document.querySelector('.sol-gallery button').click()); await p.waitForTimeout(500);
      check(await layers(p) === 2, at, '사진을 누르면 전체 화면이 위에 겹침');
      await back(); check(await layers(p) === 1, at, '뒤로 1번 → 사진만 닫힘');
      await back(); check(await layers(p) === 0 && await room(p) === 'cabinet', at, '뒤로 2번 → 시트가 닫히고 향수장에 머묾');
      await back(); check(await room(p) === 'archive', at, `뒤로 3번 → 전체 아카이브 (지금 ${await room(p)})`);
      await back(); check(await room(p) === 'salon', at, `뒤로 4번 → 입구 (지금 ${await room(p)})`);
      /* 전환 중에 다른 방을 누름 */
      await p.evaluate(() => window.__sol.goTo('cabinet')); await p.waitForTimeout(1200); await settle(p);
      await p.evaluate(() => { document.querySelector('.navbtn[data-nav="armoire"]').click(); setTimeout(() => document.querySelector('.navbtn[data-nav="atelier"]').click(), 90); });
      await p.waitForTimeout(2200); await settle(p);
      check(await room(p) === 'atelier', at, `전환 중에 누른 방으로 이어 감 (옷장→공방, 지금 ${await room(p)})`); await shot(p, 'atelier');
      const n0 = await p.evaluate(() => history.length);
      await p.evaluate(() => { const b = document.querySelector('.navbtn[data-nav="armoire"]'); b.click(); setTimeout(() => b.click(), 90); });
      await p.waitForTimeout(1500); await settle(p); await shot(p, 'armoire');
      await back(); check(await room(p) === 'atelier', at, `같은 방을 두 번 눌러도 뒤로 한 번에 앞 방 (지금 ${await room(p)}, 기록 ${n0}→${await p.evaluate(() => history.length)})`);
      /* 공방 시트에서 책 선반으로 */
      if (await room(p) !== 'atelier') { await p.evaluate(() => window.__sol.goTo('atelier')); await p.waitForTimeout(1200); await settle(p); }
      await press(p, '#roomAction', phone); await p.waitForTimeout(600); await shot(p, 'atelier-list');
      await press(p, '[data-act="at-open-shelf"]', phone); await p.waitForTimeout(1500); await settle(p);
      check(await room(p) === 'bookcovers' && await layers(p) === 0, at, '공방 목록에서 책 선반으로 감');
      await back(); check(await room(p) === 'atelier', at, '책 선반에서 뒤로 → 공방');
      await back(); check(await room(p) !== 'atelier', at, `한 번 더 뒤로 → 앞 방 (헛걸음 없음, 지금 ${await room(p)})`);
      await p.close();
    });

    /* ── 적던 글 ── */
    await part('memo', async () => {
      const at = W + ' 적던 글', p = await open('#cabinet');
      await p.evaluate(() => window.__solCabinet.open('perfume')); await p.waitForTimeout(500);
      await press(p, '[data-act="pf-open"]', phone); await p.waitForTimeout(500);
      await p.locator('#pfMemo').fill('저장 전 메모'); await p.evaluate(() => document.querySelector('[data-act="pf-star"][data-v="4"]').click()); await p.waitForTimeout(400);
      check(await p.locator('#pfMemo').inputValue() === '저장 전 메모', at, '별점을 눌러도 저장 전 메모가 남음');
      await p.evaluate(() => document.querySelector('[data-act="pf-edit"]').click()); await p.waitForTimeout(500);
      await p.locator('#f-volume').fill('77ml'); await p.evaluate(() => document.querySelector('[data-act="pf-del"]').click()); await p.waitForTimeout(400);
      check(await p.locator('#f-volume').inputValue() === '77ml', at, '삭제를 한 번만 눌렀을 때 고치던 칸이 남음'); await shot(p, 'form');
      check((await p.locator('[data-act="pf-del"]').innerText()).includes('정말'), at, '삭제는 한 번 더 물음');
      await p.close();
    });

    /* ── 새 물건 넣기 ── */
    await part('add', async () => {
      const at = W + ' 새 물건', p = await open('#bookcovers'), n0 = await p.locator('.bc-book').count();
      await press(p, '#subAction', phone); await p.waitForTimeout(700);
      await p.locator('#solFile').setInputFiles(path.join(SITE, 'la-chambre-de-sol/assets/atelier/choco-laptopcase-front.webp'));
      const ok = await p.waitForFunction(() => { const s = document.querySelector('#solStudioStatus'); return window.SolStudio && s && !s.classList.contains('is-busy') && /px/.test(s.textContent); }, null, { timeout: 40000 }).then(() => true, () => false);
      check(ok, at, '사진을 넣으면 보정까지 끝남 (' + await p.evaluate(() => (document.querySelector('#solStudioStatus') || {}).textContent || '표시 없음') + ')'); await shot(p, 'studio');
      await p.locator('#f-name').fill('점검용 북커버'); await p.evaluate(() => document.querySelector('[data-act="at-save"]').click()); await p.waitForTimeout(600);
      await p.reload({ waitUntil: 'load' }); await settle(p); await p.waitForTimeout(600);
      check(await p.locator('.bc-book').count() === n0 + 1, at, `새로 고친 뒤에도 선반에 있음 (${n0}→${await p.locator('.bc-book').count()}권)`);
      await p.evaluate(() => Object.keys(localStorage).filter(k => /^at\.item\./.test(k)).forEach(k => localStorage.removeItem(k)));
      await p.close();
    });

    /* ── 화면 오류·넘침·깨진 태그 ── */
    await part('health', async () => {
      const p = await open('#atelier');
      for (const k of ['perfume', 'armoire', 'atelier']) {
        await p.evaluate(x => window.__solCabinet.open(x), k); await p.waitForTimeout(500); await shot(p, 'list-' + k);
        const n = await p.locator('#solListBox [data-act$="-open"]').count();
        for (let i = 0; i < n; i++) {
          await p.evaluate(j => document.querySelectorAll('#solListBox [data-act$="-open"]')[j].click(), i); await p.waitForTimeout(260);
          const t = await p.evaluate(() => ({ title: document.querySelector('#solTitle').textContent, torn: [...document.querySelectorAll('#solBody *')].filter(e => [...e.attributes].some(a => /["'<>=]/.test(a.name) || /<\/?(span|button|div)\b/.test(a.value))).map(e => e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30)) }));
          check(!t.torn.length, `${W} ${t.title}`, '깨진 태그 없음' + (t.torn.length ? ' — ' + t.torn.join(', ') : ''));
          await p.evaluate(() => document.querySelector('#solBack').click()); await p.waitForTimeout(260);
        }
        await p.evaluate(() => document.querySelector('#solClose').click()); await p.waitForTimeout(420);
      }
      for (const k of ['', 'archive', 'cabinet', 'armoire', 'atelier', 'bookcovers']) {   // 미리 받는 그림이 실제로 쓰는 그림인가
        const q = await ctx.newPage(); await q.goto(URL0 + (k && '#' + k), { waitUntil: 'load' }); await settle(q);
        const m = await q.evaluate(() => ({ pre: (document.querySelector('link[rel=preload][as=image]') || {}).href, use: document.querySelector('.scene.is-active img.plate:not(.plate-open)').src }));
        check(m.pre === m.use, `${W} ${k || '입구'}`, '미리 받는 그림 = 쓰는 그림' + (m.pre === m.use ? '' : ` — ${m.pre} / ${m.use}`)); await q.close();
      }
      const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      check(o <= 0, W, `가로 넘침 ${o}px`);
      await p.close();
      const u = [...new Set(log)]; check(!u.length, W, '화면 오류·없는 파일 없음' + (u.length ? ' — ' + u.join(' / ') : ''));
    });
    /* ── 손가락 움직임 ── */
    await part('gesture', () => require('./gesture.js')({ ctx, browser, open, check, W, w, phone, OUT, URL0, press, settle, room, layers }));
    await ctx.close();
  }
  /* 폭마다 한 장으로 줄인 모음(jpg) — 그림을 따로 못 내려받는 곳에서 로그로 옮겨 보려고 */
  const pg = await browser.newPage({ viewport: { width: 1180, height: 600 } });
  for (const w of WIDTHS) {
    const fs1 = fs.readdirSync(OUT).filter(f => f.startsWith(w + '-') && f.endsWith('.png') && !f.includes('details')), b64 = f => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, f)).toString('base64');
    if (fs1.length) {
      await pg.setContent(`<body style="margin:6px;font:11px sans-serif;display:grid;grid-template-columns:repeat(${w < 760 ? 7 : 4},1fr);gap:6px">` + fs1.map(f => `<div><img style="width:100%" src="${b64(f)}"><br>${f}</div>`).join(''));
      await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(OUT, `${w}-모음.jpg`), type: 'jpeg', quality: 72, fullPage: true });
    }
    if (fs.existsSync(path.join(OUT, w + '-details.png'))) {
      await pg.setContent(`<body style="margin:0"><img style="width:1180px" src="${b64(w + '-details.png')}">`);
      await pg.waitForTimeout(400); await pg.screenshot({ path: path.join(OUT, `${w}-책모음.jpg`), type: 'jpeg', quality: 72, fullPage: true });
    }
  }
  await browser.close(); srv.close();
  const md = ['# 솔의 방 확인', '', `맞음 ${good.length} · 어긋남 ${bad.length}`, '', ...(bad.length ? ['## 어긋난 것', '', ...bad.map(x => '- ' + x), ''] : []), '<details><summary>맞은 것</summary>', '', ...good.map(x => '- ' + x), '', '</details>'].join('\n');
  fs.writeFileSync(path.join(OUT, 'report.md'), md + '\n'); fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ bad, good }, null, 1));
  console.log(`맞음 ${good.length} · 어긋남 ${bad.length}\n` + bad.map(x => '✗ ' + x).join('\n') + '\n그림: ' + OUT);
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
