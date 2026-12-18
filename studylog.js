/**
 * studylog.js — 앱별 공부 시간 재기 + 홈 화면 위젯 설정 (2026-12-18)
 *
 * 암기장·선택형·사례형·기록형 화면에서, 화면이 보이고(앞에 있고) 최근 5분 안에 손을 쓴(누르기·글쇠·스크롤) 시간만 센다.
 * 센 시간은 이 기기에 쌓아 두었다가 1분마다, 그리고 화면을 떠날 때 서버로 보낸다(로그인한 사람만).
 *   서버: CASE_Practice/worker/src/widget.js  POST /widget/ping
 * 허브에서는 시간을 세지 않고, #widgetSet 칸에 「홈 화면 위젯」 설정(공개 켜기·끄기, 주소 복사)을 그린다.
 *
 * window.StudyLog = { report(app, obj) }
 *   암기장이 홈 화면을 그릴 때 회독 요약을 넘긴다: { goal, pct, today, quota } — 다음 보낼 때 같이 간다.
 *
 * 고치면 허브 sw.js 의 ?v= 와 다섯 앱 html 의 ?v= 를 같이 올린다.
 */
(function () {
  'use strict';
  if (window.StudyLog) return;

  var LOCAL = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  var API = LOCAL ? '/__api' : 'https://case-grader.bar-exam.workers.dev';
  var APP = ({ MCQ: 'MCQ', CASE_Practice: 'CASE', RECORD_Practice: 'RECORD', Core_Notes: 'NOTES' })[location.pathname.split('/')[1]] || 'HUB';
  var Q = 'studylog_q', NOTES = 'studylog_notes', NOTES_SENT = 'studylog_notes_sent';
  var TICK = 5000, IDLE = 300000, FLUSH = 60000, KEEP_DAYS = 3;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function jget(k, fb) { var v = lsGet(k); if (v == null) return fb; try { return JSON.parse(v); } catch (e) { return fb; } }
  function token() { var s = jget('law_auth', null); return s && /^[0-9a-f]{64}$/.test(s.token || '') ? s.token : null; }
  function kst(t) { return new Date((t || Date.now()) + 9 * 3600e3).toISOString().slice(0, 10); }
  function dur(sec) { var m = Math.floor((sec || 0) / 60), h = Math.floor(m / 60), r = m % 60; return h ? h + '시간' + (r ? ' ' + r + '분' : '') : m + '분'; }

  // ── 보내기 ──
  var sending = false;
  function flush(force) {
    var tok = token();
    if (!tok || sending) return;
    var q = jget(Q, {}) || {}, items = [], oldest = kst(Date.now() - KEEP_DAYS * 86400e3), total = 0;
    Object.keys(q).forEach(function (k) {
      var p = k.split('|'), sec = Math.floor(+q[k] || 0);
      if (p.length !== 2 || p[0] < oldest) { delete q[k]; return; }       // 너무 오래된 것은 서버도 안 받는다
      if (sec >= 1) { items.push({ d: p[0], app: p[1], sec: sec }); q[k] -= sec; total += sec; }
      if (q[k] < 0.01) delete q[k];
    });
    var nraw = lsGet(NOTES), notes = nraw && nraw !== lsGet(NOTES_SENT) ? jget(NOTES, null) : null;
    if (!notes && (!items.length || (!force && total < 5))) return;
    lsSet(Q, JSON.stringify(q));                                            // 보낸 몫은 미리 빼 둔다 — 실패하면 되돌린다
    sending = true;
    var back = function () {
      var q2 = jget(Q, {}) || {};
      items.forEach(function (it) { var k = it.d + '|' + it.app; q2[k] = (+q2[k] || 0) + it.sec; });
      lsSet(Q, JSON.stringify(q2));
    };
    try {
      fetch(API + '/widget/ping', {
        method: 'POST', keepalive: true, cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },         // 미리 묻기(preflight) 없이 가게 — 표는 본문에
        body: JSON.stringify({ token: tok, items: items, notes: notes || undefined })
      }).then(function (r) {
        sending = false;
        if (r.ok) { if (notes) lsSet(NOTES_SENT, nraw); }
        else if (r.status !== 401 && r.status !== 403) back();             // 로그인이 풀렸으면 버린다
      }, function () { sending = false; back(); });
    } catch (e) { sending = false; back(); }
  }

  // ── 재기 ──
  if (APP !== 'HUB') {
    var lastAct = Date.now(), lastTick = Date.now();
    var act = function () { lastAct = Date.now(); };
    ['pointerdown', 'keydown', 'touchstart', 'wheel', 'input'].forEach(function (ev) {
      window.addEventListener(ev, act, { capture: true, passive: true });
    });
    document.addEventListener('scroll', act, { capture: true, passive: true });
    setInterval(function () {
      var now = Date.now(), dt = Math.min(now - lastTick, TICK * 3);
      lastTick = now;
      if (document.visibilityState !== 'visible' || !document.hasFocus() || now - lastAct > IDLE || !token()) return;
      var q = jget(Q, {}) || {}, k = kst(now) + '|' + APP;
      q[k] = (+q[k] || 0) + dt / 1000;
      lsSet(Q, JSON.stringify(q));
    }, TICK);
    setInterval(function () { flush(false); }, FLUSH);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flush(true);
      else { lastTick = Date.now(); lastAct = Date.now(); }
    });
    window.addEventListener('pagehide', function () { flush(true); });
  }
  setTimeout(function () { flush(false); }, 4000);                         // 지난번에 못 보낸 것

  window.StudyLog = {
    report: function (app, o) {
      if (app !== 'NOTES' || !o) return;
      var s = JSON.stringify({ goal: o.goal, pct: o.pct, today: o.today, quota: o.quota, d: kst() });
      if (s !== lsGet(NOTES)) lsSet(NOTES, s);
    },
    flush: function () { flush(true); }
  };

  // ── 허브: 홈 화면 위젯 설정 ──
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function me(method, body) {
    var tok = token();
    if (!tok) return Promise.resolve(null);
    return fetch(API + '/widget/me', {
      method: method, cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function prefs() {
    var g = +jget('lawhub_goal', 0) || 100, d = jget('lawhub_dday', null) || '2027-01-12';
    return { goal: Math.max(10, Math.min(2000, Math.round(g))), dday: /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : '2027-01-12' };
  }
  function mount(box) {
    var state = null;
    function draw(msg) {
      box.textContent = '';
      if (!token()) { box.appendChild(el('div', 'muted', '로그인하면 쓸 수 있습니다.')); return; }
      if (!state) { box.appendChild(el('div', 'muted', msg || '불러오는 중...')); return; }
      box.appendChild(el('div', 'wset-t', '오늘 공부 시간 ' + dur(state.today)));
      box.appendChild(el('div', 'muted', '암기장·선택형·사례형·기록형 화면을 보며 손을 쓴 시간만 셉니다. 1분마다 모아 보내서 조금 늦게 반영됩니다.'));
      box.appendChild(el('div', 'muted wset-p', state.on
        ? '위젯 공개가 켜져 있습니다. 아래 주소를 아는 사람은 누구나 공부 시간과 앱별 진도 요약을 볼 수 있습니다(실명·답안·점수는 없습니다).'
        : '공개를 켜면 폰 홈 화면 위젯이 읽을 주소가 생깁니다. 그 주소를 아는 사람은 누구나 공부 시간과 앱별 진도 요약을 볼 수 있습니다(실명·답안·점수는 없습니다).'));
      var row = el('div', 'row wset-r');
      var tg = el('button', state.on ? 'btn' : 'btn pri', state.on ? '공개 끄기' : '위젯 공개 켜기');
      tg.type = 'button';
      tg.addEventListener('click', function () {
        tg.disabled = true;
        var p = prefs();
        me('POST', { on: !state.on, goal: p.goal, dday: p.dday }).then(function (j) {
          if (j) { state.on = j.on; state.url = j.url; state.goal = j.goal; state.dday = j.dday; draw(); }
          else { tg.disabled = false; draw('바꾸지 못했습니다. 잠시 후 다시 눌러 주세요.'); }
        });
      });
      row.appendChild(tg);
      if (state.on) {
        var cp = el('button', 'btn', '주소 복사');
        cp.type = 'button';
        cp.addEventListener('click', function () {
          var done = function () { cp.textContent = '복사했습니다'; setTimeout(function () { cp.textContent = '주소 복사'; }, 1600); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(state.url).then(done, function () {});
        });
        row.appendChild(cp);
      }
      box.appendChild(row);
      if (state.on) box.appendChild(el('code', 'wset-u', state.url));
      if (msg) box.appendChild(el('div', 'muted', msg));
    }
    // 허브 「오늘」 칸에서 목표·시험일을 고치면 위젯 요약에도 맞춘다
    function sync() {
      if (!state || !state.on) return;
      var p = prefs();
      if (p.goal === state.goal && p.dday === state.dday) return;
      me('POST', p).then(function (j) { if (j) { state.goal = j.goal; state.dday = j.dday; } });
    }
    document.addEventListener('change', function (e) { if (e.target && e.target.closest && e.target.closest('#today')) setTimeout(sync, 0); });
    draw();
    me('GET').then(function (j) { if (j) { state = j; draw(); sync(); } else draw('설정을 불러오지 못했습니다.'); });
  }
  function boot() {
    var box = APP === 'HUB' && document.getElementById('widgetSet');
    if (!box) return;
    var tries = 0;
    (function wait() {                                                      // 로그인 창이 닫힐 때까지 기다린다
      if (token() || ++tries > 120) mount(box); else setTimeout(wait, 1000);
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
