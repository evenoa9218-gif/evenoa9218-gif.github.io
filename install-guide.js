/* 사용 설명서 · 홈 화면 추가 안내 (허브 전용, 2026-12-09)
 *
 * 허브를 브라우저로 처음 열면 「홈 화면에 추가하면 앱처럼 쓸 수 있다」는 안내 창을 띄운다.
 * 다섯 앱은 저마다 따로 홈 화면에 올릴 수 있으므로 앱마다 아이콘·이름·링크를 보여 준다.
 *
 *  - 이미 홈 화면 앱으로 열었으면(standalone) 띄우지 않는다.
 *  - 저절로 뜨는 것은 폰·태블릿에서 한 번뿐이다(닫으면 localStorage 에 남김). 다시 보기는 첫 화면 단추로.
 *  - 언제든 InstallGuide.open() 으로 다시 연다(허브 「앱 설치」 단추·앱 선택 화면 아래 글).
 *  - 로그인 창(/auth.js, z-index 2147483000)보다 위에 뜬다.
 */
(function(){
  'use strict';
  var KEY = 'lawhub_install_guide_v1';
  // 앱별 기능 — 사용 설명서. 한 줄씩 짧게(12-09 사용자: 길면 안 읽힘).
  var APPS = [
    { href:'/', icon:'/apple-touch-icon.png', name:'변시대비', desc:'허브', feats:[
      '네 앱으로 들어가는 입구', '통합 검색(낱말·조문·판례 번호로 네 앱 한꺼번에)', '법령·판례 원문(글의 조문·판례 번호를 누르거나, 오른쪽 아래 「법」 단추로 법 이름·조 번호·사건번호를 적어 법제처 현행 조문·판례 찾기)', 'D-day·하루 목표 · 선택형 회독·정답률·약점 단원', '주간 실전 세트 · 점수판', '아이디 하나로 모든 기기에서 이어 하기', '화면 설정(「가」 단추): 글자 크기 · 밝게·어둡게 · 자료 미리 받아 인터넷 없이 쓰기' ]},
    { href:'/Core_Notes/', icon:'/Core_Notes/apple-touch-icon.png', name:'암기장', desc:'개념 암기', feats:[
      '과목별 교재 읽기 · 회독 기록', '모름·중요 표시와 O·X·빈칸 확인', '형광펜 필기 · 오늘 복습 · 모름 줄 간격 복습' ]},
    { href:'/MCQ/', icon:'/MCQ/apple-touch-icon.png', name:'선택형', desc:'객관식 기출', feats:[
      '변시·모의 기출을 O·X 또는 5지선다로', '오늘의 복습(틀린 문제를 1·3·7·21일 뒤에 다시)', '실전 모드(회차 하나를 시험 시간·OMR 답안지로)', '출제 뒤 개정된 조문·판례 변경 알림', '헷갈림 표시 · 오답 모아 풀기 · 오답 노트 PDF' ]},
    { href:'/CASE_Practice/', icon:'/CASE_Practice/apple-touch-icon.png', name:'사례형', desc:'답안 작성', feats:[
      '기출 사례 풀고 답안 쓰기', '시간 재고 쓰기 · 답안 분량 막대', 'AI 채점 · 빠진 쟁점 확인', '쟁점별 풀기 · 사례집 보기' ]},
    { href:'/RECORD_Practice/', icon:'/RECORD_Practice/apple-touch-icon.png', name:'기록형', desc:'서면 작성', feats:[
      '기록 보며 소장·변론요지서 쓰기', '시험 시간 재기 · 답안 분량 막대 · 자동 임시저장', 'AI 채점 · 쟁점별 회차 모아 보기' ]}
  ];

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var isMobile = isIOS || isAndroid;
  var standalone = window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  // iOS 안의 카카오톡·인스타 등 앱 내 브라우저는 홈 화면 추가가 안 된다 → 사파리로 열라고 안내
  var inApp = /KAKAOTALK|Instagram|FBAN|FBAV|Line\/|NAVER|DaumApps|everytimeApp/i.test(ua);

  // 사파리 공유 단추 모양(네모에 위 화살표)
  var SHARE = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" style="vertical-align:-3px">' +
    '<path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 17.5 10H16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" style="vertical-align:-3px">' +
    '<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/>' +
    '<path d="M12 8.5v7M8.5 12h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function steps(){
    if(inApp) return [
      '지금 화면은 메신저 안 브라우저라 홈 화면에 추가할 수 없어요.',
      '오른쪽 위(또는 아래) 메뉴에서 <b>' + (isIOS ? 'Safari로 열기' : '다른 브라우저로 열기') + '</b>를 눌러 주세요.'
    ];
    if(isAndroid) return [
      '올리고 싶은 앱을 <b>크롬</b>으로 열어요.',
      '오른쪽 위 <b>⋮</b> 메뉴를 눌러요.',
      '<b>홈 화면에 추가</b>(또는 <b>앱 설치</b>)를 눌러요.'
    ];
    if(isIOS) return [
      '올리고 싶은 앱을 <b>Safari</b>로 열어요.',
      '공유 단추 ' + SHARE + ' 를 눌러요.',
      '<b>홈 화면에 추가</b> ' + PLUS + ' → <b>추가</b>를 눌러요.'
    ];
    return [
      '폰에서는 Safari(아이폰) 또는 크롬(안드로이드)으로 이 주소를 열고 <b>홈 화면에 추가</b>하면 앱처럼 쓸 수 있어요.',
      'PC 크롬·엣지에서는 주소창 오른쪽의 <b>설치</b> 단추로 앱처럼 띄울 수 있어요.'
    ];
  }

  var CSS =
    '.ig-back{position:fixed;inset:0;z-index:2147483600;background:rgba(12,18,32,.55);display:flex;align-items:flex-end;justify-content:center;' +
      '-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);animation:igFade .18s ease-out}' +
    '@media(min-width:640px){.ig-back{align-items:center}}' +
    '.ig{box-sizing:border-box;width:100%;max-width:440px;max-height:92vh;overflow:auto;background:#fff;color:#192233;' +
      'border-radius:20px 20px 0 0;padding:20px 18px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -8px 30px rgba(0,0,0,.25);' +
      'font:15px/1.55 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;animation:igUp .22s ease-out}' +
    '@media(min-width:640px){.ig{border-radius:20px}}' +
    '.ig *{box-sizing:border-box}' +
    '.ig .lead,.ig ol li,.ig a.app li{text-align:justify;word-break:normal;line-break:strict;overflow-wrap:anywhere}' +
    '.ig h2{margin:0 0 4px;font-size:18px;letter-spacing:-.2px}' +
    '.ig .one{margin:8px 0 10px;padding:11px 13px;border-radius:12px;background:#e6efe9;border:1px solid #b9d6c3;color:#1f3d2b;font-size:14px;text-align:justify;word-break:normal;line-break:strict;overflow-wrap:anywhere}' +
    '.ig .one b{color:#16683a}' +
    '.ig .lead{margin:0 0 14px;color:#4a5f78;font-size:14px}' +
    '.ig ol{margin:0 0 16px;padding:12px 14px 12px 32px;background:#eef3fa;border-radius:12px;font-size:14px;color:#26364d}' +
    '.ig ol li{margin:3px 0}' +
    '.ig .apps{display:grid;gap:8px;margin:0 0 14px}' +
    '.ig a.app{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid #d6e2f0;border-radius:14px;text-decoration:none;color:inherit}' +
    '.ig a.app:active{background:#f1f5fb}' +
    '.ig a.app img{width:48px;height:48px;border-radius:11px;flex:none;align-self:flex-start;box-shadow:0 1px 3px rgba(40,60,100,.18)}' +
    '.ig a.app .tx{min-width:0}' +
    '.ig a.app ul{margin:3px 0 0;padding:0;list-style:none;font-size:12.5px;color:#4a5f78;line-height:1.5}' +
    '.ig a.app li:before{content:"· ";color:#9aa9c2}' +
    '.ig a.app .n{font-weight:700;font-size:15px}' +
    '.ig a.app .d{font-size:12px;font-weight:400;color:#7a8ba3;margin-left:2px}' +
    '.ig a.app .go{margin-left:auto;align-self:center;font-size:12.5px;color:#2464a0;white-space:nowrap}' +
    '.ig a.app.here .go{color:#16a34a}' +
    '.ig h3{margin:4px 0 8px;font-size:15px}' +
    '.ig .row{display:flex;gap:8px}' +
    '.ig .row button{flex:1;border:0;border-radius:12px;padding:12px;font:inherit;font-weight:600;cursor:pointer}' +
    '.ig .row .no{background:#eef3fa;color:#3a5870}' +
    '.ig .row .ok{background:#2464a0;color:#fff}' +
    '@media (prefers-reduced-motion:reduce){.ig{animation:igFade .18s ease-out!important}}@keyframes igFade{from{opacity:0}}@keyframes igUp{from{transform:translateY(24px);opacity:.6}}';

  var node = null;
  // 폰 뒤로로 닫기(2026-12-10): 열 때 history 에 한 칸을 넣고, 뒤로가 눌리면 창만 닫는다. 단추로 닫으면 그 칸을 되감는다.
  var pushed = false;
  window.addEventListener('popstate', function(){
    if(!pushed || (history.state && history.state.__ig)) return;
    pushed = false; close(false, true);
  });
  function close(never, fromPop){
    try{ localStorage.setItem(KEY, never ? 'never' : 'seen'); }catch(e){}
    if(node){ node.remove(); node = null; }
    document.removeEventListener('keydown', onKey);
    if(pushed && !fromPop){ pushed = false; history.back(); }
  }
  function onKey(e){ if(e.key === 'Escape') close(false); }

  function open(){
    if(node) return;
    if(!document.getElementById('ig-style')){
      var st = document.createElement('style'); st.id = 'ig-style'; st.textContent = CSS; document.head.appendChild(st);
    }
    node = document.createElement('div');
    node.className = 'ig-back';
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-modal', 'true');
    node.setAttribute('aria-label', '사용 설명서');
    var box = document.createElement('div'); box.className = 'ig';
    var here = location.pathname.replace(/index\.html$/, '');
    var html = '<h2>사용 설명서</h2>' +
      '<div class="one"><b>허브 하나만 설치하면 돼요.</b> 허브(변시대비)를 홈 화면에 추가하면 그 안에서 암기장·선택형·사례형·기록형을 모두 열 수 있어서, 앱 하나로 다 쓰는 통합 앱이 돼요. 자주 쓰는 앱만 따로 올려도 돼요.</div>' +
      '<p class="lead">' + (standalone ? '지금은 홈 화면 앱으로 열려 있어요. 다른 앱도 따로 홈 화면에 올릴 수 있어요.'
        : '홈 화면에 추가하면 주소창 없이 앱처럼 열려요.') + '</p>' +
      '<h3>홈 화면에 추가해서 앱으로 쓰기</h3>' +
      '<ol>' + steps().map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      '<h3>앱 소개</h3><div class="apps">';
    APPS.forEach(function(a){
      var isHere = a.href === here;
      html += '<a class="app' + (isHere ? ' here' : '') + '" href="' + a.href + '">' +
        '<img src="' + a.icon + '" alt="" width="48" height="48">' +
        '<div class="tx"><div class="n">' + a.name + ' <span class="d">' + a.desc + '</span></div>' +
        '<ul>' + a.feats.map(function(f){ return '<li>' + f + '</li>'; }).join('') + '</ul></div>' +
        '<span class="go">' + (isHere ? '지금' : '열기 ›') + '</span></a>';
    });
    html += '</div><div class="row"><button type="button" class="ok">닫기</button></div>';
    box.innerHTML = html;   // 넣는 글은 모두 이 파일 안의 고정 문구다
    node.appendChild(box);
    node.addEventListener('click', function(e){ if(e.target === node) close(false); });
    box.querySelector('.ok').addEventListener('click', function(){ close(false); });
    // 지금 화면(허브) 링크는 새로 불러오지 않고 창만 닫는다
    var cur = box.querySelector('a.app.here');
    if(cur) cur.addEventListener('click', function(e){ e.preventDefault(); close(false); });
    document.body.appendChild(node);
    document.addEventListener('keydown', onKey);
    try{ history.pushState({ __ig: 1 }, ''); pushed = true; }catch(e){}
  }

  function auto(){
    if(standalone || !isMobile) return;
    var seen = null; try{ seen = localStorage.getItem(KEY); }catch(e){}
    if(seen) return;
    setTimeout(open, 600);   // 첫 화면(로그인·앱 선택)이 그려진 뒤에 띄운다
  }

  window.InstallGuide = { open: open, standalone: standalone };
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
