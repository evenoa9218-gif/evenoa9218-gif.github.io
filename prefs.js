/* 화면 설정 — 다섯 앱이 함께 쓴다 (/prefs.js, 2026-12-13)
 *
 *  1) 화면(밝게·어둡게·기기 따라)을 앱끼리 맞춘다.
 *     앱마다 열쇠가 달랐다(선택형 quiz_theme · 사례형·기록형 cp_theme · 허브 lawhub_theme · 암기장 lawmj_theme).
 *     한 앱에서 바꾸면 law_theme 에 적고 나머지 열쇠에도 옮겨 적어, 다른 앱을 열 때 같은 화면으로 뜬다.
 *     ⚠ 이 파일은 앱이 자기 열쇠를 읽기 **전에** 불러야 한다(<head> 의 /auth.js 바로 뒤).
 *  2) 글자 크기 law_fs(0.9·1·1.15·1.3·1.5) → <html> 의 --law-fs. 앱은 본문 틀에 zoom:var(--law-fs,1) 을 건다.
 *     암기장은 제 설정(글자 크기·줄 간격)이 따로 있어 이 값을 쓰지 않는다.
 *  3) 자료 미리 받기 — 앱 자료를 한꺼번에 받아 두면 서비스 워커가 간직해 인터넷 없이도 열린다.
 *  LawPrefs.open() 으로 설정 창을 연다. 화면이 바뀌면 window 에 'law-theme' 사건을 낸다(detail = 'light'|'dark').
 */
(function(){
  'use strict';
  var seg = location.pathname.split('/')[1];
  var APP = ({ MCQ:'MCQ', CASE_Practice:'CASE', RECORD_Practice:'RECORD', Core_Notes:'NOTES' })[seg] || 'HUB';
  var KEYS = ['quiz_theme', 'cp_theme', 'lawhub_theme', 'lawmj_theme'];
  var MYKEY = { MCQ:'quiz_theme', CASE:'cp_theme', RECORD:'cp_theme', HUB:'lawhub_theme', NOTES:'lawmj_theme' }[APP];
  var FS = [['0.9','작게'], ['1','보통'], ['1.15','크게'], ['1.3','더 크게'], ['1.5','아주 크게']];   // 1.5: 애플 화면 기준 리뷰(2026-12-20) — 큰 글자로 보는 사람용 한 단계
  var rawSet = Storage.prototype.setItem;
  function get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }
  function put(k, v){ try { rawSet.call(localStorage, k, v); } catch(e){} }
  function sysDark(){ try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch(e){ return false; } }
  function resolve(m){ return m === 'auto' ? (sysDark() ? 'dark' : 'light') : m; }

  var mode = get('law_theme');                      // 'light' | 'dark' | 'auto' | null(아직 맞춘 적 없음)
  if(mode !== 'light' && mode !== 'dark' && mode !== 'auto') mode = null;
  var cur = mode ? resolve(mode) : (get(MYKEY) || (APP === 'NOTES' && sysDark() ? 'dark' : 'light'));
  if(mode) KEYS.forEach(function(k){ put(k, cur); });

  // 앱이 제 단추로 화면을 바꾸면(제 열쇠에 다른 값을 적으면) 그것을 모든 앱의 값으로 삼는다
  Storage.prototype.setItem = function(k, v){
    rawSet.apply(this, arguments);
    try {
      if(this === localStorage && KEYS.indexOf(k) > -1 && (v === 'light' || v === 'dark') && v !== cur){
        cur = v; mode = v; put('law_theme', v);
        KEYS.forEach(function(kk){ if(kk !== k) put(kk, v); });
      }
    } catch(e){}
  };

  function applyTheme(t){
    var h = document.documentElement;
    if(APP === 'MCQ'){ h.classList.toggle('light', t === 'light'); h.classList.toggle('dark', t === 'dark'); }   // 문제 화면은 .light, 실전 모드(exam.html)는 .dark
    else h.setAttribute('data-theme', t);
    try { window.dispatchEvent(new CustomEvent('law-theme', { detail:t })); } catch(e){}
  }
  function setMode(m){
    mode = m; cur = resolve(m); put('law_theme', m);
    KEYS.forEach(function(k){ put(k, cur); });
    applyTheme(cur);
  }
  function fsNow(){ var v = get('law_fs'); return FS.some(function(f){ return f[0] === v; }) ? v : '1'; }
  function applyFs(){ document.documentElement.style.setProperty('--law-fs', fsNow()); }
  applyFs();

  // ── 자료 미리 받기 ───────────────────────────────────
  var CASE_SUBJ = ['민사법', '형사법', '공법', '국제법', '국제거래법'], REC_SUBJ = ['민사법', '형사법', '공법'];
  function j(url){ return fetch(url).then(function(r){ return r.ok ? r.json() : null; }).catch(function(){ return null; }); }
  // 받을 묶음: [{ name, load:() => Promise<[url…]> }]
  function packs(){
    if(APP === 'MCQ') return ['민사', '형사', '공법'].map(function(a){
      return { name:a, load:function(){ return j('/MCQ/data/offline.json').then(function(d){
        return ((d && d.files) || []).filter(function(f){ return f[2] === a || f[2] === '공통'; }).map(function(f){ return '/MCQ/data/' + encodeURIComponent(f[0]); });
      }); } };
    });
    if(APP === 'CASE' || APP === 'RECORD'){
      var base = APP === 'CASE' ? '/CASE_Practice/data/' : '/RECORD_Practice/data/';
      return (APP === 'CASE' ? CASE_SUBJ : REC_SUBJ).map(function(s){
        return { name:s, load:function(){ var e = encodeURIComponent(s); return j(base + e + '/index.json').then(function(d){
          var ex = Array.isArray(d) ? d : ((d && d.exams) || []);
          var urls = [base + e + '/index.json', base + 'issues_' + e + '.json', base + 'br_issues.json'];
          if(APP === 'CASE') urls.push(base + e + '/casebook_toc.json', base + e + '/casebook_cases.json');
          return urls.concat(ex.map(function(x){ return base + e + '/exams/' + encodeURIComponent(x.id) + '.json'; }));
        }); } };
      });
    }
    return [];
  }
  function download(pack, say){
    // 받아 둔 것은 law-offline-<앱> 캐시에 따로 둔다 — 앱 서비스 워커의 캐시는 배포 때마다 비워지기 때문이다.
    // 서비스 워커는 인터넷이 없고 제 캐시에도 없을 때 여기서 꺼내 준다.
    var opened = window.caches ? caches.open('law-offline-' + APP).catch(function(){ return null; }) : Promise.resolve(null), store = null;
    return opened.then(function(c){ store = c; return pack.load(); }).then(function(urls){
      var i = 0, ok = 0, n = urls.length;
      if(!n){ say('받을 목록을 읽지 못했음'); return; }
      function worker(){
        if(i >= n) return Promise.resolve();
        var u = urls[i++];
        return fetch(u, { cache:'no-cache' }).then(function(r){ if(r.ok){ ok++; return store ? store.put(u, r) : r.arrayBuffer(); } }).catch(function(){})
          .then(function(){ say(pack.name + ' 받는 중 ' + Math.min(i, n) + '/' + n); return worker(); });
      }
      return Promise.all([worker(), worker(), worker(), worker()]).then(function(){
        var miss = n - ok;
        say(pack.name + ' ' + ok + '개 받음' + (miss ? ' · ' + miss + '개는 없거나 받지 못함' : '') + (store && ('serviceWorker' in navigator) ? '' : ' · 이 브라우저는 간직 기능이 꺼져 있어 오프라인에서는 안 열릴 수 있음'));
        try { var d = JSON.parse(get('law_offline') || '{}'); d[APP + '|' + pack.name] = new Date().toISOString().slice(0, 10); put('law_offline', JSON.stringify(d)); } catch(e){}
      });
    });
  }

  // ── 설정 창 ──────────────────────────────────────────
  var box = null, pushed = false;
  // 창이 history 에 넣은 한 칸(폰 「뒤로」로 창만 닫히게 하려는 것)이 물러날 때 나는 popstate 를 앱이 듣지 못하게 한다(2026-12-15).
  // 전에는 앱의 뒤로 가기 처리가 그 popstate 를 「뒤로」로 알아듣고 풀던 문제 화면까지 닫았다. 창끼리는 __lawLayers 를 같이 쓴다.
  var LS = window.__lawLayers || (window.__lawLayers = { st: [], un: 0, wait: [], t: 0 });
  function lsDone(){ LS.un = 0; clearTimeout(LS.t); var w = LS.wait.splice(0); for(var i = 0; i < w.length; i++){ try { w[i](); } catch(e){} } }
  window.addEventListener('popstate', function(e){
    if(LS.un > 0){ e.stopImmediatePropagation(); if(--LS.un <= 0) lsDone(); return; }
    if(pushed && LS.st[LS.st.length - 1] === 'prefs'){ e.stopImmediatePropagation(); close(true); }
  }, true);
  function layerIn(state){
    var go = function(){ if(!box || pushed) return; try { history.pushState(state, ''); pushed = true; LS.st.push('prefs'); } catch(e){} };
    if(LS.un > 0) LS.wait.push(go); else go();
  }
  function layerOut(fromPop){
    if(!pushed) return;
    pushed = false;
    var i = LS.st.lastIndexOf('prefs'); if(i >= 0) LS.st.splice(i, 1);
    if(fromPop) return;
    try { LS.un++; history.back(); clearTimeout(LS.t); LS.t = setTimeout(lsDone, 1200); } catch(e){ LS.un = Math.max(0, LS.un - 1); }
  }
  function close(fromPop){
    if(!box) return;
    box.remove(); box = null;
    layerOut(fromPop);
  }
  function row(label, items, now, pick, cols){
    var h = '<div class="lp-l">' + label + '</div><div class="lp-g" style="grid-template-columns:repeat(' + (cols || items.length) + ',1fr)">';
    items.forEach(function(it){ h += '<button type="button" class="lp-b' + (it[0] === now ? ' on' : '') + '" data-k="' + pick + '" data-v="' + it[0] + '">' + it[1] + '</button>'; });
    return h + '</div>';
  }
  function draw(){
    var dark = cur === 'dark', P = packs(), done = {};
    try { done = JSON.parse(get('law_offline') || '{}'); } catch(e){}
    var c = dark ? { bg:'#172238', tx:'#cce6f8', sub:'#7fb0cf', bd:'#284060', on:'#2e6282', btn:'#1d2d48' }
                 : { bg:'#ffffff', tx:'#192233', sub:'#5878a0', bd:'#b4d0e8', on:'#2a5f88', btn:'#f3f8fc' };
    // z-index: 의견 단추(/feedback.js 2147483000)·「법」 단추(/lawgo.js 2147482990)보다 위 — 전에는 2147482000 이라 폰에서 두 단추가 열린 설정 창 오른쪽 아래를 덮었다(2026-12-18).
    //          법령·판례 창(2147483100)·사용 설명서(2147483600)보다는 아래.
    var h = '<style>'
      + '.lp-back{position:fixed;inset:0;z-index:2147483050;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;zoom:1}'
      + '@media(min-width:640px){.lp-back{align-items:center}}'
      + '.lp{width:100%;max-width:440px;background:' + c.bg + ';color:' + c.tx + ';border-radius:18px 18px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));'
      + 'font-family:"Pretendard Variable",Pretendard,system-ui,-apple-system,"Malgun Gothic",sans-serif;box-shadow:0 -6px 30px rgba(0,0,0,.3);max-height:92vh;overflow:auto}'
      + '@media(min-width:640px){.lp{border-radius:18px}}'
      + '.lp-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}'
      + '.lp-h b{font-size:16px}.lp-x{border:1px solid ' + c.bd + ';background:' + c.btn + ';color:' + c.tx + ';border-radius:9px;height:40px;min-width:56px;padding:0 14px;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer}'
      + '.lp-l{font-size:12.5px;font-weight:700;color:' + c.sub + ';margin:14px 0 6px}'
      + '.lp-g{display:grid;gap:6px}'
      + '.lp-b{height:40px;border-radius:10px;border:1px solid ' + c.bd + ';background:' + c.btn + ';color:' + c.tx + ';font-family:inherit;font-weight:600;font-size:13.5px;cursor:pointer;white-space:nowrap;padding:0 2px}'
      + '.lp-b.on{background:' + c.on + ';border-color:' + c.on + ';color:#fff}'
      + '.lp-n{font-size:12px;color:' + c.sub + ';margin-top:7px;line-height:1.55;word-break:keep-all}'
      + '</style><div class="lp" role="dialog" aria-label="화면 설정">'
      + '<div class="lp-h"><b>화면 설정</b><button type="button" class="lp-x" data-k="close">닫기</button></div>';
    if(APP !== 'NOTES') h += row('글자 크기', FS, fsNow(), 'fs');
    else h += '<div class="lp-n">암기장의 글자 크기·줄 간격은 암기장 설정에서 따로 고름.</div>';
    h += row('화면', [['light','밝게'], ['dark','어둡게'], ['auto','기기 따라']], mode || cur, 'theme');
    h += '<div class="lp-n">여기서 고른 화면은 다섯 앱에 똑같이 적용됨.</div>';
    if(P.length){
      h += row('인터넷 없이 쓰기 · 자료 미리 받기', P.map(function(p){ return [p.name, p.name + (done[APP + '|' + p.name] ? ' ✓' : '')]; }), '', 'pack', Math.min(P.length, 3));
      h += '<div class="lp-n" id="lp-say">과목을 누르면 그 자료를 모두 받아 둠(와이파이 권장). 한 번 받아 두면 인터넷이 없어도 문제가 열림. 채점·기록 저장은 인터넷이 있어야 함.</div>';
    } else if(APP === 'NOTES') h += '<div class="lp-n">암기장 자료는 암기장 설정의 「오프라인 준비」로 받음.</div>';
    if(window.LawGo && LawGo.on()){
      h += '<div class="lp-l">법령·판례 원문</div><div class="lp-g"><button type="button" class="lp-b" data-k="lawgo">법령·판례 찾기</button></div>'
        + '<div class="lp-n">법제처 국가법령정보의 현행 조문·판례를 찾아봄. 글에서 점선 밑줄이 그어진 조문·판례 번호를 눌러도 열림.</div>';
    }
    h += '</div>';
    box.innerHTML = h;
  }
  function open(){
    if(box) return;
    box = document.createElement('div'); box.className = 'lp-back';
    document.body.appendChild(box); draw();
    box.addEventListener('click', function(e){
      if(e.target === box) return close();
      var b = e.target.closest('[data-k]'); if(!b) return;
      var k = b.getAttribute('data-k'), v = b.getAttribute('data-v');
      if(k === 'close') return close();
      if(k === 'lawgo'){ close(); return setTimeout(function(){ if(window.LawGo) LawGo.open(); }, 60); }   // 뒤로 가기 한 칸이 물러난 뒤에 연다
      if(k === 'fs'){ put('law_fs', v); applyFs(); draw(); }
      if(k === 'theme'){ setMode(v); draw(); }
      if(k === 'pack'){
        var p = packs().filter(function(x){ return x.name === v; })[0], say = function(t){ var s = document.getElementById('lp-say'); if(s) s.textContent = t; };
        if(!p || box.dataset.busy) return;
        box.dataset.busy = '1'; say(p.name + ' 목록 읽는 중…');
        download(p, say).catch(function(){ say('받지 못했음. 연결을 확인하고 다시 눌러 줘.'); }).then(function(){ if(box){ delete box.dataset.busy; var t = document.getElementById('lp-say').textContent; draw(); say(t); } });
      }
    });
    layerIn({ lawPrefs:1 });
  }
  // 「기기 따라」일 때 기기 설정이 바뀌면 따라간다
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(){ if(mode === 'auto') setMode('auto'); }); } catch(e){}

  window.LawPrefs = { open:open, close:close, theme:function(){ return cur; }, fs:fsNow };

  // 글 읽기 좋게(양쪽 맞춤 빈틈 방지·긴 글 문단 나눔) — 다섯 앱 공통, /readable.js
  try { var rs = document.createElement('script'); rs.src = '/readable.js?v=1'; rs.defer = true; (document.head || document.documentElement).appendChild(rs); } catch(e){}
})();
