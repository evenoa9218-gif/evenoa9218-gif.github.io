/* 솔의 방 점검 — 손가락 움직임. verify.js 의 gesture 부분이 부른다 (2026-12-27).
   진짜 터치 입력(CDP)으로 누르고 끌고 벌리며, 「누르는 순간 · 손가락 따라오기 · 중간에 잡기 · 끝」을 잰다. 번호는 README 「손가락 움직임 12가지」의 순서.
   그림은 {폭}-g-{이름}-{번호}.jpg 로 남긴다(움직이는 그림을 만들 때 쓴다). */
const path = require('path');
module.exports = async ({ ctx, browser, open, check, W, w, phone, OUT, URL0, press, settle, room, layers }) => {
  const at = W + ' 손짓', wait = (p, ms) => p.waitForTimeout(ms);
  const assign = p => p.evaluate(() => { const m = window.__solCabinet.bcAssign(); return Object.keys(m).map(k => k + ':' + m[k].id).sort().join(' '); });
  const cam = p => p.evaluate(() => { const m = new DOMMatrixReadOnly(document.querySelector('.scene.is-active .world').style.transform); return { x: m.m41, y: m.m42, s: m.a }; });
  const slotAt = (p, n, fy = 0.5) => p.evaluate(([k, f]) => { const r = document.querySelector(`.hotspot.bc-slot[data-slot="${k}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * f, h: r.height, w: r.width }; }, [n, fy]);
  const one = async (name, f) => { try { await f(); } catch (e) { check(false, at, `${name} — 점검이 멈춤: ${String(e.message).split('\n')[0].slice(0, 160)}`); } };
  const snaps = {}, snap = async (p, n) => { snaps[n] = (snaps[n] || 0) + 1; await p.screenshot({ path: path.join(OUT, `${w}-g-${n}-${String(snaps[n]).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 62, scale: 'css' }); };
  const wait2 = ms => new Promise(r => setTimeout(r, ms));
  /* 손가락 하나(또는 둘) */
  const finger = async p => {
    const c = await p.context().newCDPSession(p), send = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q.x, y: q.y, id: i + 1 })) });
    let last = null;
    const f = {
      down: async (...q) => { last = q; await send('touchStart', q); }, to: async (...q) => { last = q; await send('touchMove', q); }, up: async () => send('touchEnd', []),
      by: async (dx, dy, steps = 8, ms = 14) => { const a = last[0]; for (let i = 1; i <= steps; i++) { await f.to({ x: a.x + dx * i / steps, y: a.y + dy * i / steps }); await wait(p, ms); } },
      /* 튕기기: 답을 기다리지 않고 8ms 마다 잇달아 보낸다(느린 점검 기계에서도 진짜 손가락 빠르기로). pts = 차례로 지나갈 (dx, dy), 끝나면 뗀다 */
      flick: async (q, ...pts) => { const all = [f.down(q)]; for (const [dx, dy, ms = 8] of pts) { await wait2(ms); all.push(f.to({ x: q.x + dx, y: q.y + dy })); } await wait2(6); all.push(f.up()); await Promise.all(all); },
      tap: async q => { await f.down(q); await wait(p, 50); await f.up(); }
    };
    return f;
  };
  const shelf = async (zoom = 0) => { const p = await open('#bookcovers'); await wait(p, 500); for (let i = 0; i < zoom; i++) await p.evaluate(() => document.querySelector('#zoomIn').click()); await wait(p, zoom ? 1100 : 0); return p; };

  if (!phone) {                                                     // PC: 마우스로도 같은 규칙
    await one('PC 마우스', async () => {
      const p = await shelf(1), m0 = await assign(p), c0 = await cam(p), a = await slotAt(p, 5);
      await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(a.x - 160, a.y - 40, { steps: 10 }); await wait(p, 200); await p.mouse.up(); await wait(p, 500);
      const c1 = await cam(p); check(await assign(p) === m0 && Math.hypot(c1.x - c0.x, c1.y - c0.y) > 20, at, `1 마우스로 책 위에서 밀면 화면이 움직이고 책 자리는 그대로 (${Math.round(c1.x - c0.x)}, ${Math.round(c1.y - c0.y)}px)`);
      const s = await slotAt(p, 5), t = await slotAt(p, 6);
      await p.mouse.move(s.x, s.y); await p.mouse.down(); await wait(p, 480); await p.mouse.move(t.x, t.y, { steps: 10 }); await p.mouse.up(); await wait(p, 600);
      check(await assign(p) !== m0, at, '1 마우스로 길게 눌러 들면 자리가 바뀜');
      await p.evaluate(() => localStorage.removeItem('sol_bookcover_slots_v1')); await p.close();
    });
    return;
  }

  /* ── 1 · 2 · 7 책 선반 ── */
  await one('1 밀기', async () => {
    const p = await shelf(2), f = await finger(p), m0 = await assign(p), c0 = await cam(p), a = await slotAt(p, 6);
    await snap(p, 'shelf'); await f.down(a); await wait(p, 40);
    for (let i = 1; i <= 9; i++) { await f.to({ x: a.x - 13 * i, y: a.y - 8 * i }); await wait(p, 12); await snap(p, 'shelf'); }
    await wait(p, 160); await f.up(); await wait(p, 60); await snap(p, 'shelf'); await wait(p, 500); await snap(p, 'shelf');
    const c1 = await cam(p), m1 = await assign(p);
    check(m1 === m0, at, '1 확대한 선반을 책 위에서 밀어도 책 자리가 그대로');
    check(c1.x - c0.x < -40 || c1.y - c0.y < -30, at, `1 확대한 선반이 손가락을 따라 움직임 (${Math.round(c1.x - c0.x)}, ${Math.round(c1.y - c0.y)}px)`);
    await p.evaluate(() => localStorage.removeItem('sol_bookcover_slots_v1')); await p.close();
  });
  await one('1 벌리기', async () => {
    const p = await shelf(), f = await finger(p), a = await slotAt(p, 5), b = await slotAt(p, 6), m0 = await assign(p);
    await f.down(a); await wait(p, 30); await f.down(a, b);
    for (let i = 1; i <= 10; i++) { await f.to({ x: a.x - 6 * i, y: a.y - 3 * i }, { x: b.x + 6 * i, y: b.y + 3 * i }); await wait(p, 14); }
    await f.up(); await wait(p, 600);
    const z = await p.evaluate(() => window.__sol.zoom); check(z > 1.5 && await assign(p) === m0, at, `1 책 두 권 위에서 두 손가락을 벌리면 확대됨 (${z.toFixed(2)}배)`); await p.close();
  });
  await one('1·7 옮기기', async () => {
    const p = await shelf(), f = await finger(p), a = await slotAt(p, 5), b = await slotAt(p, 14), id = await p.evaluate(() => window.__solCabinet.bcAssign()[5].id);
    await f.down(a); await wait(p, 460); await snap(p, 'move'); check(await p.locator('.bc-drag-ghost').count() === 1, at, '1 길게 누르면 책이 들림');
    for (let i = 1; i <= 8; i++) { await f.to({ x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y - 20) * i / 8 }); await wait(p, 16); await snap(p, 'move'); }
    /* 놓은 뒤 들린 책이 사라지기까지: 새 자리로 다가가는 동안 보이는가 */
    const trace = p.evaluate(() => new Promise(res => { const o = [], t0 = performance.now(); addEventListener('pointerup', () => { const u = performance.now(); (function k() { const g = document.querySelector('.bc-drag-ghost'); if (g) o.push([Math.round(performance.now() - u), Math.round(g.getBoundingClientRect().top)]); if (performance.now() - u < 700) requestAnimationFrame(k); else res(o); })(); }, { once: true, capture: true }); setTimeout(() => res(o), 5000); }));
    await wait(p, 60); await f.up(); await wait(p, 70); await snap(p, 'move'); const o = await trace; await snap(p, 'move');
    const last = o.length ? o[o.length - 1][0] : 0;
    check(last >= 120 && last <= 450, at, `7 놓은 책이 칸으로 미끄러져 앉음 (${last}ms 동안 보임)`);
    const now = await p.evaluate(() => ({ id: (window.__solCabinet.bcAssign()[14] || {}).id, saved: localStorage.getItem('sol_bookcover_slots_v1'), hid: [...document.querySelectorAll('.bc-book')].filter(e => getComputedStyle(e).visibility !== 'visible' || +getComputedStyle(e).opacity < 1).length, g: document.querySelectorAll('.bc-drag-ghost').length }));
    check(now.id === id && !now.hid && !now.g, at, `1 놓은 칸으로 자리가 바뀌고 책이 모두 보임`);
    await p.reload({ waitUntil: 'load' }); await settle(p); await wait(p, 500);
    check(await p.evaluate(() => (window.__solCabinet.bcAssign()[14] || {}).id) === id, at, '1 새로 고쳐도 옮긴 자리가 남음 (전부터 쓰던 저장 그대로)');
    const c = await slotAt(p, 0); await f.down(c); await wait(p, 460); await f.by(-60, -200, 8, 14); await f.up(); await wait(p, 600);
    check(await p.evaluate(() => !!window.__solCabinet.bcAssign()[0] && !document.querySelector('.bc-drag-ghost')), at, '7 칸 밖에 놓으면 제자리로 돌아감');
    await p.evaluate(() => localStorage.removeItem('sol_bookcover_slots_v1')); await p.close();
  });
  await one('2 꾹 누르기', async () => {
    const p = await shelf(), f = await finger(p), a = await slotAt(p, 2);
    for (const ms of [60, 300, 520, 900]) {
      await f.down(a); await wait(p, ms); await f.up(); await wait(p, 650);
      check(await layers(p) === 1, at, `2 책을 ${ms}ms 눌렀다 떼면 상세가 열림`);
      if (await layers(p)) { const x = await p.evaluate(() => { const r = document.querySelector('#solClose').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); await f.tap(x); await wait(p, 480); check(await layers(p) === 0, at, `2 ${ms}ms 로 연 상세를 바로 닫을 수 있음`); }
    }
    const r = await slotAt(p, 2, 1.06); await f.tap(r); await wait(p, 500); check(await layers(p) === 1, at, '2 가름끈을 눌러도 상세가 열림'); await p.close();
    const q = await shelf(2), g = await finger(q), b = await slotAt(q, 6); await g.tap(b); await wait(q, 600); check(await layers(q) === 1, at, '2 확대한 선반에서도 탭하면 상세가 열림'); await q.close();
  });

  /* ── 공방 캐비닛: 선반 위 제품도 같은 규칙 ── */
  await one('공방', async () => {
    const p = await open('#atelier'), f = await finger(p); await wait(p, 900);
    const items = () => p.evaluate(() => [...document.querySelectorAll('.hotspot.at-item')].map(h => { const r = h.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.round(r.width), name: h.getAttribute('aria-label').split(' — ')[0] }; }));
    const L = await items(), title = () => p.evaluate(() => document.querySelector('#solTitle').textContent); await snap(p, 'atelier');
    check(L.length > 0, at, `공방 선반에 제품 ${L.length}개 (누르는 폭 ${L.map(i => i.w)}px)`);
    for (const it of L) { await f.tap(it); await wait(p, 600); const t = await layers(p) ? await title() : '안 열림'; check(t === it.name, at, `공방 선반에서 누르면 그 작품이 열림 (${it.name} → ${t})`); if (await layers(p)) { await p.evaluate(() => window.__solCabinet.closeTop()); await wait(p, 450); } }
    const e = await p.evaluate(() => { const r = [...document.querySelectorAll('.hotspot.at-zone')].find(h => h.dataset.cat === '기타').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await f.tap(e); await wait(p, 600); check(await layers(p) === 1 && await p.evaluate(() => !!document.querySelector('#solListBox')), at, '공방 빈 칸을 누르면 목록이 열림'); await p.evaluate(() => window.__solCabinet.closeTop()); await wait(p, 450);
    for (let i = 0; i < 2; i++) await p.evaluate(() => document.querySelector('#zoomIn').click()); await wait(p, 1100);
    const M = (await items()).filter(i => i.x > 60 && i.x < w - 60 && i.y > 130 && i.y < 560), a = M[M.length - 1], c0 = await cam(p);
    await f.down(a); await f.by(-70, -60, 8, 12); await wait(p, 150); await f.up(); await wait(p, 400); const c1 = await cam(p);
    check(await layers(p) === 0 && Math.hypot(c1.x - c0.x, c1.y - c0.y) > 40, at, `공방을 확대해 제품 위에서 밀면 화면만 움직임 (${Math.round(c1.x - c0.x)}, ${Math.round(c1.y - c0.y)}px)`); await snap(p, 'atelier');
    const N = (await items()).filter(i => i.x > 60 && i.x < w - 60 && i.y > 130 && i.y < 560)[0]; if (N) { await f.tap(N); await wait(p, 600); check(await layers(p) === 1 && await title() === N.name, at, '공방을 확대한 채 눌러도 그 작품이 열림'); await p.evaluate(() => window.__solCabinet.closeTop()); await wait(p, 450); }
    await p.evaluate(() => document.querySelector('#zoomReset').click()); await wait(p, 1100);
    const [u, v] = await items(); await f.down(u); await wait(p, 30); await f.down(u, v); for (let i = 1; i <= 10; i++) { await f.to({ x: u.x - 5 * i, y: u.y }, { x: v.x + 5 * i, y: v.y }); await wait(p, 14); } await f.up(); await wait(p, 500);
    const z = await p.evaluate(() => window.__sol.zoom); check(z > 1.5 && await layers(p) === 0, at, `공방 제품 위에서 두 손가락을 벌리면 확대됨 (${z.toFixed(2)}배)`); await p.close();
  });

  /* ── 3 · 5 · 6 사진 ── */
  const photo = async () => { const p = await shelf(), f = await finger(p); await f.tap(await slotAt(p, 5)); await p.waitForSelector('#solModal.is-open .vt-gal'); await wait(p, 900); const r = await p.evaluate(() => { const b = document.querySelector('.vt-gal').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }); return { p, f, r, idx: () => p.evaluate(() => +document.querySelector('.vt-gal').dataset.idx) }; };
  await one('3·6 상세 사진', async () => {
    const { p, f, r, idx } = await photo();
    await f.down(r); await f.by(-40, 0, 2, 0); await wait(p, 450); await f.up(); await wait(p, 450); check(await idx() === 0, at, '3 상세 사진을 밀다 멈췄다 놓으면 안 넘어감');
    await f.flick(r, [-10, 0], [-20, 0], [-30, 0], [-40, 0]); await wait(p, 600); check(await idx() === 1, at, '3 짧고 빠르게 튕기면 넘어감');
    await f.flick(r, ...[1, 2, 3, 4, 5, 6].map(i => [-20 * i, 0, 14]), [-105, 0], [-90, 0], [-75, 0], [-60, 0]); await wait(p, 600); check(await idx() === 1, at, '3 밀다가 되돌려 튕기면 제자리');
    for (let i = 0; i < 6 && await idx() !== 1; i++) { await press(p, '.vt-gnav.next', true); await wait(p, 450); }   /* 고치기 전후를 같은 사진으로 견주게 */
    await snap(p, 'photo'); await f.down(r);
    for (let i = 1; i <= 6; i++) { await f.to({ x: r.x - 26 * i, y: r.y }); await wait(p, 14); await snap(p, 'photo'); }
    const v = await p.evaluate(() => { const q = s => document.querySelector('.vt-gslide' + s), a = q('.is-active').getBoundingClientRect(), n = q('.is-next'), b = n.getBoundingClientRect(), i = n.querySelector('img'); return { op: +getComputedStyle(n).opacity, gap: Math.round(b.left - a.right), ready: i.complete && i.naturalWidth > 0 }; });
    check(v.op > 0.9 && Math.abs(v.gap) <= 2 && v.ready, at, `6 밀면 옆 사진이 이어서 따라옴 (진하기 ${v.op}, 틈 ${v.gap}px)`);
    /* 놓은 뒤 지금 사진이 되돌아가지 않고 나가던 쪽으로만 가는가 */
    const tr = p.evaluate(() => new Promise(res => { const s = document.querySelector('.vt-gslide.is-active'), o = []; const t0 = performance.now(); (function k() { o.push(new DOMMatrixReadOnly(getComputedStyle(s).transform).m41); if (performance.now() - t0 < 600) requestAnimationFrame(k); else res(o); })(); }));
    await wait(p, 40); await f.up(); await wait(p, 90); await snap(p, 'photo'); const xs = await tr; await snap(p, 'photo');
    let back = 0; for (let i = 1; i < xs.length; i++) back = Math.max(back, xs[i] - xs[i - 1]);
    check(await idx() === 2 && back <= 2, at, `6 놓으면 나가던 쪽으로 이어서 넘어감 (되돌아간 폭 ${Math.round(back)}px)`);
    /* 넘어가는 도중에 다시 잡기 */
    await press(p, '.vt-gnav.next', true); await wait(p, 60);
    const j = p.evaluate(() => new Promise(res => { let n = 0; const s = () => new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.vt-gslide.is-active')).transform).m41; addEventListener('pointermove', function h(e) { const x = s(); n++; if (n === 1) { removeEventListener('pointermove', h, true); requestAnimationFrame(() => res([Math.round(x), Math.round(s())])); } }, true); setTimeout(() => res(null), 3000); }));
    await f.down(r); await f.to({ x: r.x - 10, y: r.y }); const jj = await j; await f.up(); await wait(p, 500);
    check(jj && Math.abs(jj[1] - jj[0]) <= 40, at, `6 넘어가는 중에 다시 잡아도 튀지 않음 (${jj})`);
    await p.close();
  });
  await one('3·5 크게 보기', async () => {
    const { p, f } = await photo(); await press(p, '.vt-gzoom', true); await wait(p, 500);
    const n = () => p.evaluate(() => parseInt(document.querySelector('#solLbCount').textContent, 10)), c = { x: w * 0.7, y: 420 };
    await f.down(c); await f.by(-44, 0, 2, 0); await wait(p, 450); await f.up(); await wait(p, 500); check(await n() === 1, at, '3 크게 보기에서 멈췄다 놓으면 안 넘어감');
    for (let i = 0; i < 4; i++) { await f.flick(c, [-30, 0], [-60, 0], [-90, 0], [-120, 0]); await wait(p, 70); }
    await wait(p, 700); check(await n() === 5, at, `5 크게 보기에서 빠르게 네 번 밀면 네 장이 넘어감 (1 → ${await n()})`);
    const img = await p.evaluate(() => { const i = document.querySelector('#solLbImg'), s = getComputedStyle(i); return i.complete && i.naturalWidth > 0 && +s.opacity === 1 && (s.transform === 'none' || new DOMMatrixReadOnly(s.transform).m41 === 0); });
    check(img, at, '5 다 넘긴 뒤 사진이 제자리에 또렷이 있음');
    await f.flick({ x: 120, y: 420 }, [30, 0], [60, 0], [90, 0], [120, 0]); await wait(p, 40); await p.evaluate(() => window.__solCabinet.closeTop()); await wait(p, 500);
    check(await layers(p) === 1 && await p.evaluate(() => document.querySelector('#solLightbox').hidden), at, '5 넘어가는 중에 닫아도 그대로 닫힘'); await p.close();
  });

  /* ── 3 · 4 창 ── */
  await one('3·4 창', async () => {
    const p = await open('#atelier'), f = await finger(p), head = () => p.evaluate(() => { const r = document.querySelector('.sol-head-title').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    const go = async () => { await p.evaluate(() => window.__solCabinet.open('atelier')); await wait(p, 750); };
    await go(); await f.down(await head()); await f.by(0, 60, 3, 0); await wait(p, 450); await f.up(); await wait(p, 600); check(await layers(p) === 1, at, '3 창을 끌다 멈췄다 놓으면 안 닫힘');
    if (!await layers(p)) await go();
    await f.flick(await head(), ...[1, 2, 3, 4, 5, 6, 7, 8].map(i => [0, 21 * i, 14]), [0, 156], [0, 143], [0, 130], [0, 118]); await wait(p, 700); check(await layers(p) === 1, at, '3 창을 내렸다가 위로 튕기면 열려 있음');
    if (!await layers(p)) await go();
    const top = await p.evaluate(() => document.querySelector('.sol-sheet').getBoundingClientRect().top); await f.down(await head()); await f.by(0, 170, 9, 20); await wait(p, 200); await f.up(); await wait(p, 600); check(await layers(p) === 0, at, `3 창을 넉넉히 끌어내리면 닫힘`);
    /* 올라오는 중에 잡기 */
    const rec = p.evaluate(() => new Promise(res => { addEventListener('pointerdown', () => { const s = document.querySelector('.sol-sheet'), a = s.getBoundingClientRect().top; requestAnimationFrame(() => requestAnimationFrame(() => res([Math.round(a), Math.round(s.getBoundingClientRect().top)]))); }, { once: true, capture: true }); setTimeout(() => res(null), 4000); }));
    /* 겨눈 자리와 닿는 순간이 어긋나지 않게 여는 움직임만 천천히 */
    await p.evaluate(() => { document.documentElement.style.setProperty('--dur-sheet-open', '20000ms'); window.__solCabinet.open('atelier'); });
    const h = await p.evaluate(() => new Promise(res => (function k() { const r = document.querySelector('.sol-head-title').getBoundingClientRect(); if (r.top > 0 && r.top < innerHeight * 0.62) res({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); else requestAnimationFrame(k); })()));
    await f.down({ x: h.x, y: h.y }); const g = await rec; await wait(p, 200); const stay = await p.evaluate(() => Math.round(document.querySelector('.sol-sheet').getBoundingClientRect().top)); await f.up(); await p.evaluate(() => document.documentElement.style.removeProperty('--dur-sheet-open')); await wait(p, 700);
    if (g && g[0] - top > 12) { check(Math.abs(g[1] - g[0]) <= 4 && Math.abs(stay - g[0]) <= 4, at, `4 올라오는 창을 잡으면 그 자리에 섬 (잡을 때 ${g[0]}, 바로 뒤 ${g[1]}, 0.2초 뒤 ${stay})`); check(await layers(p) === 1, at, '4 잡았다 그대로 떼면 열림'); }
    else check(false, at, `4 창이 이미 다 올라온 뒤에 잡힘 — 다시 재야 함 (${g})`);
    /* 창 안의 글은 그대로 위아래로 넘어간다 */
    await wait(p, 300); await f.down({ x: 195, y: 600 }); await f.by(0, -260, 12, 14); await f.up(); await wait(p, 400); const st = await p.evaluate(() => document.querySelector('#solBody').scrollTop); check(st > 60, at, `창 안을 위로 밀면 목록이 넘어감 (${Math.round(st)}px)`); await p.close();
  });

  /* ── 8 · 9 방 화면 ── */
  await one('8 확대 중에 잡기', async () => {
    const p = await shelf(), f = await finger(p), q = { x: w / 2, y: 150 };
    const rec = p.evaluate(() => new Promise(res => { let armed = 0; addEventListener('pointerdown', () => { armed++; }, true); addEventListener('pointermove', function h(e) { if (armed < 3 || Math.hypot(e.clientX - 200, 0) < 0) return; const m = () => new DOMMatrixReadOnly(document.querySelector('.scene.is-active .world').style.transform), a = m(); setTimeout(() => { const b = m(); removeEventListener('pointermove', h, true); res([a.a, b.a, window.__sol.goalZoom]); }, 0); }, true); setTimeout(() => res(null), 4000); }));
    await f.tap(q); await wait(p, 70); await f.tap(q); await wait(p, 30); await f.down({ x: 200, y: 300 }); await f.to({ x: 214, y: 300 }); const g = await rec; await wait(p, 60); await f.up();
    check(g && Math.abs(g[1] / g[0] - 1) < 0.04, at, `8 확대되는 중에 잡아도 크기가 튀지 않음 (${g && g.map(x => x.toFixed(2))})`); await p.close();
  });
  await one('9 미끄러짐', async () => {
    const p = await shelf(2), f = await finger(p), y = await p.evaluate(() => Math.round(innerHeight * 0.6));
    await f.flick({ x: 260, y }, [-15, 0], [-30, 0], [-45, 0], [-60, 0], [-75, 0]); const a = await cam(p); await wait(p, 900); const b = await cam(p);
    check(b.x - a.x < -15, at, `9 빠르게 밀고 놓으면 미끄러지다 섬 (놓은 뒤 ${Math.round(b.x - a.x)}px)`);
    await f.down({ x: 160, y }); await f.by(60, 0, 3, 0); await wait(p, 400); const d = await cam(p); await f.up(); await wait(p, 500); const e = await cam(p); check(Math.abs(e.x - d.x) < 3, at, '9 멈췄다 놓으면 그 자리에 섬');
    for (let i = 0; i < 3; i++) { await f.down({ x: 80, y }); await f.by(260, 0, 6, 10); await f.up(); await wait(p, 500); }
    await f.down({ x: 80, y }); await f.by(200, 0, 8, 12); await wait(p, 40); const o = await cam(p); await f.up(); await wait(p, 900); const z = await cam(p);
    check(o.x > 8 && o.x < 90 && Math.abs(z.x) < 1, at, `9 그림 끝에서는 무겁게 따라왔다 돌아옴 (200px 밀어 ${Math.round(o.x)}px, 놓으면 ${Math.round(z.x)})`);
    /* 미끄러지는 화면을 세우려고 댄 손이 책을 열지 않게 */
    await f.flick({ x: 320, y }, [-30, 0], [-60, 0], [-90, 0], [-120, 0], [-150, 0]); await f.tap({ x: 200, y: 420 }); await wait(p, 500); check(await layers(p) === 0, at, '9 미끄러지는 화면을 손으로 세워도 책이 열리지 않음'); await p.close();
  });

  /* ── 10 · 11 ── */
  await one('10 크게 보기 일찍 닫기', async () => {
    const p = await open('#cabinet');
    const g = await p.evaluate(async () => { const S = window.__solCabinet, T = ms => new Promise(r => setTimeout(r, ms)), F = () => new Promise(r => requestAnimationFrame(r)); S.handleHotspot(document.querySelector('.hotspot.pf-niche.has-item')); await T(45); const a = document.querySelector('#solSpotlight .sol-spot-art'), w0 = a.getBoundingClientRect().width; S.closeTop(); await F(); await F(); const w1 = a.getBoundingClientRect().width, full = a.offsetWidth; await T(500); return { w0, w1, full, hid: document.querySelector('#solSpotlight').hidden }; });
    check(g.w1 / g.w0 < 1.12 && g.hid, at, `10 커지는 중에 닫으면 그 크기에서 사라짐 (${Math.round(g.w0)} → ${Math.round(g.w1)}px, 다 크면 ${g.full}px)`);
    await p.evaluate(() => window.__solCabinet.handleHotspot(document.querySelector('.hotspot.pf-niche.has-item'))); await wait(p, 900);
    check(await p.evaluate(() => { const a = document.querySelector('#solSpotlight .sol-spot-art'); return +getComputedStyle(a).opacity === 1 && a.getBoundingClientRect().width > a.offsetWidth * 0.98; }), at, '10 다시 열면 온전히 보임'); await p.close();
  });
  await one('11 뒤로 단추', async () => {
    const p = await open('#cabinet');
    await p.evaluate(() => { document.querySelector('.navbtn[data-nav="armoire"]').click(); setTimeout(() => document.querySelector('#backBtn').click(), 90); }); await wait(p, 2300); await settle(p);
    check(await room(p) === 'archive', at, `11 방이 바뀌는 중에 누른 뒤로 단추를 이어 받음 (지금 ${await room(p)})`);
    await p.evaluate(() => { window.__sol.goTo('cabinet'); setTimeout(() => document.querySelector('#backBtn').click(), 90); }); await wait(p, 2300); await settle(p); check(await room(p) === 'archive', at, `11 들어가던 방에서도 뒤로 가면 아카이브 (지금 ${await room(p)})`); await p.close();
  });

  /* ── 12 움직임 줄이기 ── */
  await one('12 움직임 줄이기', async () => {
    const c = await browser.newContext({ viewport: { width: w, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' }), p = await c.newPage();
    await p.goto(URL0 + '#bookcovers', { waitUntil: 'load' }); await settle(p); await wait(p, 700);
    const g = await p.evaluate(async () => { const F = () => new Promise(r => requestAnimationFrame(r)), s = document.querySelector('.sol-sheet'), tops = new Set(), run = async (ms, f) => { const t = performance.now(); while (performance.now() - t < ms) { await F(); f(); } };
      window.__solCabinet.open('atelier'); await run(500, () => tops.add(Math.round(s.getBoundingClientRect().top))); const op = +getComputedStyle(s).opacity; window.__solCabinet.closeTop(); await run(250, () => { if (!document.querySelector('#solModal').hidden) tops.add(Math.round(s.getBoundingClientRect().top)); }); await run(300, () => {});
      const zs = new Set(); document.querySelector('#zoomIn').click(); await run(500, () => zs.add(window.__sol.zoom.toFixed(3))); return { tops: [...tops], op, zs: [...zs] }; });
    check(g.tops.length <= 1 && g.op === 1, at, `12 창이 밀려 올라오지 않고 제자리에서 떠오름 (머리 높이 ${g.tops.slice(0, 5)})`);
    check(g.zs.length <= 2, at, `12 확대가 과정 없이 도착함 (${g.zs.length}단계)`); await c.close();
  });
};
