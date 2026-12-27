/**
 * feedback.js — 모든 앱 공용 「의견 보내기」
 *
 * 허브에 한 벌만 두고 각 앱이 불러 쓴다. 고칠 때 여기 한 곳만 고치면 된다.
 *
 *   <script src="/feedback.js?v=3" defer data-app="CASE"></script>
 *
 *   data-app      HUB · MCQ · CASE · RECORD · NOTES (워커가 이 목록만 받는다)
 *   data-button   "off" 면 단추를 안 띄운다 — 앱이 제 창구를 갖고 있을 때(MCQ).
 *                 그때는 window.LawFeedback.send({kind, text, ctx}) 로 글만 흘려보낸다.
 *   window.LawFeedback.inbox()  「받은 답장」 창(확인한 답장까지 모두) — 단추를 숨긴 앱이 제 메뉴에서 열 때.
 *   data-bottom   단추를 바닥에서 얼마나 띄울지(px). 바닥에 다른 단추가 있는 화면용.
 *
 * ⚠ 통합사이트(허브 + 위성 앱 넷) 전용이다. 율리(법조윤리)는 별개 앱이라 여기에 섞지 않는다.
 *
 * 받는 곳은 채점 워커의 /feedback → D1. 읽는 법은 CASE_Practice/worker 의 `npm run feedback`
 * 또는 허브의 /feedback-admin.html.
 *
 * ⚠ 그림자 DOM 안에 그린다. 앱마다 전역 CSS 가 달라서(`textarea{min-height:300px}` 등)
 *   그냥 붙이면 앱 스타일이 덮어쓴다.
 * ⚠ 글자판 이벤트를 밖으로 내보내지 않는다. 그림자 DOM 밖에서 보면 e.target 이
 *   textarea 가 아니라 껍데기 div 라서, 앱의 단축키(암기장 ←→ 등)가 「입력 중」인 줄
 *   모르고 그대로 먹는다.
 */
(function () {
  'use strict';
  if (window.LawFeedback) return;                 // 두 번 불려도 한 번만

  var ENDPOINT = 'https://case-grader.bar-exam.workers.dev/feedback';
  var DRAFT_KEY = 'law_fb_draft';
  var MAX = 3000;

  var me = document.currentScript;
  var ds = (me && me.dataset) || {};
  var seg = (location.pathname.split('/')[1] || '').toLowerCase();
  var APP = (ds.app || { mcq: 'MCQ', case_practice: 'CASE', record_practice: 'RECORD',
    core_notes: 'NOTES' }[seg] || 'HUB').toUpperCase();

  // ── 보고 있던 화면 ─────────────────────────────────────
  // 「채점 칸이 작다」는 말만 와서는 어느 화면인지 모른다. 주소와 눈에 보이는 제목을 같이 보낸다.
  // 답안·문제 본문은 보내지 않는다 — 제목 몇 줄뿐이다.
  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  }
  function context(extra) {
    var heads = [];
    try {
      var els = document.querySelectorAll('h1,h2,h3,.title,[data-fb]');
      for (var i = 0; i < els.length && heads.length < 4; i++) {
        if (!visible(els[i])) continue;
        var t = (els[i].textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
        if (t && heads.indexOf(t) < 0) heads.push(t);
      }
    } catch (e) {}
    var c = {
      path: (location.pathname + location.search + location.hash).slice(0, 300),
      title: document.title.slice(0, 80),
      heads: heads, vw: innerWidth, vh: innerHeight, theme: isDark() ? 'dark' : 'light',
    };
    // 앱이 더 알려 줄 것이 있으면(지금 문항 번호 등) window.FEEDBACK_CONTEXT 로 준다
    try { if (typeof window.FEEDBACK_CONTEXT === 'function') c.app = window.FEEDBACK_CONTEXT(); } catch (e) {}
    if (extra) c.extra = extra;
    return c;
  }
  function userId() {
    try { return localStorage.getItem('lawhub_uid') || localStorage.getItem('hub_last_uid') || ''; }
    catch (e) { return ''; }
  }
  // 앱마다 어두운 화면을 켜는 방식이 다르다(data-theme · 클래스 · 변수). 바탕색을 직접 잰다.
  function isDark() {
    try {
      var bg = getComputedStyle(document.body).backgroundColor;
      if (!bg || /rgba?\(0, 0, 0, 0\)|transparent/.test(bg)) bg = getComputedStyle(document.documentElement).backgroundColor;
      var m = bg.match(/\d+(\.\d+)?/g);
      if (!m || m.length < 3) return false;
      return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 < 0.42;
    } catch (e) { return false; }
  }

  // 로그인 표(/auth.js 의 law_auth) — 답장을 물을 때 붙인다. 서버는 표가 맞으면 그 계정으로 보낸 의견의 답장을
  // 어느 기기에서든 준다(2026-12-24). 전에는 의견을 보낸 브라우저(표식 cid)에서만 받아서, PC·폰·폰 홈 화면 앱(사파리와 저장소가 따로)을
  // 바꾸면 답장이 안 떴다. 표는 이 서버(case-grader)에만 보낸다.
  function authHeaders(h) {
    h = h || {};
    try {
      var s = JSON.parse(localStorage.getItem('law_auth') || 'null');
      if (s && /^[0-9a-f]{64}$/.test(s.token || '')) h.Authorization = 'Bearer ' + s.token;
    } catch (e) {}
    return h;
  }

  // 의견을 보낸 브라우저의 표식 — 관리자 답장을 이 브라우저에 띄울 때 쓴다.
  // 통합사이트 앱 다섯 곳이 한 출처라 어느 앱에서 보내도, 어느 앱에 들어와도 같은 표식이다.
  // 이름·기기 정보가 아니라 무작위 글자다. 의견을 처음 보낼 때 만든다.
  var CID_KEY = 'law_fb_cid';
  function cidOf(make) {
    try {
      var c = localStorage.getItem(CID_KEY) || '';
      if (/^[a-z0-9]{16,40}$/.test(c)) return c;
      if (!make) return '';
      var a = new Uint8Array(12); crypto.getRandomValues(a);
      c = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
      localStorage.setItem(CID_KEY, c);
      return c;
    } catch (e) { return ''; }
  }

  // ── 보내기 ────────────────────────────────────────────
  function send(o) {
    var text = String((o && o.text) || '').trim().slice(0, MAX);
    if (text.length < 2) return Promise.reject(new Error('내용을 적어 주세요'));
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        app: (o.app || APP), kind: o.kind || '기타', text: text,
        contact: (o.contact || '').slice(0, 120), user: userId(), ctx: context(o.ctx), cid: cidOf(true),
      }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || ('보내지 못했습니다 (' + r.status + ')'));
        return j;
      });
    });
  }
  window.LawFeedback = { send: send, open: function () {}, app: APP };

  // ── 관리자 답장 ───────────────────────────────────────
  // 의견을 보낸 사람이 다시 들어오면(어느 앱이든) 아직 확인 안 한 답장을 카드로 띄운다.
  // 단추를 숨긴 앱(MCQ)에서도 띄운다 — 그래서 단추와 따로 그린다.
  // 의견을 보낸 적 없는 사람(표식도 로그인 ID 도 없음)은 묻지도 않는다.
  //
  // ⚠ 처음에는 **페이지를 열 때 한 번만** 물었다. 그래서 답장이 안 닿았다(2026-11-17):
  //   · 앱은 한 번 열면 새로 고침 없이 오래 쓴다 — 그동안 온 답장은 영영 안 뜬다
  //   · 폰 홈 화면 앱은 다시 띄워도 페이지를 새로 열지 않는다
  //   · 로그인 전에 뜬 페이지는 ID 가 없어 묻지 않고 끝났다
  //   · 3분 제한 시각을 묻기 **전에** 적어, 요청이 실패해도 3분 동안 다시 안 물었다
  // 지금은 열 때 · 화면으로 돌아올 때 · 켜 둔 동안 90초마다 · 로그인 ID 가 생기거나 바뀔 때 묻는다.
  var REPLY_CHECK_KEY = 'law_fb_rchk2';
  var replyBusy = false, lastWho = null;
  // × 로 닫은 답장은 이 탭을 쓰는 동안 다시 띄우지 않는다(다음에 들어오면 다시 뜬다). 「확인」을 눌러야 끝난다.
  function later() { try { return JSON.parse(sessionStorage.getItem('law_fb_later') || '[]'); } catch (e) { return []; } }
  function checkReplies(force) {
    var cid = cidOf(false), uid = userId();
    if (!cid && !uid) return;
    if (replyBusy || document.getElementById('law-feedback-reply')) return;   // 묻는 중이거나 카드가 떠 있다
    var who = cid + '|' + uid;
    if (!force) {
      try {
        var saved = (localStorage.getItem(REPLY_CHECK_KEY) || '').split('@');
        if (saved[0] === who && Date.now() - (+saved[1] || 0) < 90 * 1000) return;
      } catch (e) {}
    }
    replyBusy = true;
    fetch(ENDPOINT + '/inbox?cid=' + encodeURIComponent(cid) + '&uid=' + encodeURIComponent(uid), { cache: 'no-store', headers: authHeaders() })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        try { localStorage.setItem(REPLY_CHECK_KEY, who + '@' + Date.now()); } catch (e) {}   // 성공했을 때만 적는다
        var list = (j.replies || []).filter(function (x) { return later().indexOf(x.id) < 0; });
        if (list.length && !document.getElementById('law-feedback-reply')) showReplies(list, cid, uid);
      })
      .catch(function () {})
      .then(function () { replyBusy = false; });
  }
  function watchReplies() {
    setTimeout(checkReplies, 1200);
    setTimeout(refreshBell, 4000);
    // 답장 알림이 오면 서비스워커가 알려 준다 — 쓰는 중이면 바로 카드를, 알림을 눌러 들어왔으면 「받은 답장」을 띄운다
    try {
      if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
        var m = e.data && e.data.fbReply;
        if (m === 'open') openInbox(); else if (m === 'new') checkReplies(true);
      });
    } catch (e) {}
    function byHash() {
      if (location.hash !== '#fb-replies') return;
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      openInbox();
    }
    byHash(); window.addEventListener('hashchange', byHash);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkReplies(); });
    window.addEventListener('focus', function () { checkReplies(); });
    window.addEventListener('pageshow', function () { checkReplies(); });
    setInterval(function () {
      if (document.hidden) return;
      var who = cidOf(false) + '|' + userId();
      if (who !== lastWho) { lastWho = who; checkReplies(true); }        // 로그인했거나 사용자가 바뀌었다
      else checkReplies();                                               // 90초 제한 안에서
    }, 5000);
  }
  var LINK_CSS = '.more{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;padding-top:9px;border-top:1px dashed var(--bd)}' +
    '.lk{border:0;background:none;padding:4px 0;color:var(--ac);font-size:12.5px;cursor:pointer;text-decoration:underline;text-underline-offset:3px}' +
    '.lk:disabled{color:var(--tx2);text-decoration:none;cursor:default}';

  // ── 답장 알림(웹 푸시) ─────────────────────────────────
  // 앱을 닫아 두어도 답장이 오면 폰·PC 알림으로 알린다. 의견을 보낸 사람이 직접 켠다(브라우저가 권한을 묻는다).
  // 허브의 서비스워커(/sw.js, 범위 /)에 구독을 걸고, 워커에는 이 브라우저의 표식(cid)·로그인 ID 와 함께 알린다.
  // 공개키 — 비밀이 아니다(관리실과 같은 열쇠).
  var VAPID = 'BDfVI4D_iwfsxRAMvkVUddxsU1yKK77MAW2m9qpGGnZDLiUPaJmxsXxfQyFTElab_nxVMMgMm8DeNaYb-gPS8fw';
  var BELL_KEY = 'law_fb_bell';                  // 이 브라우저에서 답장 알림을 켠 표식(cid|uid)
  var canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  var uaStr = navigator.userAgent;
  var isIOS = /iPhone|iPad|iPod/.test(uaStr) || (/Macintosh/.test(uaStr) && navigator.maxTouchPoints > 1);
  function keyBytes(b64) {
    var s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
    var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a;
  }
  function hubReg() {
    return navigator.serviceWorker.getRegistration('/').then(function (reg) {
      if (reg && new URL(reg.scope).pathname === '/') return reg;
      return navigator.serviceWorker.register('/sw.js', { scope: '/' });
    }).then(function (reg) {
      if (reg.active) return reg;
      return new Promise(function (ok) {                    // 처음 깔리는 중이면 켜질 때까지 기다린다
        var w = reg.installing || reg.waiting, n = 0;
        var t = setInterval(function () { if (reg.active || ++n > 40) { clearInterval(t); ok(reg); } }, 250);
        if (w) w.addEventListener('statechange', function () { if (reg.active) { clearInterval(t); ok(reg); } });
      });
    });
  }
  function tellBell(sub) {
    var who = cidOf(true) + '|' + userId();
    return fetch(ENDPOINT + '/push', { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ role: 'reply', sub: sub.toJSON(), cid: cidOf(true), uid: userId() }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || ('알림을 켜지 못했습니다 (' + r.status + ')'));
        // |2: 서버가 계정까지 적어 둔 판(다른 기기에서 보낸 의견의 답장도 알림). 서버가 아직 옛 판이면 안 붙여, 새 판이 되면 다시 알린다
        try { localStorage.setItem(BELL_KEY, who + (j.acct ? '|2' : '')); } catch (e) {}
        return j;
      }); });
  }
  function bellOn() { try { return canPush && Notification.permission === 'granted' && !!localStorage.getItem(BELL_KEY); } catch (e) { return false; } }
  function enableBell() {
    if (!canPush) return Promise.reject(new Error(isIOS
      ? '아이폰은 「홈 화면에 추가」로 만든 앱에서만 알림이 옵니다. 홈 화면 앱을 열어 다시 눌러 주세요.'
      : '이 브라우저는 알림을 지원하지 않습니다.'));
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error('알림 권한이 꺼져 있습니다. 기기 설정에서 이 앱의 알림을 허용해 주세요.');
      return hubReg();
    }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) {
        return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) });
      });
    }).then(tellBell);
  }
  // 이미 켠 기기는 로그인 ID 가 바뀌었을 때만 조용히 다시 알린다(권한을 새로 묻지 않는다).
  function refreshBell() {
    try {
      if (!bellOn() || localStorage.getItem(BELL_KEY) === cidOf(false) + '|' + userId() + '|2') return;
      hubReg().then(function (reg) { return reg.pushManager.getSubscription(); })
        .then(function (s) { if (s) return tellBell(s); }).catch(function () {});
    } catch (e) {}
  }
  // 「답장 오면 알림 받기」 단추 하나를 살린다 — 이미 켰으면 켜졌다고만 보여 준다.
  function bellButton(b, note) {
    if (!b) return;
    if (bellOn()) { b.hidden = false; b.disabled = true; b.textContent = '🔔 답장 알림 켜짐'; return; }
    if (!canPush && !isIOS) return;                          // 알림이 안 되는 브라우저에는 아예 안 보인다
    b.hidden = false;
    b.addEventListener('click', function () {
      if (b.disabled) return;
      b.disabled = true; b.textContent = '알림을 켜는 중…';
      enableBell().then(function () { b.textContent = '🔔 답장 알림 켜짐'; if (note) note(''); })
        .catch(function (e) {
          b.disabled = false; b.textContent = '답장 오면 알림 받기';
          if (note) note((e && e.message) || '알림을 켜지 못했습니다.'); else b.textContent = (e && e.message) || '알림을 켜지 못했습니다';
        });
    });
  }

  // ── 받은 답장 — 확인한 것까지 언제든 다시 본다 ─────────────
  function openInbox() {
    var old = document.getElementById('law-feedback-inbox'); if (old) old.remove();
    var cid = cidOf(false), uid = userId();
    var h = document.createElement('div');
    h.id = 'law-feedback-inbox';
    var r = h.attachShadow({ mode: 'open' });
    r.innerHTML =
      '<style>:host{all:initial}' +
      '*{box-sizing:border-box;font-family:system-ui,-apple-system,"Malgun Gothic","Apple SD Gothic Neo",sans-serif}' +
      '.bg{--bg:#fff;--tx:#1f2d3a;--tx2:#5b6b7a;--bd:#c9d6e2;--ac:#2f5d8a;--acTx:#fff;--sf:#f2f6fa;--no:#b3261e}' +
      '.bg.dark{--bg:#1f2731;--tx:#e6edf3;--tx2:#9aa9b8;--bd:#3a4654;--ac:#7fb0de;--acTx:#10202e;--sf:#2a3440;--no:#ff8a80}' +
      '.bg{position:fixed;inset:0;z-index:2147483003;background:rgba(0,0,0,.42);display:flex;align-items:center;justify-content:center;padding:14px}' +
      '.c{width:min(460px,100%);max-height:min(82vh,720px);display:flex;flex-direction:column;background:var(--bg);color:var(--tx);' +
        'border:1px solid var(--bd);border-radius:14px;box-shadow:0 14px 44px rgba(0,0,0,.34)}' +
      '.top{display:flex;align-items:center;justify-content:space-between;padding:13px 15px 9px}' +
      '.top b{font-size:15.5px}' +
      '.x{border:0;background:none;color:var(--tx2);font-size:22px;line-height:1;cursor:pointer;padding:4px 8px;border-radius:6px}' +
      '.list{overflow-y:auto;padding:0 15px 6px;flex:1}' +
      '.it{border:1px solid var(--bd);border-radius:11px;padding:10px 12px;margin-bottom:10px}' +
      '.it.new{border-color:var(--ac)}' +
      '.lab{font-size:11.5px;color:var(--tx2);margin-bottom:3px}' +
      '.lab i{font-style:normal;color:var(--acTx);background:var(--ac);border-radius:8px;padding:1px 7px;margin-left:6px;font-size:11px}' +
      '.mine{font-size:12.5px;line-height:1.6;color:var(--tx2);background:var(--sf);border-radius:8px;padding:7px 9px;margin-bottom:8px;' +
        'white-space:pre-wrap;word-break:break-word;max-height:6.4em;overflow:hidden}' +
      '.rep{font-size:14.5px;line-height:1.75;white-space:pre-wrap;word-break:break-word}' +
      '.empty{font-size:13.5px;line-height:1.7;color:var(--tx2);padding:18px 4px 22px;text-align:center}' +
      '.foot{padding:4px 15px 12px}.foot .more{margin-top:0}' +
      '.msg{font-size:12px;line-height:1.6;color:var(--no);margin-top:6px}' +
      LINK_CSS +
      '@media print{.bg{display:none!important}}</style>' +
      '<div class="bg"><div class="c" role="dialog" aria-label="받은 답장">' +
        '<div class="top"><b>💬 받은 답장</b><button class="x" type="button" aria-label="닫기">×</button></div>' +
        '<div class="list"><div class="empty">불러오는 중…</div></div>' +
        '<div class="foot"><div class="more"><button class="lk bell" type="button" hidden>답장 오면 알림 받기</button></div>' +
          '<div class="msg" hidden></div></div>' +
      '</div></div>';
    var q = function (s) { return r.querySelector(s); };
    var bg = q('.bg'), box = q('.list'), msg = q('.msg');
    bg.className = 'bg' + (isDark() ? ' dark' : '');
    function close() { h.remove(); }
    q('.x').addEventListener('click', close);
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { r.addEventListener(t, function (e) {
      if (t === 'keydown' && e.key === 'Escape') close();
      e.stopPropagation();
    }); });
    bellButton(q('.bell'), function (m) { msg.hidden = !m; msg.textContent = m || ''; });
    function mk(cls, text) { var e = document.createElement('div'); e.className = cls; e.textContent = text; return e; }   // 남이 쓴 글 — textContent 만
    function empty(text) { box.textContent = ''; box.appendChild(mk('empty', text)); }
    document.body.appendChild(h);
    if (!cid && !uid) { empty('아직 보낸 의견이 없습니다. 의견을 보내면 관리자 답장이 여기에 모입니다.'); return; }
    fetch(ENDPOINT + '/inbox?all=1&cid=' + encodeURIComponent(cid) + '&uid=' + encodeURIComponent(uid), { cache: 'no-store', headers: authHeaders() })
      .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
      .then(function (j) {
        var list = j.replies || [];
        if (!list.length) { empty('아직 받은 답장이 없습니다. 답장이 오면 여기에 모이고, 앱을 쓰는 중에도 바로 뜹니다.'); return; }
        box.textContent = '';
        list.forEach(function (it) {
          var isNew = it.seen === 0 || it.seen === false;       // all=1 을 모르는 옛 서버는 안 읽은 것만 준다(seen 없음)
          if (it.seen === undefined) isNew = true;
          var card = mk('it' + (isNew ? ' new' : ''), '');
          var lab = mk('lab', '보내신 의견 (' + (it.kind || '') + (it.ts ? ' · ' + String(it.ts).slice(0, 10) : '') + ')');
          if (isNew) { var n = document.createElement('i'); n.textContent = '새 답장'; lab.appendChild(n); }
          card.appendChild(lab);
          card.appendChild(mk('mine', it.text || ''));
          card.appendChild(mk('lab', '답장' + (it.reply_ts ? ' · ' + String(it.reply_ts).slice(0, 10) : '')));
          card.appendChild(mk('rep', it.reply || ''));
          box.appendChild(card);
          if (isNew) fetch(ENDPOINT + '/inbox', { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }),   // 봤으니 확인 처리
            body: JSON.stringify({ id: it.id, cid: cid, uid: uid }) }).catch(function () {});
        });
        var card0 = document.getElementById('law-feedback-reply'); if (card0) card0.remove();
      })
      .catch(function () { empty('답장을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.'); });
  }
  window.LawFeedback.inbox = openInbox;
  window.LawFeedback.bell = enableBell;

  function showReplies(list, cid, uid) {
    var h = document.createElement('div');
    h.id = 'law-feedback-reply';
    var r = h.attachShadow({ mode: 'open' });
    r.innerHTML =
      '<style>:host{all:initial}' +
      '*{box-sizing:border-box;font-family:system-ui,-apple-system,"Malgun Gothic","Apple SD Gothic Neo",sans-serif}' +
      '.c{--bg:#fff;--tx:#1f2d3a;--tx2:#5b6b7a;--bd:#c9d6e2;--ac:#2f5d8a;--acTx:#fff;--sf:#f2f6fa}' +
      '.c.dark{--bg:#1f2731;--tx:#e6edf3;--tx2:#9aa9b8;--bd:#3a4654;--ac:#7fb0de;--acTx:#10202e;--sf:#2a3440}' +
      '.c{position:fixed;right:14px;bottom:' + (Math.max(0, parseInt(ds.bottom, 10) || 14) + 52) + 'px;z-index:2147483002;' +
        'width:min(380px,calc(100vw - 28px));max-height:70vh;overflow-y:auto;background:var(--bg);color:var(--tx);' +
        'border:1px solid var(--ac);border-radius:14px;padding:14px 15px 12px;box-shadow:0 14px 44px rgba(0,0,0,.3)}' +
      '.top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}' +
      '.top b{font-size:15px;color:var(--ac)}' +
      '.x{border:0;background:none;color:var(--tx2);font-size:20px;line-height:1;cursor:pointer;padding:4px 6px;border-radius:6px}' +
      '.mine{font-size:12.5px;line-height:1.6;color:var(--tx2);background:var(--sf);border-radius:8px;padding:7px 9px;' +
        'white-space:pre-wrap;word-break:break-word;max-height:7.5em;overflow:hidden}' +
      '.lab{font-size:11.5px;color:var(--tx2);margin:9px 0 3px}' +
      '.rep{font-size:14.5px;line-height:1.75;white-space:pre-wrap;word-break:break-word}' +
      '.row{display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:8px}' +
      '.n{font-size:11.5px;color:var(--tx2)}' +
      '.ok{min-height:38px;padding:0 18px;border-radius:10px;border:0;background:var(--ac);color:var(--acTx);font-size:14px;font-weight:600;cursor:pointer}' +
      LINK_CSS +
      '@media print{.c{display:none!important}}</style>' +
      '<div class="c" role="dialog" aria-label="관리자 답장">' +
        '<div class="top"><b>💬 관리자 답장</b><button class="x" type="button" aria-label="나중에 보기">×</button></div>' +
        '<div class="lab"></div><div class="mine"></div>' +
        '<div class="lab">답장</div><div class="rep"></div>' +
        '<div class="row"><span class="n"></span><button class="ok" type="button">확인</button></div>' +
        '<div class="more"><button class="lk all" type="button">받은 답장 모두 보기</button>' +
          '<button class="lk bell" type="button" hidden>답장 오면 알림 받기</button></div>' +
      '</div>';
    var q = function (s) { return r.querySelector(s); };
    q('.all').addEventListener('click', function () { h.remove(); openInbox(); });
    bellButton(q('.bell'));
    var labs = r.querySelectorAll('.lab');
    var i = 0;
    function draw() {
      var it = list[i];
      q('.c').className = 'c' + (isDark() ? ' dark' : '');
      labs[0].textContent = '보내신 의견 (' + (it.kind || '') + (it.ts ? ' · ' + String(it.ts).slice(0, 10) : '') + ')';
      q('.mine').textContent = it.text || '';          // 남이 쓴 글 — textContent 만
      q('.rep').textContent = it.reply || '';
      q('.n').textContent = list.length > 1 ? (i + 1) + ' / ' + list.length : '';
    }
    q('.x').addEventListener('click', function () {                  // 확인 안 하면 다음에 들어올 때 또 뜬다
      try { sessionStorage.setItem('law_fb_later', JSON.stringify(later().concat(list.slice(i).map(function (x) { return x.id; })))); } catch (e) {}
      h.remove();
    });
    q('.ok').addEventListener('click', function () {
      var it = list[i];
      fetch(ENDPOINT + '/inbox', { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ id: it.id, cid: cid, uid: uid }) }).catch(function () {});
      i++;
      if (i < list.length) draw(); else h.remove();
    });
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { r.addEventListener(t, function (e) { e.stopPropagation(); }); });
    draw();
    document.body.appendChild(h);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watchReplies); else watchReplies();

  if (ds.button === 'off') return;                // 창구만 열어 두고 단추는 안 그린다

  // ── 화면 ──────────────────────────────────────────────
  var host = document.createElement('div');
  host.id = 'law-feedback';
  var root = host.attachShadow({ mode: 'open' });
  var bottom = Math.max(0, parseInt(ds.bottom, 10) || 14);

  root.innerHTML =
    '<style>' +
    ':host{all:initial}' +
    '*{box-sizing:border-box;font-family:system-ui,-apple-system,"Malgun Gothic","Apple SD Gothic Neo",sans-serif}' +
    '.w{--bg:#fff;--tx:#1f2d3a;--tx2:#5b6b7a;--bd:#c9d6e2;--ac:#2f5d8a;--acTx:#fff;--sf:#f2f6fa;--no:#b3261e;--ok:#1b7a43}' +
    '.w.dark{--bg:#1f2731;--tx:#e6edf3;--tx2:#9aa9b8;--bd:#3a4654;--ac:#7fb0de;--acTx:#10202e;--sf:#2a3440;--no:#ff8a80;--ok:#7bd49b}' +
    '.fab{position:fixed;right:14px;bottom:' + bottom + 'px;z-index:2147483000;height:40px;padding:0 13px 0 11px;' +
      'display:flex;align-items:center;gap:6px;border-radius:20px;border:1px solid var(--bd);background:var(--bg);' +
      'color:var(--tx2);font-size:13px;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.14);opacity:.9}' +
    '.fab:focus-visible{opacity:1;color:var(--ac);border-color:var(--ac);outline:none}' +
    '.fab svg{width:17px;height:17px;flex:none}' +
    '.panel{position:fixed;right:14px;bottom:' + (bottom + 50) + 'px;z-index:2147483001;width:min(370px,calc(100vw - 28px));' +
      'max-height:calc(100vh - ' + (bottom + 70) + 'px);overflow-y:auto;background:var(--bg);color:var(--tx);' +
      'border:1px solid var(--bd);border-radius:14px;padding:15px 15px 13px;box-shadow:0 14px 44px rgba(0,0,0,.28)}' +
    '.panel[hidden]{display:none}' +
    '.top{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}' +
    '.top b{font-size:15px}' +
    '.x{border:0;background:none;color:var(--tx2);font-size:20px;line-height:1;cursor:pointer;padding:4px 6px;border-radius:6px}' +
    '@media (hover:hover){.x:hover{background:var(--sf)}.fab:hover{opacity:1;color:var(--ac);border-color:var(--ac)}}' +
    '.kinds{display:flex;gap:6px;margin-bottom:9px;flex-wrap:wrap}' +
    '.kinds button{min-height:34px;padding:0 12px;border-radius:17px;border:1px solid var(--bd);background:var(--bg);' +
      'color:var(--tx2);font-size:13px;cursor:pointer}' +
    '.kinds button.on{background:var(--ac);border-color:var(--ac);color:var(--acTx);font-weight:600}' +
    'textarea,input{width:100%;border:1px solid var(--bd);border-radius:9px;background:var(--sf);color:var(--tx);' +
      'font-size:14.5px;padding:10px 11px;outline:none}' +
    'textarea{min-height:118px;resize:vertical;line-height:1.7}' +
    'textarea:focus,input:focus{border-color:var(--ac)}' +
    'input{margin-top:7px;height:40px}' +
    '.hint{font-size:11.5px;line-height:1.6;color:var(--tx2);margin:8px 1px 10px}' +
    '.row{display:flex;align-items:center;justify-content:space-between;gap:10px}' +
    '.cnt{font-size:11.5px;color:var(--tx2)}' +
    '.go{min-height:40px;padding:0 18px;border-radius:10px;border:0;background:var(--ac);color:var(--acTx);' +
      'font-size:14px;font-weight:600;cursor:pointer}' +
    '.go:disabled{opacity:.45;cursor:default}' +
    '.msg{font-size:13px;margin-top:9px;line-height:1.6}' +
    '.msg.err{color:var(--no)} .msg.ok{color:var(--ok)}' +
    LINK_CSS +
    /* 폰: 글자 없는 40px 동그라미로 — 「의견」 글자 단추가 ✕ 단추·해설 글·바닥 띠 단추를 덮었다(2026-12-10 점검) */
    '@media (max-width:560px){.fab{width:40px;padding:0;justify-content:center;right:10px;opacity:.82}.fab .lb{display:none}}' +
    '@media print{.fab,.panel{display:none!important}}' +
    '</style>' +
    '<div class="w">' +
      '<button class="fab" type="button" aria-label="의견 보내기" aria-haspopup="dialog">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8z"/></svg><span class="lb">의견</span></button>' +
      '<div class="panel" role="dialog" aria-label="의견 보내기" hidden>' +
        '<div class="top"><b>의견 보내기</b><button class="x" type="button" aria-label="닫기">×</button></div>' +
        '<div class="kinds">' +
          '<button type="button" data-k="오류">오류 신고</button>' +
          '<button type="button" data-k="제안" class="on">개선 제안</button>' +
          '<button type="button" data-k="기타">기타</button></div>' +
        '<textarea maxlength="' + MAX + '" placeholder="불편했던 점, 틀린 내용, 있었으면 하는 기능을 적어 주세요."></textarea>' +
        '<input type="text" maxlength="120" placeholder="연락처 (선택) — 답을 받고 싶을 때만" autocomplete="off">' +
        '<div class="hint">관리자에게 바로 전달됩니다. 지금 보고 있는 화면 이름과 화면 크기가 함께 갑니다(답안·문제 내용은 가지 않습니다).</div>' +
        '<div class="row"><span class="cnt">0 / ' + MAX + '</span><button class="go" type="button" disabled>보내기</button></div>' +
        '<div class="msg" hidden></div>' +
        '<div class="more"><button class="lk inbox" type="button">받은 답장 보기</button>' +
          '<button class="lk bell" type="button" hidden>답장 오면 알림 받기</button></div>' +
      '</div>' +
    '</div>';

  var $ = function (s) { return root.querySelector(s); };
  var wrap = $('.w'), fab = $('.fab'), panel = $('.panel'), ta = $('textarea'), contact = $('input'),
      go = $('.go'), msg = $('.msg'), cnt = $('.cnt');
  var kind = '제안', busy = false;

  function say(text, cls) { msg.hidden = !text; msg.textContent = text || ''; msg.className = 'msg ' + (cls || ''); }
  function sync() {
    var n = ta.value.trim().length;
    cnt.textContent = ta.value.length + ' / ' + MAX;
    go.disabled = busy || n < 2;
    try { n ? localStorage.setItem(DRAFT_KEY, ta.value) : localStorage.removeItem(DRAFT_KEY); } catch (e) {}
  }
  function open() {
    wrap.className = 'w' + (isDark() ? ' dark' : '');
    panel.hidden = false; fab.setAttribute('aria-expanded', 'true');
    say('');
    // 쓰다 닫았거나 신호가 끊겨 못 보낸 글을 되살린다
    try { if (!ta.value) ta.value = localStorage.getItem(DRAFT_KEY) || ''; } catch (e) {}
    sync();
    setTimeout(function () { ta.focus(); }, 30);
  }
  function close() { panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); }
  window.LawFeedback.open = open;

  fab.addEventListener('click', function () { panel.hidden ? open() : close(); });

  // 바닥에 붙은 띠(암기장 단원 화면의 ‹ ↑ O·X 기출 › 같은 것)가 있으면 그 위로 비켜 선다.
  // 단추 바로 밑 점에서 위로 올라가며 position:fixed/sticky 인 상자를 찾는다.
  var lift = 0;
  function dodge() {
    var y = innerHeight - bottom - 8, x = innerWidth - 30, h = 0;
    host.style.visibility = 'hidden';
    var el = document.elementFromPoint(x, y);
    host.style.visibility = '';
    for (var e = el; e && e !== document.body && e !== document.documentElement; e = e.parentElement) {
      var p = getComputedStyle(e).position;
      if (p === 'fixed' || p === 'sticky') {
        var r = e.getBoundingClientRect();
        // 화면을 덮는 창(확인 창 바탕 같은 것)은 띠가 아니다 — 그 밑 띠를 못 보고 단추를 바닥으로 내리면,
        // 창이 닫힌 뒤 단추가 띠의 「제출」을 덮었다(2026-12-19 점검, 선택형 실전 모드). 창이 떠 있는 동안은 자리를 그대로 둔다.
        if (r.height >= 200 && r.top <= 2) return;
        if (r.bottom >= innerHeight - 2 && r.height < 200) h = Math.ceil(innerHeight - r.top);
        break;
      }
    }
    if (h !== lift) {
      lift = h;
      fab.style.bottom = (h ? h + 8 : bottom) + 'px';
      panel.style.bottom = ((h ? h + 8 : bottom) + 50) + 'px';
    }
  }
  var dodgeT = 0;
  function dodgeSoon() { if (!dodgeT) dodgeT = setTimeout(function () { dodgeT = 0; dodge(); }, 150); }
  addEventListener('scroll', dodgeSoon, { passive: true, capture: true });
  addEventListener('resize', dodgeSoon);
  addEventListener('popstate', dodgeSoon);   // 폰 뒤로로 창·화면이 바뀌어도 다시 비켜 선다
  document.addEventListener('click', dodgeSoon, true);
  setTimeout(dodge, 600);
  $('.x').addEventListener('click', close);
  $('.inbox').addEventListener('click', function () { close(); openInbox(); });
  bellButton($('.bell'), function (m) { say(m, 'err'); });
  ta.addEventListener('input', sync);
  $('.kinds').addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button[data-k]');
    if (!b) return;
    kind = b.dataset.k;
    var all = root.querySelectorAll('.kinds button');
    for (var i = 0; i < all.length; i++) all[i].className = all[i] === b ? 'on' : '';
  });
  go.addEventListener('click', function () {
    if (busy) return;
    busy = true; sync(); go.textContent = '보내는 중…'; say('');
    send({ kind: kind, text: ta.value, contact: contact.value }).then(function () {
      ta.value = ''; contact.value = '';
      // 알림을 아직 안 켠 사람에게는 창을 닫지 않고 켜는 단추를 보여 준다
      var ask = !bellOn() && !$('.bell').hidden;
      say(ask ? '보냈습니다. 고맙습니다. 답장이 오면 앱을 쓰는 중에 바로 뜹니다 — 앱을 닫아 두어도 받으려면 아래 「답장 오면 알림 받기」를 눌러 주세요.'
              : '보냈습니다. 고맙습니다. 답장이 오면 알려 드립니다.', 'ok');
      refreshBell();
      if (!ask) setTimeout(function () { if (!ta.value) close(); }, 1900);
    }).catch(function (e) {
      // 글은 지우지 않는다 — 신호가 돌아오면 그대로 다시 보낼 수 있게
      say((e && e.message) || '보내지 못했습니다. 잠시 후 다시 눌러 주세요.', 'err');
    }).then(function () { busy = false; go.textContent = '보내기'; sync(); });
  });

  // 글자판 이벤트는 여기서 멈춘다(위 ⚠ 참고). Esc 만 직접 받아 닫는다.
  ['keydown', 'keyup', 'keypress'].forEach(function (t) {
    wrap.addEventListener(t, function (e) {
      if (t === 'keydown' && e.key === 'Escape' && !panel.hidden) { close(); fab.focus(); }
      e.stopPropagation();
    });
  });

  function mount() {
    wrap.className = 'w' + (isDark() ? ' dark' : '');
    document.body.appendChild(host);
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
})();
