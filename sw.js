/**
 * sw.js — 허브 공용 서비스워커 (스코프 `/`)
 *
 * 캐시 전략:
 *   허브 셸 (index.html, core/store.js, manifest.json, icon.svg)  precache + SWR
 *   위성앱 (/MCQ/, /CASE_Practice/, /Core_Notes/, /RECORD_Practice/)       런타임 stale-while-revalidate
 *   data/*.json (수 MB)                                          런타임 network-first만. precache 금지
 *
 * 범위 충돌 주의:
 *   위성앱이 자기 서비스워커를 `/CASE_Practice/` 스코프로 등록하면 브라우저가
 *   더 좁은 스코프를 우선한다 — 그때 이 워커는 해당 경로 요청을 아예 보지 않는다.
 *   그전까지는 이 워커가 대신 처리하되, 언제나 네트워크 응답을 우선 반영하고
 *   캐시는 실패 시 폴백으로만 쓴다(위성앱 배포를 캐시가 붙잡지 않도록).
 */
'use strict';

const VERSION = 'v43';   // v43: 의견함 답장을 로그인한 계정이면 PC·폰 어느 기기에서나 받음(/feedback.js?v=7, 2026-12-27) · v42: 대시보드 오늘의 복습 수 — 선택형 요약이 알려 준 자료에 없는 기록 id 를 빼고 셈(dashboard.js?v=3, 2026-12-23) · v41: 애플 화면 기준 리뷰(2026-12-20) — 흐린 글자 대비·Pretendard 통일(허브·검색이 불러옴)·눌림 표시·키보드 초점·대비 증가·글자 크기 1.5배·탭한 뒤 hover 안 남게
// v40: 화면 실측 점검 CI(tools/uiprobe, 2026-12-19) — 「내 계정」 창을 띄운 채 폰 뒤로를 누르면 허브를 떠나던 것(auth.js?v=6) · v39: 폰 점검(2026-12-19) — 의견 단추가 확인 창이 닫힌 뒤 바닥 띠(실전 모드 「제출」)를 덮던 것(feedback.js?v=5), 학습 현황 머리 단추 여덟이 한 줄에 겹치던 것을 4칸씩 두 줄로, 손끝 단추 40px(머리·설명서·내 계정·화면 설정·검색 뒤로)·입력칸 16px · v38: 로그인 표를 AI 채점 요청에도 붙임(/auth.js?v=5, 2026-12-19) — 이용 중지된 계정은 채점도 못 함, 새 가입은 관리자 승인 뒤 이용(승인제 되돌림), 첫 화면·로그인 창 설명 문구 줄임, 앱 카드 아래 학습 목록(부가 기능 빼고 공부 자체만, 항목 중간에서 줄이 안 끊김) · v37: 홈 화면 위젯(2026-12-18) — 앱별 공부 시간 재기(/studylog.js?v=1, 화면이 앞에 있고 5분 안에 손을 쓴 시간만, 1분마다 서버로), 첫 화면 「홈 화면 위젯」 칸에서 공개 켜기·끄기와 위젯이 읽을 주소 복사 · v36: 점검(2026-12-18) — 판례 번호 뒤에 「등·참조·판결·결정」·조사가 붙은 인용도 밑줄(lawgo.js?v=4), 법령·판례 창 Esc 로 닫기, 창·설정 창 단추 글꼴 규칙이 통째로 무시되던 것(font: … inherit) 고침 — 찾기 칸 16px 이 먹어 아이폰에서 칸을 누를 때 화면이 확대되지 않음, 설정 창이 의견·「법」 단추 밑에 깔리던 것(prefs.js?v=5), 검색 화면 단추 글꼴 · v35: 관리실 「이 기기에 온 의견」에서 이미 답장한 의견은 뺌(서버 의견함 전체에는 그대로) · v34: 관리실 「이 기기에 온 의견」 카드에서도 바로 답장(지난 답장·읽음 여부 함께), 「새 것」이 비면 처리함·전체에서 답장할 수 있다고 안내 · v33: 글 읽기 좋게(/readable.js) — 다섯 앱의 긴 글을 양쪽 맞춤하되 판례 번호 앞 띄어쓰기 벌어짐 없앰, 한 줄로 몰린 긴 글은 판례 인용 끝·▶ 머리·조문 항에서 줄 나눔 · v32: 대시보드가 형사·공법 선택형 기록 자리도 읽음. v31: 통합 검색 — 「대법원 2003다64688」·「대판 2005. 3. 25. 2003다64688 판결」처럼 법원 이름·선고일이 붙은 사건번호도 판례 번호로 찾음 · v30: 관리자 답장 알림 — 의견을 보낸 사람이 「답장 오면 알림 받기」를 켜면 앱을 닫아 두어도 답장이 폰 알림으로 옴, 「받은 답장」 창에서 지난 답장을 언제든 다시 봄 · v29: 법령·판례 창이나 화면 설정 창을 닫을 때 풀던 문제 화면까지 닫히던 것 고침(/lawgo.js?v=3·/prefs.js?v=3) · v28: 화면 오른쪽 아래 「법」 단추 — 글에 없는 조문·판례도 법 이름·조 번호·사건번호로 바로 찾기(최근에 본 것 남김, /lawgo.js?v=3) · v27: 법령·판례 원문 보기(/lawgo.js) — 법제처 국가법령정보의 현행 조문·판례를 워커(/law)를 거쳐 조회. 글의 조문·판례 번호를 누르면 원문, 찾기 창(조문·판례·낱말·상황·용어), 개정 전과 비교·시행 예정·조문별 판례 · v26: 화면 설정(/prefs.js) — 글자 크기 네 단계, 밝게·어둡게·기기 따라를 다섯 앱에 똑같이, 선택형·사례형·기록형 자료 미리 받기 · 머리의 「가」 단추와 첫 화면 「화면 설정」 · v25: 통합 검색(search.html) — 낱말·조문·판례 번호로 선택형·사례형·기록형·암기장을 한꺼번에, 첫 화면 검색 칸 · v24: 「오늘」 카드(D-day·하루 목표·오늘의 복습 수)와 「선택형 현황」(과목별 회독·정답률·복습, 약점 단원 5곳) — dashboard.js, 앱 선택 화면에 D-day, 사용 설명서 기능 목록 갱신(install-guide.js?v=8) · v23: 점수판·사용 설명서에서 폰 뒤로가 앱 선택·창 닫기로(install-guide.js?v=7) · v22: 폰 의견 단추를 글자 없는 작은 동그라미로, 바닥 띠 위로 비켜 섬(feedback.js?v=5) · v21: 폰 점수판 머리 두 줄(제목 온전히·단추 같은 폭 한 줄), 개발용 scope 문구 뺌 · v20: 로그인 창을 원래의 빛나는 유리 색(검정 바탕·푸른 빛 테두리·파란 단추)으로 되살림 · v19: 관리실을 관리자 계정 로그인으로 열기(열쇠 없이) · v18: 설명서 맨 위에 「허브 하나만 설치하면 통합 앱」 · v17: 관리실 탭 다섯을 한 줄에·「‹ 허브」 · v16: 사용 설명서 양쪽 정렬·단추 작게·앱 소개 짧게·「다시 보지 않기」 뺌 · v15: 사용 설명서 단추를 큰 상자 밖 흰 단추로 · v14: 사용 설명서·홈 화면 추가 안내 창(install-guide.js) · v13: 아이콘 바깥 띠 없앰·그림 키우고 진하게 · v12: 저울 접시의 진한 선 뺌 · v11: 관리자 앱 이름 「관리실」·새 아이콘(저울·신전) · v10: 옛 아이디 가입도 바로 이용(승인제 없앰) · v9: 관리자 앱 이름 「운영실」·가입 알림은 이용자 탭으로 · v8: 비밀번호 4자 이상 · v7: 아이디·비밀번호 로그인(/auth.js) — 기록은 로그인한 사람만 읽고 쓴다 · v6: 아이디로 기기 잇기 · v5: 의견함 웹 푸시
// v43 공용 스크립트 판: feedback.js?v=7 · prefs.js?v=6 · auth.js?v=7 · install-guide.js?v=13 (uilint U3 는 이 파일에서 마지막에 나온 판을 허브 판으로 읽는다)
const SHELL_CACHE   = `lawhub-shell-${VERSION}`;
const RUNTIME_CACHE = `lawhub-runtime-${VERSION}`;
const DATA_CACHE    = `lawhub-data-${VERSION}`;
const KEEP = new Set([SHELL_CACHE, RUNTIME_CACHE, DATA_CACHE]);

// 허브 자신의 셸만 precache한다. 위성앱·데이터는 절대 넣지 않는다.
const SHELL = ['./', './index.html', './auth.js?v=7', './dashboard.js?v=3', './search.html', './prefs.js?v=6', './readable.js?v=1', './lawgo.js?v=4', './studylog.js?v=1', './core/store.js', './manifest.json', './icon.svg'];

const SATELLITE_RE = /^\/(MCQ|CASE_Practice|Core_Notes|RECORD_Practice)\//;
const isDataJson = (p) => p.includes('/data/') && p.endsWith('.json');

// ── install ──────────────────────────────────────
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // 개별 addAll 실패가 설치 전체를 막지 않도록 하나씩 넣는다.
    await Promise.all(SHELL.map(u =>
      cache.add(new Request(u, { cache: 'reload' })).catch(() => {})
    ));
    self.skipWaiting();
  })());
});

// ── activate: 옛 버전 캐시 정리 ────────────────────
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(n => n.startsWith('lawhub-') && !KEEP.has(n))
      .map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

// ── 전략 ─────────────────────────────────────────
function cacheable(res) {
  return res && res.ok && res.status === 200 && res.type === 'basic';
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(req);
  const network = fetch(req).then(res => {
    if (cacheable(res)) cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  if (cached) return cached;
  const res = await network;
  if (res) return res;
  throw new Error('offline and not cached');
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (cacheable(res)) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    throw err;
  }
}

// 위성앱: 네트워크 우선 + 캐시 폴백. 오프라인일 때만 캐시가 답한다.
async function satellite(req) {
  const cache = await caches.open(RUNTIME_CACHE);
  try {
    const res = await fetch(req);
    if (cacheable(res)) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const cached = await cache.match(req);
    if (cached) return cached;
    // 위성앱 문서를 오프라인에서 못 열면 허브 셸로 보내지 않고 그대로 실패시킨다.
    // (허브 index.html을 /MCQ/ 자리에 끼워 넣으면 더 헷갈린다.)
    throw err;
  }
}

// ── fetch ────────────────────────────────────────
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;          // 부분요청은 건드리지 않는다

  let url;
  try { url = new URL(req.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;   // 교차 오리진은 브라우저에 맡긴다

  const path = url.pathname;

  // data/*.json — 수 MB. precache 금지, 런타임 network-first만.
  if (isDataJson(path)) {
    e.respondWith(networkFirst(req, DATA_CACHE));
    return;
  }

  // 위성앱 경로 — 이 워커가 아직 담당 중일 때만 여기로 온다.
  const scopePath = new URL(self.registration.scope).pathname;
  const rel = path.startsWith(scopePath) ? '/' + path.slice(scopePath.length) : path;
  if (SATELLITE_RE.test(rel)) {
    e.respondWith(satellite(req));
    return;
  }

  // 허브 문서 요청은 network-first. 캐시 우선으로 두면 허브를 새로 배포해도
  // 방문자가 한 번은 옛 화면을 보게 된다(VERSION을 올려야만 갱신).
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        return await networkFirst(req, SHELL_CACHE);
      } catch (err) {
        const fallback = await caches.match('./index.html', { cacheName: SHELL_CACHE });
        if (fallback) return fallback;
        throw err;
      }
    })());
    return;
  }

  // 그 밖의 셸 자산(css/js/아이콘)은 stale-while-revalidate.
  e.respondWith(staleWhileRevalidate(req, SHELL_CACHE));
});

// ── 의견함 웹 푸시 ───────────────────────────────
// 관리자가 /feedback-admin.html 에서 「이 기기로 알림 받기」를 켜면, 새 의견이 들어올 때마다
// 사례형 채점 워커(case-grader)가 이 기기로 암호화된 푸시를 보낸다.
// 받은 의견은 알림으로 띄우고, 이 기기 안(Cache Storage 'fb-inbox')에도 쌓아 둔다 —
// 노트북·토큰 없이 폰에서 지난 의견을 다시 볼 수 있게. ('lawhub-' 로 시작하지 않으니 버전 정리에 안 지워진다)
const FB_INBOX = 'fb-inbox';
const FB_INBOX_KEY = '/__fb_inbox__';
const FB_INBOX_MAX = 300;

async function fbInboxAdd(item) {
  const cache = await caches.open(FB_INBOX);
  let list = [];
  try { const r = await cache.match(FB_INBOX_KEY); if (r) list = await r.json(); } catch (_) { list = []; }
  if (!list.some((x) => x.id === item.id && item.id != null)) list.unshift(item);
  await cache.put(FB_INBOX_KEY, new Response(JSON.stringify(list.slice(0, FB_INBOX_MAX)),
    { headers: { 'Content-Type': 'application/json' } }));
}

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { text: e.data ? e.data.text() : '' }; }
  // 관리자 답장 — 의견을 보낸 사람의 기기로 온 것. 알림을 띄우고, 열려 있는 앱에는 바로 답장 카드를 띄우라고 알린다.
  if (d.reply) {
    e.waitUntil(Promise.all([
      self.registration.showNotification('보내신 의견에 답장이 왔습니다', {
        body: d.text || '',
        tag: `fbr-${d.id ?? Date.now()}`,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        data: { url: '/#fb-replies', reply: true },
      }),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then((wins) => wins.forEach((w) => w.postMessage({ fbReply: 'new' }))).catch(() => {}),
    ]));
    return;
  }
  // 의견은 번호가 있다. 번호 없는 알림(가입·승인 요청)은 관리실 이름으로 띄우고 이용자 탭을 연다.
  const isFb = d.id != null;
  const title = isFb ? `의견 #${d.id} · ${d.app || ''} ${d.kind || ''}`.trim() : `관리실 · ${d.kind || '알림'}`;
  const tail = [d.user && `보낸 이 ${d.user}`, d.where].filter(Boolean).join(' · ');
  e.waitUntil(Promise.all([
    isFb ? fbInboxAdd(Object.assign({ got: new Date().toISOString() }, d)).catch(() => {}) : null,
    self.registration.showNotification(title, {
      body: (d.text || '(내용 없음)') + (tail ? `\n— ${tail}` : ''),
      tag: `fb-${d.id ?? Date.now()}`,
      icon: '/admin-icon-192.png',
      badge: '/admin-icon-192.png',
      data: { url: isFb ? '/feedback-admin.html#inbox' : '/feedback-admin.html#usr' },
    }),
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/feedback-admin.html', self.location.origin).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (e.notification.data && e.notification.data.reply) {
      // 답장 알림 — 열려 있는 앱(어느 앱이든, 관리실은 빼고)이 있으면 거기서 「받은 답장」을 연다
      const w = wins.find((x) => x.visibilityState === 'visible' && !/feedback-admin/.test(x.url))
        || wins.find((x) => !/feedback-admin/.test(x.url));
      if (w) { try { await w.focus(); } catch (_) {} w.postMessage({ fbReply: 'open' }); return; }
      await self.clients.openWindow(url);
      return;
    }
    for (const w of wins) {
      if (w.url.split('#')[0] === url.split('#')[0]) { await w.focus(); w.postMessage({ fbInbox: true }); return; }
    }
    await self.clients.openWindow(url);
  })());
});
