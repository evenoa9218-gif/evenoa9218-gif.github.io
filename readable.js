/* 글 읽기 좋게 — 다섯 앱이 함께 쓴다 (/readable.js, 2026-12-17)
 *
 * /prefs.js 가 불러온다. 앱마다 따로 고치지 않아도 화면에 그려지는 긴 글에 저절로 적용된다.
 *  1) 양쪽 맞춤 + 빈틈 방지: 긴 글 문단(한 덩어리 60자 이상)은 양쪽 끝까지 맞추되,
 *     판례 번호·긴 숫자 같은 끊기지 않는 덩어리 때문에 앞 줄 띄어쓰기가 벌어지지 않도록 글자 단위 줄바꿈을 허용한다.
 *  2) 문단 나눔: 한 줄로 몰린 아주 긴 글(260자 이상)은 판례 인용이 끝나는 곳, ▶·▷·■·※ 머리, 「… 」 발췌,
 *     1)·(1) 번호, 조문 항(②~)에서 줄을 나눈다. 글은 그대로이고 보이는 줄만 나뉜다.
 * 빼는 곳: 입력 칸·편집 칸·단추·코드, 가운데·오른쪽 맞춤 글, data-lrd-off 가 달린 곳 아래.
 * React 가 그린 글도 다시 그려지면 다시 적용한다(속성 data-lrd 만 붙이고 글자 노드 내용만 바꾼다).
 */
(function () {
  'use strict';
  if (window.LawReadable) return;
  var css = document.createElement('style');
  css.textContent =
    '[data-lrd]{text-align:justify;word-break:break-all;overflow-wrap:anywhere}' +
    '[data-lrd-p]{white-space:pre-line}' +
    '[data-lrd][data-lrd-pre]{white-space:pre-wrap}';
  (document.head || document.documentElement).appendChild(css);

  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|BUTTON|CODE|PRE|SVG|NOSCRIPT|TITLE|SUMMARY|LABEL|H1|H2|H3|H4|NAV|KBD)$/;
  var HANGUL = /[가-힣]/;
  var done = new WeakSet(), seenP = new WeakSet();

  function blockOf(el) {
    while (el && el !== document.body) {
      var d = getComputedStyle(el).display;
      if (d !== 'inline' && d !== 'contents') return el;
      el = el.parentElement;
    }
    return null;
  }
  function skipped(el) {
    for (var e = el; e && e !== document.body; e = e.parentElement) {
      if (SKIP.test(e.tagName) || e.isContentEditable || e.hasAttribute('data-lrd-off') || e.getAttribute('role') === 'button') return true;
    }
    return false;
  }

  // ── 문단 나눔(글자 노드 하나 안에서만) ──
  function paras(t) {
    return t
      .replace(/(다\.?\s?\((?:대판|대결|대법원|헌재)[^()\n]*(?:\([^()\n]*\)[^()\n]*)?\)\.?)[ \t]+(?=\S)/g, '$1\n')
      .replace(/(다\.)[ \t]*(?:…|\.{3,4})[ \t]+(?=\S)/g, '$1\n… ')
      .replace(/[ \t]+(?=(?:\d{1,2}\)|\(\d{1,2}\)|[▷▶■※☞])[ \t])/g, '\n')
      .replace(/(제\d+조(?:의\d+)?\([^()\n]{1,30}\)[ \t]?)(?=①)/g, '$1\n')
      .replace(/(\.)[ \t]+(?=[②-⑳][ \t]?[가-힣])/g, function (m, a, off, s) { return /제\d+조/.test(s.slice(Math.max(0, off - 400), off)) ? a + '\n' : m; });
  }

  function treatText(n) {
    var p = n.parentElement;
    if (!p) return;
    if (seenP.has(p) && n.nodeValue.length < 260) return;   // 같은 문단은 한 번만 따진다(큰 화면에서도 가볍게)
    seenP.add(p);
    if (skipped(p)) return;
    var b = blockOf(p);
    if (!b) return;
    var ws = getComputedStyle(b).whiteSpace;
    if (ws === 'nowrap' || ws === 'pre') return;
    // 1) 양쪽 맞춤
    if (!done.has(b) && !b.hasAttribute('data-lrd')) {
      var ta = getComputedStyle(b).textAlign;
      var d = getComputedStyle(b).display;
      if ((ta === 'start' || ta === 'left' || ta === 'justify') && d.indexOf('flex') < 0 && d.indexOf('grid') < 0 && (b.textContent || '').length >= 60) {
        b.setAttribute('data-lrd', '');
        if (ws === 'pre-wrap' || ws === 'break-spaces') b.setAttribute('data-lrd-pre', '');
      }
      done.add(b);
    }
    // 2) 문단 나눔
    var t = n.nodeValue;
    if (t.length >= 260 && t.indexOf('\n') < 0) {
      var u = paras(t);
      if (u !== t) {
        n.nodeValue = u;
        if (ws === 'normal') p.setAttribute('data-lrd-p', '');
      }
    }
  }

  function scan(root) {
    if (!root || root.nodeType === 3) { if (root && root.nodeValue.length >= 30 && HANGUL.test(root.nodeValue)) treatText(root); return; }
    if (root.nodeType !== 1 || SKIP.test(root.tagName)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (x) { return x.nodeValue.length >= 30 && HANGUL.test(x.nodeValue) ? 1 : 3; }
    });
    var list = [], x;
    while ((x = w.nextNode())) list.push(x);
    list.forEach(treatText);
  }

  var queue = [], timer = 0;
  function flush() {
    timer = 0;
    var q = queue; queue = [];
    q.forEach(function (n) { if (n.isConnected) scan(n); });
  }
  function push(n) { queue.push(n); if (!timer) timer = setTimeout(flush, 60); }

  function start() {
    scan(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === 'characterData') push(m.target);
        else m.addedNodes.forEach(push);
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.LawReadable = { scan: scan, paras: paras };
})();
