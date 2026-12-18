/* 법령·판례 원문 보기 — 다섯 앱이 함께 쓴다 (/lawgo.js, 2026-12-14)
 *
 *  법제처 국가법령정보(https://www.law.go.kr/lawmcp)를 워커(CASE_Practice/worker/src/law.js 의 GET /law)를 거쳐 조회한다.
 *
 *  1) 화면의 글에서 「민법 제750조」「2018다248909」 같은 인용을 찾아 점선 밑줄을 긋고, 누르면 원문 창을 띄운다.
 *     · 글(DOM)은 건드리지 않는다 — 밑줄은 CSS Custom Highlight 로 긋고, 누른 자리는 좌표로 찾는다. 앱이 React 로 다시 그려도 안전하다.
 *     · 단추·링크·입력 칸·누르면 다른 일이 일어나는 곳(cursor:pointer)의 글은 건드리지 않는다.
 *     · 법 이름 없이 「제548조」만 적힌 것은 같은 묶음에서 바로 앞에 나온 법의 조문으로 보고, 창에 그렇게 밝힌다(법 이름을 고쳐 다시 찾을 수 있다).
 *       앞에 나온 법이 없으면 밑줄을 긋지 않는다. 「구 민법」처럼 옛 법을 든 것도 긋지 않는다(현행 조문을 보여 주면 틀리므로).
 *  2) LawGo.open() — 찾기 창(조문·판례 번호·낱말·상황·용어). 화면 오른쪽 아래에 늘 떠 있는 「법」 단추(의견 단추 바로 위), 화면 설정 창(/prefs.js), 통합 검색에서 연다.
 *     글에 적혀 있지 않은 조문·판례도 여기서 바로 찾는다. 최근에 본 조문·판례는 찾기 창 첫 화면에 남는다(기기에만, lawgo_recent).
 *  3) LawGo.article({ law, no, branch, since }) · LawGo.prec({ caseNo }) — 앱이 직접 부른다.
 *     since('YYYY-MM-DD')를 주면 그날 조문과 지금 조문을 견준다(선택형 〔개정 확인〕).
 *  4) LawGo.call(tool, args) → Promise<{ ok, data | error }> — 워커가 받는 법제처 조회 도구를 그대로 부른다.
 *
 *  보여 주는 글은 법제처가 준 원문 그대로다. 요약·풀이를 덧붙이지 않는다. 판례가 뒤에 변경됐는지는 법제처 자료가 알려 주지 않는다는 점을 창에 적는다.
 *  헌법재판소 결정은 이 조회에 들어 있지 않아 국가법령정보센터 링크만 건넨다.
 */
(function(){
  'use strict';
  if(window.LawGo) return;
  var LOCAL = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  var API = LOCAL ? '/__api' : 'https://case-grader.bar-exam.workers.dev';
  var SITE = 'https://www.law.go.kr/';

  // ── 조회 ─────────────────────────────────────────────
  var mem = {};
  function call(tool, args){
    var a = {}; Object.keys(args || {}).sort().forEach(function(k){ var v = args[k]; if(v !== '' && v != null) a[k] = v; });
    var key = tool + '|' + JSON.stringify(a);
    if(mem[key]) return mem[key];
    var p = fetch(API + '/law?t=' + encodeURIComponent(tool) + '&a=' + encodeURIComponent(JSON.stringify(a)))
      .then(function(r){ return r.json().catch(function(){ return null; }).then(function(j){
        if(j && typeof j.ok === 'boolean') return j;
        var e = new Error((j && j.error) || ('조회 실패(' + r.status + ')')); e.status = r.status; throw e;
      }); });
    mem[key] = p;
    p.catch(function(){ delete mem[key]; });
    return p;
  }

  // ── 인용 읽기 ────────────────────────────────────────
  // 달리 읽힐 수 없는 줄임말만. 법제처 공식 약칭(상가임대차법 등)은 서버가 알아듣는다.
  var ALIAS = {
    '헌법':'대한민국헌법', '형소법':'형사소송법', '민소법':'민사소송법', '민집법':'민사집행법', '행소법':'행정소송법', '행심법':'행정심판법',
    '헌재법':'헌법재판소법', '국배법':'국가배상법', '주임법':'주택임대차보호법', '상임법':'상가건물 임대차보호법', '부등법':'부동산등기법',
    '가담법':'가등기담보 등에 관한 법률', '가등기담보법':'가등기담보 등에 관한 법률', '집합건물법':'집합건물의 소유 및 관리에 관한 법률',
    '부동산실명법':'부동산 실권리자명의 등기에 관한 법률', '특가법':'특정범죄 가중처벌 등에 관한 법률', '특경법':'특정경제범죄 가중처벌 등에 관한 법률',
    '성폭법':'성폭력범죄의 처벌 등에 관한 특례법', '성폭력처벌법':'성폭력범죄의 처벌 등에 관한 특례법', '폭처법':'폭력행위 등 처벌에 관한 법률',
    '교특법':'교통사고처리 특례법', '도교법':'도로교통법', '통비법':'통신비밀보호법', '소촉법':'소송촉진 등에 관한 특례법',
    '국참법':'국민의 형사재판 참여에 관한 법률', '즉심법':'즉결심판에 관한 절차법', '자본시장법':'자본시장과 금융투자업에 관한 법률',
    '채무자회생법':'채무자 회생 및 파산에 관한 법률', '토지보상법':'공익사업을 위한 토지 등의 취득 및 보상에 관한 법률',
    '국토계획법':'국토의 계획 및 이용에 관한 법률', '정보공개법':'공공기관의 정보공개에 관한 법률', '행기법':'행정기본법', '행절법':'행정절차법',
    '질서위반법':'질서위반행위규제법', '지자법':'지방자치법', '국공법':'국가공무원법', '지공법':'지방공무원법', '경직법':'경찰관 직무집행법',
    '공선법':'공직선거법', '집시법':'집회 및 시위에 관한 법률', '약관법':'약관의 규제에 관한 법률', '약관규제법':'약관의 규제에 관한 법률',
    '공정거래법':'독점규제 및 공정거래에 관한 법률', '자배법':'자동차손해배상 보장법', '실화책임법':'실화책임에 관한 법률',
    '동산채권담보법':'동산ㆍ채권 등의 담보에 관한 법률', '아청법':'아동ㆍ청소년의 성보호에 관한 법률', '정통망법':'정보통신망 이용촉진 및 정보보호 등에 관한 법률',
    '법조법':'법원조직법', '국제사법':'국제사법'
  };
  // 법 이름이 아닌데 「…법」으로 끝나는 말
  var NOTLAW = { '방법':1, '위법':1, '적법':1, '불법':1, '입법':1, '사법':1, '합법':1, '탈법':1, '준법':1, '수법':1, '용법':1, '문법':1, '편법':1, '기법':1, '해석법':1, '신법':1, '구법':1, '현행법':1, '개정법':1, '실체법':1, '절차법':1, '특별법':1, '일반법':1, '성문법':1, '관습법':1, '강행법':1, '국내법':1, '외국법':1, '준거법':1, '본국법':1, '상위법':1, '하위법':1, '모법':1, '공법':1 };
  var SAME = /(?:같은\s?법|동법|同法|이\s법|위\s법)$/;
  // 여러 낱말로 된 이름은 아는 것부터 맞춘다(끝에서부터 통째로)
  var FULL = Object.keys(ALIAS).map(function(k){ return ALIAS[k]; }).concat([
    '부정수표 단속법', '언론중재 및 피해구제 등에 관한 법률', '개인정보 보호법', '국민기초생활 보장법', '남녀고용평등과 일ㆍ가정 양립 지원에 관한 법률',
    '할부거래에 관한 법률', '방문판매 등에 관한 법률', '전자상거래 등에서의 소비자보호에 관한 법률', '하도급거래 공정화에 관한 법률', '신탁법',
    '공유재산 및 물품 관리법', '국유재산법', '행정규제기본법', '민원 처리에 관한 법률', '공공기관의 운영에 관한 법률', '국가를 당사자로 하는 계약에 관한 법률',
    '국가를 당사자로 하는 소송에 관한 법률', '보조금 관리에 관한 법률', '도시 및 주거환경정비법', '개발제한구역의 지정 및 관리에 관한 특별조치법',
    '형의 집행 및 수용자의 처우에 관한 법률', '보호관찰 등에 관한 법률', '전자장치 부착 등에 관한 법률', '가정폭력범죄의 처벌 등에 관한 특례법',
    '아동학대범죄의 처벌 등에 관한 특례법', '스토킹범죄의 처벌 등에 관한 법률', '마약류 관리에 관한 법률', '특정강력범죄의 처벌에 관한 특례법',
    '형사보상 및 명예회복에 관한 법률', '범죄피해자 보호법', '국제물품매매계약에 관한 국제연합 협약', '재외동포의 출입국과 법적 지위에 관한 법률',
    '주식회사 등의 외부감사에 관한 법률', '근로자퇴직급여 보장법', '공직자윤리법', '부정청탁 및 금품등 수수의 금지에 관한 법률'
  ]).filter(function(x, i, a){ return / /.test(x) && a.indexOf(x) === i; }).sort(function(a, b){ return b.length - a.length; });
  var FULLN = FULL.map(function(x){ return x.replace(/[ㆍ·]/g, '·'); });
  var TAILW = /^(?:법률|특례법|특별법|특별조치법|절차법|기본법|보장법|보호법|처벌법|규제법|관리법|단속법|시행령|시행규칙|규칙)$/;
  var STOPW = { '위':1, '구':1, '이':1, '그':1, '각':1, '본':1, '현행':1, '개정':1, '개정된':1, '사건':1, '해당':1, '당해':1, '대상':1, '심판대상':1, '또는':1, '또한':1, '따라서':1, '즉':1, '다만':1, '한편':1, '결국':1, '그리고':1, '그러나':1 };
  var OLDP = /(?:^|[\s(（\[,])(?:구|舊|개정\s?전|종전|당시)(?:의)?$/;
  function nameBefore(pre){
    // pre: 조 번호 바로 앞까지의 글. → { law } | { same:true } | { old:true } | null
    var s = pre.replace(/[「」『』]/g, ' ').replace(/\s+/g, ' ').replace(/ $/, '');
    if(!s) return null;
    if(SAME.test(s)) return { same:true };
    var sn = s.replace(/[ㆍ·]/g, '·'), k;
    for(k = 0; k < FULLN.length; k++){
      if(sn.slice(-FULLN[k].length) === FULLN[k]) return OLDP.test(s.slice(0, s.length - FULLN[k].length).replace(/ $/, '')) ? { old:true } : { law:FULL[k] };
    }
    var words = s.split(' '), i = words.length - 1, m = /([가-힣ㆍ·]+)$/.exec(words[i]);
    if(!m) return null;
    var w = m[1], glued = m.index > 0;
    if(!/(?:법|법률|시행령|시행규칙|규칙)$/.test(w) || NOTLAW[w]) return null;
    var chain = [w], lead = glued ? words[i].slice(0, m.index) : '';
    i--;
    if(!glued && (TAILW.test(w) || (i >= 0 && /(?:관한|대한|위한|및|등의|등에)$/.test(words[i])))){
      for(var n = 0; i >= 0 && n < 10; n++){
        var mm = /([가-힣ㆍ·]+)$/.exec(words[i]);
        if(!mm) break;
        var x = mm[1];
        if(STOPW[x]) break;
        if(/[은는이가도서며고면다]$/.test(x) && !/(?:관한|대한|위한)$/.test(x)) break;
        if(/[을를]$/.test(x) && chain[0] !== '위한') break;
        chain.unshift(x); i--;
        if(mm.index > 0){ lead = words[i + 1].slice(0, mm.index); break; }      // 앞에 괄호·쉼표가 붙어 있으면 거기가 이름의 처음
      }
      if(chain.length < 2 && TAILW.test(w)) return null;                          // 「법률 제N조」뿐 — 어느 법인지 모른다
    }
    var before = (words.slice(0, i + 1).join(' ') + ' ' + lead).replace(/ $/, '');
    if(OLDP.test(before)) return { old:true };
    var name = chain.join(' ');
    return { law: ALIAS[name] || name };
  }
  var ART = /(?:(제\s?)?(\d{1,4})\s?조|(§)\s?(\d{1,4})(?!\d))(?:의\s?(\d{1,3}))?(?:\s?제\s?(\d{1,2})\s?항)?/g;   // 「제750조」「750조」「§750」
  var CODES = '다카|가합|가단|가소|고합|고단|고정|구합|구단|카합|카단|카기|초기|재다|재나|재두|재도|감도|전도|보도|헌가|헌나|헌다|헌라|헌마|헌바|헌사|헌아|다|나|도|노|두|누|마|그|스|므|느|르|드|모|오|초|추|후|허|무|수|라|로|머|브|으|즈|자|차|아|어|인|우';
  // 번호 바로 뒤에 붙은 「등」「판결」「참조」「결정」·조사(은·는·의·에서…)까지 막으면 「2016다1234등」「76다1391참조」가 빠진다(자료에 약 490곳) — 그런 글자만 허용한다(2026-12-18)
  var PREC = new RegExp('(?:^|[^0-9A-Za-z])((\\d{4}|\\d{2})(' + CODES + ')(\\d{1,7}))(?![0-9])(?!(?![등판결참의이은는에외로과와을를및도가])[가-힣])', 'g');
  /** 글 하나에서 인용을 찾는다. st = { law, tail } — 같은 묶음 안에서 앞글의 꼬리와 마지막에 나온 법을 이어받는다. */
  function scan(text, st){
    st = st || {};
    var hits = [], m, full = (st.tail || '') + text, off = (st.tail || '').length;
    ART.lastIndex = 0;
    while((m = ART.exec(full))){
      var s = m.index, e = s + m[0].length;
      if(e <= off) continue;
      var nb = nameBefore(full.slice(Math.max(0, s - 70), s));
      var pre1 = m[1] || m[3], hit = { type:'art', no:+(m[2] || m[4]), branch:m[5] ? String(+m[5]) : '', hang:m[6] ? +m[6] : 0 };
      if(/[0-9]$/.test(full.slice(0, s)) && !pre1) continue;
      if(m[3] && (+m[4] >= 1900 || /^\s?년/.test(full.slice(e)))) continue;                 // 「§1954」는 연도 표시로 쓰인 것          // 12345조 따위의 꼬리
      if(nb && nb.old){ st.law = null; st.old = true; st.here = true; continue; }
      if(nb && nb.law){ hit.law = nb.law; st.law = nb.law; st.old = false; st.here = true; st.dflt = false; }
      else if(!pre1) continue;                                         // 「3조」만 덩그러니 — 조문 인용으로 보지 않는다
      else if(st.law && !st.old){ hit.law = st.law; hit.guess = st.here ? false : (st.dflt ? 'subj' : true); }
      else continue;
      if(!hit.no) continue;
      hit.s = Math.max(s - off, 0); hit.e = e - off;
      hits.push(hit);
    }
    PREC.lastIndex = 0;
    while((m = PREC.exec(full))){
      var ps = m.index + m[0].length - m[1].length, pe = ps + m[1].length;
      if(pe <= off || ps < off) continue;
      var y = +m[2];
      if(m[2].length === 4 ? (y < 1948 || y > 2099) : (y < 45)) continue;
      hits.push({ type:'prec', caseNo:m[1], cc:/^헌/.test(m[3]), s:ps - off, e:pe - off });
    }
    st.tail = full.slice(-80);
    hits.sort(function(a, b){ return a.s - b.s; });
    return hits;
  }
  // 과목이 정해진 화면(암기장 단원·선택형 과목)에서는 법 이름 없는 「제N조」를 그 과목의 법으로 본다. 창에는 그렇게 찾았다고 밝힌다.
  function subjectLaw(){
    var s = window.__lawgoSubject;                               // 선택형이 과목을 열 때 적는다
    if(s == null && location.pathname.split('/')[1] === 'Core_Notes'){ var t = document.querySelector('.q-topbar'); s = t ? String(t.textContent).split('·').pop() : ''; }
    s = String(s || '');
    if(/형사소송법|형소/.test(s)) return '형사소송법';
    if(/민사소송법|민소/.test(s)) return '민사소송법';
    if(/민법|물권|채권/.test(s)) return '민법';
    if(/상법/.test(s)) return '상법';
    if(/형법/.test(s)) return '형법';
    if(/헌법/.test(s)) return '대한민국헌법';
    return null;
  }
  function artLabel(h){ return '제' + h.no + '조' + (h.branch ? '의' + h.branch : ''); }

  // ── 화면의 인용에 밑줄 긋기 ───────────────────────────
  var SKIP = 'script,style,noscript,textarea,input,select,option,button,a,label,summary,svg,canvas,[contenteditable],[data-lawgo-off],[role=button],[role=tab],[role=link],[role=option]';
  var BLOCK = 'p,li,div,td,th,dd,dt,blockquote,section,article,h1,h2,h3,h4,h5,h6,pre';
  var marks = [], scanTimer = 0, canHL = !!(window.CSS && window.CSS.highlights && window.Highlight)   /* 앱이 CSS 라는 제 변수를 두기도 해서 꼭 window.CSS 로 부른다 */;
  function pointerish(el, memo){
    if(memo.has(el)) return memo.get(el);
    var v = false;
    try { v = getComputedStyle(el).cursor === 'pointer'; } catch(e){}
    memo.set(el, v); return v;
  }
  function rescan(){
    scanTimer = 0;
    var out = [], memo = new Map(), byParent = new Map(), byBlock = new Map(), n = 0, subj = subjectLaw();
    if(!document.body) return;
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), node;
    while((node = w.nextNode()) && n < 60000){
      n++;
      var t = node.nodeValue;
      if(!t || t.length < 3 || !/\d/.test(t)){ if(t && t.trim()){ var pb = node.parentElement && node.parentElement.closest(BLOCK); if(pb){ var bs = byBlock.get(pb); if(bs) bs.tail = ((bs.tail || '') + t).slice(-80); else byBlock.set(pb, { tail:t.slice(-80) }); } } continue; }
      var el = node.parentElement;
      if(!el || el.closest(SKIP)) continue;
      var inSheet = !!el.closest('.lg-back');
      if(inSheet && !el.closest('.lg-scan')) continue;
      var blk = el.closest(BLOCK) || el, par = blk.parentElement || blk;
      var bst = byBlock.get(blk); if(!bst){ bst = { tail:'' }; byBlock.set(blk, bst); }
      var pst = byParent.get(par); if(!pst){ pst = inSheet ? { law:null } : { law:subj, dflt:!!subj }; byParent.set(par, pst); }
      var st = { tail:bst.tail, law:pst.law, old:pst.old, here:bst.here, dflt:pst.dflt };
      var hits = scan(t, st);
      bst.tail = st.tail; bst.here = st.here; pst.law = st.law; pst.old = st.old; pst.dflt = st.dflt;
      if(!hits.length) continue;
      if(!inSheet && pointerish(el, memo)) continue;
      for(var i = 0; i < hits.length; i++){
        try { var r = document.createRange(); r.setStart(node, hits[i].s); r.setEnd(node, hits[i].e); out.push({ r:r, h:hits[i], el:el }); } catch(e){}
      }
    }
    marks = out;
    if(canHL){
      try { var hl = new Highlight(); out.forEach(function(x){ hl.add(x.r); }); window.CSS.highlights.set('lawgo', hl); } catch(e){}
    }
  }
  function queueScan(){ if(!scanTimer) scanTimer = setTimeout(rescan, 350); }
  function hitAt(x, y, target){
    for(var i = 0; i < marks.length; i++){
      var mk = marks[i];
      if(mk.el !== target && !target.contains(mk.el)) continue;
      var rects; try { rects = mk.r.getClientRects(); } catch(e){ continue; }
      for(var k = 0; k < rects.length; k++){
        var q = rects[k];
        if(x >= q.left - 2 && x <= q.right + 2 && y >= q.top - 2 && y <= q.bottom + 2) return mk.h;
      }
    }
    return null;
  }
  function onClick(e){
    if(e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var t = e.target; if(!t || t.nodeType !== 1) return;
    if(t.closest(SKIP)) return;
    try { var sel = getSelection(); if(sel && !sel.isCollapsed && String(sel).trim()) return; } catch(err){}
    var h = hitAt(e.clientX, e.clientY, t);
    if(!h) return;
    if(h.type === 'art') show({ v:'art', law:h.law, no:h.no, branch:h.branch, hang:h.hang, guess:h.guess });
    else show({ v:'prec', caseNo:h.caseNo, cc:h.cc });
  }

  // ── 창 ──────────────────────────────────────────────
  var box = null, pushed = false, stack = [], seq = 0;
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function ymd(s){ s = String(s || '').replace(/\D/g, ''); return s.length === 8 ? (+s.slice(0, 4)) + '. ' + (+s.slice(4, 6)) + '. ' + (+s.slice(6, 8)) + '.' : String(s || ''); }
  function dark(){ try { if(window.LawPrefs) return LawPrefs.theme() === 'dark'; } catch(e){} var h = document.documentElement; return h.getAttribute('data-theme') === 'dark' || h.classList.contains('dark'); }
  function css(){
    var d = dark();
    var c = d ? { bg:'#172238', tx:'#d6e9f8', sub:'#86b3d0', bd:'#2b4464', on:'#2e6282', btn:'#1d2d48', box:'#132035', warn:'#e7c56b', del:'#e79a9a', add:'#8fd3a8' }
              : { bg:'#ffffff', tx:'#192233', sub:'#56749a', bd:'#b9d2e8', on:'#2a5f88', btn:'#f3f8fc', box:'#f6fafd', warn:'#8a6400', del:'#b23b3b', add:'#1d7a45' };
    return '.lg-back{position:fixed;inset:0;z-index:2147483100;background:rgba(0,0,0,.45);display:flex;align-items:flex-end;justify-content:center;zoom:1}'
      + '@media(min-width:700px){.lg-back{align-items:center}}'
      + '.lg{width:100%;max-width:640px;height:86vh;height:86dvh;display:flex;flex-direction:column;background:' + c.bg + ';color:' + c.tx + ';border-radius:18px 18px 0 0;'
      + 'font-family:"Pretendard Variable",Pretendard,system-ui,-apple-system,"Malgun Gothic",sans-serif;font-size:14.5px;line-height:1.7;box-shadow:0 -6px 30px rgba(0,0,0,.3);text-align:left}'
      + '@media(min-width:700px){.lg{border-radius:18px;height:min(86vh,820px)}}'
      + '.lg *{box-sizing:border-box}'
      + '.lg-h{display:flex;gap:6px;align-items:center;padding:12px 14px 10px;border-bottom:1px solid ' + c.bd + '}'
      + '.lg-h b{flex:1;min-width:0;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
      + '.lg-x{flex:none;border:1px solid ' + c.bd + ';background:' + c.btn + ';color:' + c.tx + ';border-radius:9px;height:40px;min-width:44px;padding:0 12px;font-family:inherit;font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap}'
      + '.lg-x[disabled]{opacity:.5}'
      + '.lg-b{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 16px calc(18px + env(safe-area-inset-bottom));overscroll-behavior:contain}'
      + '.lg-f{display:flex;gap:6px;margin-bottom:10px}'
      + '.lg-i{flex:1;min-width:0;height:40px;border-radius:10px;border:1px solid ' + c.bd + ';background:' + c.box + ';color:' + c.tx + ';padding:0 10px;font-family:inherit;font-weight:500;font-size:16px}'
      + '.lg-i.n{flex:0 0 88px}'
      + '.lg-t{font-size:16.5px;font-weight:700;margin:4px 0 2px;word-break:keep-all}'
      + '.lg-m{font-size:12.5px;color:' + c.sub + ';margin-bottom:10px;word-break:keep-all}'
      + '.lg-m a,.lg-n a{color:' + c.sub + '}'
      + '.lg-s{font-size:12.5px;font-weight:700;color:' + c.sub + ';margin:16px 0 4px}'
      + '.lg-p{white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere}'
      + '.lg-q{white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere;background:' + c.box + ';border:1px solid ' + c.bd + ';border-radius:10px;padding:10px 12px;margin:6px 0}'
      + '.lg-hang{margin:6px 0;padding-left:2px}.lg-hang.on{background:' + (d ? 'rgba(231,197,107,.13)' : 'rgba(255,214,102,.28)') + ';border-radius:6px;padding:2px 6px;margin-left:-6px}'
      + '.lg-sub{padding-left:16px}'
      + '.lg-n{font-size:12.5px;color:' + c.sub + ';margin-top:10px;line-height:1.6;word-break:keep-all}'
      + '.lg-w{font-size:13px;color:' + c.warn + ';margin:8px 0;line-height:1.6;word-break:keep-all}'
      + '.lg-a{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-top:14px}'
      + '@media(min-width:520px){.lg-a{grid-template-columns:repeat(4,1fr)}}'
      + '.lg-btn{display:flex;align-items:center;justify-content:center;height:40px;border-radius:10px;border:1px solid ' + c.bd + ';background:' + c.btn + ';color:' + c.tx + ';font-family:inherit;font-weight:600;font-size:13px;cursor:pointer;text-decoration:none;white-space:nowrap;padding:0 6px}'
      + '.lg-btn.on{background:' + c.on + ';border-color:' + c.on + ';color:#fff}'
      + '.lg-tabs{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-bottom:10px}'
      + '.lg-tabs .lg-btn{font-size:12.5px;height:38px;padding:0 2px}'
      + '.lg-r{display:block;width:100%;text-align:left;border:1px solid ' + c.bd + ';background:' + c.btn + ';color:' + c.tx + ';border-radius:10px;padding:9px 12px;margin:6px 0;font-family:inherit;font-weight:500;font-size:14px;line-height:1.55;cursor:pointer;word-break:keep-all}'
      + '.lg-r small{display:block;color:' + c.sub + ';font-size:12px}'
      + '.lg-old{color:' + c.del + '}.lg-new{color:' + c.add + '}'
      + '.lg-k{color:' + c.sub + ';font-weight:700;font-size:12.5px}'
      + '.lg-kv{padding-left:12px;border-left:2px solid ' + c.bd + ';margin:4px 0}'
      + '.lg-fab{position:fixed;right:14px;bottom:62px;z-index:2147482990;height:40px;min-width:40px;padding:0 13px;border-radius:20px;border:1px solid ' + c.bd + ';background:' + c.bg + ';color:' + c.on + ';'
      + 'font:700 13.5px "Pretendard Variable",Pretendard,system-ui,-apple-system,"Malgun Gothic",sans-serif;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.18);display:flex;align-items:center;justify-content:center;zoom:1;-webkit-tap-highlight-color:transparent}'
      + '.lg-fab .s{display:none}@media(max-width:560px){.lg-fab{right:10px;width:40px;padding:0;opacity:.86}.lg-fab .l{display:none}.lg-fab .s{display:inline;font-size:15px}}'
      + '@media print{.lg-fab,.lg-back{display:none!important}}'
      + '.lg-rc{display:grid;grid-template-columns:repeat(2,1fr);gap:6px;margin-top:6px}.lg-rc .lg-btn{justify-content:flex-start;padding:0 10px;overflow:hidden;text-overflow:ellipsis;display:block;line-height:38px;font-weight:500}'
      + '::highlight(lawgo){text-decoration:underline dotted;text-decoration-color:' + (d ? '#7fb0cf' : '#5a8fc0') + ';text-underline-offset:3px}';
  }
  var pageStyle = null;
  function paintPage(){
    if(!pageStyle){ pageStyle = document.createElement('style'); pageStyle.id = 'lawgo-style'; (document.head || document.documentElement).appendChild(pageStyle); }
    pageStyle.textContent = css();
  }
  // 창이 history 에 넣은 한 칸(폰 「뒤로」로 창만 닫히게 하려는 것)이 물러날 때 나는 popstate 를 앱이 듣지 못하게 한다(2026-12-15).
  // 전에는 앱의 뒤로 가기 처리가 그 popstate 를 「뒤로」로 알아듣고 풀던 문제 화면까지 닫았다. 창끼리는 __lawLayers 를 같이 쓴다.
  var LS = window.__lawLayers || (window.__lawLayers = { st: [], un: 0, wait: [], t: 0 });
  function lsDone(){ LS.un = 0; clearTimeout(LS.t); var w = LS.wait.splice(0); for(var i = 0; i < w.length; i++){ try { w[i](); } catch(e){} } }
  window.addEventListener('popstate', function(e){
    if(LS.un > 0){ e.stopImmediatePropagation(); if(--LS.un <= 0) lsDone(); return; }
    if(pushed && LS.st[LS.st.length - 1] === 'lawgo'){ e.stopImmediatePropagation(); close(true); }
  }, true);
  function layerIn(state){
    var go = function(){ if(!box || pushed) return; try { history.pushState(state, ''); pushed = true; LS.st.push('lawgo'); } catch(e){} };
    if(LS.un > 0) LS.wait.push(go); else go();
  }
  function layerOut(fromPop){
    if(!pushed) return;
    pushed = false;
    var i = LS.st.lastIndexOf('lawgo'); if(i >= 0) LS.st.splice(i, 1);
    if(fromPop) return;
    try { LS.un++; history.back(); clearTimeout(LS.t); LS.t = setTimeout(lsDone, 1200); } catch(e){ LS.un = Math.max(0, LS.un - 1); }
  }
  function close(fromPop){
    if(!box) return;
    box.remove(); box = null; stack = [];
    document.removeEventListener('keydown', onKey, true);
    layerOut(fromPop);
  }
  // 글쇠판 Esc 로 창을 닫는다(입력 칸에 글을 쓰던 중이어도) — 전에는 닫기 단추·바깥 누르기·폰 뒤로로만 닫혔다(2026-12-18)
  function onKey(e){
    if(!box || (e.key !== 'Escape' && e.key !== 'Esc') || e.isComposing) return;
    e.preventDefault(); e.stopPropagation(); close();
  }
  function show(view, replace){
    if(!box){
      paintPage();
      box = document.createElement('div'); box.className = 'lg-back';
      box.innerHTML = '<div class="lg" role="dialog" aria-label="법령·판례 원문"><div class="lg-h"><button type="button" class="lg-x" data-k="back" aria-label="앞 화면">‹</button><b></b><button type="button" class="lg-x" data-k="find">찾기</button><button type="button" class="lg-x" data-k="close">닫기</button></div><div class="lg-b"></div></div>';
      document.body.appendChild(box);
      box.addEventListener('click', onBoxClick);
      box.addEventListener('submit', function(e){ e.preventDefault(); var f = e.target; if(f && f.getAttribute('data-k')) act(f.getAttribute('data-k'), f); });
      layerIn({ lawGo:1 });
      document.addEventListener('keydown', onKey, true);
      stack = [];
    }
    if(replace && stack.length) stack[stack.length - 1] = view; else stack.push(view);
    render();
  }
  function body(){ return box && box.querySelector('.lg-b'); }
  function setTitle(t){ if(box){ box.querySelector('.lg-h b').textContent = t; box.querySelector('[data-k=back]').disabled = stack.length < 2; box.querySelector('[data-k=find]').style.display = stack[stack.length - 1].v === 'find' ? 'none' : ''; } }
  function loading(t){ var b = body(); if(b){ b.innerHTML = '<div class="lg-n">' + esc(t || '법제처에서 받는 중…') + '</div>'; b.scrollTop = 0; } }
  function failed(err, link, label){
    var b = body(); if(!b) return;
    var off = !navigator.onLine;
    b.innerHTML = '<div class="lg-w">' + (off ? '인터넷에 연결되어 있지 않아 받지 못했습니다.' : '지금은 원문을 받지 못했습니다. 잠시 뒤 다시 눌러 주세요.') + '</div>'
      + (link ? '<div class="lg-a"><a class="lg-btn" target="_blank" rel="noopener" href="' + esc(link) + '">' + esc(label || '국가법령정보센터에서 열기') + ' ↗</a></div>' : '')
      + '<div class="lg-n">' + esc((err && err.message) || '') + '</div>';
  }
  function linkArt(law, no, branch){ return SITE + '법령/' + encodeURIComponent(String(law).replace(/\s+/g, '')) + '/' + encodeURIComponent('제' + no + '조' + (branch ? '의' + branch : '')); }
  function linkPrec(caseNo, cc){ return SITE + encodeURIComponent(cc ? '헌재결정례' : '판례') + '/(' + encodeURIComponent(caseNo) + ')'; }
  function srcLink(u){ return u ? ' · <a target="_blank" rel="noopener" href="' + esc(u) + '">국가법령정보센터 ↗</a>' : ''; }

  // 모르는 꼴의 답을 그대로 펼쳐 보인다(열쇠: 값)
  function kv(o, depth){
    depth = depth || 0;
    if(o == null || o === '') return '';
    if(typeof o !== 'object') return '<span class="lg-p">' + esc(o) + '</span>';
    if(Array.isArray(o)) return o.map(function(x){ return '<div class="lg-kv">' + kv(x, depth + 1) + '</div>'; }).join('');
    return Object.keys(o).map(function(k){
      var v = o[k]; if(v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
      if(/^(mst|MST|ef_yd|law_id|법령ID|prec_id)$/.test(k)) return '';
      var link = typeof v === 'string' && /^https:\/\/(www\.)?law\.go\.kr\//.test(v);
      return '<div><span class="lg-k">' + esc(k.replace(/_/g, ' ')) + '</span> ' + (link ? '<a target="_blank" rel="noopener" href="' + esc(v) + '">국가법령정보센터 ↗</a>' : (typeof v === 'object' ? '<div class="lg-kv">' + kv(v, depth + 1) + '</div>' : kv(v, depth + 1))) + '</div>';
    }).join('');
  }
  function subItems(o){
    // 항 안의 호·목 — 꼴이 정해져 있지 않아 배열로 달린 것을 차례로 펼친다
    var h = '';
    Object.keys(o).forEach(function(k){
      var v = o[k];
      if(Array.isArray(v)) v.forEach(function(x){
        if(x && typeof x === 'object'){ var txt = x['내용'] || x['호내용'] || x['목내용'] || ''; h += '<div class="lg-sub">' + (txt ? '<div class="lg-p">' + esc(String(txt).trim()) + '</div>' : '') + subItems(x) + '</div>'; }
        else if(x) h += '<div class="lg-sub lg-p">' + esc(x) + '</div>';
      });
    });
    return h;
  }
  function changes(list){
    return (list || []).map(function(a){
      var h = '<div class="lg-s">' + esc(a['구분'] || '') + ' · ' + esc(a['조문'] || '') + '</div>';
      (a['바뀐_부분'] || []).forEach(function(p){
        h += '<div class="lg-q"><div class="lg-k">' + esc(p['위치'] || '') + ' · ' + esc(p['구분'] || '') + '</div>'
          + (p['구'] ? '<div class="lg-old">〔전〕 ' + esc(p['구']) + '</div>' : '') + (p['신'] ? '<div class="lg-new">〔후〕 ' + esc(p['신']) + '</div>' : '') + '</div>';
      });
      return h;
    }).join('');
  }

  // 최근에 본 조문·판례 — 이 기기에만 적어 둔다
  function recent(){ try { var a = JSON.parse(localStorage.getItem('lawgo_recent') || '[]'); return Array.isArray(a) ? a : []; } catch(e){ return []; } }
  function remember(it){
    try {
      var key = JSON.stringify(it), a = recent().filter(function(x){ return JSON.stringify(x) !== key; });
      a.unshift(it); localStorage.setItem('lawgo_recent', JSON.stringify(a.slice(0, 12)));
    } catch(e){}
  }
  function recentHtml(){
    var a = recent(); if(!a.length) return '';
    return '<div class="lg-s">최근에 본 것</div><div class="lg-rc">' + a.map(function(x){
      return x.caseNo ? '<button type="button" class="lg-btn" data-k="goprec" data-id="" data-v="' + esc(x.caseNo) + '">' + esc((x.court ? x.court + ' ' : '') + x.caseNo) + '</button>'
        : '<button type="button" class="lg-btn" data-k="goart" data-law="' + esc(x.law) + '" data-no="' + esc(x.no) + '" data-br="' + esc(x.branch || '') + '">' + esc(x.law + ' ' + artLabel(x) + (x.title ? '(' + x.title + ')' : '')) + '</button>';
    }).join('') + '</div>';
  }

  var VIEW = {};
  VIEW.find = function(v, b, my){
    setTitle('법령·판례 찾기');
    var tabs = [['auto','조문·판례'], ['law','법령 이름'], ['prec','판례'], ['sit','상황으로'], ['term','용어']];
    var mode = v.mode || 'auto';
    var ph = { auto:'민법 750 · 형소법 제312조 · 2018다248909 · 상법', law:'법령 이름이나 그 일부 (예: 임대차)', prec:'판결문에 나오는 낱말 (예: 가동연한)', sit:'상황을 문장으로 (예: 집주인이 보증금을 안 돌려준다)', term:'낱말 하나 (예: 차임)' }[mode];
    b.innerHTML = '<div class="lg-tabs">' + tabs.map(function(t){ return '<button type="button" class="lg-btn' + (t[0] === mode ? ' on' : '') + '" data-k="mode" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>'
      + '<form class="lg-f" data-k="search"><input class="lg-i" name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="' + esc(ph) + '" value="' + esc(v.q || '') + '"><button class="lg-x" type="submit">찾기</button></form>'
      + '<div id="lg-out">' + (v.html || ((mode === 'auto' ? recentHtml() : '') + '<div class="lg-n">법 이름과 조 번호(민법 750), 사건번호(2018다248909)를 적으면 법제처 국가법령정보의 현행 조문·판례가 그대로 뜹니다. 법 이름만 적으면 그 법 안에서 조 번호나 낱말로 찾습니다.' + (subjectLaw() ? ' 조 번호만 적으면 이 과목의 법(' + esc(subjectLaw()) + ')에서 찾습니다.' : '') + '<br>화면의 글에서 점선 밑줄이 그어진 조문·판례 번호를 눌러도 열립니다. 헌법재판소 결정은 이 조회에 들어 있지 않습니다.</div>')) + '</div>';
    if(!v.html && !('ontouchstart' in window)){ try { b.querySelector('input').focus(); } catch(e){} }
  };
  function findOut(html){ var v = stack[stack.length - 1]; if(v && v.v === 'find'){ v.html = html; var o = document.getElementById('lg-out'); if(o) o.innerHTML = html; queueScan(); } }
  function runFind(v){
    var q = (v.q || '').trim(), mode = v.mode || 'auto', my = ++seq;
    if(!q) return;
    var guard = function(fn){ return function(x){ if(my === seq && box) fn(x); }; };
    var fail = guard(function(e){ findOut('<div class="lg-w">지금은 받지 못했습니다. 잠시 뒤 다시 찾아 주세요.</div><div class="lg-n">' + esc((e && e.message) || '') + '</div>'); });
    var none = function(d){ return '<div class="lg-n">' + esc((d && d['안내']) || '찾은 것이 없습니다.') + '</div>'; };
    if(mode === 'auto'){
      var hits = scan(q.replace(/^([가-힣ㆍ· ]*[가-힣])\s+(\d+)(?:\s*의\s*(\d+))?$/, function(_, a, n, br){ return a + ' 제' + n + '조' + (br ? '의' + br : ''); }), {});
      if(hits.length){ var h = hits[0]; return h.type === 'art' ? show({ v:'art', law:h.law, no:h.no, branch:h.branch }) : show({ v:'prec', caseNo:h.caseNo, cc:h.cc }); }
      var only = q.replace(/[「」]/g, '').replace(/\s+/g, ' ').trim(), num = /^(?:제\s?)?(\d{1,4})\s?조?(?:\s?의\s?(\d{1,3}))?$/.exec(only);
      if(num && subjectLaw()) return show({ v:'art', law:subjectLaw(), no:+num[1], branch:num[2] ? String(+num[2]) : '', guess:'subj' });
      if(num){ findOut('<div class="lg-n">어느 법의 제' + esc(num[1]) + '조인지 법 이름을 함께 적어 주세요(예: 민법 ' + esc(num[1]) + ').</div>'); return; }
      if(ALIAS[only] || FULL.indexOf(only) > -1 || (/^[가-힣ㆍ· ]{1,40}(?:법|법률|시행령|시행규칙|규칙)$/.test(only) && !NOTLAW[only])) return show({ v:'lawhome', law:ALIAS[only] || only });
      findOut('<div class="lg-n">「민법 750」처럼 법 이름과 조 번호를 적거나 「2018다248909」처럼 사건번호를 적어 주세요. 낱말로 찾으려면 위에서 「법령 이름」「판례」「상황으로」를 고르면 됩니다.</div>');
      return;
    }
    findOut('<div class="lg-n">법제처에서 찾는 중…</div>');
    if(mode === 'law') call('search_law_name', { query:q, display:30 }).then(guard(function(r){
      var rows = (r.ok && r.data && r.data['결과']) || [];
      findOut(rows.length ? rows.map(function(x){ return '<button type="button" class="lg-r" data-k="lawhome" data-v="' + esc(x['법령명']) + '">' + esc(x['법령명']) + '<small>' + esc(x['법령구분'] || '') + ' · 시행 ' + esc(ymd(x['시행일자'])) + (x['약칭'] ? ' · 약칭 ' + esc(x['약칭']) : '') + '</small></button>'; }).join('') : none(r.data));
    }), fail);
    if(mode === 'prec') show({ v:'plist', title:'판례 「' + q + '」', args:{ query:q, full_text:true, court:'대법원', display:20 }, note:'대법원 판결문 본문에 이 말이 그대로 나오는 판례입니다. 최신순이며 관련도순이 아닙니다.' });
    if(mode === 'sit') call('search_situation', { query:q }).then(guard(function(r){
      var rows = (r.ok && r.data && (r.data['결과'] || r.data.results)) || [];
      findOut(rows.length ? '<div class="lg-n">낱말만 겹친 조문이 섞여 나옵니다. 발췌를 읽고 고르세요.</div>' + rows.map(function(x){
        var law = x['법령명'] || x.law_name || '', art = x['조문'] || x['조문번호'] || '', m = /(\d+)(?:조?의(\d+))?/.exec(String(art));
        return '<button type="button" class="lg-r" data-k="goart" data-law="' + esc(law) + '" data-no="' + (m ? m[1] : '') + '" data-br="' + (m && m[2] ? m[2] : '') + '">' + esc(law) + ' ' + esc(/^제/.test(art) ? art : (art ? '제' + art + '조' : '')) + (x['제목'] ? '(' + esc(x['제목']) + ')' : '') + '<small>' + esc(String(x['발췌'] || x['본문'] || x['내용'] || '').slice(0, 160)) + '</small></button>';
      }).join('') : (r.ok ? none(r.data) : '<div class="lg-n">' + esc(r.error) + '</div>'));
    }), fail);
    if(mode === 'term') call('explain_legal_term', { term:q }).then(guard(function(r){
      findOut(r.ok ? '<div class="lg-n">법제처 일상용어·법령용어 사전의 답입니다. 법령상 정의는 출처에 적힌 법령 안에서만 통하는 뜻입니다.</div><div class="lg-scan">' + kv(r.data) + '</div>' : '<div class="lg-n">' + esc(r.error) + '</div>');
    }), fail);
  }

  VIEW.art = function(v, b, my){
    var name = artLabel(v);
    setTitle(v.law + ' ' + name);
    var form = '<form class="lg-f" data-k="artgo"><input class="lg-i" name="law" autocomplete="off" aria-label="법 이름" value="' + esc(v.law) + '"><input class="lg-i n" name="no" inputmode="numeric" autocomplete="off" aria-label="조 번호" value="' + esc(v.no + (v.branch ? '의' + v.branch : '')) + '"><button class="lg-x" type="submit">보기</button></form>';
    loading();
    call('get_article', { law_name:v.law, no:v.no, branch:v.branch }).then(function(r){
      if(my !== seq || !box) return;
      var d = r.data || {}, h = form;
      if(!r.ok && / /.test(v.law) && FULL.indexOf(v.law) < 0 && (v.trim || 0) < 4 && /찾지 못했다/.test(r.error || '')){
        // 이름의 처음을 잘못 잡았을 수 있다(앞말이 딸려 온 경우) — 앞 낱말을 하나 떼고 다시 찾는다
        v.trim = (v.trim || 0) + 1; v.law = v.law.replace(/^\S+\s+/, ''); return render();
      }
      if(v.guess) h += '<div class="lg-w">글에 법 이름이 적혀 있지 않아, ' + (v.guess === 'subj' ? '이 과목의 법인' : '바로 앞에 나온') + ' 「' + esc(v.law) + '」의 조문으로 찾았습니다. 다른 법의 조문이면 위 칸의 법 이름을 고쳐 다시 보세요.</div>';
      if(!r.ok || d['결과'] === '없음' || !d['조문']){
        h += '<div class="lg-w">' + esc(r.ok ? (String(d['안내'] || '').split('(')[0].replace(/본문을 정상적으로 받았고,\s*/, '') || '조문을 찾지 못했습니다.') : String(r.error).split('. ')[0] + '.') + '</div>'
          + '<div class="lg-a"><button type="button" class="lg-btn" data-k="lawsearch" data-v="' + esc(v.law) + '">법령 이름으로 찾기</button></div>';
        b.innerHTML = h; return;
      }
      if(d['법령명_주의']) h += '<div class="lg-w">' + esc(d['법령명_주의']) + '</div>';
      h += '<div class="lg-t">' + esc(d['법령명']) + ' ' + esc(d['조문']) + (d['제목'] ? '(' + esc(d['제목']) + ')' : '') + '</div>'
        + '<div class="lg-m">현행 · 시행 ' + esc(ymd(d['시행일자'] || d['법령_시행일자'])) + srcLink(d['출처']) + '</div>';
      var hang = d['항'] || [], head = String(d['본문'] || '');
      if(!hang.length || head.replace(/\s/g, '') !== (d['조문'] + (d['제목'] ? '(' + d['제목'] + ')' : '')).replace(/\s/g, '')) h += '<div class="lg-p">' + esc(head) + '</div>';
      hang.forEach(function(x, i){ h += '<div class="lg-hang' + (v.hang && v.hang === i + 1 ? ' on' : '') + '"><div class="lg-p">' + esc(String(x['내용'] || '').trim()) + '</div>' + subItems(x) + '</div>'; });
      if(!hang.length) h += subItems(d);
      if(d['참고자료']) h += '<div class="lg-n">' + esc(d['참고자료']) + '</div>';
      var cite = d['법령명'] + ' ' + d['조문'];
      h += '<div class="lg-a">'
        + '<button type="button" class="lg-btn" data-k="refprec" data-v="' + esc(cite) + '">이 조문 판례</button>'
        + '<button type="button" class="lg-btn" data-k="cmp">' + (v.since ? '출제 당시와 비교' : '개정 전과 비교') + '</button>'
        + '<button type="button" class="lg-btn" data-k="upcoming" data-v="' + esc(d['법령명']) + '">시행 예정 개정</button>'
        + '<button type="button" class="lg-btn" data-k="lawhome" data-v="' + esc(d['법령명']) + '">이 법에서 찾기</button>'
        + '</div><div class="lg-n">법제처 국가법령정보의 현행 조문 그대로입니다. 「삭제」로 적힌 항은 효력이 없습니다.</div>';
      v.lawFull = d['법령명'];
      remember({ law:d['법령명'], no:v.no, branch:v.branch || '', title:d['제목'] || '' });
      b.innerHTML = h; b.scrollTop = 0;
      var on = b.querySelector('.lg-hang.on'); if(on && on.scrollIntoView) try { on.scrollIntoView({ block:'center' }); } catch(e){}
    }).catch(function(e){ if(my === seq && box){ failed(e, linkArt(v.law, v.no, v.branch)); body().insertAdjacentHTML('afterbegin', form); } });
  };

  VIEW.cmp = function(v, b, my){
    setTitle(v.law + ' ' + artLabel(v) + ' 비교');
    var from = v.from || '';
    var form = '<form class="lg-f" data-k="cmpgo"><input class="lg-i" name="from" type="date" aria-label="기준일" value="' + esc(from) + '" max="' + new Date().toISOString().slice(0, 10) + '"><button class="lg-x" type="submit">이 날과 비교</button></form>';
    if(!from){ b.innerHTML = form + '<div class="lg-n">날짜를 고르면 그날 시행 중이던 조문과 지금 조문을 견줍니다(사건·출제 당시 조문 확인).</div>'; return; }
    loading('법제처에서 두 시점의 조문을 견주는 중…');
    call('compare_law_versions', { law_name:v.law, no:v.no + (v.branch ? '의' + v.branch : ''), from_date:from }).then(function(r){
      if(my !== seq || !box) return;
      var d = r.data || {}, h = form;
      if(!r.ok){ b.innerHTML = h + '<div class="lg-w">' + esc(String(r.error).split('. ')[0]) + '</div>'; return; }
      var s = d['시작_시점'] || {}, e = d['끝_시점'] || {}, sv = s['시행본'] || {}, ev = e['시행본'] || {}, cmp = d['대비'] || {}, sum = cmp['요약'] || {};
      h += '<div class="lg-t">' + esc(d['법령명'] || v.law) + ' ' + esc(artLabel(v)) + '</div>'
        + '<div class="lg-m">' + esc(ymd(s['날짜'] || from)) + ' 시행본(' + esc(ymd(sv['시행일자'])) + ' 시행, 제' + esc(sv['공포번호'] || '?') + '호) ↔ 현행(' + esc(ymd(ev['시행일자'])) + ' 시행, 제' + esc(ev['공포번호'] || '?') + '호)' + srcLink(d['출처']) + '</div>';
      var list = cmp['변경조문'] || [];
      if(d['결과'] && d['결과'] !== '비교함') h += '<div class="lg-w">' + esc(d['결과']) + (d['안내'] ? ' — ' + esc(String(d['안내']).split('. ')[0]) : '') + '</div>';
      else if(!list.length) h += '<div class="lg-q">두 시점 사이에 이 조문의 글은 바뀌지 않았습니다(개정 날짜 표시·띄어쓰기 차이는 세지 않음).</div>';
      else h += '<div class="lg-w">이 조문은 그 사이에 바뀌었습니다' + (sum ? ' (개정 ' + (sum['개정'] || 0) + ' · 신설 ' + (sum['신설'] || 0) + ' · 삭제 ' + (sum['삭제'] || 0) + ')' : '') + '.</div>' + changes(list);
      var full = d['조문_전문'];
      if(full && (full['시작_시점'] || full['끝_시점'])) h += '<div class="lg-s">' + esc(ymd(s['날짜'] || from)) + ' 당시 조문</div><div class="lg-q">' + esc(full['시작_시점'] || '(그때는 없던 조문)') + '</div><div class="lg-s">지금 조문</div><div class="lg-q">' + esc(full['끝_시점'] || '(지금은 없는 조문)') + '</div>';
      var mid = d['사이에_시행된_개정'] || [];
      if(mid.length) h += '<div class="lg-s">그 사이 이 법에 시행된 개정 ' + mid.length + '건</div><div class="lg-n">' + mid.map(function(x){ return esc(ymd(x['시행일자'])) + ' ' + esc(x['제개정구분'] || '') + '(제' + esc(x['공포번호'] || '') + '호)'; }).join(' · ') + '</div>';
      h += '<div class="lg-n">법제처가 두 시행본을 조 단위로 기계 대조한 결과입니다. 조 번호가 옮겨진 조는 삭제와 신설로 보입니다. 정답이 달라졌는지는 조문을 보고 판단하세요.</div>';
      b.innerHTML = h; b.scrollTop = 0;
    }).catch(function(e){ if(my === seq && box){ failed(e, linkArt(v.law, v.no, v.branch)); } });
  };

  VIEW.upcoming = function(v, b, my){
    setTitle(v.law + ' 시행 예정');
    loading();
    call('get_upcoming_changes', { law_name:v.law }).then(function(r){
      if(my !== seq || !box) return;
      var d = r.data || {};
      if(!r.ok){ b.innerHTML = '<div class="lg-w">' + esc(String(r.error).split('. ')[0]) + '</div>'; return; }
      var list = d['시행예정'] || [], t = d['대상'] || {}, cmp = d['대비'] || {};
      var h = '<div class="lg-t">' + esc(d['법령명'] || v.law) + '</div><div class="lg-m">' + esc(d['결과'] || '') + srcLink(d['출처']) + '</div>';
      if(!list.length){ b.innerHTML = h + '<div class="lg-q">' + (/없음/.test(d['결과'] || '') ? '공포되고 아직 시행되지 않은 개정이 없습니다.' : esc(d['결과'] || '확인하지 못했습니다.')) + '</div>'; return; }
      h += '<div class="lg-w">아래는 공포됐지만 아직 효력이 없는 개정입니다. 각 시행일부터 적용되고, 그 전에 다시 바뀔 수 있습니다.</div>'
        + list.map(function(x){ return '<div class="lg-q">' + esc(ymd(x['시행일자'])) + ' 시행 · ' + esc(x['제개정구분'] || '') + ' · 공포 ' + esc(ymd(x['공포일자'])) + ' 제' + esc(x['공포번호'] || '') + '호</div>'; }).join('')
        + '<div class="lg-s">' + esc(ymd(t['시행일자'])) + ' 시행분에서 바뀌는 조문</div>' + (changes(cmp['변경조문']) || '<div class="lg-n">바뀌는 조문 내용을 받지 못했습니다.</div>');
      b.innerHTML = h; b.scrollTop = 0;
    }).catch(function(e){ if(my === seq && box) failed(e); });
  };

  VIEW.lawhome = function(v, b, my){
    setTitle(v.law);
    b.innerHTML = '<div class="lg-t">' + esc(v.law) + '</div>'
      + '<form class="lg-f" data-k="artgo"><input type="hidden" name="law" value="' + esc(v.law) + '"><input class="lg-i" name="no" inputmode="numeric" autocomplete="off" placeholder="조 번호 (예: 750, 108의2)"><button class="lg-x" type="submit">조문 보기</button></form>'
      + '<form class="lg-f" data-k="inlaw"><input class="lg-i" name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="이 법 조문에서 찾을 낱말 하나 (예: 착오)" value="' + esc(v.q || '') + '"><button class="lg-x" type="submit">찾기</button></form>'
      + '<div id="lg-out">' + (v.html || '') + '</div>'
      + '<div class="lg-a"><button type="button" class="lg-btn" data-k="upcoming" data-v="' + esc(v.law) + '">시행 예정 개정</button><button type="button" class="lg-btn" data-k="lawinfo" data-v="' + esc(v.law) + '">법령 정보</button></div>';
  };

  VIEW.raw = function(v, b, my){
    setTitle(v.title);
    loading();
    call(v.tool, v.args).then(function(r){
      if(my !== seq || !box) return;
      b.innerHTML = r.ok ? '<div class="lg-scan">' + kv(r.data) + '</div>' : '<div class="lg-w">' + esc(String(r.error).split('. ')[0]) + '</div>';
      queueScan();
    }).catch(function(e){ if(my === seq && box) failed(e); });
  };

  VIEW.plist = function(v, b, my){
    setTitle(v.title || '판례');
    if(!v.rows){ loading('법제처에서 판례를 찾는 중…'); v.page = 1; }
    var draw = function(){
      var h = '<div class="lg-m">' + (v.total != null ? '모두 ' + esc(v.total) + '건 · 선고일 최신순' : '') + '</div>' + (v.note ? '<div class="lg-n" style="margin:0 0 8px">' + esc(v.note) + '</div>' : '');
      h += v.rows.map(function(x){ return '<button type="button" class="lg-r" data-k="goprec" data-id="' + esc(x.prec_id || '') + '" data-v="' + esc(x['사건번호'] || '') + '">' + esc(x['법원명'] || '') + ' ' + esc(ymd(x['선고일자'])) + ' ' + esc(x['사건번호'] || '') + (x['판결유형'] && x['판결유형'] !== '판결' ? ' ' + esc(x['판결유형']) : '') + (x['변경'] === true ? ' 〔이 판례를 변경한 것으로 보임〕' : '') + '<small>' + esc(x['사건명'] || '') + (x['본문조회'] === '불가' ? ' · 법제처에 본문 없음' : '') + '</small></button>'; }).join('');
      if(!v.rows.length) h += '<div class="lg-q">' + esc(v.empty || '찾은 판례가 없습니다. 낱말이 판결문에 그대로 있어야 걸리니 같은 뜻의 다른 말로도 찾아보세요.') + '</div>';
      if(v.rows.length < (+v.total || 0)) h += '<div class="lg-a"><button type="button" class="lg-btn" data-k="more">더 보기</button></div>';
      b.innerHTML = h;
    };
    if(v.rows) return draw();
    call('search_precedent', v.args).then(function(r){
      if(my !== seq || !box) return;
      if(!r.ok){ b.innerHTML = '<div class="lg-w">' + esc(String(r.error).split('. ')[0]) + '</div>'; return; }
      v.rows = (r.data && r.data['결과']) || []; v.total = r.data && r.data['총건수'];
      draw(); b.scrollTop = 0;
    }).catch(function(e){ if(my === seq && box) failed(e); });
  };

  VIEW.prec = function(v, b, my){
    setTitle(v.caseNo || '판례');
    if(v.cc){
      b.innerHTML = '<div class="lg-t">' + esc(v.caseNo) + '</div><div class="lg-q">헌법재판소 결정은 법제처 조회 도구에 들어 있지 않아 여기서 원문을 보여 줄 수 없습니다.</div>'
        + '<div class="lg-a"><a class="lg-btn" target="_blank" rel="noopener" href="' + esc(linkPrec(v.caseNo, true)) + '">국가법령정보센터에서 열기 ↗</a></div>';
      return;
    }
    loading('법제처에서 판례를 받는 중…');
    var args = v.precId ? { prec_id:v.precId } : { case_no:v.caseNo, court:v.court };
    call('get_precedent', args).then(function(r){
      if(my !== seq || !box) return;
      var d = r.data || {};
      if(!r.ok){
        b.innerHTML = '<div class="lg-t">' + esc(v.caseNo || '') + '</div><div class="lg-w">법제처 자료에서 이 사건번호의 판례를 찾지 못했습니다. 법제처에 실리지 않은 판례일 수 있습니다(없는 판례라는 뜻은 아닙니다).</div>'
          + '<div class="lg-a"><a class="lg-btn" target="_blank" rel="noopener" href="' + esc(linkPrec(v.caseNo)) + '">국가법령정보센터에서 열기 ↗</a></div>';
        return;
      }
      if(!d['사건번호'] && Array.isArray(d['결과'])){   // 같은 사건번호가 여러 법원에 있다
        stack[stack.length - 1] = { v:'plist', title:v.caseNo, rows:d['결과'], total:d['결과'].length, note:'같은 사건번호가 여러 법원에 있습니다. 법원과 선고일을 보고 고르세요.' };
        return render();
      }
      remember({ caseNo:d['사건번호'] || v.caseNo, court:d['법원명'] || '' });
      v.d = d; v.text = d['판례내용'] || ''; v.cut = d['판례내용_잘림'] || null; v.precId = d.prec_id || v.precId; v.caseNo = d['사건번호'] || v.caseNo;
      drawPrec(v, b);
    }).catch(function(e){ if(my === seq && box) failed(e, linkPrec(v.caseNo)); });
  };
  function drawPrec(v, b){
    var d = v.d, sec = function(t, x){ return x ? '<div class="lg-s">' + t + '</div><div class="lg-p">' + esc(String(x).trim()) + '</div>' : ''; };
    setTitle(d['사건번호'] || v.caseNo);
    var lower = d['법원명'] && !/대법원/.test(d['법원명']);
    var h = '<div class="lg-t">' + esc(d['법원명'] || '') + ' ' + esc(ymd(d['선고일자'])) + ' 선고 ' + esc(d['사건번호'] || '') + ' ' + esc(d['판결유형'] || '') + '</div>'
      + '<div class="lg-m">' + esc(d['사건명'] || '') + (d['사건종류'] ? ' · ' + esc(d['사건종류']) : '') + srcLink(d['출처']) + '</div>'
      + (lower ? '<div class="lg-w">하급심 판결입니다. 상급심에서 바뀌었을 수 있습니다.</div>' : '')
      + (d['본문조회'] === '불가' ? '<div class="lg-w">법제처에는 이 판례의 목록 정보만 있습니다. 본문은 위 링크에서 확인하세요.</div>' : '')
      + '<div class="lg-scan">' + sec('판시사항', d['판시사항']) + sec('판결요지', d['판결요지']) + sec('참조조문', d['참조조문']) + sec('참조판례', d['참조판례']) + '</div>';
    if(!d['판결요지'] && !d['판시사항']) h += '<div class="lg-n">법제처 자료에 판시사항·판결요지가 없는 판례입니다. 아래 전문을 보세요.</div>';
    if(v.openText){
      h += '<div class="lg-s">판결문 전문' + (v.cut && v.cut['전체글자수'] ? ' (' + v.text.length.toLocaleString() + ' / ' + (+v.cut['전체글자수']).toLocaleString() + '자)' : '') + '</div><div class="lg-p lg-scan">' + esc(v.text) + '</div>';
      if(v.cut && v.cut['다음_offset']) h += '<div class="lg-a"><button type="button" class="lg-btn" data-k="moretext">이어서 보기</button></div>';
    }
    h += '<div class="lg-a">'
      + (v.text && !v.openText ? '<button type="button" class="lg-btn" data-k="opentext">판결문 전문</button>' : '')
      + '<button type="button" class="lg-btn" data-k="cites" data-v="' + esc(d['사건번호'] || '') + '">이 판례를 든 뒤 판례</button>'
      + '</div><div class="lg-n">법제처 국가법령정보의 판례 원문 그대로입니다. 이 판례가 뒤에 변경됐는지는 이 자료가 알려 주지 않습니다 — 「이 판례를 든 뒤 판례」에서 변경 표시가 붙은 것이 있는지 확인하세요.</div>';
    var top = b.scrollTop; b.innerHTML = h; b.scrollTop = v.keepScroll ? top : 0; v.keepScroll = false;
    queueScan();
  }

  function render(){
    var v = stack[stack.length - 1], b = body(); if(!v || !b) return;
    var my = ++seq;
    (VIEW[v.v] || VIEW.find)(v, b, my);
    queueScan();
  }
  function parseNo(s){ var m = /(\d{1,4})\s*(?:조\s*)?(?:의\s*(\d{1,3}))?/.exec(String(s || '')); return m ? { no:+m[1], branch:m[2] ? String(+m[2]) : '' } : null; }
  function act(k, el){
    var cur = stack[stack.length - 1] || {}, val = el.getAttribute && el.getAttribute('data-v');
    if(k === 'close') return close();
    if(k === 'back'){ if(stack.length > 1){ stack.pop(); render(); } return; }
    if(k === 'find') return show({ v:'find' });
    if(k === 'mode'){ cur.mode = val; cur.html = ''; var inp = box.querySelector('input[name=q]'); if(inp) cur.q = inp.value; return render(); }
    if(k === 'search'){ cur.q = el.q.value; return runFind(cur); }
    if(k === 'artgo'){ var law = el.law.value.trim(), n = parseNo(el.no.value); if(!law || !n) return; law = ALIAS[law] || law; var nv = { v:'art', law:law, no:n.no, branch:n.branch, since:cur.since }; return show(nv, cur.v === 'art'); }
    if(k === 'goart'){ var n2 = +el.getAttribute('data-no'); if(n2) show({ v:'art', law:el.getAttribute('data-law'), no:n2, branch:el.getAttribute('data-br') || '' }); return; }
    if(k === 'lawsearch') return show({ v:'find', mode:'law', q:val }), runFind(stack[stack.length - 1]);
    if(k === 'lawhome') return show({ v:'lawhome', law:val });
    if(k === 'lawinfo') return show({ v:'raw', title:val + ' 정보', tool:'get_law_info', args:{ law_name:val } });
    if(k === 'inlaw'){
      var q = el.q.value.trim(), my = ++seq, hv = cur; if(!q) return; hv.q = q;
      var out = function(html){ hv.html = html; var o = document.getElementById('lg-out'); if(o && stack[stack.length - 1] === hv) o.innerHTML = html; };
      out('<div class="lg-n">찾는 중…</div>');
      return void call('search_articles_in_law', { law_name:hv.law, query:q, limit:40 }).then(function(r){
        if(my !== seq) return;
        var rows = (r.ok && r.data && r.data['결과']) || [];
        out(rows.length ? rows.map(function(x){ var p = parseNo(x['조문']) || {}; return '<button type="button" class="lg-r" data-k="goart" data-law="' + esc(hv.law) + '" data-no="' + (p.no || '') + '" data-br="' + (p.branch || '') + '">' + esc(x['조문']) + (x['제목'] ? '(' + esc(x['제목']) + ')' : '') + '</button>'; }).join('')
          : '<div class="lg-n">' + (r.ok ? '이 낱말이 든 조문을 찾지 못했습니다. 낱말은 띄어쓰기까지 통째로 찾으니 한 낱말씩 찾아보세요.' : esc(String(r.error).split('. ')[0])) + '</div>');
      }).catch(function(){ if(my === seq) out('<div class="lg-w">지금은 받지 못했습니다.</div>'); });
    }
    if(k === 'refprec') return show({ v:'plist', title:val + ' 판례', args:{ ref_law:val, court:'대법원', display:20 }, note:'이 조문을 참조조문으로 든 대법원 판례입니다. 이름이 비슷한 다른 법의 판례가 섞일 수 있으니 참조조문을 확인하세요.' });
    if(k === 'cites') return show({ v:'plist', title:val + '을 든 판례', args:{ cites:val, display:20 }, note:'이 판례를 참조판례로 든 뒤의 판례입니다.', empty:'법제처 자료에서 이 판례를 참조판례로 든 판례를 찾지 못했습니다. 변경되지 않았다는 뜻은 아닙니다.' });
    if(k === 'goprec') return show({ v:'prec', precId:el.getAttribute('data-id'), caseNo:val });
    if(k === 'cmp') return show({ v:'cmp', law:cur.lawFull || cur.law, no:cur.no, branch:cur.branch, from:cur.since || '' });
    if(k === 'cmpgo'){ cur.from = el.from.value; return render(); }
    if(k === 'upcoming') return show({ v:'upcoming', law:val });
    if(k === 'opentext'){ cur.openText = true; cur.keepScroll = true; return drawPrec(cur, body()); }
    if(k === 'moretext'){
      el.disabled = true; el.textContent = '받는 중…';
      return void call('get_precedent', { prec_id:cur.precId, case_no:cur.precId ? '' : cur.caseNo, offset:cur.cut['다음_offset'] }).then(function(r){
        if(stack[stack.length - 1] !== cur) return;
        if(r.ok && r.data){ cur.text += r.data['판례내용'] || ''; cur.cut = r.data['판례내용_잘림'] || null; }
        cur.keepScroll = true; drawPrec(cur, body());
      }).catch(function(){ el.disabled = false; el.textContent = '이어서 보기(다시)'; });
    }
    if(k === 'more'){
      el.disabled = true; el.textContent = '받는 중…';
      var a = {}; Object.keys(cur.args).forEach(function(x){ a[x] = cur.args[x]; }); a.page = (cur.page || 1) + 1;
      return void call('search_precedent', a).then(function(r){
        if(stack[stack.length - 1] !== cur) return;
        var rows = (r.ok && r.data && r.data['결과']) || [];
        cur.page = a.page; cur.rows = cur.rows.concat(rows); if(!rows.length) cur.total = cur.rows.length;
        var top = body().scrollTop; render(); body().scrollTop = top;
      }).catch(function(){ el.disabled = false; el.textContent = '더 보기(다시)'; });
    }
  }
  function onBoxClick(e){
    if(e.target === box) return close();
    var el = e.target.closest('[data-k]');
    if(el && el.tagName !== 'FORM'){ e.stopPropagation(); return act(el.getAttribute('data-k'), el); }
  }

  // ── 시작 ─────────────────────────────────────────────
  // 워커에 조회 창구(/law)가 있는지 한 번 물어보고, 있을 때만 밑줄을 긋는다 — 창구가 없거나 닿지 않는데 밑줄만 그어져 있으면 눌러도 안 열려 고장처럼 보인다.
  var on = false;
  function probe(){
    try { if(sessionStorage.getItem('lawgo_ok') === '1') return Promise.resolve(true); } catch(e){}
    return call('get_article', { law_name:'민법', no:1 }).then(function(){ try { sessionStorage.setItem('lawgo_ok', '1'); } catch(e){} return true; }, function(){ return false; });
  }
  function start(){
    probe().then(function(ok){
      if(!ok) return;
      on = true; start2();
      try { window.dispatchEvent(new CustomEvent('lawgo-ready')); } catch(e){}
    });
  }
  // 늘 떠 있는 「법」 단추 — 의견 단추(/feedback.js) 바로 위에 선다. 의견 단추가 바닥 띠를 피해 올라가면 따라 올라간다.
  var fab = null, fabT = 0;
  function placeFab(){
    fabT = 0; if(!fab) return;
    var b = 14, r = null;
    try { var h = document.getElementById('law-feedback'), f = h && h.shadowRoot && h.shadowRoot.querySelector('.fab'); if(f){ r = f.getBoundingClientRect(); if(r.width) b = Math.round(innerHeight - r.top) + 8; } } catch(e){}
    fab.style.bottom = b + 'px';
  }
  function placeSoon(){ if(!fabT) fabT = setTimeout(placeFab, 260); }
  function addFab(){
    if(fab || !document.body) return;
    fab = document.createElement('button'); fab.type = 'button'; fab.className = 'lg-fab'; fab.setAttribute('data-lawgo-off', '');
    fab.title = '법령·판례 찾기 — 법제처 현행 조문·판례'; fab.setAttribute('aria-label', '법령·판례 찾기');
    fab.innerHTML = '<span class="l">법령·판례</span><span class="s">법</span>';
    fab.addEventListener('click', function(e){ e.stopPropagation(); show({ v:'find' }); });
    document.body.appendChild(fab);
    addEventListener('scroll', placeSoon, { passive:true, capture:true }); addEventListener('resize', placeSoon);
    document.addEventListener('click', placeSoon, true);
    setTimeout(placeFab, 900); setTimeout(placeFab, 2500);
  }
  function start2(){
    paintPage(); addFab();
    document.addEventListener('click', onClick);
    try { new MutationObserver(function(list){
      for(var i = 0; i < list.length; i++){ var t = list[i].target; if(t && t.id === 'lawgo-style') continue; return queueScan(); }
    }).observe(document.body, { childList:true, subtree:true, characterData:true }); } catch(e){}
    window.addEventListener('law-theme', paintPage);
    queueScan();
  }
  if(document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  window.LawGo = {
    open:function(q){ show({ v:'find', q:q || '' }); if(q) runFind(stack[stack.length - 1]); },
    article:function(o){ var law = ALIAS[o.law] || o.law; show({ v:o.since && o.compare ? 'cmp' : 'art', law:law, no:+o.no, branch:o.branch ? String(o.branch) : '', since:o.since || '', from:o.since || '', hang:o.hang || 0 }); },
    prec:function(o){ show({ v:'prec', caseNo:o.caseNo, precId:o.precId, cc:/헌[가-사아]/.test(o.caseNo || '') }); },
    close:close, call:call, scan:scan, rescan:rescan, on:function(){ return on; }
  };
})();
