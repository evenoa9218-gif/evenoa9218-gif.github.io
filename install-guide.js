/* 사용 설명서 · 홈 화면 추가 안내 (허브 전용, 2026-12-09)
 *
 * 허브를 브라우저로 처음 열면 「홈 화면에 추가하면 앱처럼 쓸 수 있다」는 안내 창을 띄운다.
 * 다섯 앱은 저마다 따로 홈 화면에 올릴 수 있으므로 앱마다 아이콘·이름·링크를 보여 준다.
 *
 *  - 이미 홈 화면 앱으로 열었으면(standalone) 띄우지 않는다.
 *  - 저절로 뜨는 것은 폰·태블릿에서 한 번뿐이다(「다시 보지 않기」 또는 닫기 → localStorage).
 *  - 언제든 InstallGuide.open() 으로 다시 연다(허브 「앱 설치」 단추·앱 선택 화면 아래 글).
 *  - 로그인 창(/auth.js, z-index 2147483000)보다 위에 뜬다.
 */
(function(){
  'use strict';
  var KEY = 'lawhub_install_guide_v1';
  // 앱별 기능 — 사용 설명서. 실제 화면의 이름(단추·칸)을 그대로 쓴다.
  var APPS = [
    { href:'/', icon:'/apple-touch-icon.png', name:'변시대비', desc:'허브 · 네 앱의 입구와 학습 현황', feats:[
      '<b>앱 선택</b> — 암기장·선택형·사례형·기록형으로 들어가는 첫 화면이에요.',
      '<b>아이디 하나로 네 앱</b> — 한 번 로그인하면 네 앱의 기록(답안·첨삭·진도·형광펜)이 같이 저장되고, 다른 기기에서 같은 아이디로 들어오면 그대로 이어져요.',
      '<b>점수판 · 주간 실전 세트</b> — 매주 과목별로 선택형 20문제, 사례형·기록형 한 문제씩을 골라 줘요. 누르면 그 앱의 그 문제로 바로 가요.',
      '<b>학습 현황</b> — 앱별로 푼 문제·읽은 양·걸린 시간을 과목별로 모아 보여 줘요.',
      '<b>의견 보내기</b> — 화면 구석 단추로 오류나 바라는 점을 바로 보낼 수 있어요.'
    ]},
    { href:'/Core_Notes/', icon:'/Core_Notes/apple-touch-icon.png', name:'암기장', desc:'개념 정리와 쟁점 카드 반복 암기', feats:[
      '<b>과목별 교재</b> — 헌법·행정법·형법·형소법·민법·민소법·상법·국제거래법 교재를 단원별로 읽어요. 요약 줄의 <b>원문</b>을 누르면 책 원문이 펼쳐져요.',
      '<b>회독 기록</b> — 읽은 줄이 자동으로 회독에 쌓이고, 단원 <b>✓완료</b>로 한꺼번에 채울 수 있어요. 첫 화면에 과목별 회독 막대와 이어 읽기가 떠요.',
      '<b>내 표시</b> — 줄마다 <b>모름·중요·오래 봄</b>을 표시하고 「내 표시」에서 모아 봐요. 시험 직전에는 표시한 줄만 훑는 직전 정리로 쓸 수 있어요.',
      '<b>암기 확인</b> — 단원마다 O·X와 빈칸 문항으로 바로 확인해요. 제한시간(O·X 20초·빈칸 40초)을 켤 수 있어요.',
      '<b>내 필기</b> — 글자를 고르면 형광(6색)·밑줄·빨강·파랑 막대가 떠요.',
      '<b>오늘 복습</b> — 읽은 지 오래된 줄과 밀린 문제를 오늘 분량으로 알려 줘요.',
      '<b>기출 연결</b> — 줄의 기출 표시를 누르면 선택형·사례형의 그 기출로 가고, 선택형에서 틀린 문제는 그 줄의 「모름」으로 돌아와요.'
    ]},
    { href:'/MCQ/', icon:'/MCQ/apple-touch-icon.png', name:'선택형', desc:'객관식 문제 풀이와 오답 관리', feats:[
      '<b>과목·단원별 풀기</b> — 공법·형사법·민사법·상법의 변시와 법전협 모의 기출을 단원별로 풀어요.',
      '<b>푸는 방식 전환</b> — 같은 기출을 지문별 <b>O·X</b>로도, 원래 <b>5지선다</b>로도 풀 수 있어요. 책(유니온·TRS·박도원 등)을 골라 풀거나 100문제씩 세트로 풀 수 있어요.',
      '<b>헷갈림 표시</b> — 맞혔어도 헷갈린 선지·보기에 따로 표시해 두면 오답처럼 다시 모아 볼 수 있어요.',
      '<b>해설</b> — 정답은 공식 정답 기준이고, 판례가 바뀐 곳은 〔판례 변경〕으로 표시돼요.',
      '<b>오답 아카이브</b> — 오답·헷갈림을 날짜·단원·회독별로 모아 다시 풀고, <b>오답 노트 PDF</b>로 뽑을 수 있어요.',
      '<b>암기장 연결</b> — 틀린 문제의 그 줄이 암기장 「모름」으로 들어가요.'
    ]},
    { href:'/CASE_Practice/', icon:'/CASE_Practice/apple-touch-icon.png', name:'사례형', desc:'변시·모의 기출 사례형 답안 작성', feats:[
      '<b>기출 풀기</b> — 공법·형사법·민사법·선택법의 변시와 모의 사례형 문제를 과목별로 골라요.',
      '<b>답안 쓰기</b> — 왼쪽 문제, 오른쪽 답안의 2단 화면이에요. 쓰는 대로 이 기기와 아이디에 저장돼요.',
      '<b>채점</b> — 다 쓰고 <b>채점</b>을 누르면 사례집 모범답안·채점기준표를 근거로 AI가 점수와 빠진 쟁점을 알려 줘요.',
      '<b>쟁점별 풀기</b> — 사례집 목차를 따라 풀거나, 쟁점을 검색해 그 쟁점이 나온 문제만 모아 풀어요.',
      '<b>사례집 보기</b> — 사례집 모범답안을 문제와 나란히 읽어요.',
      '<b>다시 풀기</b> — 푼 답안은 목록에 남아 언제든 다시 열고 다시 풀 수 있어요. 빠뜨린 쟁점은 암기장 「모름」으로 돌아가요.'
    ]},
    { href:'/RECORD_Practice/', icon:'/RECORD_Practice/apple-touch-icon.png', name:'기록형', desc:'기록을 읽고 소장·변론요지서 작성', feats:[
      '<b>실전처럼 풀기</b> — 기록형 변시·모의 기출을 회차별로 골라요.',
      '<b>2단 화면</b> — 왼쪽에 기록, 오른쪽에 서면을 쓰고 각각 따로 넘겨요. 서면이 둘인 회차(검토보고서·변론요지서 등)는 탭으로 나뉘어요.',
      '<b>자동 임시저장</b> — 쓰기를 멈추면 바로 저장돼서 나갔다 와도 이어 써요.',
      '<b>채점</b> — 해설서·채점기준표를 근거로 AI가 배점 항목별로 채점해요.',
      '<b>쟁점 필터</b> — 쟁점을 골라 그 쟁점이 나온 회차만 모아 봐요.'
    ]}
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
      '아래에서 올리고 싶은 앱을 눌러 열어요.',
      '크롬 오른쪽 위 <b>⋮</b> 메뉴 → <b>홈 화면에 추가</b>(또는 <b>앱 설치</b>)를 눌러요.',
      '홈 화면에 생긴 아이콘으로 열면 주소창 없이 앱처럼 열려요.'
    ];
    if(isIOS) return [
      '아래에서 올리고 싶은 앱을 눌러 <b>Safari</b>로 열어요.',
      '아래쪽(아이패드는 위쪽)의 공유 단추 ' + SHARE + ' 를 눌러요.',
      '목록을 내려 <b>홈 화면에 추가</b> ' + PLUS + ' → 오른쪽 위 <b>추가</b>를 눌러요.',
      '홈 화면에 생긴 아이콘으로 열면 주소창 없이 앱처럼 열려요.'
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
    '.ig h2{margin:0 0 4px;font-size:18px;letter-spacing:-.2px}' +
    '.ig .lead{margin:0 0 14px;color:#4a5f78;font-size:14px}' +
    '.ig ol{margin:0 0 16px;padding:12px 14px 12px 32px;background:#eef3fa;border-radius:12px;font-size:14px;color:#26364d}' +
    '.ig ol li{margin:3px 0}' +
    '.ig .apps{display:grid;gap:8px;margin:0 0 14px}' +
    '.ig a.app{display:flex;align-items:center;gap:12px;padding:8px 10px;border:1px solid #d6e2f0;border-radius:14px;text-decoration:none;color:inherit}' +
    '.ig a.app:active{background:#f1f5fb}' +
    '.ig a.app img{width:48px;height:48px;border-radius:11px;flex:none;box-shadow:0 1px 3px rgba(40,60,100,.18)}' +
    '.ig a.app .n{font-weight:700;font-size:15px}' +
    '.ig a.app .d{font-size:12.5px;color:#5a6f88}' +
    '.ig a.app .go{margin-left:auto;font-size:12.5px;color:#2464a0;white-space:nowrap}' +
    '.ig a.app.here .go{color:#16a34a}' +
    '.ig .card{border:1px solid #d6e2f0;border-radius:14px;overflow:hidden}' +
    '.ig .card a.app{border:0;border-radius:0}' +
    '.ig details{border-top:1px solid #e6edf6;background:#f8fafd}' +
    '.ig summary{cursor:pointer;padding:8px 12px;font-size:13px;color:#2464a0;list-style:none}' +
    '.ig summary::-webkit-details-marker{display:none}' +
    '.ig summary:before{content:"▸ "}.ig details[open] summary:before{content:"▾ "}' +
    '.ig details ul{margin:0;padding:0 14px 12px 30px;font-size:13.5px;color:#26364d}' +
    '.ig details li{margin:5px 0}' +
    '.ig h3{margin:4px 0 8px;font-size:15px}' +
    '.ig .row{display:flex;gap:8px}' +
    '.ig .row button{flex:1;border:0;border-radius:12px;padding:12px;font:inherit;font-weight:600;cursor:pointer}' +
    '.ig .row .no{background:#eef3fa;color:#3a5870}' +
    '.ig .row .ok{background:#2464a0;color:#fff}' +
    '@keyframes igFade{from{opacity:0}}@keyframes igUp{from{transform:translateY(24px);opacity:.6}}';

  var node = null;
  function close(never){
    try{ localStorage.setItem(KEY, never ? 'never' : 'seen'); }catch(e){}
    if(node){ node.remove(); node = null; }
    document.removeEventListener('keydown', onKey);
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
      '<p class="lead">' + (standalone ? '지금은 홈 화면 앱으로 열려 있어요. 다른 앱도 따로 홈 화면에 올릴 수 있어요.'
        : '홈 화면에 추가하면 주소창 없이 앱처럼 바로 열려요. 다섯 앱을 하나씩 따로 올릴 수 있어요.') + '</p>' +
      '<h3>홈 화면에 추가해서 앱으로 쓰기</h3>' +
      '<ol>' + steps().map(function(s){ return '<li>' + s + '</li>'; }).join('') + '</ol>' +
      '<h3>앱별 기능</h3><div class="apps">';
    APPS.forEach(function(a){
      var isHere = a.href === here;
      html += '<div class="card"><a class="app' + (isHere ? ' here' : '') + '" href="' + a.href + '">' +
        '<img src="' + a.icon + '" alt="" width="48" height="48">' +
        '<div><div class="n">' + a.name + '</div><div class="d">' + a.desc + '</div></div>' +
        '<span class="go">' + (isHere ? '지금 이 화면' : '열기 ›') + '</span></a>' +
        '<details><summary>기능 보기</summary><ul>' + a.feats.map(function(f){ return '<li>' + f + '</li>'; }).join('') + '</ul></details></div>';
    });
    html += '</div><div class="row"><button type="button" class="no">다시 보지 않기</button><button type="button" class="ok">확인</button></div>';
    box.innerHTML = html;   // 넣는 글은 모두 이 파일 안의 고정 문구다
    node.appendChild(box);
    node.addEventListener('click', function(e){ if(e.target === node) close(false); });
    box.querySelector('.no').addEventListener('click', function(){ close(true); });
    box.querySelector('.ok').addEventListener('click', function(){ close(false); });
    // 지금 화면(허브) 링크는 새로 불러오지 않고 창만 닫는다
    var cur = box.querySelector('a.app.here');
    if(cur) cur.addEventListener('click', function(e){ e.preventDefault(); close(false); });
    document.body.appendChild(node);
    document.addEventListener('keydown', onKey);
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
