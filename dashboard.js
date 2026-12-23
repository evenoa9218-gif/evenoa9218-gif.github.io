/**
 * dashboard.js — 허브 「오늘」·「선택형 현황」 (2026-12-13)
 *
 * 선택형 기록(users/<아이디>/stats — 회독별 푼 것·맞힌 것·틀린 것, 날짜 기록)을 읽어
 *   · 시험까지 남은 날(D-day), 오늘 푼 수와 하루 목표, 오늘의 복습 수
 *   · 과목별 회독·정답률·복습 수
 *   · 약점 단원 5곳(정답률이 낮은 순)
 * 을 보여 준다. 읽기만 한다 — 기록은 건드리지 않는다.
 *
 * 단원을 가르려면 문항 데이터가 있어야 하는데 수 MB 라 허브에서 받지 않는다.
 * 선택형이 과목을 열 때마다 단원별 요약(stats/<과목>/sum · 이 기기 mcq_sum_<아이디>)을 적어 두고, 여기서는 그것만 읽는다.
 * 그래서 약점 단원은 선택형에서 한 번 열어 본 과목만 나온다.
 */
(function () {
  'use strict';
  var FB = 'https://project-1720248149706690221-default-rtdb.asia-southeast1.firebasedatabase.app';
  var ROUNDS = [1, 2, 3, 4], GAPS = [1, 3, 7, 21];
  var DDAY_KEY = 'lawhub_dday', GOAL_KEY = 'lawhub_goal';
  var DDAY_DEFAULT = '2027-01-12';       // 암기장 EXAM_DATE 와 같은 날
  var PAGE_NAME = { '': '민사', 'criminal.html': '형사', 'public-law.html': '공법' };

  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(t) { return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  function addDays(d, n) { var t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + n); return ymd(t); }
  function safeId(id) { return String(id).replace(/[.#$\[\]]/g, '_'); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function ls(k, fb) { try { var v = localStorage.getItem(k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } }
  function num(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }

  // 선택형의 srsPlan 과 같은 셈법(틀리거나 헷갈림 표시한 문항을 1·3·7·21일 뒤에) — 오늘 다시 볼 수만 센다
  // skip: 선택형 요약(sum.x)이 알려 준 「자료에 없는 기록 id」 — 선택형 과목 화면의 오늘의 복습은 자료에 있는 문항만 내므로 빼고 센다(2026-12-23)
  function dueCount(days, weak, today, skip) {
    var hist = {}, n = 0;
    Object.keys(days || {}).sort().forEach(function (d) {
      var e = days[d] || {}, w = {}, seen = {};
      (e.w || []).forEach(function (x) { w[String(x)] = 1; });
      (e.a || []).forEach(function (x) { var id = String(x); seen[id] = 1; (hist[id] = hist[id] || []).push([d, !w[id]]); });
      Object.keys(w).forEach(function (id) { if (!seen[id]) (hist[id] = hist[id] || []).push([d, false]); });
    });
    var ids = {}; Object.keys(hist).forEach(function (id) { ids[id] = 1; }); Object.keys(weak).forEach(function (id) { ids[id] = 1; });
    Object.keys(ids).forEach(function (id) {
      if (skip && skip[id]) return;
      var h = hist[id] || [], li = -1, i;
      for (i = 0; i < h.length; i++) if (!h[i][1]) li = i;
      if (li < 0 && !weak[id]) return;
      if (!h.length) { n++; return; }
      var k = h.length - 1 - li;
      if (k >= GAPS.length) return;
      if (addDays(h[h.length - 1][0], GAPS[k]) <= today) n++;
    });
    return n;
  }

  function collect(uid, S) {
    var today = ymd(new Date()), sums = ls('mcq_sum_' + uid, {}) || {}, mods = [];
    Object.keys(S || {}).forEach(function (mid) {
      var M = S[mid]; if (!M || typeof M !== 'object') return;
      var R = {}, weak = {}, any = false, wrongN = {};
      ROUNDS.forEach(function (r) {
        var p = M['prog_' + r] || ls('qhub_hub_' + uid + '_' + mid + '_prog_' + r, null) || {};
        var a = (p.answered || []).length, c = (p.correct || []).length, w = (p.wrong || []).length;
        if (a || c || w) { R[r] = [a, c, w]; any = true; }
        (M['wrong_' + r] || []).forEach(function (x) { weak[String(x)] = 1; wrongN[String(x)] = 1; });
        (M['marked_' + r] || []).forEach(function (x) { weak[String(x)] = 1; });
        (M['chmark_' + r] || []).forEach(function (k) { var i = String(k).lastIndexOf('|'); if (i > 0) weak[String(k).slice(0, i)] = 1; });
      });
      var days = ls('qhub_hub_' + uid + '_' + mid + '_days', null) || M.days || {};
      if (!any && !Object.keys(days).length) return;
      // 요약 — 이 기기 것과 서버 것 가운데 새것. 기말대비처럼 한 과목에 두 방식이 있으면(키가 「과목|방식」) 단원만 합친다
      var sum = M.sum || null, loc = sums[mid];
      if (loc && (!sum || (loc.at || 0) > (sum.at || 0))) sum = loc;
      var topics = sum && sum.t ? sum.t.slice() : [], label = sum && sum.label, n = sum ? sum.n : 0, page = sum ? (sum.page || '') : null;
      ['ox', 'mc'].forEach(function (f) {
        var x = sums[mid + '|' + f]; if (!x) return;
        topics = topics.concat(x.t || []); n = 0; page = x.page || '';
        label = String(x.label || mid).replace(/ (OX|5지선다)$/, '');
      });
      var td = days[today] || {}, skip = {};
      ((sum && sum.x) || []).forEach(function (x) { skip[String(x)] = 1; });
      mods.push({ id: mid, label: label || mid.replace(/5지$/, ' 5지선다'), page: page, n: n, R: R, topics: topics,
        wrong: Object.keys(wrongN).length, due: dueCount(days, weak, today, skip), today: (td.a || []).length });
    });
    var ord = { '': 0, 'criminal.html': 1, 'public-law.html': 2 };
    mods.sort(function (a, b) { var x = a.page == null ? 9 : ord[a.page] || 0, y = b.page == null ? 9 : ord[b.page] || 0; return x - y || a.label.localeCompare(b.label, 'ko'); });
    return mods;
  }

  function statBox(n, l) { var s = el('div', 'stat'); s.appendChild(el('div', 'n', n)); s.appendChild(el('div', 'l', l)); return s; }

  function renderToday(box, mods) {
    box.textContent = '';
    var dday = ls(DDAY_KEY, null) || DDAY_DEFAULT, goal = +ls(GOAL_KEY, 0) || 100;
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var left = Math.round((new Date(dday + 'T00:00:00') - t0) / 86400000);
    var done = mods.reduce(function (s, m) { return s + m.today; }, 0), due = mods.reduce(function (s, m) { return s + m.due; }, 0);
    var stats = el('div', 'stats');
    stats.appendChild(statBox(left > 0 ? 'D-' + left : left === 0 ? 'D-DAY' : 'D+' + (-left), '시험일 ' + dday.replace(/-/g, '.')));
    stats.appendChild(statBox(num(done) + ' / ' + num(goal), '오늘 푼 선택형 문제 · 하루 목표'));
    stats.appendChild(statBox(num(due) + '문제', '오늘의 복습(선택형)'));
    box.appendChild(stats);
    var bar = el('div', 'dbar'), fill = el('i'); fill.style.width = Math.min(100, pct(done, goal)) + '%'; bar.appendChild(fill); box.appendChild(bar);
    var note = el('div', 'muted');
    note.style.marginTop = '8px';
    note.textContent = done >= goal ? '오늘 목표를 채웠습니다.' : '오늘 목표까지 ' + num(goal - done) + '문제 남았습니다.' + (left > 0 ? ' 시험까지 ' + left + '일입니다.' : '');
    box.appendChild(note);
    // 고치기 — 시험일·하루 목표(이 기기에 기억)
    var row = el('div', 'dset');
    var l1 = el('label', null, '시험일 '), i1 = el('input'); i1.type = 'date'; i1.value = dday; l1.appendChild(i1);
    var l2 = el('label', null, '하루 목표 '), i2 = el('input'); i2.type = 'number'; i2.min = '10'; i2.max = '2000'; i2.step = '10'; i2.value = goal; l2.appendChild(i2); l2.appendChild(document.createTextNode(' 문제'));
    i1.addEventListener('change', function () { if (!i1.value) return; try { localStorage.setItem(DDAY_KEY, JSON.stringify(i1.value)); } catch (e) {} renderToday(box, mods); });
    i2.addEventListener('change', function () { var v = Math.max(10, Math.min(2000, Math.round(+i2.value || 0))); try { localStorage.setItem(GOAL_KEY, JSON.stringify(v)); } catch (e) {} renderToday(box, mods); });
    row.appendChild(l1); row.appendChild(l2); box.appendChild(row);
  }

  function renderMcq(box, mods) {
    box.textContent = '';
    if (!mods.length) {
      var e = el('div', 'empty', '아직 선택형 기록이 없습니다');
      e.appendChild(el('div', 'muted', '선택형에서 문제를 풀면 과목별 회독·정답률과 약점 단원이 여기에 모입니다.'));
      box.appendChild(e); return;
    }
    var A = 0, C = 0, W = 0, wrong = 0;
    mods.forEach(function (m) { Object.keys(m.R).forEach(function (r) { A += m.R[r][0]; C += m.R[r][1]; W += m.R[r][2]; }); wrong += m.wrong; });
    var stats = el('div', 'stats');
    stats.appendChild(statBox(num(A) + '문제', '누적 풀이(회독 합계)'));
    stats.appendChild(statBox(C + W ? pct(C, C + W) + '%' : '—', '전체 정답률'));
    stats.appendChild(statBox(num(wrong) + '문제', '쌓인 오답'));
    box.appendChild(stats);

    var tbl = el('table', 'sub'), thead = el('thead'), htr = el('tr');
    ['과목', '회독', '정답률', '복습'].forEach(function (h) { htr.appendChild(el('th', null, h)); });
    thead.appendChild(htr); tbl.appendChild(thead);
    var tb = el('tbody');
    mods.forEach(function (m) {
      var rs = Object.keys(m.R).map(Number).filter(function (r) { return m.R[r][0] > 0; }), cur = rs.length ? Math.max.apply(null, rs) : 0;
      var c = 0, w = 0; Object.keys(m.R).forEach(function (r) { c += m.R[r][1]; w += m.R[r][2]; });
      var tr = el('tr'), td0 = el('td');
      var a = el('a', null, m.label); a.href = '/MCQ/' + (m.page || ''); a.style.color = 'inherit'; a.style.textDecoration = 'none'; td0.appendChild(a);
      if (m.page != null && PAGE_NAME[m.page]) { var sp = el('span', 'muted', ' ' + PAGE_NAME[m.page]); sp.style.fontWeight = '400'; td0.appendChild(sp); }
      tr.appendChild(td0);
      var td1 = el('td');
      if (cur) {
        var a1 = m.R[cur][0];
        td1.appendChild(document.createTextNode(cur + '회독 ' + (m.n ? Math.min(100, pct(a1, m.n)) + '%' : num(a1) + '문제')));
        if (m.n) { var mt = el('span', 'meter'), i = el('i'); i.style.width = Math.min(100, pct(a1, m.n)) + '%'; mt.appendChild(i); td1.appendChild(mt); }
      } else td1.appendChild(el('span', 'muted', '—'));
      tr.appendChild(td1);
      tr.appendChild(el('td', null, c + w ? pct(c, c + w) + '%' : '—'));
      tr.appendChild(el('td', null, m.due ? num(m.due) : '—'));
      tb.appendChild(tr);
    });
    tbl.appendChild(tb); box.appendChild(tbl);

    // 약점 단원 — 열 문제 이상 푼 단원 가운데 정답률이 낮은 다섯 곳
    var weak = [];
    mods.forEach(function (m) { (m.topics || []).forEach(function (t) { var k = (t[2] || 0) + (t[3] || 0); if (k >= 10) weak.push({ m: m, label: t[0], n: t[1], c: t[2] || 0, k: k, p: (t[2] || 0) / k }); }); });
    weak.sort(function (x, y) { return x.p - y.p || y.k - x.k; });
    var tt = el('div', 'title', '약점 단원'); tt.style.marginTop = '18px'; box.appendChild(tt);
    if (!weak.length) {
      box.appendChild(el('div', 'muted', '열 문제 이상 푼 단원이 생기면 정답률이 낮은 다섯 곳을 보여 줍니다. 단원별 집계는 선택형에서 그 과목을 한 번 열면 시작됩니다.'));
      return;
    }
    var t2 = el('table', 'sub'), th2 = el('thead'), h2 = el('tr');
    ['단원', '정답률', '푼 횟수'].forEach(function (h) { h2.appendChild(el('th', null, h)); });
    th2.appendChild(h2); t2.appendChild(th2);
    var b2 = el('tbody');
    weak.slice(0, 5).forEach(function (x) {
      var tr = el('tr'), td = el('td');
      var a = el('a', null, x.label); a.href = '/MCQ/' + (x.m.page || ''); a.style.color = 'inherit'; a.style.textDecoration = 'none'; td.appendChild(a);
      var sp = el('span', 'muted', ' ' + x.m.label); sp.style.fontWeight = '400'; td.appendChild(sp);
      tr.appendChild(td);
      var td1 = el('td', null, Math.round(x.p * 100) + '%'), mt = el('span', 'meter'), i = el('i'); i.style.width = Math.round(x.p * 100) + '%'; mt.appendChild(i); td1.appendChild(mt);
      tr.appendChild(td1);
      tr.appendChild(el('td', null, num(x.k) + '회'));
      b2.appendChild(tr);
    });
    t2.appendChild(b2); box.appendChild(t2);
    box.appendChild(el('div', 'muted', '맞힌 수 ÷ (맞힌 수 + 틀린 수), 모든 회독을 합친 값입니다. 과목 이름을 누르면 선택형으로 갑니다.')).style.marginTop = '8px';
  }

  var busy = null;
  function render() {
    var bt = document.getElementById('today'), bm = document.getElementById('mcqDash');
    if (!bt || !bm) return Promise.resolve();
    var uid = window.LawAuth && LawAuth.uid;
    if (!uid) return Promise.resolve();
    if (busy) return busy;
    var get = function (root) { return fetch(FB + '/' + root + 'users/' + safeId(uid) + '/stats.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
    // 형사·공법 화면은 진도·오답·헷갈림을 제 자리(criminal/·public/)에 적는다. 날짜 기록·요약만 users/ 에 있다 — 셋을 합쳐 읽는다.
    busy = Promise.all([get(''), get('criminal/'), get('public/')])
      .then(function (A) {
        var S = A[0];
        [A[1], A[2]].forEach(function (N) {
          if (!N) return; S = S || {};
          Object.keys(N).forEach(function (mid) {
            var M = N[mid]; if (!M || typeof M !== 'object') return;
            var T = S[mid] = S[mid] || {};
            Object.keys(M).forEach(function (k) { if (/^(prog|wrong|marked|chmark)_\d+$/.test(k)) T[k] = M[k]; });
          });
        });
        busy = null;
        if (!S) {     // 서버를 못 읽으면 이 기기에 남은 요약의 과목 이름으로라도 그린다
          S = {}; Object.keys(ls('mcq_sum_' + uid, {}) || {}).forEach(function (k) { S[k.split('|')[0]] = {}; });
        }
        var mods = collect(uid, S);
        renderToday(bt, mods); renderMcq(bm, mods);
      });
    return busy;
  }
  window.HubDash = { render: render };
})();
