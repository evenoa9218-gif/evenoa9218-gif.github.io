/* 통합사이트 로그인 (2026-12-07) — 허브와 위성 앱 넷이 함께 쓴다.
 *
 *   <script src="/auth.js?v=1"></script>   ← 앱의 다른 스크립트보다 **먼저**, defer 없이
 *
 * 하는 일 셋:
 *   1. 로그인 표(law_auth)가 없으면 화면을 덮는 로그인·가입 창을 띄운다. 로그인하면 쪽을 다시 연다.
 *   2. 앱들이 옛 Firebase 주소로 보내는 요청을 계정 서버(/db)로 돌리고 표를 붙인다.
 *      → 앱 코드는 그대로다. 표가 없으면 요청은 서버에 가지도 않는다(401).
 *   3. 앱들이 쓰는 아이디 열쇠(lawhub_uid · hub_last_uid)를 로그인한 계정에 맞춰 둔다.
 *      앱이 그 열쇠를 지우면(= 앱 안의 「로그아웃」「나가기」) 진짜 로그아웃으로 잇는다.
 *
 * 서버: CASE_Practice/worker/src/account.js. 고치면 다섯 저장소의 ?v= 를 같이 올린다.
 * window.LawAuth = { uid, name, admin, show(), account(), logout() }
 */
(function () {
  'use strict';
  if (window.LawAuth) return;

  var LOCAL = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  var API = LOCAL ? '/__api' : 'https://case-grader.bar-exam.workers.dev';   // LOCAL = 내 PC 시험용 대리 서버
  var OLD = 'https://project-1720248149706690221-default-rtdb.asia-southeast1.firebasedatabase.app';
  var KEY = 'law_auth';                         // { uid, name, admin, token }
  var HINT = 'law_auth_hint';                   // 전에 쓰던 아이디 — 창에 미리 적어 준다
  var IDKEYS = ['lawhub_uid', 'hub_last_uid'];  // 사례형·기록형·암기장·허브 / 선택형
  var APP = ({ MCQ: 'MCQ', CASE_Practice: 'CASE', RECORD_Practice: 'RECORD', Core_Notes: 'NOTES' })[location.pathname.split('/')[1]] || 'HUB';

  var LS = null;
  try { LS = window.localStorage; LS.getItem(KEY); } catch (e) { LS = null; }
  var rawSet = Storage.prototype.setItem, rawRm = Storage.prototype.removeItem;
  function lsGet(k) { try { return LS ? LS.getItem(k) : null; } catch (e) { return null; } }
  function lsSet(k, v) { try { if (LS) rawSet.call(LS, k, v); } catch (e) {} }
  function lsRm(k) { try { if (LS) rawRm.call(LS, k); } catch (e) {} }

  function session() {
    try {
      var s = JSON.parse(lsGet(KEY) || 'null');
      return s && typeof s.uid === 'string' && /^[0-9a-f]{64}$/.test(s.token || '') ? s : null;
    } catch (e) { return null; }
  }
  function save(s) { lsSet(KEY, JSON.stringify(s)); IDKEYS.forEach(function (k) { lsSet(k, s.uid); }); lsRm(HINT); }
  function clear() { lsRm(KEY); IDKEYS.forEach(lsRm); }

  // ── 처음: 열쇠 맞추기 ──
  var me = session();
  if (me) {
    IDKEYS.forEach(function (k) { if (lsGet(k) !== me.uid) lsSet(k, me.uid); });
  } else {
    // 로그인 전에는 앱이 옛 아이디로 움직이지 않게 열쇠를 치운다(아이디는 창에 미리 적어 주려고 따로 둔다)
    var old = lsGet(IDKEYS[0]) || lsGet(IDKEYS[1]);
    if (old) lsSet(HINT, old);
    IDKEYS.forEach(lsRm);
  }

  // ── 옛 Firebase 로 가는 요청을 계정 서버로 ──
  var rawFetch = window.fetch.bind(window);
  function api(path, opt) {
    opt = opt || {};
    var h = { 'Content-Type': 'application/json' };
    var s = session();
    if (s) h.Authorization = 'Bearer ' + s.token;
    return rawFetch(API + path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, ok: r.ok, j: j || {} }; }); });
  }
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    // 사례형·기록형 AI 채점(워커 맨 앞 주소) — 로그인 표를 붙인다. 워커는 표 없는 채점을 받지 않는다(2026-12-19).
    // X-App 은 붙이지 않는다: 채점 창구의 CORS 가 받지 않는 머리글이라 붙이면 요청이 막힌다.
    if (typeof input === 'string' && (url === API || url === API + '/')) {
      var gs = session();
      if (!gs) { show(); return Promise.resolve(new Response(JSON.stringify({ error: '로그인해 주세요' }), { status: 401, headers: { 'Content-Type': 'application/json' } })); }
      var go = {};
      if (init) for (var gk in init) go[gk] = init[gk];
      var gh = new Headers(go.headers || {});
      gh.set('Authorization', 'Bearer ' + gs.token);
      go.headers = gh;
      return rawFetch(input, go).then(function (r) {
        if (r.status === 401) expire('로그인이 풀렸습니다. 다시 로그인해 주세요.');
        else if (r.status === 403) expire('이용이 중지된 계정입니다.');
        return r;
      });
    }
    if (url.indexOf(OLD) !== 0) return rawFetch(input, init);
    var s = session();
    var no = function (st) { return new Response('null', { status: st, headers: { 'Content-Type': 'application/json' } }); };
    if (!s) return Promise.resolve(no(401));
    var o = {};
    if (init) for (var k in init) o[k] = init[k];
    var h = new Headers(o.headers || {});
    h.set('Authorization', 'Bearer ' + s.token);
    h.set('X-App', APP);
    if (o.body && !h.has('Content-Type')) h.set('Content-Type', 'application/json');
    o.headers = h;
    return rawFetch(API + '/db' + url.slice(OLD.length), o).then(function (r) {
      if (r.status === 401) expire('로그인이 풀렸습니다. 다시 로그인해 주세요.');
      return r;
    });
  };

  // ── 앱이 아이디 열쇠를 건드릴 때 ──
  Storage.prototype.setItem = function (k, v) {
    if (LS && this === LS && IDKEYS.indexOf(k) >= 0) {
      var s = session();
      if (!s || String(v) !== s.uid) { if (!s && !host) show(); return; }     // 아이디는 로그인으로만 정해진다
    }
    return rawSet.apply(this, arguments);
  };
  Storage.prototype.removeItem = function (k) {
    if (LS && this === LS && IDKEYS.indexOf(k) >= 0 && session()) { logout(); return; }   // 앱 안의 로그아웃
    return rawRm.apply(this, arguments);
  };

  var leaving = false;
  function logout() {
    if (leaving) return;
    leaving = true;
    var s = session();
    var done = function () { clear(); if (APP === 'HUB') location.reload(); else location.href = '/'; };
    if (!s) return done();
    rawFetch(API + '/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.token }, body: '{}', keepalive: true })
      .then(done, done);
  }
  function expire(msg) {
    if (leaving || !session()) return;
    var s = session();
    lsSet(HINT, s.uid);
    clear();
    show(msg);
  }

  // ── 표가 아직 살아 있는지 (쪽을 열 때 한 번) ──
  if (me) {
    api('/auth/me').then(function (r) {
      if (r.status === 401) expire('로그인이 풀렸습니다. 다시 로그인해 주세요.');
      else if (r.status === 403) expire(r.j.error || '이용할 수 없는 계정입니다.');
      else if (r.ok && (r.j.name !== me.name || !!r.j.admin !== !!me.admin)) {
        me.name = r.j.name; me.admin = !!r.j.admin; lsSet(KEY, JSON.stringify(me));
      }
    }, function () { /* 오프라인 — 다음에 */ });
  }

  // ══ 창 ═══════════════════════════════════════════
  var host = null, root = null;
  var CSS = [
    ':host{all:initial;position:fixed;inset:0;z-index:2147483000;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#e8eaf0}',
    '.bg{position:absolute;inset:0;background:#000;overflow:auto;display:flex;align-items:flex-start;justify-content:center;padding:8vh 20px 40px;box-sizing:border-box}',
    '.bg.soft{background:rgba(7,8,12,.72);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}',
    '.box{width:100%;max-width:440px}',
    '.logo{font-size:31px;font-weight:900;color:#fff;letter-spacing:-.3px;text-align:center;margin-bottom:7px;text-shadow:0 0 14px rgba(150,200,255,.85),0 0 34px rgba(100,160,255,.45),0 2px 8px rgba(0,0,0,.9)}',
    '.logo span{font-weight:400;opacity:.6;letter-spacing:0}',
    '.tag{font-size:13.5px;color:rgba(220,235,255,.92);line-height:1.6;text-align:center;margin:0 0 24px;word-break:keep-all;text-shadow:0 1px 6px rgba(0,0,0,.9)}',
    '.card{background:transparent;border:2px solid rgba(255,255,255,.88);border-radius:22px;padding:28px 26px;box-shadow:0 0 24px rgba(150,200,255,.45),0 0 60px rgba(100,160,255,.26),inset 0 0 24px rgba(140,190,255,.1)}',
    '.tabs{display:flex;gap:6px;margin-bottom:16px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:4px}',
    '.tabs button{flex:1;border:0;background:transparent;color:inherit;font:inherit;font-size:14px;padding:9px 0;border-radius:8px;cursor:pointer;opacity:.65}',
    '.tabs button.on{background:rgba(100,160,255,.35);opacity:1;font-weight:700;color:#fff;box-shadow:0 0 12px rgba(110,170,255,.45)}',
    'label{display:block;font-size:13px;color:#fff;font-weight:600;letter-spacing:.03em;margin:12px 0 6px;text-shadow:0 1px 6px rgba(0,0,0,.9)}',
    'input[type=text],input[type=password]{width:100%;box-sizing:border-box;font:inherit;font-size:16px;color:#fff;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.55);border-radius:12px;padding:11px 15px;outline:none;box-shadow:0 0 8px rgba(180,210,255,.2);transition:color .18s,background-color .18s,border-color .18s,box-shadow .18s,opacity .18s}',
    'input::placeholder{color:rgba(200,220,255,.55)}input:focus{border-color:rgba(130,190,255,.9);background:rgba(255,255,255,.15);box-shadow:0 0 0 3px rgba(100,160,255,.15),0 0 12px rgba(130,190,255,.35)}',
    '.go{width:100%;margin-top:16px;padding:13px;font:inherit;font-size:15px;font-weight:700;color:#fff;background:rgba(100,160,255,.35);border:1px solid rgba(140,190,255,.7);border-radius:12px;cursor:pointer;text-shadow:0 0 10px rgba(180,215,255,.55);box-shadow:0 0 18px rgba(110,170,255,.5),0 4px 16px rgba(60,120,255,.3);transition:color .18s,background-color .18s,border-color .18s,box-shadow .18s,opacity .18s}@media (hover:hover){.go:hover{background:rgba(120,175,255,.45)}}',
    '.go:disabled{opacity:.5;cursor:default}',
    '.ghost{width:100%;margin-top:8px;border:1px solid rgba(255,255,255,.4);border-radius:12px;padding:10px;font:inherit;font-size:14px;color:inherit;background:transparent;cursor:pointer}',
    '.msg{font-size:13px;line-height:1.55;margin-top:12px;min-height:1em;white-space:pre-wrap}',
    '.msg.err{color:#ff9a9a}.msg.ok{color:#9be3a8}',
    '.note{font-size:12px;line-height:1.6;color:rgba(210,228,255,.75);margin-top:14px;word-break:keep-all}',
    '.agree{display:flex;gap:8px;align-items:flex-start;font-size:13px;margin-top:14px;line-height:1.5;opacity:.9;cursor:pointer}',
    '.agree input{margin-top:3px;width:16px;height:16px;flex:none}',
    '.who{font-size:15px;font-weight:700;margin-bottom:2px}.sub{font-size:12px;opacity:.6}',
  ].join('');

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function field(parent, label, type, auto, ph) {
    parent.appendChild(el('label', null, label));
    var i = el('input'); i.type = type; i.autocomplete = auto; if (ph) i.placeholder = ph;
    i.setAttribute('autocapitalize', 'off'); i.setAttribute('autocorrect', 'off'); i.spellcheck = false;
    parent.appendChild(i);
    return i;
  }
  function mount(soft) {
    unmount();
    host = document.createElement('div');
    host.id = 'law-auth';
    root = host.attachShadow({ mode: 'open' });
    root.appendChild(el('style', null, CSS));
    var bg = el('div', 'bg' + (soft ? ' soft' : ''));
    var box = el('div', 'box');
    bg.appendChild(box); root.appendChild(bg);
    // 앱의 글자판 단축키(선택형 O·X 등)가 창 안 입력을 가로채지 않게
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { host.addEventListener(t, function (e) { e.stopPropagation(); }); });
    (document.body || document.documentElement).appendChild(host);
    return box;
  }
  function unmount() { if (host && host.parentNode) host.parentNode.removeChild(host); host = root = null; }
  function head(box) {
    var logo = el('div', 'logo', '변호사시험 대비'); logo.appendChild(el('span', null, '.zip'));
    box.appendChild(logo);
    box.appendChild(el('div', 'tag', '암기장 · 선택형 · 사례형 · 기록형'));
  }

  function show(message, tab) {
    if (session()) return;
    var box = mount(false);
    head(box);
    var card = el('div', 'card'); box.appendChild(card);
    var tabs = el('div', 'tabs');
    var tLogin = el('button', null, '로그인'), tJoin = el('button', null, '가입');
    tLogin.type = tJoin.type = 'button';
    tabs.appendChild(tLogin); tabs.appendChild(tJoin); card.appendChild(tabs);
    var form = el('form'); form.noValidate = true; card.appendChild(form);
    var hint = lsGet(HINT) || '';

    function draw(mode, msg, cls) {
      tLogin.className = mode === 'login' ? 'on' : ''; tJoin.className = mode === 'join' ? 'on' : '';
      form.textContent = '';
      var id = field(form, '아이디', 'text', 'username', mode === 'join' ? '한글·영문·숫자 2~20자' : '');
      if (hint) id.value = hint;
      var pw = field(form, '비밀번호', 'password', mode === 'join' ? 'new-password' : 'current-password', mode === 'join' ? '4자 이상' : '');
      var pw2 = null, name = null, agree = null;
      if (mode === 'join') {
        pw2 = field(form, '비밀번호 확인', 'password', 'new-password');
        name = field(form, '실명', 'text', 'name', '관리자만 볼 수 있습니다');
        var lab = el('label', 'agree');
        agree = el('input'); agree.type = 'checkbox';
        lab.appendChild(agree); lab.appendChild(el('span', null, '개인정보 수집·이용에 동의합니다.'));
        form.appendChild(lab);
      }
      var go = el('button', 'go', mode === 'join' ? '가입하기' : '로그인'); go.type = 'submit';
      form.appendChild(go);
      var m = el('div', 'msg' + (cls ? ' ' + cls : ''), msg || ''); form.appendChild(m);
      form.appendChild(el('div', 'note', mode === 'join'
        ? '수집: 아이디·비밀번호(암호화)·실명 · 목적: 본인 확인, 기록 연동 · 보관: 계정 삭제 시까지\n학습 기록은 서버에 저장되며 관리자가 볼 수 있습니다.\n가입 후 관리자 승인을 거쳐 이용할 수 있습니다.'
        : '비밀번호를 잊었으면 관리자에게 알려 주세요.'));
      form.querySelector('.note').style.whiteSpace = 'pre-line';
      var say = function (t, c) { m.className = 'msg' + (c ? ' ' + c : ''); m.textContent = t; };

      form.onsubmit = function (e) {
        e.preventDefault();
        var vid = id.value.trim(), vpw = pw.value;
        if (!vid || !vpw) return say('아이디와 비밀번호를 적어 주세요.', 'err');
        var body = { id: vid, pw: vpw };
        if (mode === 'join') {
          if (!/^[A-Za-z0-9가-힣_-]{2,20}$/.test(vid)) return say('아이디는 한글·영문·숫자·_·- 로 2~20자여야 합니다.', 'err');
          if (vpw.length < 4) return say('비밀번호는 4자 이상이어야 합니다.', 'err');
          if (vpw !== pw2.value) return say('비밀번호 확인이 맞지 않습니다.', 'err');
          if (name.value.trim().length < 2) return say('실명을 적어 주세요.', 'err');
          if (!agree.checked) return say('개인정보 수집·이용에 동의해 주세요.', 'err');
          body.name = name.value.trim(); body.agree = true;
        }
        go.disabled = true; say('확인하는 중입니다…');
        api(mode === 'join' ? '/auth/signup' : '/auth/login', { method: 'POST', body: body }).then(function (r) {
          go.disabled = false;
          if (r.ok && r.j.token) {
            save({ uid: r.j.uid, name: r.j.name, admin: !!r.j.admin, token: r.j.token });
            say('들어가는 중입니다…', 'ok');
            location.reload();
            return;
          }
          if (r.ok && r.j.pending) {
            hint = vid;
            return draw('login', r.j.legacy
              ? '가입 신청을 받았습니다.\n전에 쓰던 아이디라서 관리자가 확인한 뒤 기록을 이어 드립니다. 승인되면 로그인해 주세요.'
              : '가입 신청을 받았습니다.\n관리자가 승인하면 이용할 수 있습니다. 승인된 뒤 로그인해 주세요.', 'ok');
          }
          if (r.j.code === 'legacy') { hint = vid; return draw('join', r.j.error, 'err'); }
          say(r.j.error || '처리하지 못했습니다. 잠시 후 다시 시도해 주세요.', 'err');
        }, function () { go.disabled = false; say('서버에 닿지 못했습니다. 인터넷 연결을 확인해 주세요.', 'err'); });
      };
      setTimeout(function () { try { (id.value ? pw : id).focus(); } catch (e) {} }, 30);
    }
    tLogin.onclick = function () { draw('login'); };
    tJoin.onclick = function () { draw('join'); };
    draw(tab || 'login', message || '', message ? 'err' : '');
  }

  // 「내 계정」 창도 기록 한 칸(화면 규칙 3, 2026-12-19 화면 실측 점검) — 전에는 창을 띄운 채 폰 뒤로를 누르면 허브를 떠났다.
  // 다른 창(/prefs.js·/lawgo.js)과 같은 __lawLayers 를 써서, 닫으며 물리는 칸의 popstate 를 앱이 「뒤로」로 알아듣지 않게 한다.
  var LL = window.__lawLayers || (window.__lawLayers = { st: [], un: 0, wait: [], t: 0 });
  var acctPushed = false;
  function llDone() { LL.un = 0; clearTimeout(LL.t); var w = LL.wait.splice(0); for (var i = 0; i < w.length; i++) { try { w[i](); } catch (e) {} } }
  window.addEventListener('popstate', function (e) {
    if (LL.un > 0) { e.stopImmediatePropagation(); if (--LL.un <= 0) llDone(); return; }
    if (acctPushed && LL.st[LL.st.length - 1] === 'acct') { e.stopImmediatePropagation(); acctPushed = false; LL.st.pop(); unmount(); }
  }, true);
  function acctIn() {
    var go = function () { if (!host || acctPushed) return; try { history.pushState({ __acct: 1 }, ''); acctPushed = true; LL.st.push('acct'); } catch (e) {} };
    if (LL.un > 0) LL.wait.push(go); else go();
  }
  function acctClose() {
    unmount();
    if (!acctPushed) return;
    acctPushed = false;
    var i = LL.st.lastIndexOf('acct'); if (i >= 0) LL.st.splice(i, 1);
    try { LL.un++; history.back(); clearTimeout(LL.t); LL.t = setTimeout(llDone, 1200); } catch (e) { LL.un = Math.max(0, LL.un - 1); }
  }

  // 내 계정 — 비밀번호 바꾸기·로그아웃 (허브가 부른다)
  function account() {
    var s = session();
    if (!s) return show();
    var box = mount(true);
    var card = el('div', 'card'); box.appendChild(card);
    card.appendChild(el('div', 'who', s.uid + ' 님'));
    card.appendChild(el('div', 'sub', (s.name || '') + ' · 비밀번호를 바꾸면 다른 기기는 다시 로그인해야 합니다'));
    var form = el('form'); form.noValidate = true; card.appendChild(form);
    var u = el('input'); u.type = 'text'; u.autocomplete = 'username'; u.value = s.uid; u.hidden = true; form.appendChild(u);
    var old = field(form, '지금 비밀번호', 'password', 'current-password');
    var pw = field(form, '새 비밀번호', 'password', 'new-password', '4자 이상');
    var pw2 = field(form, '새 비밀번호 확인', 'password', 'new-password');
    var go = el('button', 'go', '비밀번호 바꾸기'); go.type = 'submit'; form.appendChild(go);
    var m = el('div', 'msg'); form.appendChild(m);
    var say = function (t, c) { m.className = 'msg' + (c ? ' ' + c : ''); m.textContent = t; };
    form.onsubmit = function (e) {
      e.preventDefault();
      if (pw.value.length < 4) return say('새 비밀번호는 4자 이상이어야 합니다.', 'err');
      if (pw.value !== pw2.value) return say('새 비밀번호 확인이 맞지 않습니다.', 'err');
      go.disabled = true;
      api('/auth/password', { method: 'POST', body: { old: old.value, pw: pw.value } }).then(function (r) {
        go.disabled = false;
        if (r.ok) { old.value = pw.value = pw2.value = ''; return say('비밀번호를 바꿨습니다.', 'ok'); }
        say(r.j.error || '바꾸지 못했습니다.', 'err');
      }, function () { go.disabled = false; say('서버에 닿지 못했습니다.', 'err'); });
    };
    var out = el('button', 'ghost', '로그아웃'); out.type = 'button'; out.onclick = logout; card.appendChild(out);
    var close = el('button', 'ghost', '닫기'); close.type = 'button'; close.onclick = acctClose; card.appendChild(close);
    acctIn();
  }

  window.LawAuth = {
    get uid() { var s = session(); return s ? s.uid : null; },
    get name() { var s = session(); return s ? s.name : null; },
    get admin() { var s = session(); return !!(s && s.admin); },
    show: show, account: account, logout: logout,
  };

  // 표가 없으면 바로 덮는다(body 가 아직 없으면 <html> 에 붙는다)
  if (!me) show();
})();
