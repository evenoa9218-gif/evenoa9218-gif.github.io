/* ══════════════════════════════════════════════════════════════════════
   La Chambre de Sol — 솔의 방 · 3개 캐비넷 상세/관리 (Le Cabinet · L'Armoire · L'Atelier)

   - 시드 데이터: window.SOL_ROOM_DATA (room-data.js) — 블로그 자동연동은 그 배열에 추가
   - 사용자 추가·수정·삭제: localStorage 아이템별 키
       향수   : lcs.pf.<id>      (삭제 표시는 {id, deleted:true})
       옷장   : bc.item.<id> · bc.wish.<id> · bc.coord.<id> · bc.settings · bc.current · bc.analysis
       공방   : at.item.<id>
   - 시드 항목 위에 localStorage 값을 덮어쓰는 방식이라, 시드만 바뀌어도 사용자 기록이 유지됨
   ══════════════════════════════════════════════════════════════════════ */

/* ──────────────────────────────────────────────────────────────────────────
   SolStudio — 인앱 <canvas> 제품컷 보정 모듈 v1.0.0 (v16 내장)
   원본: work/cutout-lab/web/sol-studio.js · 미니앱 80파일 상한 유지 때문에
   별도 파일 대신 cabinet.js 안에 포함합니다(전역 window.SolStudio 로 노출).
   ────────────────────────────────────────────────────────────────────────── */
/*!
 * SolStudio — La Chambre de Sol 인앱 <canvas> 제품컷 보정 모듈 (의존성 없음, ES5)
 * ---------------------------------------------------------------------------
 * 외부 API·라이브러리 없이 브라우저 <canvas>만으로 동작:
 *   1) 4점 원근 펴기 (북커버·파우치·원단 패널 같은 평면 제품)
 *   2) 자동 조명/화이트밸런스 정돈 (선형광 다항식 조도 표면 평탄화 + 제한적 WB + 언샤프)
 *   3) 배경 정리(누끼): 테두리 배경색 모델 + 연결성분 + 가이드 필터 알파 + 경계 색 번짐 제거
 *   4) 스튜디오 마감: 투명 또는 아이보리 카드 + 부드러운 접촉 그림자, 트림, 고화질 리사이즈/내보내기
 *
 * 사용 예 (앱의 사진 업로드 폼에서):
 *   SolStudio.studioFlow(imgEl, { mode:'flat', quad: autoOrNull, cutout:true, bg:'transparent', maxEdge:1200 })
 *     .then(function(res){ form.photo = res.dataUrl; ... });
 *
 * 성능을 위해 작업 해상도는 기본 1400px로 제한한다.
 */
(function (global) {
  'use strict';

  var SolStudio = { version: '1.0.0' };

  /* ─────────────────────────── 기본 유틸 ─────────────────────────── */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }

  var SRGB2LIN = new Float32Array(256);
  for (var _i = 0; _i < 256; _i++) {
    var _c = _i / 255;
    SRGB2LIN[_i] = _c <= 0.04045 ? _c / 12.92 : Math.pow((_c + 0.055) / 1.055, 2.4);
  }
  function lin2srgb(x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    return x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
  }
  function makeCanvas(w, h) {
    var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c;
  }
  function copyCanvas(src) {
    var c = makeCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c;
  }
  function fitCanvas(src, maxEdge) {
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
    var s = Math.min(1, maxEdge / Math.max(w, h));
    var c = makeCanvas(w * s, h * s);
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  function toCanvas(src) {
    if (src && typeof src.getContext === 'function') return src;
    // HTMLImageElement / ImageBitmap
    var w = src.naturalWidth || src.width, h = src.naturalHeight || src.height;
    var c = makeCanvas(w, h); c.getContext('2d').drawImage(src, 0, 0, w, h); return c;
  }
  function rgb2lab(r, g, b) {
    // sRGB 0..255 → CIE Lab (D65). 미리 계산된 선형화 LUT 사용.
    var rl = SRGB2LIN[r | 0], gl = SRGB2LIN[g | 0], bl = SRGB2LIN[b | 0];
    var x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
    var y = (0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl) / 1.0;
    var z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;
    function f(t) { return t > 0.008856 ? Math.pow(t, 1 / 3) : (7.787 * t + 16 / 116); }
    var fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function histPercentiles(hist, total, ps) {
    var res = [], acc = 0, k = 0, cum = new Float64Array(hist.length);
    for (var i = 0; i < hist.length; i++) { acc += hist[i]; cum[i] = acc; }
    for (var p = 0; p < ps.length; p++) {
      var target = ps[p] / 100 * total;
      while (k < hist.length - 1 && cum[k] < target) k++;
      res.push(k);
    }
    return res;
  }
  function otsu(hist, total) {
    var sum = 0, i;
    for (i = 0; i < hist.length; i++) sum += i * hist[i];
    var sumB = 0, wB = 0, best = 0, bestVar = -1;
    for (i = 0; i < hist.length; i++) {
      wB += hist[i]; if (wB === 0) continue;
      var wF = total - wB; if (wF === 0) break;
      sumB += i * hist[i];
      var mB = sumB / wB, mF = (sum - sumB) / wF;
      var v = wB * wF * (mB - mF) * (mB - mF);
      if (v > bestVar) { bestVar = v; best = i; }
    }
    return best;
  }

  /* ─────────────────────────── 선형계 풀이 (가우스 소거) ─────────────────────────── */
  function solveLinear(A, b, n) {
    // A: n*n (row-major array), b: n; 파괴적. 반환: 해 배열 또는 null
    for (var i = 0; i < n; i++) {
      var piv = i, mx = Math.abs(A[i * n + i]);
      for (var r = i + 1; r < n; r++) { var v = Math.abs(A[r * n + i]); if (v > mx) { mx = v; piv = r; } }
      if (mx < 1e-12) return null;
      if (piv !== i) {
        for (var k = 0; k < n; k++) { var t = A[i * n + k]; A[i * n + k] = A[piv * n + k]; A[piv * n + k] = t; }
        var tb = b[i]; b[i] = b[piv]; b[piv] = tb;
      }
      var diag = A[i * n + i];
      for (var r2 = i + 1; r2 < n; r2++) {
        var f = A[r2 * n + i] / diag; if (f === 0) continue;
        for (var c = i; c < n; c++) A[r2 * n + c] -= f * A[i * n + c];
        b[r2] -= f * b[i];
      }
    }
    var x = new Float64Array(n);
    for (var i2 = n - 1; i2 >= 0; i2--) {
      var s = b[i2]; for (var c2 = i2 + 1; c2 < n; c2++) s -= A[i2 * n + c2] * x[c2];
      x[i2] = s / A[i2 * n + i2];
    }
    return x;
  }

  /* ─────────────────────────── 1) 4점 원근 펴기 ─────────────────────────── */
  SolStudio.orderQuad = function (pts) {
    // [{x,y}×4] → TL, TR, BR, BL
    var p = pts.map(function (q) { return { x: +q.x, y: +q.y }; });
    var s = p.map(function (q) { return q.x + q.y; });
    var d = p.map(function (q) { return q.y - q.x; });
    function argmin(a) { var k = 0; for (var i = 1; i < a.length; i++) if (a[i] < a[k]) k = i; return k; }
    function argmax(a) { var k = 0; for (var i = 1; i < a.length; i++) if (a[i] > a[k]) k = i; return k; }
    var iTL = argmin(s), iBR = argmax(s), iTR = argmin(d), iBL = argmax(d);
    var idx = [iTL, iTR, iBR, iBL], uniq = {};
    for (var i = 0; i < 4; i++) uniq[idx[i]] = 1;
    if (Object.keys(uniq).length < 4) {
      // 퇴화: 중심 기준 각도 정렬
      var cx = 0, cy = 0; for (var j = 0; j < 4; j++) { cx += p[j].x; cy += p[j].y; } cx /= 4; cy /= 4;
      p.sort(function (a, b) { return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx); });
      var st = 0, bs = p[0].x + p[0].y;
      for (var k = 1; k < 4; k++) if (p[k].x + p[k].y < bs) { bs = p[k].x + p[k].y; st = k; }
      p = p.slice(st).concat(p.slice(0, st));
      // 화면 좌표계(시계방향) 확인
      var cr = (p[1].x - p[0].x) * (p[2].y - p[1].y) - (p[1].y - p[0].y) * (p[2].x - p[1].x);
      if (cr < 0) p = [p[0], p[3], p[2], p[1]];
      return p;
    }
    return [p[iTL], p[iTR], p[iBR], p[iBL]];
  };

  function homography(src, dst) {
    // 4점 대응 src→dst 호모그래피(3x3 flat). 반환 Array(9) 또는 null.
    var A = new Float64Array(64), b = new Float64Array(8);
    for (var i = 0; i < 4; i++) {
      var x = src[i].x, y = src[i].y, u = dst[i].x, v = dst[i].y;
      var r = i * 2;
      A[r * 8 + 0] = x; A[r * 8 + 1] = y; A[r * 8 + 2] = 1; A[r * 8 + 6] = -u * x; A[r * 8 + 7] = -u * y; b[r] = u;
      A[(r + 1) * 8 + 3] = x; A[(r + 1) * 8 + 4] = y; A[(r + 1) * 8 + 5] = 1; A[(r + 1) * 8 + 6] = -v * x; A[(r + 1) * 8 + 7] = -v * y; b[r + 1] = v;
    }
    var h = solveLinear(A, b, 8);
    if (!h) return null;
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }
  SolStudio.homography = homography;

  function quadSides(q) {
    function dist(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)); }
    return {
      w: 0.5 * (dist(q[0], q[1]) + dist(q[3], q[2])),
      h: 0.5 * (dist(q[0], q[3]) + dist(q[1], q[2]))
    };
  }
  SolStudio.quadSides = quadSides;

  /**
   * 원근 펴기: quad 영역을 outW×outH 정면 직사각형으로.
   * opts: { supersample: true(기본), fill: '#fff' }
   */
  SolStudio.warpPerspective = function (srcCanvasLike, quad, outW, outH, opts) {
    opts = opts || {};
    var srcC = toCanvas(srcCanvasLike);
    var sw = srcC.width, sh = srcC.height;
    var sd = srcC.getContext('2d').getImageData(0, 0, sw, sh).data;
    var ss = opts.supersample === false ? 1 : 2;
    var W = Math.round(outW * ss), H = Math.round(outH * ss);
    var q = SolStudio.orderQuad(quad);
    var Hinv = homography([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], q);
    if (!Hinv) return null;
    var tmp = makeCanvas(W, H), tctx = tmp.getContext('2d');
    var img = tctx.createImageData(W, H), od = img.data;
    var h0 = Hinv[0], h1 = Hinv[1], h2 = Hinv[2], h3 = Hinv[3], h4 = Hinv[4], h5 = Hinv[5], h6 = Hinv[6], h7 = Hinv[7];
    for (var y = 0; y < H; y++) {
      var py = y + 0.5;
      var nx = h1 * py + h2, ny = h4 * py + h5, nz = h7 * py + 1;
      for (var x = 0; x < W; x++) {
        var px = x + 0.5;
        var d = h6 * px + nz;
        var u = (h0 * px + nx) / d - 0.5, v = (h3 * px + ny) / d - 0.5;
        var x0 = Math.floor(u), y0 = Math.floor(v);
        var fx = u - x0, fy = v - y0;
        var x1 = x0 + 1, y1 = y0 + 1;
        // 경계 복제(clamp-to-edge)로 워프 가장자리 검은 테두리 방지
        if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 >= sw) x1 = sw - 1; if (y1 >= sh) y1 = sh - 1;
        if (x0 >= sw) x0 = sw - 1; if (y0 >= sh) y0 = sh - 1;
        var i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4;
        var w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        var o = (y * W + x) * 4;
        od[o] = sd[i00] * w00 + sd[i10] * w10 + sd[i01] * w01 + sd[i11] * w11;
        od[o + 1] = sd[i00 + 1] * w00 + sd[i10 + 1] * w10 + sd[i01 + 1] * w01 + sd[i11 + 1] * w11;
        od[o + 2] = sd[i00 + 2] * w00 + sd[i10 + 2] * w10 + sd[i01 + 2] * w01 + sd[i11 + 2] * w11;
        od[o + 3] = 255;
      }
    }
    tctx.putImageData(img, 0, 0);
    if (ss === 1) return tmp;
    var out = makeCanvas(outW, outH), octx = out.getContext('2d');
    octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = 'high';
    octx.drawImage(tmp, 0, 0, W, H, 0, 0, outW, outH);
    return out;
  };

  /* ─────────────────────────── 자동 4점 검출 ─────────────────────────── */
  function boxFilterMask(mask, w, h, r, mode) {
    // mode: 'erode' | 'dilate' (3x3 or (2r+1) square)
    var out = new Uint8Array(w * h), x, y, dx, dy, all, any;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        if (mode === 'erode') {
          all = 1;
          for (dy = -r; dy <= r && all; dy++) {
            var yy = y + dy; if (yy < 0 || yy >= h) { all = 0; break; }
            for (dx = -r; dx <= r; dx++) {
              var xx = x + dx; if (xx < 0 || xx >= w || !mask[yy * w + xx]) { all = 0; break; }
            }
          }
          out[y * w + x] = all;
        } else {
          any = 0;
          for (dy = -r; dy <= r && !any; dy++) {
            var yy2 = y + dy; if (yy2 < 0 || yy2 >= h) continue;
            for (dx = -r; dx <= r; dx++) {
              var xx2 = x + dx; if (xx2 >= 0 && xx2 < w && mask[yy2 * w + xx2]) { any = 1; break; }
            }
          }
          out[y * w + x] = any;
        }
      }
    }
    return out;
  }

  function convexHull(points) {
    // monotone chain, points: [[x,y],...]
    var pts = points.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lower = [], i;
    for (i = 0; i < pts.length; i++) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) lower.pop();
      lower.push(pts[i]);
    }
    var upper = [];
    for (i = pts.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) upper.pop();
      upper.push(pts[i]);
    }
    lower.pop(); upper.pop();
    return lower.concat(upper);
  }

  function fitQuadFromHull(hull, sw, sh) {
    // 극값으로 초기 모서리 → 변 직선 피팅(총최소제곱) × 교점 반복
    var tl = hull[0], tr = hull[0], br = hull[0], bl = hull[0], best;
    best = 1e9; for (var i = 0; i < hull.length; i++) { var s = hull[i][0] + hull[i][1]; if (s < best) { best = s; tl = hull[i]; } }
    best = -1e9; for (i = 0; i < hull.length; i++) { var s2 = hull[i][0] + hull[i][1]; if (s2 > best) { best = s2; br = hull[i]; } }
    best = -1e9; for (i = 0; i < hull.length; i++) { var d = hull[i][1] - hull[i][0]; if (d > best) { best = d; bl = hull[i]; } }
    best = 1e9; for (i = 0; i < hull.length; i++) { var d2 = hull[i][1] - hull[i][0]; if (d2 < best) { best = d2; tr = hull[i]; } }
    var q = [{ x: tl[0], y: tl[1] }, { x: tr[0], y: tr[1] }, { x: br[0], y: br[1] }, { x: bl[0], y: bl[1] }];
    var tol = 0.03 * Math.max(sw, sh);
    for (var it = 0; it < 3; it++) {
      var lines = [];
      for (var k = 0; k < 4; k++) {
        var a = q[k], b = q[(k + 1) % 4];
        var ux = b.x - a.x, uy = b.y - a.y, L = Math.sqrt(ux * ux + uy * uy) + 1e-6; ux /= L; uy /= L;
        var sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0, n = 0;
        for (var j = 0; j < hull.length; j++) {
          var rx = hull[j][0] - a.x, ry = hull[j][1] - a.y;
          var along = rx * ux + ry * uy, perp = Math.abs(rx * uy - ry * ux);
          if (perp < tol && along > 0.12 * L && along < 0.88 * L) {
            sx += hull[j][0]; sy += hull[j][1]; sxx += hull[j][0] * hull[j][0]; sxy += hull[j][0] * hull[j][1]; syy += hull[j][1] * hull[j][1]; n++;
          }
        }
        if (n < 4) { lines = null; break; }
        var mx = sx / n, my = sy / n;
        var cxx = sxx / n - mx * mx, cxy = sxy / n - mx * my, cyy = syy / n - my * my;
        // 주성분(직선 방향) 구하기
        var ang = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
        var dx = Math.cos(ang), dy = Math.sin(ang);
        // 일반식 A x + B y + C = 0
        var A = dy, B = -dx, C = -(A * mx + B * my);
        lines.push([A, B, C]);
      }
      if (!lines) break;
      var nq = [];
      for (var k2 = 0; k2 < 4; k2++) {
        var l1 = lines[(k2 + 3) % 4], l2 = lines[k2];
        var det = l1[0] * l2[1] - l2[0] * l1[1];
        if (Math.abs(det) < 1e-6) { nq = null; break; }
        nq.push({
          x: (l1[1] * l2[2] - l2[1] * l1[2]) / det,
          y: (l1[2] * l2[0] - l2[2] * l1[0]) / det
        });
      }
      if (!nq) break;
      var moved = 0;
      for (var m = 0; m < 4; m++) moved = Math.max(moved, Math.abs(nq[m].x - q[m].x), Math.abs(nq[m].y - q[m].y));
      q = SolStudio.orderQuad(nq);
      if (moved > 0.15 * Math.max(sw, sh)) break;
    }
    return q;
  }

  /**
   * 평면 제품(북커버·파우치·원단)의 4모서리 자동 제안.
   * 반환: { ok:true, quad:[{x,y}×4 (원본 좌표] } 또는 { ok:false }
   */
  SolStudio.suggestQuad = function (srcCanvasLike, opts) {
    opts = opts || {};
    var srcC = toCanvas(srcCanvasLike);
    var ow = srcC.width, oh = srcC.height;
    var work = fitCanvas(srcC, opts.workEdge || 640);
    var W = work.width, H = work.height;
    var d = work.getContext('2d').getImageData(0, 0, W, H).data;
    var N = W * H;
    // 1) 테두리 배경색 k-means (Lab, k=3)
    var bw = Math.max(4, Math.round(Math.min(W, H) * 0.015));
    var samples = [];
    for (var y = 0; y < H; y += 2) {
      for (var x = 0; x < W; x += 2) {
        if (x < bw || x >= W - bw || y < bw || y >= H - bw) {
          var i = (y * W + x) * 4;
          var lab = rgb2lab(d[i], d[i + 1], d[i + 2]);
          samples.push(lab);
        }
      }
    }
    if (samples.length < 20) return { ok: false, reason: 'no border' };
    var K = 3, centers = [];
    for (var k = 0; k < K; k++) centers.push(samples[Math.floor((k + 0.5) * samples.length / K)].slice());
    for (var it = 0; it < 6; it++) {
      var sums = [], cnt = [];
      for (k = 0; k < K; k++) { sums.push([0, 0, 0]); cnt.push(0); }
      for (var s = 0; s < samples.length; s++) {
        var best = 0, bd = 1e18;
        for (k = 0; k < K; k++) {
          var dd = (samples[s][0] - centers[k][0]) * (samples[s][0] - centers[k][0]) + (samples[s][1] - centers[k][1]) * (samples[s][1] - centers[k][1]) + (samples[s][2] - centers[k][2]) * (samples[s][2] - centers[k][2]);
          if (dd < bd) { bd = dd; best = k; }
        }
        sums[best][0] += samples[s][0]; sums[best][1] += samples[s][1]; sums[best][2] += samples[s][2]; cnt[best]++;
      }
      for (k = 0; k < K; k++) if (cnt[k] > 0) centers[k] = [sums[k][0] / cnt[k], sums[k][1] / cnt[k], sums[k][2] / cnt[k]];
    }
    // 2) 배경 클러스터와의 Lab 거리 → Otsu 이진화
    var dist = new Float32Array(N), hist = new Float64Array(128);
    for (var p = 0; p < N; p++) {
      var o = p * 4;
      var lp = rgb2lab(d[o], d[o + 1], d[o + 2]);
      var mn = 1e9;
      for (k = 0; k < K; k++) {
        var ddx = lp[0] - centers[k][0], ddy = lp[1] - centers[k][1], ddz = lp[2] - centers[k][2];
        var d3 = ddx * ddx + ddy * ddy + ddz * ddz;
        if (d3 < mn) mn = d3;
      }
      dist[p] = Math.sqrt(mn);
    }
    var maxD = 1; for (p = 0; p < N; p++) if (dist[p] > maxD) maxD = dist[p];
    for (p = 0; p < N; p++) hist[Math.min(127, Math.floor(dist[p] / maxD * 127))]++;
    var tIdx = otsu(hist, N), thr = (tIdx + 0.5) / 127 * maxD;
    var mask = new Uint8Array(N);
    for (p = 0; p < N; p++) mask[p] = dist[p] > thr ? 1 : 0;
    // 노이즈 제거용 open(r1) + close(r2): 순 형태 이동 0 (경계 외곽 부풀림 방지)
    mask = boxFilterMask(mask, W, H, 1, 'erode');
    mask = boxFilterMask(mask, W, H, 1, 'dilate');
    mask = boxFilterMask(mask, W, H, 2, 'dilate');
    mask = boxFilterMask(mask, W, H, 2, 'erode');
    // 3) 최대 연결성분(테두리 미접촉 우선)
    var labels = new Int32Array(N), compStats = [], cur = 0, queue = new Int32Array(N);
    for (p = 0; p < N; p++) {
      if (!mask[p] || labels[p]) continue;
      cur++; var head = 0, tail = 0; queue[tail++] = p; labels[p] = cur;
      var area = 0, minx = W, maxx = 0, miny = H, maxy = 0;
      while (head < tail) {
        var q = queue[head++]; var qx = q % W, qy = (q - qx) / W; area++;
        if (qx < minx) minx = qx; if (qx > maxx) maxx = qx; if (qy < miny) miny = qy; if (qy > maxy) maxy = qy;
        var nb = [q - 1, q + 1, q - W, q + W];
        if (qx === 0 || qx === W - 1) { nb[0] = -1; nb[1] = -1; }
        for (var t = 0; t < 4; t++) {
          var r = nb[t]; if (r < 0 || r >= N || labels[r] || !mask[r]) continue;
          if ((t === 0 && qx === 0) || (t === 1 && qx === W - 1)) continue;
          labels[r] = cur; queue[tail++] = r;
        }
      }
      compStats.push({ id: cur, area: area, minx: minx, maxx: maxx, miny: miny, maxy: maxy });
    }
    if (!compStats.length) return { ok: false, reason: 'no fg component' };
    var pick = null;
    for (var c = 0; c < compStats.length; c++) {
      var st = compStats[c];
      if (st.area < 0.05 * N) continue;
      var touch = (st.minx <= 1) + (st.miny <= 1) + (st.maxx >= W - 2) + (st.maxy >= H - 2);
      if (touch > 0) continue;
      if (!pick || st.area > pick.area) pick = st;
    }
    if (!pick) {
      for (c = 0; c < compStats.length; c++) if (!pick || compStats[c].area > pick.area) pick = compStats[c];
    }
    // 4) 경계점 → 볼록껍질 → 4각 피팅
    var boundary = [];
    for (p = 0; p < N; p++) {
      if (labels[p] !== pick.id) continue;
      var px = p % W, py = (p - px) / W;
      var isB = (px === 0 || py === 0 || px === W - 1 || py === H - 1 ||
        !mask[p - 1] || !mask[p + 1] || !mask[p - W] || !mask[p + W]);
      if (isB) boundary.push([px + 0.5, py + 0.5]);
    }
    if (boundary.length < 12) return { ok: false, reason: 'thin contour' };
    var hull = convexHull(boundary);
    if (hull.length < 4) return { ok: false, reason: 'hull' };
    var quadW = fitQuadFromHull(hull, W, H);
    var sx = ow / W, sy = oh / H;
    var quad = quadW.map(function (pt) { return { x: pt.x * sx, y: pt.y * sy }; });
    // 신뢰도: 사각형이 영상의 5~98% 차지 & 볼록
    var area = 0;
    for (var i2 = 0; i2 < 4; i2++) { var a2 = quad[i2], b2 = quad[(i2 + 1) % 4]; area += a2.x * b2.y - b2.x * a2.y; }
    area = Math.abs(area) / 2 / (ow * oh);
    return { ok: area > 0.05 && area < 0.98, quad: quad, area: area };
  };

  /* ─────────────────────────── 2) 자동 조명/색 정돈 ─────────────────────────── */
  function boxMeanPlane(src, W, H, r) {
    // summed-area table 기반 박스 평균. src: Float32Array(W*H). 반환 Float32Array
    var w1 = W + 1, sat = new Float64Array(w1 * (H + 1)), x, y;
    for (y = 0; y < H; y++) {
      var rowSum = 0, o = y * W, so = (y + 1) * w1, spo = y * w1;
      for (x = 0; x < W; x++) {
        rowSum += src[o + x];
        sat[so + x + 1] = sat[spo + x + 1] + rowSum;
      }
    }
    var out = new Float32Array(W * H);
    for (y = 0; y < H; y++) {
      var y0 = y - r < 0 ? 0 : y - r, y1 = y + r >= H ? H - 1 : y + r;
      var a0 = y0 * w1, a1 = (y1 + 1) * w1, oo = y * W;
      for (x = 0; x < W; x++) {
        var x0 = x - r < 0 ? 0 : x - r, x1 = x + r >= W ? W - 1 : x + r;
        var sum = sat[a1 + x1 + 1] - sat[a0 + x1 + 1] - sat[a1 + x0] + sat[a0 + x0];
        out[oo + x] = sum / ((x1 - x0 + 1) * (y1 - y0 + 1));
      }
    }
    return out;
  }

  /** 컬러 가이드 필터(He et al.) — 알파 경계를 이미지 색에 맞춰 부드럽게. */
  SolStudio.guidedFilter = function (r, g, b, p, W, H, radius, eps) {
    var N = W * H, i;
    var mR = boxMeanPlane(r, W, H, radius), mG = boxMeanPlane(g, W, H, radius), mB = boxMeanPlane(b, W, H, radius);
    var mP = boxMeanPlane(p, W, H, radius);
    function prod(a, c) { var o = new Float32Array(N); for (var k = 0; k < N; k++) o[k] = a[k] * c[k]; return o; }
    var mRP = boxMeanPlane(prod(r, p), W, H, radius), mGP = boxMeanPlane(prod(g, p), W, H, radius), mBP = boxMeanPlane(prod(b, p), W, H, radius);
    var mRR = boxMeanPlane(prod(r, r), W, H, radius), mGG = boxMeanPlane(prod(g, g), W, H, radius), mBB = boxMeanPlane(prod(b, b), W, H, radius);
    var mRG = boxMeanPlane(prod(r, g), W, H, radius), mRB = boxMeanPlane(prod(r, b), W, H, radius), mGB = boxMeanPlane(prod(g, b), W, H, radius);
    var aR = new Float32Array(N), aG = new Float32Array(N), aB = new Float32Array(N), bC = new Float32Array(N);
    for (i = 0; i < N; i++) {
      var s00 = mRR[i] - mR[i] * mR[i] + eps, s11 = mGG[i] - mG[i] * mG[i] + eps, s22 = mBB[i] - mB[i] * mB[i] + eps;
      var s01 = mRG[i] - mR[i] * mG[i], s02 = mRB[i] - mR[i] * mB[i], s12 = mGB[i] - mG[i] * mB[i];
      var c00 = s11 * s22 - s12 * s12, c01 = s02 * s12 - s01 * s22, c02 = s01 * s12 - s11 * s02;
      var c11 = s00 * s22 - s02 * s02, c12 = s01 * s02 - s00 * s12, c22 = s00 * s11 - s01 * s01;
      var det = s00 * c00 + s01 * c01 + s02 * c02;
      if (Math.abs(det) < 1e-12) det = 1e-12;
      var p0 = mRP[i] - mR[i] * mP[i], p1 = mGP[i] - mG[i] * mP[i], p2 = mBP[i] - mB[i] * mP[i];
      var q0 = (c00 * p0 + c01 * p1 + c02 * p2) / det;
      var q1 = (c01 * p0 + c11 * p1 + c12 * p2) / det;
      var q2 = (c02 * p0 + c12 * p1 + c22 * p2) / det;
      aR[i] = q0; aG[i] = q1; aB[i] = q2;
      bC[i] = mP[i] - (q0 * mR[i] + q1 * mG[i] + q2 * mB[i]);
    }
    var mA = boxMeanPlane(aR, W, H, radius), mAg = boxMeanPlane(aG, W, H, radius), mAb = boxMeanPlane(aB, W, H, radius), mBc = boxMeanPlane(bC, W, H, radius);
    var out = new Float32Array(N);
    for (i = 0; i < N; i++) {
      var v = mA[i] * r[i] + mAg[i] * g[i] + mAb[i] * b[i] + mBc[i];
      out[i] = v < 0 ? 0 : (v > 1 ? 1 : v);
    }
    return out;
  };

  var POLY2 = [[0, 0], [1, 0], [0, 1], [2, 0], [1, 1], [0, 2]]; // 1, x, y, x², xy, y²

  function fitPoly2IRLS(samples, weights, n) {
    // samples: {x,y,l} (x,y in [-1,1]), weights 초기 가중치
    var A = new Float64Array(n * n), b = new Float64Array(n), coef = new Float64Array(n), it, i, k;
    var w = new Float64Array(weights.length);
    for (i = 0; i < weights.length; i++) w[i] = weights[i];
    for (it = 0; it < 4; it++) {
      A.fill(0); b.fill(0);
      for (i = 0; i < samples.length; i++) {
        var wi = w[i]; if (!(wi > 1e-4)) continue;
        var s = samples[i], x = s.x, y = s.y;
        var basis = n > 3 ? [1, x, y, x * x, x * y, y * y] : [1, x, y];
        for (k = 0; k < n; k++) {
          var bk = basis[k] * wi;
          b[k] += bk * s.l;
          for (var m = k; m < n; m++) A[k * n + m] += bk * basis[m];
        }
      }
      for (k = 0; k < n; k++) for (var m2 = 0; m2 < k; m2++) A[k * n + m2] = A[m2 * n + k];
      var sol = solveLinear(A, b, n);
      if (!sol) break;
      var okFinite = true;
      for (k = 0; k < n; k++) if (!isFinite(sol[k])) { okFinite = false; break; }
      if (!okFinite) break;
      coef = sol;
      // 잔차 → 강건 가중치 (Huber식)
      var res = new Float64Array(samples.length), abs = [];
      for (i = 0; i < samples.length; i++) {
        var st = samples[i], xx = st.x, yy = st.y;
        var pred = coef[0] + coef[1] * xx + coef[2] * yy;
        if (n > 3) pred += coef[3] * xx * xx + coef[4] * xx * yy + coef[5] * yy * yy;
        res[i] = (st.l - pred) || 0; abs.push(Math.abs(res[i]));
      }
      abs.sort(function (a2, b2) { return a2 - b2; });
      var mad = abs[Math.floor(abs.length / 2)] || 1e-4, sc = 1.4826 * mad;
      for (i = 0; i < samples.length; i++) {
        var u = res[i] / (2.5 * sc);
        w[i] = weights[i] / (1 + u * u);
      }
    }
    return coef;
  }

  /**
   * 자동 조명 정돈 (제자리 계산 → 새 canvas 반환).
   * opts: { maskCanvas(알파 마스크, 선택), wb:'auto'|'off', wbStrength:0.70, flatten:0.85,
   *         targetP95:0.955, toneMaxGain:1.5, toneMinGain:0.72, sharpen:0.55, strength:1 }
   * bottle 모드: { flatten:0.55, toneMaxGain:1.25, toneMinGain:0.80, polyDeg:1 }
   */
  SolStudio.autoLevel = function (canvas, opts) {
    opts = opts || {};
    var W = canvas.width, H = canvas.height, N = W * H;
    var ctx = canvas.getContext('2d');
    var img = ctx.getImageData(0, 0, W, H), d = img.data, i;
    var wbMode = opts.wb || 'auto', wbStrength = opts.wbStrength != null ? opts.wbStrength : 0.70;
    var flatten = opts.flatten != null ? opts.flatten : 0.85;
    var targetP95 = opts.targetP95 != null ? opts.targetP95 : 0.955;
    var toneMin = opts.toneMinGain != null ? opts.toneMinGain : 0.72;
    var toneMax = opts.toneMaxGain != null ? opts.toneMaxGain : 1.5;
    var sharpen = opts.sharpen != null ? opts.sharpen : 0.55;
    var deg = opts.polyDeg != null ? opts.polyDeg : 2; // 1이면 평면(향수병), 2면 2차 곡면
    var strength = opts.strength != null ? opts.strength : 1;
    var maskData = opts.mask ? opts.mask.getContext('2d').getImageData(0, 0, W, H).data : null;
    var info = {};

    var lr = new Float32Array(N), lg = new Float32Array(N), lb = new Float32Array(N), lum = new Float32Array(N);
    var useMask = new Uint8Array(N), maskCount = 0;
    for (i = 0; i < N; i++) {
      var o = i * 4;
      var r = SRGB2LIN[d[o]], g = SRGB2LIN[d[o + 1]], b = SRGB2LIN[d[o + 2]];
      lr[i] = r; lg[i] = g; lb[i] = b;
      lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      var use = maskData ? (maskData[o + 3] > 127 ? 1 : 0) : 1;
      if (maskData && d[o + 3] < 128) use = 0;
      useMask[i] = use; if (use) maskCount++;
    }
    if (maskCount < 0.01 * N) { for (i = 0; i < N; i++) { useMask[i] = 1; } maskCount = N; }

    // 1) 화이트밸런스: 밝은 상위 10% 픽셀 평균 → 게인(±16% 제한, 채색 제품 보호 감쇠)
    if (wbMode === 'auto' && strength > 0) {
      var hb = new Float64Array(256);
      for (i = 0; i < N; i++) if (useMask[i]) hb[Math.min(255, Math.floor(Math.pow(lum[i], 1 / 2.2) * 255))]++;
      var p90 = histPercentiles(hb, maskCount, [90])[0] / 255;
      var thrB = Math.pow(p90, 2.2);
      var mr = 0, mg = 0, mb = 0, cntB = 0;
      for (i = 0; i < N; i++) if (useMask[i] && lum[i] > thrB) { mr += lr[i]; mg += lg[i]; mb += lb[i]; cntB++; }
      if (cntB > 50) {
        mr /= cntB; mg /= cntB; mb /= cntB;
        var mx = Math.max(mr, mg, mb), mn = Math.min(mr, mg, mb), ratio = mx / Math.max(mn, 1e-5);
        if (ratio <= 1.75) {
          var ref = (mr + mg + mb) / 3;
          var kStrength = ratio <= 1.2 ? wbStrength : wbStrength * Math.max(0, (1.75 - ratio) / 0.55);
          var gr = clamp(1 + (ref / Math.max(mr, 1e-4) - 1) * kStrength, 0.84, 1.18);
          var gg = clamp(1 + (ref / Math.max(mg, 1e-4) - 1) * kStrength, 0.84, 1.18);
          var gb = clamp(1 + (ref / Math.max(mb, 1e-4) - 1) * kStrength, 0.84, 1.18);
          for (i = 0; i < N; i++) { lr[i] *= gr; lg[i] *= gg; lb[i] *= gb; }
          info.wb = { applied: true, brightRatio: +ratio.toFixed(3), gains: [+gr.toFixed(3), +gg.toFixed(3), +gb.toFixed(3)] };
        } else info.wb = { applied: false, reason: 'bright pixels saturated', brightRatio: +ratio.toFixed(3) };
      }
    }
    // lum 재계산
    for (i = 0; i < N; i++) lum[i] = 0.2126 * lr[i] + 0.7152 * lg[i] + 0.0722 * lb[i];

    // 2) 조도 표면(다항식, log 휘도, IRLS): 중앙 휘도 구간만 초기 가중
    var lbins = new Float64Array(256), lmin = 1e9, lmax = -1e9;
    for (i = 0; i < N; i++) if (useMask[i]) { var ll = Math.log(Math.max(lum[i], 1e-4)); if (ll < lmin) lmin = ll; if (ll > lmax) lmax = ll; }
    for (i = 0; i < N; i++) if (useMask[i]) { var ll2 = Math.log(Math.max(lum[i], 1e-4)); lbins[Math.min(255, Math.floor((ll2 - lmin) / Math.max(1e-6, lmax - lmin) * 255))]++; }
    var pls = histPercentiles(lbins, maskCount, [12, 35, 85, 95]);
    var lp12 = lmin + pls[0] / 255 * (lmax - lmin), lp35 = lmin + pls[1] / 255 * (lmax - lmin);
    var lp85 = lmin + pls[2] / 255 * (lmax - lmin), lp95 = lmin + pls[3] / 255 * (lmax - lmin);
    var step = Math.max(1, Math.round(Math.sqrt(N / 6400)));
    var samples = [], weights = [];
    for (var y = step >> 1; y < H; y += step) {
      for (var x = step >> 1; x < W; x += step) {
        var p = y * W + x; if (!useMask[p]) continue;
        if (x < W * 0.01 || x > W * 0.99 || y < H * 0.01 || y > H * 0.99) continue;
        var lv = Math.log(Math.max(lum[p], 1e-4));
        var wlo = clamp((lv - lp12) / Math.max(1e-3, lp35 - lp12), 0, 1);
        var whi = clamp((lp95 - lv) / Math.max(1e-3, lp95 - lp85), 0, 1);
        var wt = wlo * whi;
        samples.push({ x: x / (W - 1) * 2 - 1, y: y / (H - 1) * 2 - 1, l: lv });
        weights.push(wt);
      }
    }
    var nT = deg === 1 ? 3 : 6;
    var coef = fitPoly2IRLS(samples, weights, nT);
    // 표면 평가 + 클립
    var surfLog = new Float32Array(N), sVals = [];
    for (y = 0; y < H; y++) {
      var ny = y / (H - 1) * 2 - 1;
      for (x = 0; x < W; x++) {
        var nx = x / (W - 1) * 2 - 1;
        var v = coef[0] + coef[1] * nx + coef[2] * ny;
        if (nT > 3) v += coef[3] * nx * nx + coef[4] * nx * ny + coef[5] * ny * ny;
        surfLog[y * W + x] = v;
      }
    }
    for (i = 0; i < N; i++) if (useMask[i]) sVals.push(surfLog[i]);
    sVals.sort(function (a, b) { return a - b; });
    var q2 = sVals[Math.floor(sVals.length * 0.02)], q98 = sVals[Math.floor(sVals.length * 0.97)];
    var medS = sVals[Math.floor(sVals.length * 0.5)];
    var gMin = opts.gainMin != null ? opts.gainMin : 0.45, gMax = opts.gainMax != null ? opts.gainMax : 2.2;
    for (i = 0; i < N; i++) {
      var s = clamp(surfLog[i], q2, q98) - medS;
      var gainI = clamp(Math.exp(-s), gMin, gMax);
      gainI = 1 + (gainI - 1) * flatten;
      lr[i] *= gainI; lg[i] *= gainI; lb[i] *= gainI;
    }
    info.illumination = {
      flatten: flatten, deg: deg,
      surfaceStops: +((Math.log(2) * 0) + (q98 - q2) / Math.LN2).toFixed(2)
    };

    // 3) 하이라이트 롤오프 + 노출(p95) 정돈
    var knee = 0.94, roll = 0.06;
    function rolloff(v) { return v > knee ? knee + roll * Math.tanh((v - knee) / roll) : v; }
    for (i = 0; i < N; i++) { lr[i] = rolloff(Math.max(0, lr[i])); lg[i] = rolloff(Math.max(0, lg[i])); lb[i] = rolloff(Math.max(0, lb[i])); }
    var hb2 = new Float64Array(256);
    for (i = 0; i < N; i++) {
      var L2 = 0.2126 * lr[i] + 0.7152 * lg[i] + 0.0722 * lb[i];
      hb2[Math.min(255, Math.floor(Math.sqrt(clamp(L2, 0, 1)) * 255))]++;
    }
    var p95lin = Math.pow(histPercentiles(hb2, N, [95])[0] / 255, 2);
    var targetLin = Math.pow((targetP95 + 0.055) / 1.055, 2.4);
    var tGain = clamp(targetLin / Math.max(p95lin, 1e-5), toneMin, toneMax);
    for (i = 0; i < N; i++) { lr[i] = rolloff(clamp(lr[i] * tGain, 0, 2)); lg[i] = rolloff(clamp(lg[i] * tGain, 0, 2)); lb[i] = rolloff(clamp(lb[i] * tGain, 0, 2)); }
    info.tone = { p95lin: +p95lin.toFixed(4), gain: +tGain.toFixed(3) };

    // 4) sRGB로 + 언샤프(휘도)
    var outR = new Float32Array(N), outG = new Float32Array(N), outB = new Float32Array(N), Y = new Float32Array(N);
    for (i = 0; i < N; i++) {
      outR[i] = lin2srgb(clamp(lr[i], 0, 1)); outG[i] = lin2srgb(clamp(lg[i], 0, 1)); outB[i] = lin2srgb(clamp(lb[i], 0, 1));
      Y[i] = 0.2126 * outR[i] + 0.7152 * outG[i] + 0.0722 * outB[i];
    }
    if (sharpen > 0) {
      var Yb = boxMeanPlane(Y, W, H, 1); Yb = boxMeanPlane(Yb, W, H, 1); Yb = boxMeanPlane(Yb, W, H, 1); // ≈ σ1.2 가우시안 근사
      for (i = 0; i < N; i++) {
        var hp = Y[i] - Yb[i];
        if (Math.abs(hp) < 1.2 / 255) continue;
        hp = clamp(hp * sharpen, -0.08, 0.08);
        var ratio = (Y[i] + hp) / Math.max(Y[i], 1e-3);
        outR[i] = clamp(outR[i] * ratio, 0, 1); outG[i] = clamp(outG[i] * ratio, 0, 1); outB[i] = clamp(outB[i] * ratio, 0, 1);
      }
    }
    if (strength < 1) {
      for (i = 0; i < N; i++) {
        var o2 = i * 4; var ar = d[o2] / 255, ag = d[o2 + 1] / 255, ab = d[o2 + 2] / 255;
        outR[i] = ar + (outR[i] - ar) * strength; outG[i] = ag + (outG[i] - ag) * strength; outB[i] = ab + (outB[i] - ab) * strength;
      }
    }
    for (i = 0; i < N; i++) {
      var o3 = i * 4;
      d[o3] = outR[i] * 255 + 0.5; d[o3 + 1] = outG[i] * 255 + 0.5; d[o3 + 2] = outB[i] * 255 + 0.5;
    }
    var outC = makeCanvas(W, H);
    outC.getContext('2d').putImageData(img, 0, 0);
    return { canvas: outC, info: info };
  };

  /* ─────────────────────────── 3) 배경 정리(누끼) ─────────────────────────── */
  /**
   * 클래식 누끼: 테두리 배경색 모델(Lab k-means) → 거리 이진화 → 최대 연결성분 →
   * 가이드 필터 알파(부드러운 안티앨리어싱) → 경계 색 번짐 제거(decontamination).
   * 깨끗한 단색/평면 배경(벽·침대시트·테이블)에 강하고, 어수선한 배경·투명 유리는
   * 챗의 studio_cutout.py(rembg)를 권장. opts: { tolerance: 22, softEdge: true, featherPx: 2 }
   */
  SolStudio.cutout = function (canvas, opts) {
    opts = opts || {};
    var W = canvas.width, H = canvas.height, N = W * H;
    var ctx = canvas.getContext('2d');
    var img = ctx.getImageData(0, 0, W, H), d = img.data, i, x, y;
    var tolOpt = opts.tolerance != null ? opts.tolerance : 'auto';
    // 1) 테두리 k-means(Lab, k=3)
    var bw = Math.max(4, Math.round(Math.min(W, H) * 0.015));
    var samples = [];
    for (y = 0; y < H; y += 2) for (x = 0; x < W; x += 2) {
      if (x < bw || x >= W - bw || y < bw || y >= H - bw) {
        var o = (y * W + x) * 4;
        if (d[o + 3] > 128) samples.push(rgb2lab(d[o], d[o + 1], d[o + 2]));
      }
    }
    if (samples.length < 20) return { ok: false, reason: 'no border samples' };
    var K = 3, centers = [];
    for (var k = 0; k < K; k++) centers.push(samples[Math.floor((k + 0.5) * samples.length / K)].slice());
    for (var it = 0; it < 6; it++) {
      var sums = [], cnt = [];
      for (k = 0; k < K; k++) { sums.push([0, 0, 0]); cnt.push(0); }
      for (var s = 0; s < samples.length; s++) {
        var best = 0, bd = 1e18;
        for (k = 0; k < K; k++) {
          var dd = (samples[s][0] - centers[k][0]) * (samples[s][0] - centers[k][0]) + (samples[s][1] - centers[k][1]) * (samples[s][1] - centers[k][1]) + (samples[s][2] - centers[k][2]) * (samples[s][2] - centers[k][2]);
          if (dd < bd) { bd = dd; best = k; }
        }
        sums[best][0] += samples[s][0]; sums[best][1] += samples[s][1]; sums[best][2] += samples[s][2]; cnt[best]++;
      }
      for (k = 0; k < K; k++) if (cnt[k] > 0) centers[k] = [sums[k][0] / cnt[k], sums[k][1] / cnt[k], sums[k][2] / cnt[k]];
    }
    // 2) 거리 맵 + 임계값(테두리 거리 분포의 97%)
    var dist = new Float32Array(N);
    for (i = 0; i < N; i++) {
      var o2 = i * 4; var lp = rgb2lab(d[o2], d[o2 + 1], d[o2 + 2]);
      var mn = 1e9;
      for (k = 0; k < K; k++) {
        var ex = lp[0] - centers[k][0], ey = lp[1] - centers[k][1], ez = lp[2] - centers[k][2];
        var d3 = ex * ex + ey * ey + ez * ez; if (d3 < mn) mn = d3;
      }
      dist[i] = Math.sqrt(mn);
    }
    var bdArr = [];
    for (y = 0; y < H; y += 3) for (x = 0; x < W; x += 3) {
      if (x < bw || x >= W - bw || y < bw || y >= H - bw) bdArr.push(dist[y * W + x]);
    }
    bdArr.sort(function (a, b) { return a - b; });
    var thr;
    if (tolOpt === 'auto') {
      // 자동 임계값: 영상 전체 거리 분포의 Otsu (파스텔 제품 + 비슷한 파스텔 배경도 분리)
      var maxD2 = 1; for (i = 0; i < N; i++) if (dist[i] > maxD2) maxD2 = dist[i];
      var dhist = new Float64Array(96);
      for (i = 0; i < N; i++) dhist[Math.min(95, Math.floor(dist[i] / maxD2 * 95))]++;
      var tIdx = otsu(dhist, N);
      thr = clamp((tIdx + 0.5) / 95 * maxD2, 4, 24);
    } else {
      thr = Math.max(+tolOpt, bdArr[Math.floor(bdArr.length * 0.97)] * 1.1);
    }
    var fg = new Uint8Array(N);
    for (i = 0; i < N; i++) fg[i] = (dist[i] > thr || d[i * 4 + 3] < 128) ? 1 : 0;
    // open(r1)+close(r2): 순 형태 이동 0 (누끼가 외곽으로 불어나지 않게)
    fg = boxFilterMask(fg, W, H, 1, 'erode');
    fg = boxFilterMask(fg, W, H, 1, 'dilate');
    fg = boxFilterMask(fg, W, H, 2, 'dilate');
    fg = boxFilterMask(fg, W, H, 2, 'erode');
    // 3) 최대 연결성분
    var labels = new Int32Array(N), comps = [], cur = 0, queue = new Int32Array(N);
    for (i = 0; i < N; i++) {
      if (!fg[i] || labels[i]) continue;
      cur++; var head = 0, tail = 0; queue[tail++] = i; labels[i] = cur;
      var area = 0, minx = W, maxx = 0, miny = H, maxy = 0;
      while (head < tail) {
        var q = queue[head++], qx = q % W, qy = (q - qx) / W; area++;
        if (qx < minx) minx = qx; if (qx > maxx) maxx = qx; if (qy < miny) miny = qy; if (qy > maxy) maxy = qy;
        if (qx > 0 && fg[q - 1] && !labels[q - 1]) { labels[q - 1] = cur; queue[tail++] = q - 1; }
        if (qx < W - 1 && fg[q + 1] && !labels[q + 1]) { labels[q + 1] = cur; queue[tail++] = q + 1; }
        if (qy > 0 && fg[q - W] && !labels[q - W]) { labels[q - W] = cur; queue[tail++] = q - W; }
        if (qy < H - 1 && fg[q + W] && !labels[q + W]) { labels[q + W] = cur; queue[tail++] = q + W; }
      }
      comps.push({ id: cur, area: area, minx: minx, maxx: maxx, miny: miny, maxy: maxy });
    }
    if (!comps.length) return { ok: false, reason: 'no foreground' };
    var pick = null, c;
    for (c = 0; c < comps.length; c++) {
      var st = comps[c]; if (st.area < 0.01 * N) continue;
      var touch = (st.minx <= 1) + (st.miny <= 1) + (st.maxx >= W - 2) + (st.maxy >= H - 2);
      if (touch > 0) continue;
      if (!pick || st.area > pick.area) pick = st;
    }
    if (!pick) {
      // 전경 성분이 모두 화면 테두리에 닿으면(예: 배경 물체가 붙어버린 사진) 자동 누끼를 포기
      return { ok: false, reason: 'foreground touches border' };
    }
    var keep = new Uint8Array(N);
    for (i = 0; i < N; i++) if (labels[i] === pick.id) keep[i] = 1;
    // 얇은 다리로 붙어온 주변 물체(예: 향수병 옆 다른 물체) 분리: erode(r) → 최대 성분만 → dilate(r) ∩ keep
    var erBridge = boxFilterMask(keep, W, H, 4, 'erode');
    var n2 = 0, lab2 = new Int32Array(N), best2 = 0, best2Area = 0;
    for (i = 0; i < N; i++) {
      if (!erBridge[i] || lab2[i]) continue;
      n2++; var h2 = 0, t2 = 0; queue[t2++] = i; lab2[i] = n2; var a2 = 0;
      while (h2 < t2) {
        var q3 = queue[h2++], qx3 = q3 % W, qy3 = (q3 - qx3) / W; a2++;
        if (qx3 > 0 && erBridge[q3 - 1] && !lab2[q3 - 1]) { lab2[q3 - 1] = n2; queue[t2++] = q3 - 1; }
        if (qx3 < W - 1 && erBridge[q3 + 1] && !lab2[q3 + 1]) { lab2[q3 + 1] = n2; queue[t2++] = q3 + 1; }
        if (qy3 > 0 && erBridge[q3 - W] && !lab2[q3 - W]) { lab2[q3 - W] = n2; queue[t2++] = q3 - W; }
        if (qy3 < H - 1 && erBridge[q3 + W] && !lab2[q3 + W]) { lab2[q3 + W] = n2; queue[t2++] = q3 + W; }
      }
      if (a2 > best2Area) { best2Area = a2; best2 = n2; }
    }
    if (best2 > 0) {
      var core = new Uint8Array(N);
      for (i = 0; i < N; i++) if (lab2[i] === best2) core[i] = 1;
      var grown = boxFilterMask(core, W, H, 4, 'dilate');
      for (i = 0; i < N; i++) keep[i] = (grown[i] && keep[i]) ? 1 : 0;
    }
    // 4) 내부 구멍(작은 것) 메우기: 테두리에서 배경 플러드필
    var outside = new Uint8Array(N), q2 = new Int32Array(N), hd = 0, tl = 0;
    for (x = 0; x < W; x++) { var top = x, bot = (H - 1) * W + x; if (!keep[top] && !outside[top]) { outside[top] = 1; q2[tl++] = top; } if (!keep[bot] && !outside[bot]) { outside[bot] = 1; q2[tl++] = bot; } }
    for (y = 0; y < H; y++) { var le = y * W, ri = y * W + W - 1; if (!keep[le] && !outside[le]) { outside[le] = 1; q2[tl++] = le; } if (!keep[ri] && !outside[ri]) { outside[ri] = 1; q2[tl++] = ri; } }
    while (hd < tl) {
      var p2 = q2[hd++], px2 = p2 % W, py2 = (p2 - px2) / W;
      if (px2 > 0 && !keep[p2 - 1] && !outside[p2 - 1]) { outside[p2 - 1] = 1; q2[tl++] = p2 - 1; }
      if (px2 < W - 1 && !keep[p2 + 1] && !outside[p2 + 1]) { outside[p2 + 1] = 1; q2[tl++] = p2 + 1; }
      if (py2 > 0 && !keep[p2 - W] && !outside[p2 - W]) { outside[p2 - W] = 1; q2[tl++] = p2 - W; }
      if (py2 < H - 1 && !keep[p2 + W] && !outside[p2 + W]) { outside[p2 + W] = 1; q2[tl++] = p2 + W; }
    }
    var holes = new Uint8Array(N), holesList = [], hlab = new Int32Array(N), hcur = 0;
    for (i = 0; i < N; i++) {
      if (keep[i] || outside[i] || holes[i]) continue;
      hcur++; var hh = 0, tt = 0; queue[tt++] = i; holes[i] = 1; hlab[i] = hcur; var harea = 0;
      while (hh < tt) {
        var pp = queue[hh++], ppx = pp % W, ppy = (pp - ppx) / W; harea++;
        if (ppx > 0 && !keep[pp - 1] && !outside[pp - 1] && !holes[pp - 1]) { holes[pp - 1] = 1; hlab[pp - 1] = hcur; queue[tt++] = pp - 1; }
        if (ppx < W - 1 && !keep[pp + 1] && !outside[pp + 1] && !holes[pp + 1]) { holes[pp + 1] = 1; hlab[pp + 1] = hcur; queue[tt++] = pp + 1; }
        if (ppy > 0 && !keep[pp - W] && !outside[pp - W] && !holes[pp - W]) { holes[pp - W] = 1; hlab[pp - W] = hcur; queue[tt++] = pp - W; }
        if (ppy < H - 1 && !keep[pp + W] && !outside[pp + W] && !holes[pp + W]) { holes[pp + W] = 1; hlab[pp + W] = hcur; queue[tt++] = pp + W; }
      }
      holesList.push({ id: hcur, area: harea });
    }
    for (i = 0; i < N; i++) {
      if (holes[i]) {
        for (var hl = 0; hl < holesList.length; hl++) {
          if (holesList[hl].id === hlab[i] && holesList[hl].area < 0.02 * N) { keep[i] = 1; break; }
        }
      }
    }
    // 5) 알파 초기값(소프트 거리 기반) + 가이드 필터
    var a0 = new Float32Array(N);
    for (i = 0; i < N; i++) {
      if (!keep[i]) { a0[i] = 0; continue; }
      // 경계 부근은 거리맵을 이용해 부드럽게(안쪽 깊은 곳은 1)
      var soft = clamp((dist[i] - thr * 0.85) / Math.max(4, thr * 0.5), 0, 1);
      a0[i] = soft;
    }
    // 확실 전경(3px 침식)
    var er = boxFilterMask(keep, W, H, 2, 'erode');
    for (i = 0; i < N; i++) if (er[i]) a0[i] = 1;
    // 가이드 필터용 정규화 RGB
    var rN = new Float32Array(N), gN = new Float32Array(N), bN = new Float32Array(N);
    for (i = 0; i < N; i++) { var o3 = i * 4; rN[i] = d[o3] / 255; gN[i] = d[o3 + 1] / 255; bN[i] = d[o3 + 2] / 255; }
    var gAlpha = SolStudio.guidedFilter(rN, gN, bN, a0, W, H, 5, 2e-3);
    // 트라이맵 결합
    var dil = boxFilterMask(keep, W, H, 2, 'dilate');
    for (i = 0; i < N; i++) {
      if (!dil[i]) gAlpha[i] = 0;
      else if (er[i]) gAlpha[i] = 1;
    }
    // 약한 잔털 정리
    for (i = 0; i < N; i++) gAlpha[i] = clamp((gAlpha[i] - 0.02) / 0.96, 0, 1);
    // 6) 경계 색 번짐 제거(decontamination)
    var alphaOut = gAlpha;
    var outR = new Float32Array(N), outG = new Float32Array(N), outB = new Float32Array(N);
    for (i = 0; i < N; i++) { outR[i] = rN[i]; outG[i] = gN[i]; outB[i] = bN[i]; }
    var bgW = new Float32Array(N), fgW = new Float32Array(N);
    for (i = 0; i < N; i++) { bgW[i] = alphaOut[i] < 0.02 ? 1 : 0; fgW[i] = alphaOut[i] > 0.98 ? 1 : 0; }
    var rb = 9;
    var denB = boxMeanPlane(bgW, W, H, rb), denF = boxMeanPlane(fgW, W, H, rb);
    var Br = boxMeanPlane((function () { var t = new Float32Array(N); for (var j = 0; j < N; j++) t[j] = rN[j] * bgW[j]; return t; })(), W, H, rb);
    var Bg = boxMeanPlane((function () { var t = new Float32Array(N); for (var j = 0; j < N; j++) t[j] = gN[j] * bgW[j]; return t; })(), W, H, rb);
    var Bb = boxMeanPlane((function () { var t = new Float32Array(N); for (var j = 0; j < N; j++) t[j] = bN[j] * bgW[j]; return t; })(), W, H, rb);
    var Fr = boxMeanPlane((function () { var t = new Float32Array(N); for (var j = 0; j < N; j++) t[j] = rN[j] * fgW[j]; return t; })(), W, H, rb);
    var Fg = boxMeanPlane((function () { var t = new Float32Array(N); for (var j = 0; j < N; j++) t[j] = gN[j] * fgW[j]; return t; })(), W, H, rb);
    var Fb = boxMeanPlane((function () { var t = new Float32Array(N); for (var j = 0; j < N; j++) t[j] = bN[j] * fgW[j]; return t; })(), W, H, rb);
    for (i = 0; i < N; i++) {
      var a = alphaOut[i];
      if (a > 0.02 && a < 0.98) {
        var db = Math.max(denB[i], 1e-4), df = Math.max(denF[i], 1e-4);
        var bx = Br[i] / db, by = Bg[i] / db, bz = Bb[i] / db;
        var fx = Fr[i] / df, fy = Fg[i] / df, fz = Fb[i] / df;
        var aa = Math.max(a, 0.25);
        var er2 = clamp((rN[i] - (1 - a) * bx) / aa, 0, 1), eg = clamp((gN[i] - (1 - a) * by) / aa, 0, 1), eb = clamp((bN[i] - (1 - a) * bz) / aa, 0, 1);
        var bl = clamp((a - 0.08) / 0.25, 0, 1);
        outR[i] = er2 * bl + fx * (1 - bl); outG[i] = eg * bl + fy * (1 - bl); outB[i] = eb * bl + fz * (1 - bl);
      } else if (a <= 0.02) {
        var db2 = Math.max(denF[i], 1e-4);
        // 완전 투명 영역 색은 국소 전경색으로(리샘플 시 검은 테두리 방지)
        outR[i] = Fr[i] / db2; outG[i] = Fg[i] / db2; outB[i] = Fb[i] / db2;
      }
    }
    var outC = makeCanvas(W, H), octx = outC.getContext('2d');
    var oimg = octx.createImageData(W, H), od = oimg.data;
    for (i = 0; i < N; i++) {
      var oo = i * 4;
      od[oo] = outR[i] * 255 + 0.5; od[oo + 1] = outG[i] * 255 + 0.5; od[oo + 2] = outB[i] * 255 + 0.5;
      od[oo + 3] = alphaOut[i] * 255 + 0.5;
    }
    octx.putImageData(oimg, 0, 0);
    var fgPct = 0; for (i = 0; i < N; i++) if (alphaOut[i] > 0.5) fgPct++;
    var solidComp = pick.area / Math.max(1, (pick.maxx - pick.minx + 1) * (pick.maxy - pick.miny + 1));
    var info = { fgPct: +(fgPct / N * 100).toFixed(2), thr: +thr.toFixed(2), solidComp: +solidComp.toFixed(3) };
    // 불규칙 마스크(주변 물체가 엉겨 붙은 경우) 자동 거부
    if (solidComp < 0.52) return { ok: false, reason: 'irregular mask (solidComp=' + solidComp.toFixed(2) + ')' };
    return { ok: true, canvas: outC, info: info };
  };

  /* ─────────────────────────── 4) 트림 · 합성 · 리사이즈 · 내보내기 ─────────────────────────── */
  SolStudio.trim = function (canvas, opts) {
    opts = opts || {};
    var padFrac = opts.padFrac != null ? opts.padFrac : 0.02;
    var minPad = opts.minPad != null ? opts.minPad : 8;
    var W = canvas.width, H = canvas.height;
    var d = canvas.getContext('2d').getImageData(0, 0, W, H).data;
    var minX = W, minY = H, maxX = -1, maxY = -1;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (d[(y * W + x) * 4 + 3] > 6) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < minX) return canvas;
    var bw = maxX - minX + 1, bh = maxY - minY + 1;
    if (bw >= W - 2 && bh >= H - 2) return canvas;
    var pad = Math.max(minPad, Math.round(Math.max(bw, bh) * padFrac));
    var x0 = Math.max(0, minX - pad), y0 = Math.max(0, minY - pad), x1 = Math.min(W, maxX + 1 + pad), y1 = Math.min(H, maxY + 1 + pad);
    var out = makeCanvas(x1 - x0, y1 - y0);
    out.getContext('2d').drawImage(canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
    return out;
  };

  function blurAlphaCanvas(aCanvas, radius) {
    // 저해상도 다운샘플 + 반복 박스 블러로 알파만 부드럽게
    var W = aCanvas.width, H = aCanvas.height;
    var sw = Math.max(8, Math.round(W / 4)), sh = Math.max(8, Math.round(H / 4));
    var small = makeCanvas(sw, sh), sctx = small.getContext('2d');
    sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(aCanvas, 0, 0, sw, sh);
    var sd = sctx.getImageData(0, 0, sw, sh), p = new Float32Array(sw * sh);
    for (var i = 0; i < sw * sh; i++) p[i] = sd.data[i * 4 + 3] / 255;
    var r = Math.max(1, Math.round(radius / 4));
    for (var k = 0; k < 3; k++) p = boxMeanPlane(p, sw, sh, r);
    for (i = 0; i < sw * sh; i++) { var a = clamp(p[i], 0, 1); sd.data[i * 4] = 0; sd.data[i * 4 + 1] = 0; sd.data[i * 4 + 2] = 0; sd.data[i * 4 + 3] = a * 255; }
    sctx.putImageData(sd, 0, 0);
    var big = makeCanvas(W, H), bctx = big.getContext('2d');
    bctx.imageSmoothingEnabled = true; bctx.imageSmoothingQuality = 'high';
    bctx.drawImage(small, 0, 0, W, H);
    return big;
  }

  /**
   * 스튜디오 마감: 투명 유지 또는 아이보리 스튜디오 카드 + 부드러운 접촉 그림자.
   * opts: { bg:'transparent' | '#FBF8F2', shadow:'none'|'soft', padFrac:0.08 }
   */
  SolStudio.compose = function (canvas, opts) {
    opts = opts || {};
    var bg = opts.bg || 'transparent';
    var shadow = opts.shadow || 'none';
    var W = canvas.width, H = canvas.height;
    var pad = Math.round(Math.max(W, H) * (bg !== 'transparent' || shadow !== 'none' ? (opts.padFrac != null ? opts.padFrac : 0.08) : 0));
    var out = makeCanvas(W + pad * 2, H + pad * 2), ctx = out.getContext('2d');
    if (bg !== 'transparent') {
      // 은은한 스튜디오 스포트라이트
      var cx = out.width / 2, cy = out.height * 0.46;
      var grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(out.width, out.height) * 0.72);
      grad.addColorStop(0, shade(bg, 1.05));
      grad.addColorStop(0.6, bg);
      grad.addColorStop(1, shade(bg, 0.93));
      ctx.fillStyle = grad; ctx.fillRect(0, 0, out.width, out.height);
    }
    if (shadow === 'soft') {
      var aC = makeCanvas(out.width, out.height);
      aC.getContext('2d').drawImage(canvas, pad + Math.round(0.03 * W), pad + Math.round(0.035 * H));
      var bl = blurAlphaCanvas(aC, Math.max(6, Math.max(W, H) * 0.035));
      ctx.save(); ctx.globalAlpha = 0.30; ctx.drawImage(bl, 0, 0); ctx.restore();
    }
    ctx.drawImage(canvas, pad, pad);
    return out;
  };
  function shade(hex, f) {
    var h = (hex || '#FBF8F2').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    function c(v) { return Math.round(clamp(v * f, 0, 255)); }
    return 'rgb(' + c(r) + ',' + c(g) + ',' + c(b) + ')';
  }

  SolStudio.resize = function (canvas, maxEdge) {
    var W = canvas.width, H = canvas.height;
    var s = Math.min(1, maxEdge / Math.max(W, H));
    if (s >= 1) return canvas;
    var out = makeCanvas(W * s, H * s), ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, out.width, out.height);
    return out;
  };

  /** WebP 인코딩 지원 감지 (Safari 구버전은 PNG로 폴백) */
  SolStudio.supportsWebp = function () {
    try {
      var c = makeCanvas(1, 1);
      return c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (e) { return false; }
  };

  /** canvas → dataURL. opts: { format:'auto'|'webp'|'png'|'jpeg', quality:0.92 } */
  SolStudio.encode = function (canvas, opts) {
    opts = opts || {};
    var fmt = opts.format || 'auto';
    if (fmt === 'auto') fmt = SolStudio.supportsWebp() ? 'webp' : 'png';
    if (fmt === 'jpeg') {
      // JPEG는 알파를 못 담으므로 아이보리 배경 합성
      var flat = makeCanvas(canvas.width, canvas.height), fctx = flat.getContext('2d');
      fctx.fillStyle = opts.flatBg || '#FBF8F2'; fctx.fillRect(0, 0, flat.width, flat.height); fctx.drawImage(canvas, 0, 0);
      return flat.toDataURL('image/jpeg', opts.quality || 0.9);
    }
    if (fmt === 'webp') return canvas.toDataURL('image/webp', opts.quality || 0.92);
    return canvas.toDataURL('image/png');
  };

  /** 앱 저장 예산(기본 380,000자)에 맞춰 품질·해상도를 낮춰가며 dataURL 생성 */
  SolStudio.encodeWithinBudget = function (canvas, opts) {
    opts = opts || {};
    var budget = opts.budget || 380000;
    var maxEdge = opts.maxEdge || 760;
    var c = SolStudio.resize(canvas, maxEdge);
    var fmt = opts.format || 'auto';
    if (fmt === 'auto') fmt = SolStudio.supportsWebp() ? 'webp' : 'png';
    var last = null;
    var qualities = [0.92, 0.85, 0.78, 0.70];
    for (var q = 0; q < qualities.length; q++) {
      var url = SolStudio.encode(c, { format: fmt, quality: qualities[q], flatBg: opts.flatBg });
      last = url;
      if (url.length <= budget) return { dataUrl: url, width: c.width, height: c.height, quality: qualities[q], format: fmt };
    }
    var c2 = SolStudio.resize(c, Math.round(maxEdge * 0.75));
    var url2 = SolStudio.encode(c2, { format: fmt, quality: 0.72, flatBg: opts.flatBg });
    return { dataUrl: url2, width: c2.width, height: c2.height, quality: 0.72, format: fmt };
  };

  /* ─────────────────────────── 5) 통합 흐름 ─────────────────────────── */
  /**
   * 사진 한 장 → 스튜디오 제품컷. mode:
   *   'flat'   : 평면 제품(북커버·파우치) — quad(4점) 있으면 원근 펴기, 없으면 suggestQuad 시도
   *   'object' : 발레복·소품 — 자동 조명 + (선택)누끼
   *   'bottle' : 향수병 — 보수적 조명 + 누끼, 기본 최대 1000px(향수장 규격)
   * opts: { mode, quad, cutout:true, bg:'transparent'|'#FBF8F2', shadow:'none'|'soft',
   *         maxEdge, workEdge:1400, tolerance:22, budget:0(무제한)|380000, format:'auto' }
   * 반환 Promise<{ canvas, dataUrl, meta }>
   */
  SolStudio.studioFlow = function (imgOrCanvas, opts) {
    opts = opts || {};
    return new Promise(function (resolve, reject) {
      try {
        var t0 = now();
        var mode = opts.mode || 'object';
        var work = fitCanvas(toCanvas(imgOrCanvas), opts.workEdge || 1400);
        var meta = { mode: mode, steps: [] };
        var cur = work;
        // 1) 평면: 원근 펴기
        if (mode === 'flat') {
          var quad = opts.quad;
          if (!quad && opts.autoQuad !== false) {
            var sg = SolStudio.suggestQuad(work);
            meta.suggest = { ok: sg.ok, reason: sg.reason, area: sg.area };
            if (sg.ok) quad = sg.quad;
          }
          if (quad) {
            quad = SolStudio.orderQuad(quad);
            var sides = quadSides(quad);
            var outW = Math.round(sides.w), outH = Math.round(sides.h);
            if (opts.aspect) outH = Math.round(outW / opts.aspect);
            var cap = Math.min(1, (opts.workEdge || 1400) / Math.max(outW, outH));
            var warped = SolStudio.warpPerspective(work, quad, Math.round(outW * cap), Math.round(outH * cap));
            if (warped) { cur = warped; meta.warped = { w: cur.width, h: cur.height }; meta.quad = quad; }
            meta.steps.push('warp');
          }
        }
        // 2) 조명 정돈
        var lvlOpts = {};
        if (mode === 'bottle') { lvlOpts.flatten = 0.55; lvlOpts.toneMinGain = 0.80; lvlOpts.toneMaxGain = 1.25; lvlOpts.polyDeg = 1; lvlOpts.wbStrength = 0.5; }
        else if (mode === 'flat') { lvlOpts.flatten = 0.85; lvlOpts.wbStrength = 0.70; }
        else { lvlOpts.flatten = 0.85; lvlOpts.wbStrength = 0.70; }
        if (opts.wb) lvlOpts.wb = opts.wb;
        if (opts.flatten != null) lvlOpts.flatten = opts.flatten;
        if (opts.sharpen != null) lvlOpts.sharpen = opts.sharpen;
        if (opts.level !== false) {
          var lv = SolStudio.autoLevel(cur, lvlOpts);
          cur = lv.canvas; meta.level = lv.info; meta.steps.push('level');
        }
        // 3) 누끼
        var useCut = opts.cutout !== false;
        if (mode === 'flat') {
          if (!useCut && opts.bg === 'transparent') opts.bg = '#FBF8F2';
        } else if (useCut) {
          var cut = SolStudio.cutout(cur, { tolerance: opts.tolerance });
          var goodCut = cut.ok && cut.info && cut.info.fgPct >= 1.5 && cut.info.fgPct <= 92;
          if (goodCut) { cur = cut.canvas; meta.cutout = cut.info; meta.steps.push('cutout'); }
          else {
            meta.cutout = { ok: false, reason: cut.ok ? ('fgPct=' + cut.info.fgPct + '% (배경/제품 구분 불확실)') : cut.reason };
            // 누끼 실패 시: 투명 배경은 아이보리 스튜디오 카드로 자동 폴백
            if (!opts.bg || opts.bg === 'transparent') { opts = Object.assign({}, opts, { bg: '#FBF8F2', shadow: opts.shadow || 'soft' }); meta.fallbackBg = true; }
          }
        }
        // 4) 마감·트림·리사이즈
        var composed = cur;
        if (opts.bg && opts.bg !== 'transparent' && opts.bg !== undefined) {
          composed = SolStudio.compose(cur, { bg: opts.bg, shadow: opts.shadow || 'none', padFrac: opts.padFrac });
          meta.steps.push('compose');
        } else if (mode !== 'flat' && useCut) {
          composed = SolStudio.trim(cur, { padFrac: opts.padFrac != null ? opts.padFrac : 0.02 });
        }
        var maxEdge = opts.maxEdge || (mode === 'bottle' ? 1000 : 1200);
        composed = SolStudio.resize(composed, maxEdge);
        var res = { canvas: composed, meta: meta };
        if (opts.budget) {
          var enc = SolStudio.encodeWithinBudget(composed, { budget: opts.budget, maxEdge: maxEdge, format: opts.format, flatBg: opts.flatBg });
          res.dataUrl = enc.dataUrl; res.encode = enc;
        } else {
          var url = SolStudio.encode(composed, { format: opts.format || 'auto', quality: opts.quality || 0.92, flatBg: opts.flatBg });
          res.dataUrl = url;
        }
        meta.elapsedMs = Math.round(now() - t0);
        meta.size = [composed.width, composed.height];
        resolve(res);
      } catch (e) { reject(e); }
    });
  };

  global.SolStudio = SolStudio;
})(typeof window !== 'undefined' ? window : this);

(function () {
  'use strict';
  var SolStudio = window.SolStudio;

  var DATA = window.SOL_ROOM_DATA || { perfumes: [], gallery: {}, balletItems: [], balletWishes: [], atelierItems: [] };
  var GEO = window.SOL_GEO || {};

  /* 듀얼 레이아웃: 가로(wide, 16:9) ↔ 세로(tall, 9:16). data-layout 속성은 index.html이 관리. */
  function layoutMode() {
    return document.documentElement.getAttribute('data-layout') === 'portrait' ? 'tall' : 'wide';
  }
  function pfGeo() {
    var P = GEO.perfume || {};
    return P[layoutMode()] || P;
  }
  function zoneGeo(room) {
    var Z = GEO[room] || {};
    return (Z[layoutMode()] || Z).zones || [];
  }
  function bcGeo() {
    var B = GEO.bookcovers || {};
    return B[layoutMode()] || B;
  }

  /* ────────────────────────── helpers ────────────────────────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function pad2(n) { n = Number(n) || 0; return (n < 10 ? '0' : '') + n; }
  function fmtWon(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  function fmtDate(v) {
    var d;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) {
      var p = v.slice(0, 10).split('-');
      d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    } else if (v != null) d = new Date(v);
    else d = new Date();
    if (!(d instanceof Date) || isNaN(d.getTime())) d = new Date();
    var w = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return d.getFullYear() + '. ' + pad2(d.getMonth() + 1) + '. ' + pad2(d.getDate()) + ' (' + w + ')';
  }
  function isoToday(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function newId(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function safeUrl(u) {
    var s = String(u || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[\w.-]+\.[a-z]{2,}(\/|$|\?)/i.test(s)) return 'https://' + s;
    return '';
  }
  function clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function splitNotes(s) {
    return String(s || '').split(/[,，、\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value == null ? '' : el.value).trim() : '';
  }
  function josa(word, pair) {
    var s = String(word == null ? '' : word).trim();
    if (!s) return pair.charAt(1);
    var code = s.charCodeAt(s.length - 1);
    var batchim = true;
    if (code >= 0xAC00 && code <= 0xD7A3) batchim = ((code - 0xAC00) % 28) !== 0;
    else if (code >= 0x3131 && code <= 0x318E) batchim = (code - 0x3131) % 28 !== 0 && [0, 2, 3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 18].indexOf(code - 0x3131) >= 0;
    else return pair.charAt(1);
    return pair.charAt(batchim ? 0 : 1);
  }
  function safeParse(v) { try { return JSON.parse(v); } catch (e) { return null; } }

  /* ────────────────────────── storage ────────────────────────── */
  var LS = {
    get: function (k, fb) {
      try {
        var v = localStorage.getItem(k);
        if (v == null) return fb;
        return JSON.parse(v);
      } catch (e) { return fb; }
    },
    set: function (k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
        return true;
      } catch (e) {
        toast('저장 공간이 부족해요. 사진을 줄이거나 쓰지 않는 항목을 정리해 주세요.');
        return false;
      }
    },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys: function (prefix) {
      var out = [];
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(prefix) === 0) out.push(k);
        }
      } catch (e) {}
      return out;
    }
  };

  /* ────────────────────────── toast (v20 · 프렌치 토스트) ──────────────────────────
     상단 안전영역 아래에서 크림 아이보리 + 브라스 헤어라인 + 명조체로 내려왔다가,
     들어온 길(위)로 사라집니다. 위로 살짝 밀면 바로 닫힙니다. */
  var toastTimer = 0;
  var toastDrag = null;
  function toastHide() {
    var el = $('#solToast');
    if (!el) return;
    el.classList.remove('is-on', 'is-dragging');
    el.style.transition = ''; el.style.transform = ''; el.style.opacity = '';
    clearTimeout(toastTimer);
  }
  function toast(msg) {
    var el = $('#solToast');
    if (!el) return;
    if (toastDrag) toastDrag = null;
    el.classList.remove('is-dragging');
    el.style.transition = ''; el.style.transform = ''; el.style.opacity = '';
    el.textContent = msg;
    if (!el.classList.contains('is-on')) {
      void el.offsetWidth;
      el.classList.add('is-on');
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(toastHide, 2600);
  }
  function initToastSwipe() {
    var el = $('#solToast');
    if (!el) return;
    el.addEventListener('pointerdown', function (e) {
      if (!el.classList.contains('is-on')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      toastDrag = { id: e.pointerId, y: e.clientY, ldy: e.clientY, lt: performance.now(), dy: 0, vy: 0 };
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add('is-dragging');
      e.preventDefault();
    });
    el.addEventListener('pointermove', function (e) {
      if (!toastDrag || e.pointerId !== toastDrag.id) return;
      var dy = e.clientY - toastDrag.y;
      if (dy > 0) dy = dy * 0.2;
      toastDrag.dy = dy;
      var now = performance.now(), dt = now - toastDrag.lt;
      if (dt > 0) toastDrag.vy = toastDrag.vy * 0.6 + ((e.clientY - toastDrag.ldy) / dt) * 0.4;
      toastDrag.ldy = e.clientY; toastDrag.lt = now;
      el.style.transform = 'translate(-50%, ' + dy.toFixed(1) + 'px)';
      el.style.opacity = String(Math.max(0, 1 - Math.max(0, -dy) / 48));
    });
    function end(e) {
      if (!toastDrag || e.pointerId !== toastDrag.id) return;
      var d = toastDrag; toastDrag = null;
      try { el.releasePointerCapture(e.pointerId); } catch (err) {}
      el.classList.remove('is-dragging');
      var up = -d.dy;
      if (up >= 18 || d.vy < -0.35) {
        /* 위로 밀어 바로 닫힘 — 들어온 길로 나갑니다 */
        clearTimeout(toastTimer);
        el.classList.remove('is-on');
        el.style.transition = 'opacity 200ms ease, transform 220ms var(--ease-out)';
        el.style.transform = 'translate(-50%, -28px)';
        el.style.opacity = '0';
        setTimeout(function () {
          if (!el.classList.contains('is-on')) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; }
        }, 240);
      } else {
        el.style.transition = 'opacity 220ms ease, transform 300ms var(--ease-expo)';
        el.style.transform = ''; el.style.opacity = '';
        setTimeout(function () { if (!toastDrag) el.style.transition = ''; }, 320);
      }
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }

  /* ────────────────────────── constants / state ────────────────────────── */
  var CATS = ['레오타드', '상의워머', '스커트', '팬츠', '레그워머', '슈즈'];
  var AR_FILTERS = ['전체', '레오타드', '스커트', '니트·워머', '슈즈', '팬츠'];
  var AT_CATS = ['북커버', '노트북파우치', '강아지옷', '휴지케이스', '기타'];
  var AT_STATUS = ['완성', '진행중', '만들고싶은것'];
  var SWATCHES = [
    { name: '로즈핑크', hex: '#E39AB2' }, { name: '블러쉬', hex: '#F0C6D4' },
    { name: '딥플럼', hex: '#5C2A3D' }, { name: '아이보리', hex: '#F1E4D9' },
    { name: '모카', hex: '#C8A58F' }, { name: '라벤더', hex: '#C7B7D9' },
    { name: '세이지', hex: '#A9BFA8' }, { name: '그레이', hex: '#B9B3B6' },
    { name: '블랙', hex: '#2A2327' }, { name: '화이트', hex: '#FBF7F2' },
    { name: '파우더블루', hex: '#9FB3C0' }, { name: '크림', hex: '#F5EBDD' }
  ];
  var FAMILY_WORDS = {
    '플로럴': ['가드니아', '치자', '튜베로즈', '자스민', '재스민', '로즈', '장미', '릴리', '오스만투스', '네롤리', '수선화', '카네이션', '피오니', '아이리스', '라일락', '일랑일랑', '꽃'],
    '프루티': ['복숭아', '자두', '플럼', '살구', '베리', '라즈베리', '딸기', '사과', '배', '파인애플', '체리', '무화과', '과일', '멜론', '리치', '석류'],
    '우디': ['시더', '샌달', '우드', '베티버', '패출리', '파출리', '오크모스', '구아이악', '나무'],
    '앰버': ['앰버', '머스크', '인센스', '프랭킨센스', '톤카', '벤조인', '라반둠', '오리엔탈', '사향'],
    '시트러스': ['베르가못', '레몬', '라임', '오렌지', '만다린', '그레이프프루트', '시트러스', '유자'],
    '스파이시': ['시나몬', '페퍼', '카다멈', '정향', '사프란', '생강', '후추'],
    '구르망': ['바닐라', '캐러멜', '초콜릿', '꿀', '허니', '프랄린', '토피', '커피', '럼', '아몬드', '코코넛'],
    '프레시': ['그린', '민트', '라벤더', '로즈마리', '바질', '해양', '아쿠아', '비누', '파우더리']
  };

  var PF = { items: [], query: '', filter: '전체', brand: '전체' };
  var PF_STATUS = ['owned', 'wish', 'sampled'];
  var PF_ZONE = {
    owned: { label: '소장', badge: '', cap: 24, unit: '번 칸' },
    wish: { label: '위시', badge: 'wish', cap: 6, unit: '번째 선반' },
    sampled: { label: '시향', badge: 'sampled', cap: 6, unit: '번째 선반' }
  };
  function pfStatus(p) {
    var s = p && p.status;
    return (s === 'wish' || s === 'sampled') ? s : 'owned';
  }
  var AR = {
    items: [], wishes: [], coords: [], coord: null,
    settings: { include: CATS.slice(), lock: 'random' },
    analysis: null, tab: 'closet', filter: '전체', wishFilter: '전체', query: ''
  };
  var AT = { items: [], query: '', filter: '전체', status: '전체' };

  var sheet = { kind: null, view: 'list', param: null, hist: [], form: null, armed: null, notice: '', manualSel: null };
  var lb = { post: null, list: [], idx: 0 };
  /* v15 · 모션: 목록 첫 진입에만 스태거, 보기 전환 시 크로스페이드/슬라이드 */
  var enteredKinds = {};
  var pendingEnter = 0;
  var enterTimer = 0;
  var inkMemory = {};              // v20 · 세그먼트·탭 활성 알약의 직전 위치(FLIP)
  var EASE_OUT_JS = 'cubic-bezier(0.23, 1, 0.32, 1)';
  var EASE_EXPO_JS = 'cubic-bezier(0.16, 1, 0.30, 1)';
  function prefersReduce() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /* ────────────────────────── data loading ────────────────────────── */
  function loadPerfumes() {
    var map = {};
    (DATA.perfumes || []).forEach(function (p) { map[String(p.id)] = clone(p); });
    LS.keys('lcs.pf.').forEach(function (k) {
      var v = LS.get(k, null);
      if (!v || typeof v !== 'object') return;
      var id = k.slice('lcs.pf.'.length);
      if (v.deleted) { delete map[id]; return; }
      var base = map[id] || {};
      var merged = Object.assign({}, base, v);
      merged.id = v.id != null ? v.id : (base.id != null ? base.id : id);
      map[id] = merged;
    });
    PF.items = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
      var sa = (a.slot == null || a.slot === '') ? 99 : Number(a.slot);
      var sb = (b.slot == null || b.slot === '') ? 99 : Number(b.slot);
      if (sa !== sb) return sa - sb;
      return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
    });
  }
  function savePerfume(p) {
    p.updatedAt = Date.now();
    if (!LS.set('lcs.pf.' + p.id, p)) return false;
    loadPerfumes();
    refreshPerfumeMarks();
    onRoomChange(currentRoom());
    return true;
  }
  function deletePerfume(id) {
    if (!LS.set('lcs.pf.' + id, { id: id, deleted: true })) return false;
    loadPerfumes();
    refreshPerfumeMarks();
    onRoomChange(currentRoom());
    return true;
  }
  function nextFreeSlot(status, exceptId) {
    var st = (status === 'wish' || status === 'sampled') ? status : 'owned';
    var cap = PF_ZONE[st].cap;
    var used = {};
    PF.items.forEach(function (p) {
      if (exceptId != null && String(p.id) === String(exceptId)) return;
      if (pfStatus(p) !== st) return;
      var s = Number(p.slot);
      if (p.slot !== '' && p.slot != null && s >= 0 && s < cap) used[s] = true;
    });
    for (var i = 0; i < cap; i++) if (!used[i]) return i;
    return null;
  }

  function isGarment(v) { return !!v && !!v.cat && CATS.indexOf(v.cat) >= 0; }
  function loadBallet() {
    var items = {}, wishes = {}, coords = {};
    (DATA.balletItems || []).forEach(function (i) { if (isGarment(i)) items[String(i.id)] = clone(i); });
    (DATA.balletWishes || []).forEach(function (i) { if (isGarment(i)) wishes[String(i.id)] = clone(i); });
    (DATA.balletCoords || []).forEach(function (c) { if (c && c.id) coords[String(c.id)] = clone(c); });

    LS.keys('bc.item.').forEach(function (k) {
      var v = LS.get(k, null); if (!v || typeof v !== 'object') return;
      var id = k.slice('bc.item.'.length);
      if (v.deleted) { delete items[id]; return; }
      var merged = Object.assign({}, items[id] || {}, v);
      if (!merged.id) merged.id = id;
      items[id] = merged;
    });
    LS.keys('bc.wish.').forEach(function (k) {
      var v = LS.get(k, null); if (!v || typeof v !== 'object') return;
      var id = k.slice('bc.wish.'.length);
      if (v.deleted) { delete wishes[id]; return; }
      var merged = Object.assign({}, wishes[id] || {}, v);
      if (!merged.id) merged.id = id;
      wishes[id] = merged;
    });
    LS.keys('bc.coord.').forEach(function (k) {
      var v = LS.get(k, null); if (!v || typeof v !== 'object') return;
      var id = k.slice('bc.coord.'.length);
      if (v.deleted) { delete coords[id]; return; }
      if (!Array.isArray(v.items) || !v.items.length) return;
      if (!v.id) v.id = id;
      coords[id] = v;
    });
    Object.keys(items).forEach(function (k) {
      var it = items[k];
      if (!it.status || it.status === 'owned') it.status = '보유';
      else if (it.status === 'wish') it.status = '입고예정';
    });
    AR.items = Object.keys(items).map(function (k) { return items[k]; }).filter(isGarment)
      .sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    AR.wishes = Object.keys(wishes).map(function (k) { return wishes[k]; }).filter(isGarment)
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
    AR.coords = Object.keys(coords).map(function (k) { return coords[k]; })
      .sort(function (a, b) { return (b.savedAt || b.createdAt || 0) - (a.savedAt || a.createdAt || 0); });

    var st = LS.get('bc.settings', null);
    if (st && typeof st === 'object') {
      var inc = Array.isArray(st.include) ? st.include.filter(function (c) { return CATS.indexOf(c) >= 0; }) : CATS.slice();
      AR.settings = { include: inc.length ? inc : CATS.slice(), lock: st.lock || 'random' };
    }
    var cur = LS.get('bc.current', null);
    AR.coord = (cur && Array.isArray(cur.items) && cur.items.length) ? cur : null;
    var an = LS.get('bc.analysis', null);
    AR.analysis = (an && Array.isArray(an.rows)) ? an : null;
  }
  function saveBalletKey(key, obj) {
    if (!LS.set(key, obj)) return false;
    loadBallet();
    onRoomChange(currentRoom());
    return true;
  }
  function findBallet(id) {
    var sid = String(id);
    var it = AR.items.filter(function (x) { return String(x.id) === sid; })[0];
    if (it) return { item: it, wish: false };
    var w = AR.wishes.filter(function (x) { return String(x.id) === sid; })[0];
    if (w) return { item: w, wish: true };
    return null;
  }

  function loadAtelier() {
    var map = {};
    (DATA.atelierItems || []).forEach(function (a) { map[String(a.id)] = clone(a); });
    LS.keys('at.item.').forEach(function (k) {
      var v = LS.get(k, null); if (!v || typeof v !== 'object') return;
      var id = k.slice('at.item.'.length);
      if (v.deleted) { delete map[id]; return; }
      var merged = Object.assign({}, map[id] || {}, v);
      merged.id = v.id != null ? v.id : (map[id] && map[id].id != null ? map[id].id : id);
      map[id] = merged;
    });
    AT.items = Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }
  function saveAtelier(a) {
    a.updatedAt = Date.now();
    if (!LS.set('at.item.' + a.id, a)) return false;
    loadAtelier();
    onRoomChange(currentRoom());
    return true;
  }
  function deleteAtelier(id) {
    if (!LS.set('at.item.' + id, { id: id, deleted: true })) return false;
    loadAtelier();
    onRoomChange(currentRoom());
    return true;
  }

  /* ────────────────────────── visual helpers ────────────────────────── */
  function bottleSvg(hex) {
    var c = /^#[0-9a-fA-F]{6}$/.test(String(hex || '')) ? hex : '#c8a26e';
    return '<svg viewBox="0 0 90 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect x="34" y="10" width="22" height="12" rx="2.5" fill="#b99f6b"/>' +
      '<rect x="39" y="21" width="12" height="8" fill="#8f7a52"/>' +
      '<path d="M22 48 C22 40 30 34 45 34 C60 34 68 40 68 48 L70 108 C70 117 63 122 54 122 L36 122 C27 122 20 117 20 108 Z" fill="' + c + '" opacity=".85" stroke="#6a573c" stroke-width="1.6"/>' +
      '<rect x="31" y="64" width="28" height="26" rx="2.5" fill="#fbf7f0" stroke="#a8874d" stroke-width="1.1"/>' +
      '<path d="M35 72h20M35 78h14" stroke="#a8874d" stroke-width="1" opacity=".55"/>' +
      '<path d="M28 46 C30 40 35 37 42 36" fill="none" stroke="#fff" stroke-width="2" opacity=".35" stroke-linecap="round"/>' +
      '</svg>';
  }
  /* 예전 카테고리('파우치'·'패브릭소품')로 저장된 항목도 새 5종 아이콘으로 폴백 */
  function atCatKey(cat) {
    if (AT_CATS.indexOf(cat) >= 0) return cat;
    if (cat === '파우치') return '노트북파우치';
    return '기타';
  }
  function atelierSvg(cat) {
    var b = '#9FB3C0', d = '#7b93a3', c = '#F5F0E6', g = '#A8874D';
    cat = atCatKey(cat);
    if (cat === '북커버') {
      return '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        '<rect x="25" y="14" width="41" height="55" rx="3" fill="' + c + '" stroke="' + g + '" stroke-width="1.3"/>' +
        '<rect x="19" y="10" width="44" height="59" rx="4" fill="' + b + '" opacity=".78" stroke="' + g + '" stroke-width="1.5"/>' +
        '<path d="M28 10v59" stroke="' + g + '" stroke-width="1.2" opacity=".7"/>' +
        '<rect x="19" y="10" width="10" height="59" rx="4" fill="' + d + '" opacity=".34"/>' +
        '<path d="M19 18h10M19 61h10" stroke="' + g + '" stroke-width="1.2" opacity=".85"/>' +
        '<rect x="35" y="18" width="21" height="16" rx="2" fill="' + c + '" stroke="' + g + '" stroke-width="1.1"/>' +
        '<circle cx="45.5" cy="26" r="2" fill="' + b + '" opacity=".85"/>' +
        '<path d="M45.5 21.5v2M45.5 28.5v2M41 26h2M48 26h2" stroke="' + g + '" stroke-width=".9" opacity=".7" stroke-linecap="round"/>' +
        '<path d="M35 42h21M35 47h14M35 52h18" stroke="' + g + '" stroke-width="1.2" opacity=".6" stroke-linecap="round"/>' +
        '<path d="M51 12v22l3.4-2.5L58 34V12z" fill="' + c + '" stroke="' + g + '" stroke-width=".8"/>' +
        '<path d="M50 69v6l3-2.2 3 2.2v-6z" fill="' + g + '" opacity=".75"/></svg>';
    }
    if (cat === '노트북파우치') {
      return '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        '<rect x="7" y="21" width="66" height="42" rx="8" fill="' + b + '" opacity=".72" stroke="' + g + '" stroke-width="1.5"/>' +
        '<rect x="11" y="25" width="58" height="34" rx="6" fill="none" stroke="' + c + '" stroke-width="1.1" opacity=".75"/>' +
        '<path d="M12 41L30 26M17 57L45 32M28 61L56 36M40 61L68 38M53 61L68 48" stroke="' + c + '" stroke-width="1" opacity=".5" stroke-linecap="round"/>' +
        '<path d="M68 41L50 26M63 57L35 32M52 61L24 36M40 61L12 38M27 61L12 48" stroke="' + c + '" stroke-width="1" opacity=".5" stroke-linecap="round"/>' +
        '<path d="M12 32h56" stroke="' + g + '" stroke-width="1.6" stroke-dasharray="1.6 2.2"/>' +
        '<circle cx="62" cy="32" r="2.6" fill="' + g + '"/>' +
        '<path d="M64 34l5 4" stroke="' + g + '" stroke-width="2.2" stroke-linecap="round"/>' +
        '<rect x="15" y="37" width="11" height="5" rx="1.2" fill="' + c + '" stroke="' + g + '" stroke-width=".9"/>' +
        '</svg>';
    }
    if (cat === '강아지옷') {
      return '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        '<circle cx="40" cy="15.5" r="3.4" fill="none" stroke="' + g + '" stroke-width="1.5"/>' +
        '<path d="M22 30C12 31 8 37 9 44C10 49 16 50 21 47Z" fill="' + b + '" opacity=".72" stroke="' + g + '" stroke-width="1.4"/>' +
        '<path d="M58 30C68 31 72 37 71 44C70 49 64 50 59 47Z" fill="' + b + '" opacity=".72" stroke="' + g + '" stroke-width="1.4"/>' +
        '<path d="M22 26Q22 20 30 20L50 20Q58 20 58 26L60 53Q60 60 52 60L28 60Q20 60 20 53Z" fill="' + b + '" opacity=".76" stroke="' + g + '" stroke-width="1.5"/>' +
        '<path d="M27 21Q40 31 53 21" fill="none" stroke="' + g + '" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M27 21Q40 31 53 21" fill="none" stroke="' + c + '" stroke-width="3.4" stroke-linecap="round"/>' +
        '<path d="M21 36Q40 40 59 36M21 44Q40 48 59 44" fill="none" stroke="' + c + '" stroke-width="2.4" opacity=".9"/>' +
        '<path d="M20 54Q40 58 60 54L60 58Q40 62 20 58Z" fill="' + c + '" stroke="' + g + '" stroke-width="1.1"/>' +
        '<path d="M27 56v3M34 57v3M40 57v3M46 57v3M53 56v3" stroke="' + g + '" stroke-width=".9" opacity=".6"/>' +
        '<circle cx="40" cy="33" r="1.8" fill="' + g + '"/></svg>';
    }
    if (cat === '휴지케이스') {
      return '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
        '<rect x="14" y="34" width="52" height="32" rx="4" fill="' + b + '" opacity=".62" stroke="' + g + '" stroke-width="1.5"/>' +
        '<path d="M18 34Q40 26 62 34L62 39Q40 32 18 39Z" fill="' + d + '" opacity=".45" stroke="' + g + '" stroke-width="1.3"/>' +
        '<ellipse cx="40" cy="34.5" rx="15" ry="3.4" fill="' + d + '" opacity=".8" stroke="' + g + '" stroke-width="1.1"/>' +
        '<path d="M28 35C26 25 30 17 36 21C38 15 45 15 46 22C52 18 56 26 52 35Q40 38 28 35Z" fill="#FBF7F0" stroke="' + g + '" stroke-width="1.1" stroke-linejoin="round"/>' +
        '<path d="M37 23C38 28 37 31 36 34M45 24C44 28 45 31 46 34" fill="none" stroke="' + g + '" stroke-width=".8" opacity=".45"/>' +
        '<rect x="21" y="41" width="38" height="18" rx="2" fill="' + c + '" opacity=".9" stroke="' + g + '" stroke-width="1"/>' +
        '<circle cx="30" cy="50" r="2.1" fill="' + b + '" opacity=".85"/>' +
        '<path d="M30 46v1.5M30 52.5V54M26 50h1.5M32.5 50H34" stroke="' + g + '" stroke-width=".9" opacity=".7" stroke-linecap="round"/>' +
        '<path d="M39 46h15M39 50h11M39 54h14" stroke="' + g + '" stroke-width="1.1" opacity=".6" stroke-linecap="round"/>' +
        '<path d="M16 61h48" stroke="' + g + '" stroke-width="1.1" opacity=".65" stroke-linecap="round"/></svg>';
    }
    /* 기타 · 실타래 */
    return '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<rect x="24" y="18" width="32" height="44" rx="4" fill="' + b + '" opacity=".72" stroke="' + g + '" stroke-width="1.4"/>' +
      '<rect x="20" y="14" width="40" height="7" rx="2.5" fill="' + c + '" stroke="' + g + '" stroke-width="1.3"/>' +
      '<rect x="20" y="59" width="40" height="7" rx="2.5" fill="' + c + '" stroke="' + g + '" stroke-width="1.3"/>' +
      '<path d="M26 26h28M26 32h28M26 38h28M26 44h28M26 50h28M26 56h28" stroke="' + c + '" stroke-width="1.1" opacity=".6"/>' +
      '<path d="M56 40 C64 42 66 50 62 58" fill="none" stroke="' + g + '" stroke-width="1.3" stroke-linecap="round"/></svg>';
  }
  function atelierIcon(cat) { return atelierSvg(cat); }

  /* ────────────────────────── 북커버 프렌치 살롱 일러스트 (사진 없는 북커버용) ────────────────────────── */
  var BC_PALETTES = [
    { cloth: '#CADDE9', shade: '#A6C0D4', deep: '#7C99AE', ink: '#58788F', gold: '#B08E57', light: '#F8F4EC' }, /* 파우더 블루 */
    { cloth: '#EBDECD', shade: '#D4BD9E', deep: '#B2946F', ink: '#97764F', gold: '#A8874D', light: '#FBF7EE' }, /* 크림·골드 */
    { cloth: '#D7E1CD', shade: '#B3C4A3', deep: '#8BA17C', ink: '#6B8260', gold: '#A99558', light: '#F8F5EA' }, /* 세이지 */
    { cloth: '#EDD5D8', shade: '#D9A9B2', deep: '#BA838D', ink: '#A36570', gold: '#B08E57', light: '#FAF5EE' }, /* 더스티 로즈 */
    { cloth: '#DED5E9', shade: '#BFB1D3', deep: '#9A88B7', ink: '#7A6899', gold: '#AD9463', light: '#F8F5F1' }, /* 라벤더 */
    { cloth: '#EAE2D1', shade: '#D2C4AA', deep: '#B3A181', ink: '#8A744E', gold: '#A8874D', light: '#FBF8F0' }  /* 파치먼트 */
  ];
  function bcHash(s) {
    var h = 0; s = String(s || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  function bcPaletteIdx(a) {
    var nm = [a && a.name, a && a.fabric, a && a.memo].join(' ');
    if (/뜨왈|파우더|블루|하늘/.test(nm)) return 0;
    if (/로즈|핑크|플라워|장미|벚꽃|체리/.test(nm)) return 3;
    if (/라벤더|퍼플|보라|라일락/.test(nm)) return 4;
    if (/세이지|그린|올리브|잎|풀/.test(nm)) return 2;
    if (/골드|브라스|크림|아이보리|린넨|베이지/.test(nm)) return 1;
    return bcHash((a && a.id) + '|' + (a && a.name)) % BC_PALETTES.length;
  }
  function bcCoverSVG(a) {
    var p = BC_PALETTES[bcPaletteIdx(a)];
    var nm = [a && a.name, a && a.fabric, a && a.memo].join(' ');
    var h = bcHash((a && a.id) + '|' + (a && a.name));
    var motif;
    if (/뜨왈/.test(nm)) motif = 'toile';
    else if (/로즈|장미|플라워|꽃/.test(nm)) motif = 'rose';
    else if (/다이아|퀼팅|오지|격자|체크/.test(nm)) motif = 'ogee';
    else motif = ['toile', 'medallion', 'rose', 'ogee'][h % 4];

    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" aria-hidden="true" focusable="false">';
    /* 뒤표지·페이지 블록 */
    s += '<rect x="8" y="6" width="188" height="290" rx="6" fill="' + p.shade + '"/>';
    s += '<rect x="184" y="10" width="4" height="282" fill="' + p.light + '" opacity=".75"/>';
    /* 앞표지 */
    s += '<rect x="4" y="2" width="186" height="292" rx="5" fill="' + p.cloth + '"/>';
    /* 책등(왼쪽) · 접힘 홈 */
    s += '<rect x="4" y="2" width="28" height="292" rx="5" fill="' + p.shade + '" opacity=".9"/>';
    s += '<path d="M36 4V292" stroke="' + p.deep + '" stroke-width="1.5" opacity=".55"/>';
    s += '<path d="M8 38H27M8 72H27M8 228H27M8 262H27" stroke="' + p.gold + '" stroke-width="2" opacity=".8" stroke-linecap="round"/>';
    s += '<path d="M9 40.5H26M9 230.5H26" stroke="#fff" stroke-width=".8" opacity=".35"/>';
    /* 표지 광택·가장자리 음영 */
    s += '<rect x="40" y="4" width="5" height="288" fill="#ffffff" opacity=".20"/>';
    s += '<rect x="176" y="2" width="14" height="292" rx="5" fill="#3a2c18" opacity=".07"/>';
    s += '<rect x="4" y="2" width="186" height="292" rx="5" fill="none" stroke="' + p.deep + '" stroke-width="1" opacity=".5"/>';
    /* 브라스 이중 프레임 */
    s += '<rect x="47" y="24" width="128" height="248" rx="3" fill="none" stroke="' + p.gold + '" stroke-width="2"/>';
    s += '<rect x="53" y="30" width="116" height="236" rx="2" fill="none" stroke="' + p.gold + '" stroke-width=".9" opacity=".75"/>';
    /* 모서리 장식 */
    s += '<g fill="' + p.gold + '" opacity=".9">' +
      '<path d="M54 33C62 34 67 39 68 47C60 46 55 41 54 33Z"/>' +
      '<path d="M168 33C160 34 155 39 154 47C162 46 167 41 168 33Z"/>' +
      '<path d="M54 263C62 262 67 257 68 249C60 250 55 255 54 263Z"/>' +
      '<path d="M168 263C160 262 155 257 154 249C162 250 167 255 168 263Z"/>' +
      '</g>';
    /* 제목 라벨 (금박 카르투슈) */
    s += '<rect x="76" y="42" width="70" height="22" rx="11" fill="' + p.light + '" stroke="' + p.gold + '" stroke-width="1.2"/>';
    s += '<circle cx="110" cy="48" r="1.5" fill="' + p.gold + '"/>';
    s += '<path d="M86 53.5H134" stroke="' + p.gold + '" stroke-width="1.1" opacity=".9"/>';
    s += '<path d="M94 58.5H126" stroke="' + p.ink + '" stroke-width="1" opacity=".55"/>';

    /* 중앙 문양 */
    if (motif === 'toile') {
      s += '<g stroke="' + p.ink + '" fill="none" stroke-linecap="round">' +
        '<path d="M110 214C107 192 112 170 110 140" stroke-width="1.7"/>' +
        '<path d="M110 190C97 180 90 168 88 152M110 182C123 172 131 160 133 144" stroke-width="1.3"/>' +
        '<path d="M110 168C100 158 96 144 98 130M110 164C120 154 125 140 123 126" stroke-width="1.2"/>' +
        '<path d="M110 148C103 140 101 130 102 120M110 146C117 138 120 128 119 118" stroke-width="1.1"/>' +
        '</g>';
      /* 잎 */
      s += '<g fill="' + p.shade + '" stroke="' + p.deep + '" stroke-width=".5">' +
        '<ellipse cx="94" cy="172" rx="8" ry="3.4" transform="rotate(-32 94 172)"/>' +
        '<ellipse cx="126" cy="164" rx="8" ry="3.4" transform="rotate(30 126 164)"/>' +
        '<ellipse cx="97" cy="148" rx="7" ry="3" transform="rotate(-38 97 148)"/>' +
        '<ellipse cx="124" cy="142" rx="7" ry="3" transform="rotate(36 124 142)"/>' +
        '<ellipse cx="102" cy="126" rx="6" ry="2.6" transform="rotate(-42 102 126)"/>' +
        '<ellipse cx="120" cy="122" rx="6" ry="2.6" transform="rotate(40 120 122)"/>' +
        '</g>';
      /* 꽃송이 */
      var bl = function (x, y, r) {
        var o = '';
        for (var i = 0; i < 5; i++) {
          var ang = -Math.PI / 2 + i * Math.PI * 2 / 5;
          o += '<circle cx="' + (x + Math.cos(ang) * r * 0.62).toFixed(1) + '" cy="' + (y + Math.sin(ang) * r * 0.62).toFixed(1) + '" r="' + (r * 0.52).toFixed(1) + '" fill="' + p.light + '" stroke="' + p.deep + '" stroke-width=".6"/>';
        }
        o += '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.3).toFixed(1) + '" fill="' + p.gold + '"/>';
        return o;
      };
      s += bl(110, 108, 14) + bl(88, 146, 11) + bl(131, 138, 11) + bl(112, 174, 10) + bl(95, 190, 8) + bl(126, 186, 8);
      s += '<g fill="' + p.gold + '" opacity=".7"><circle cx="76" cy="82" r="1.6"/><circle cx="146" cy="86" r="1.6"/><circle cx="80" cy="204" r="1.4"/><circle cx="142" cy="208" r="1.4"/></g>';
    } else if (motif === 'medallion') {
      s += '<g fill="none" stroke="' + p.gold + '" stroke-width="1.8">' +
        '<path d="M110 86L148 126L110 166L72 126Z"/>' +
        '<path d="M110 99L135 126L110 153L85 126Z" opacity=".8" stroke-width="1.1"/>' +
        '</g>';
      s += '<path d="M110 86L148 126L110 166L72 126Z" fill="' + p.light + '" opacity=".35"/>';
      s += '<g fill="' + p.light + '" stroke="' + p.deep + '" stroke-width=".7">';
      for (var mi = 0; mi < 8; mi++) {
        var ma = mi * Math.PI / 4;
        s += '<circle cx="' + (110 + Math.cos(ma) * 15).toFixed(1) + '" cy="' + (126 + Math.sin(ma) * 15).toFixed(1) + '" r="4.2"/>';
      }
      s += '</g><circle cx="110" cy="126" r="9" fill="' + p.cloth + '" stroke="' + p.gold + '" stroke-width="1.4"/><circle cx="110" cy="126" r="2.4" fill="' + p.gold + '"/>';
      s += '<g fill="' + p.ink + '" opacity=".75"><circle cx="88" cy="178" r="2"/><circle cx="110" cy="186" r="2.4"/><circle cx="132" cy="178" r="2"/><circle cx="99" cy="196" r="1.6"/><circle cx="121" cy="196" r="1.6"/></g>';
      s += '<path d="M78 206C92 214 128 214 142 206" fill="none" stroke="' + p.ink + '" stroke-width="1.2" opacity=".55" stroke-linecap="round"/>';
    } else if (motif === 'ogee') {
      var og = function (cy, fillOp) {
        return '<path d="M110 ' + (cy - 26) + 'C128 ' + (cy - 19) + ' 140 ' + (cy - 5) + ' 135 ' + (cy + 7) + 'C132 ' + (cy + 17) + ' 120 ' + (cy + 24) + ' 110 ' + (cy + 26) + 'C100 ' + (cy + 24) + ' 88 ' + (cy + 17) + ' 85 ' + (cy + 7) + 'C80 ' + (cy - 5) + ' 92 ' + (cy - 19) + ' 110 ' + (cy - 26) + 'Z" fill="' + p.light + '" fill-opacity="' + fillOp + '" stroke="' + p.gold + '" stroke-width="1.6"/>';
      };
      s += og(96, '.5');
      s += og(144, '.25');
      s += og(192, '.5');
      s += '<g fill="' + p.ink + '" opacity=".7"><circle cx="110" cy="96" r="2.8"/><circle cx="110" cy="144" r="2.8"/><circle cx="110" cy="192" r="2.8"/></g>';
      s += '<g fill="none" stroke="' + p.ink + '" stroke-width="1.1" opacity=".65">' +
        '<path d="M110 121C102 119 98 112 100 105M110 121C118 119 122 112 120 105"/>' +
        '<path d="M110 169C102 167 98 160 100 153M110 169C118 167 122 160 120 153"/>' +
        '<path d="M110 217C102 215 98 208 100 201M110 217C118 215 122 208 120 201"/>' +
        '</g>';
      s += '<g fill="' + p.shade + '" opacity=".9"><circle cx="83" cy="119" r="3.2"/><circle cx="137" cy="119" r="3.2"/><circle cx="83" cy="167" r="3.2"/><circle cx="137" cy="167" r="3.2"/></g>';
    } else { /* rose */
      s += '<circle cx="110" cy="126" r="36" fill="' + p.light + '" opacity=".55" stroke="' + p.gold + '" stroke-width="1.2"/>';
      s += '<g fill="none" stroke="' + p.ink + '" stroke-linecap="round" stroke-width="1.5">' +
        '<path d="M110 108C121 104 132 110 134 121"/>' +
        '<path d="M134 130C131 141 120 148 108 147"/>' +
        '<path d="M99 144C88 137 86 124 93 113"/>' +
        '<path d="M99 110C106 101 120 100 128 108"/>' +
        '</g>';
      s += '<g fill="none" stroke="' + p.ink + '" stroke-linecap="round">' +
        '<path d="M110 116C118 115 124 121 123 128C121 136 112 139 105 135C97 130 97 118 104 112C110 107 121 107 127 114" stroke-width="1.3"/>' +
        '<path d="M110 126C112 122 117 122 119 126C121 132 116 138 110 137C103 136 100 128 104 122" stroke-width="1.2"/>' +
        '</g>';
      s += '<g fill="' + p.shade + '" stroke="' + p.deep + '" stroke-width=".6">' +
        '<ellipse cx="78" cy="150" rx="12" ry="5" transform="rotate(-38 78 150)"/>' +
        '<ellipse cx="142" cy="150" rx="12" ry="5" transform="rotate(38 142 150)"/>' +
        '<ellipse cx="110" cy="170" rx="12" ry="5" transform="rotate(90 110 170)"/>' +
        '</g>';
      s += '<g fill="' + p.gold + '" opacity=".8"><circle cx="80" cy="88" r="2"/><circle cx="140" cy="88" r="2"/><circle cx="110" cy="78" r="2"/></g>';
    }
    /* 하단 플뢰롱 */
    s += '<path d="M110 228C117 236 117 244 110 252C103 244 103 236 110 228Z" fill="' + p.gold + '" opacity=".9"/>';
    s += '<path d="M86 242C96 246 102 244 110 238M134 242C124 246 118 244 110 238" fill="none" stroke="' + p.gold + '" stroke-width="1.4" stroke-linecap="round" opacity=".9"/>';
    s += '<circle cx="110" cy="259" r="1.8" fill="' + p.gold + '"/>';
    /* 책갈피 리본 (브러시드 골드) */
    s += '<path d="M150 294V270l5 3.6 5-3.6v24z" fill="' + p.gold + '"/>';
    s += '<path d="M152 273v17" stroke="#fff" stroke-width=".8" opacity=".3"/>';
    s += '</svg>';
    return s;
  }

  /* garment illustrations (ported from 내 발레복 옷장) */
  var artSeq = 0;
  function parseHex(h) {
    var s = String(h || '').trim().replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return { r: 227, g: 154, b: 178 };
    return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
  }
  function toHex(r, g, b) {
    function h(v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? '0' : '') + v.toString(16); }
    return '#' + h(r) + h(g) + h(b);
  }
  function shade(hex, amt) {
    var c = parseHex(hex);
    function f(v) { return amt < 0 ? v * (1 + amt) : v + (255 - v) * amt; }
    return toHex(f(c.r), f(c.g), f(c.b));
  }
  function hslOf(hex) {
    var c = parseHex(hex);
    var R = c.r / 255, G = c.g / 255, B = c.b / 255;
    var mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    var l = (mx + mn) / 2, h = 0, s = 0;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === R) h = (G - B) / d + (G < B ? 6 : 0);
      else if (mx === G) h = (B - R) / d + 2;
      else h = (R - G) / d + 4;
      h *= 60;
    }
    return { h: h, s: s * 100, l: l * 100 };
  }
  var HUE_FAMILY = [
    [0, 12, '핑크'], [12, 24, '코랄'], [24, 44, '브라운'], [44, 68, '골드'],
    [68, 100, '라임'], [100, 150, '그린'], [150, 185, '민트'], [185, 215, '스카이'],
    [215, 250, '블루'], [250, 285, '라벤더'], [285, 320, '퍼플'], [320, 340, '플럼'], [340, 361, '핑크']
  ];
  function colorInfo(hex) {
    var c = hslOf(hex);
    var neutral = c.s < 14 || c.l < 13 || c.l > 92;
    var family;
    if (neutral) family = c.l < 13 ? '블랙' : (c.l > 92 ? '화이트' : '그레이');
    else {
      family = '핑크';
      for (var i = 0; i < HUE_FAMILY.length; i++) {
        if (c.h >= HUE_FAMILY[i][0] && c.h < HUE_FAMILY[i][1]) { family = HUE_FAMILY[i][2]; break; }
      }
    }
    return { h: c.h, s: c.s, l: c.l, neutral: neutral, family: family };
  }
  function hueClose(a, b) {
    var d = Math.abs(a - b);
    return Math.min(d, 360 - d) <= 18;
  }
  function colorsSimilar(hexA, hexB) {
    var a = colorInfo(hexA), b = colorInfo(hexB);
    if (a.neutral && b.neutral) return Math.abs(a.l - b.l) <= 16;
    if (a.neutral !== b.neutral) return false;
    return hueClose(a.h, b.h) && Math.abs(a.l - b.l) <= 26;
  }
  function bowSVG(x, y, s, col) {
    return '<g transform="translate(' + x + ',' + y + ') scale(' + s + ')">' +
      '<path d="M0 0 C-7 -5 -12 -1 -10 3 C-8 7 -2 5 0 1 C2 5 8 7 10 3 C12 -1 7 -5 0 0 Z" fill="' + col + '"/>' +
      '<circle cx="0" cy="1" r="2.1" fill="' + shade(col, -0.18) + '"/>' +
      '<path d="M-1 3 C-3 8 -6 10 -7 9 M1 3 C3 8 6 10 7 9" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-linecap="round"/>' +
      '</g>';
  }
  function garmentShape(cat, main) {
    var L = shade(main, 0.3), S = shade(main, -0.2), D = shade(main, -0.45);
    if (cat === '레오타드') {
      var bodyL = '<path d="M40 30 C37 44 37 54 42 64 C38 72 36 82 40 88 C46 96 54 100 60 106 ' +
        'C66 100 74 96 80 88 C84 82 82 72 78 64 C83 54 83 44 80 30 ' +
        'C76 26 71 26 68 31 C64 38 62 41 60 41 C58 41 56 38 52 31 C49 26 44 26 40 30 Z" ' +
        'fill="url(#GRAD)" stroke="' + S + '" stroke-width="1.5" stroke-linejoin="round"/>';
      var straps = '<path d="M45 29 C45 22 46 16 47 12" fill="none" stroke="' + S + '" stroke-width="4.2" stroke-linecap="round"/>' +
        '<path d="M75 29 C75 22 74 16 73 12" fill="none" stroke="' + S + '" stroke-width="4.2" stroke-linecap="round"/>';
      var detail = '<path d="M60 42 C54 47 48 50 42 51" fill="none" stroke="' + D + '" stroke-width="1.2" opacity=".3"/>' +
        '<path d="M60 42 C66 47 72 50 78 51" fill="none" stroke="' + D + '" stroke-width="1.2" opacity=".3"/>' +
        '<path d="M43 62 C48 66 54 68 60 68 C66 68 72 66 77 62" fill="none" stroke="' + L + '" stroke-width="1.5" opacity=".45"/>';
      return straps + bodyL + detail + bowSVG(60, 46, 0.75, shade(main, 0.1));
    }
    if (cat === '상의워머') {
      var b = '<path d="M44 34 C34 36 25 45 21 57 C18 66 22 72 28 72 C33 72 36 68 37 62 L38 90 ' +
        'C38 94 42 96 46 96 L74 96 C78 96 82 94 82 90 L83 62 C84 68 87 72 92 72 ' +
        'C98 72 102 66 99 57 C95 45 86 36 76 34 C72 42 67 46 60 46 C53 46 48 42 44 34 Z" ' +
        'fill="url(#GRAD)" stroke="' + S + '" stroke-width="1.5" stroke-linejoin="round"/>';
      var ribs = '';
      for (var a = 43; a < 77; a += 4) ribs += '<path d="M' + a + ' 90.5 L' + a + ' 95.5" stroke="' + D + '" stroke-width="1.2" opacity=".4"/>';
      var cuff = '<path d="M23 62 C27 66 33 66 35 64" fill="none" stroke="' + D + '" stroke-width="1.3" opacity=".3"/>' +
        '<path d="M97 62 C93 66 87 66 85 64" fill="none" stroke="' + D + '" stroke-width="1.3" opacity=".3"/>';
      var neck = '<path d="M45 36 C50 44 54 47 60 47 C66 47 70 44 75 36" fill="none" stroke="' + D + '" stroke-width="1.4" opacity=".35"/>';
      return b + ribs + cuff + neck;
    }
    if (cat === '스커트') {
      var sk = '<path d="M46 50 L74 50 L90 102 C92 110 84 116 77 112 L60 116 L43 112 ' +
        'C36 116 28 110 30 102 Z" fill="url(#GRAD)" stroke="' + S + '" stroke-width="1.5" stroke-linejoin="round"/>';
      var wrap = '<path d="M74 50 L66 113 L77 112 C84 116 92 110 90 102 Z" fill="' + shade(main, 0.12) + '" opacity=".9"/>' +
        '<path d="M74 50 L66 113" stroke="' + D + '" stroke-width="1.2" opacity=".25"/>';
      var pleats = '';
      [[51, 40], [55, 47], [59, 54]].forEach(function (p) {
        pleats += '<path d="M' + p[0] + ' 56 L' + p[1] + ' 111" stroke="' + D + '" stroke-width="1.1" opacity=".2"/>';
      });
      var band = '<rect x="44" y="42" width="32" height="9" rx="4" fill="' + S + '"/>';
      return sk + wrap + pleats + band + bowSVG(45, 47, 0.95, shade(main, 0.18));
    }
    if (cat === '팬츠') {
      var pt = '<path d="M43 32 L77 32 C78 42 79 50 79 56 L73 114 C72 122 64 122 63.4 114 ' +
        'L61 80 L59 80 L56.6 114 C56 122 48 122 47 114 L41 56 C41 50 42 42 43 32 Z" ' +
        'fill="url(#GRAD)" stroke="' + S + '" stroke-width="1.5" stroke-linejoin="round"/>';
      var band2 = '<rect x="42" y="28" width="36" height="10" rx="4" fill="' + S + '"/>';
      var seam = '<path d="M60 40 L60 76" stroke="' + D + '" stroke-width="1.2" opacity=".3"/>' +
        '<path d="M45 46 C47 60 47 80 47 108" stroke="' + L + '" stroke-width="1.2" opacity=".18"/>';
      var cuffs = '<path d="M47 110 L56 110" stroke="' + D + '" stroke-width="1.4" opacity=".4"/>' +
        '<path d="M64 110 L73 110" stroke="' + D + '" stroke-width="1.4" opacity=".4"/>';
      return pt + band2 + seam + cuffs;
    }
    if (cat === '레그워머') {
      var l1 = '<g transform="rotate(-5 48 74)"><path d="M37 34 C37 29 40 27 44 27 L52 27 ' +
        'C56 27 59 29 59 34 L56 108 C56 117 51 121 48 121 C45 121 40 117 40 108 Z" ' +
        'fill="url(#GRAD)" stroke="' + S + '" stroke-width="1.5" stroke-linejoin="round"/>';
      [43, 46, 49, 52].forEach(function (x) {
        l1 += '<path d="M' + x + ' 30 L' + x + ' 118" stroke="' + D + '" stroke-width="1" opacity=".25"/>';
      });
      l1 += '<path d="M37 40 L59 40" stroke="' + D + '" stroke-width="1.6" opacity=".3"/>' +
        '<path d="M38 104 L57 104" stroke="' + D + '" stroke-width="1.6" opacity=".3"/></g>';
      var l2 = '<g transform="rotate(4 72 72)"><path d="M63 32 C63 27 66 25 70 25 L78 25 ' +
        'C82 25 85 27 85 32 L82 106 C82 115 77 119 74 119 C71 119 66 115 66 106 Z" ' +
        'fill="url(#GRAD)" stroke="' + S + '" stroke-width="1.5" stroke-linejoin="round"/>';
      [69, 72, 75, 78].forEach(function (x) {
        l2 += '<path d="M' + x + ' 28 L' + x + ' 116" stroke="' + D + '" stroke-width="1" opacity=".25"/>';
      });
      l2 += '<path d="M63 38 L85 38" stroke="' + D + '" stroke-width="1.6" opacity=".3"/>' +
        '<path d="M64 102 L83 102" stroke="' + D + '" stroke-width="1.6" opacity=".3"/></g>';
      return l1 + l2;
    }
    if (cat === '슈즈') {
      var shoe = function (tf) {
        return '<g transform="' + tf + '"><path d="M18 78 C20 67 30 62 40 64 C48 66 52 74 62 77 ' +
          'C72 80 78 83 78 90 C78 97 71 100 62 100 L30 100 C21 100 15 95 15 87 C15 84 16 81 18 78 Z" ' +
          'fill="url(#GRAD)" stroke="' + S + '" stroke-width="1.5" stroke-linejoin="round"/>' +
          '<path d="M24 70 C32 78 44 82 58 86" fill="none" stroke="' + D + '" stroke-width="1.3" opacity=".35"/>' +
          '<path d="M40 64 C43 57 52 57 56 64" fill="none" stroke="' + D + '" stroke-width="1.4" opacity=".45"/></g>';
      };
      return shoe('translate(0,-16) scale(0.92)') + shoe('translate(2,10) scale(0.92)');
    }
    return '';
  }
  function garmentArt(cat, hex) {
    var main = /^#[0-9a-fA-F]{6}$/.test(String(hex || '')) ? hex : '#E39AB2';
    var L = shade(main, 0.3), S = shade(main, -0.2);
    var id = 'lg' + (++artSeq);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 4 100 130" width="92" height="122" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0.65" y2="1">' +
      '<stop offset="0" stop-color="' + L + '"/><stop offset="0.5" stop-color="' + main + '"/>' +
      '<stop offset="1" stop-color="' + S + '"/></linearGradient></defs>' +
      garmentShape(cat, main).replace(/url\(#GRAD\)/g, 'url(#' + id + ')') +
      '</svg>';
  }
  function itemArt(it) {
    if (it && it.photo) return '<img src="' + esc(it.photo) + '" alt="' + esc(it.name || '옷 사진') + '">';
    return garmentArt(it ? it.cat : '레오타드', it ? it.hex : '#E39AB2');
  }

  function deriveFamilies(text) {
    var out = [];
    Object.keys(FAMILY_WORDS).forEach(function (fam) {
      if (FAMILY_WORDS[fam].some(function (w) { return text.indexOf(w) >= 0; })) out.push(fam);
    });
    return out;
  }
  function priceFromText(t) {
    var m = String(t || '').replace(/,/g, '').match(/\d+/);
    return m ? Number(m[0]) : 0;
  }

  /* ────────────────────────── hotspots ────────────────────────── */
  function addHotspot(sceneKey, cls, rect, dataset, label) {
    var world = $('.scene[data-room="' + sceneKey + '"] .world');
    if (!world) return null;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'hotspot cab ' + cls;
    b.style.left = rect.x + 'px'; b.style.top = rect.y + 'px';
    b.style.width = rect.w + 'px'; b.style.height = rect.h + 'px';
    b.setAttribute('aria-label', label);
    Object.keys(dataset).forEach(function (k) { b.dataset[k] = dataset[k]; });
    b.innerHTML = '<span class="spot-glow" aria-hidden="true"></span>';
    b.addEventListener('click', function (e) { if (e.detail === 0) handleHotspot(b); });
    world.appendChild(b);
    return b;
  }
  function buildHotspots(rebuild) {
    var world = $('.scene[data-room="cabinet"] .world');
    if (!world) return;
    if (rebuild) {
      ['cabinet', 'armoire', 'atelier', 'bookcovers'].forEach(function (k) {
        var w = $('.scene[data-room="' + k + '"] .world');
        if (!w) return;
        $$('.hotspot.cab', w).forEach(function (h) { h.parentNode.removeChild(h); });
      });
      var oldDisp = $('#pfDisplay');
      if (oldDisp && oldDisp.parentNode) oldDisp.parentNode.removeChild(oldDisp);
      var oldBc = $('#bcDisplay');
      if (oldBc && oldBc.parentNode) oldBc.parentNode.removeChild(oldBc);
    } else if (world.querySelector('.hotspot.pf-niche')) return; // already built

    // perfume · 24 domed niches (소장) + left shelf (시향) + right shelf (위시)
    var G = pfGeo();
    if (G && G.nicheX) {
      var disp = document.createElement('div');
      disp.id = 'pfDisplay'; disp.className = 'pf-display'; disp.setAttribute('aria-hidden', 'true');
      world.appendChild(disp);
      for (var slot = 0; slot < 24; slot++) {
        var nr = pfSlotRect(slot); if (!nr) continue;
        addHotspot('cabinet', 'pf-niche', nr,
          { action: 'pf-slot', slot: String(slot) },
          '향수 칸 ' + (slot + 1) + ' — 향수 보기');
      }
    }
    [['L', '시향'], ['R', '위시']].forEach(function (z) {
      for (var i = 0; i < 6; i++) {
        var hr = pfShelfRect(z[0], i); if (!hr) continue;
        addHotspot('cabinet', 'pf-shelf', hr,
          { action: 'pf-shelf', side: z[0], idx: String(i) },
          z[1] + ' 선반 ' + (i + 1) + '번째 칸 — 향수 놓기');
      }
    });

    // armoire zones
    zoneGeo('armoire').forEach(function (z) {
      addHotspot('armoire', 'ar-zone', z.rect, { action: 'ar-zone', cat: z.cat, zone: z.key || '' }, z.label || (z.cat + ' 보기'));
    });

    // atelier zones
    zoneGeo('atelier').forEach(function (z) {
      addHotspot('atelier', 'at-zone', z.rect, { action: 'at-zone', cat: z.cat }, z.label || (z.cat + ' 보기'));
    });

    // bookcovers shelf · 16 slots (4 rows × 4 cols)
    var BG = bcGeo();
    var bcWorld = $('.scene[data-room="bookcovers"] .world');
    if (BG && BG.cols && bcWorld) {
      var bcDisp = document.createElement('div');
      bcDisp.id = 'bcDisplay'; bcDisp.className = 'bc-display'; bcDisp.setAttribute('aria-hidden', 'true');
      bcWorld.appendChild(bcDisp);
      for (var bSlotI = 0; bSlotI < 16; bSlotI++) {
        var bRect = bcSlotRect(bSlotI); if (!bRect) continue;
        addHotspot('bookcovers', 'bc-slot', bRect,
          { action: 'bc-slot', slot: String(bSlotI) },
          '북커버 칸 ' + (bSlotI + 1));
      }
    }
  }
  function pfSlotRect(slot) {
    var G = pfGeo(); if (!G || !G.nicheX) return null;
    var n = Number(slot);
    if (!(n >= 0 && n < 24)) return null;
    var c = n % 6, r = Math.floor(n / 6);
    return { x: G.nicheX[c], y: G.nicheY[r], w: G.nicheW[c], h: G.nicheH[r] };
  }
  function pfShelfRect(side, idx) {
    var G = pfGeo();
    var sh = G && (side === 'L' ? G.sideL : G.sideR);
    if (!sh || !sh.rows || !sh.rows[idx]) return null;
    var a = sh.rows[idx];
    return { x: sh.x, y: a[0], w: sh.w, h: a[1] - a[0] + 1 };
  }
  /* Resolve where every perfume currently sits: owned → niche slot (0..23),
     wish → right shelf (0..5), sampled → left shelf (0..5). */
  function pfAssign() {
    var res = { owned: {}, wish: [], sampled: [] };
    PF.items.forEach(function (p) {
      var st = pfStatus(p);
      var raw = (p.slot === '' || p.slot == null) ? NaN : Number(p.slot);
      if (st === 'owned') {
        var s = (raw >= 0 && raw < 24 && !res.owned[raw]) ? raw : -1;
        if (s < 0) { for (var i = 0; i < 24; i++) if (!res.owned[i]) { s = i; break; } }
        if (s >= 0 && s < 24) res.owned[s] = p;
      } else {
        var arr = res[st];
        var idx = (raw >= 0 && raw < 6 && !arr[raw]) ? raw : -1;
        if (idx < 0) { for (var j = 0; j < 6; j++) if (!arr[j]) { idx = j; break; } }
        if (idx >= 0 && idx < 6) arr[idx] = p;
      }
    });
    return res;
  }
  var pfLoadedOnce = false;
  function pfDisplayLoaded() {
    if (window.__sol && window.__sol.room === 'cabinet') pfLoadedOnce = true;
    if (!pfLoadedOnce) {
      var layer = $('#pfDisplay');
      if (layer && layer.querySelector('img[src]')) pfLoadedOnce = true;
    }
    return pfLoadedOnce;
  }
  function pfMediaHTML(p, loaded) {
    var src = p.photo || p.image || '';
    if (src) return '<img ' + (loaded ? 'src' : 'data-src') + '="' + esc(src) + '" alt="" draggable="false">';
    return bottleSvg(p.color);
  }
  function pfBottleHTML(p, rect, loaded) {
    return '<span class="pf-bottle" style="left:' + rect.x + 'px;top:' + rect.y + 'px;width:' + rect.w + 'px;height:' + rect.h + 'px">' +
      '<span class="pf-bottle-shadow"></span>' + pfMediaHTML(p, loaded) + '</span>';
  }
  function pfHydrateDisplay() {
    var layer = $('#pfDisplay'); if (!layer) return;
    $$('img[data-src]', layer).forEach(function (img) {
      var src = img.getAttribute('data-src');
      if (!src) return;
      img.removeAttribute('data-src');
      img.src = src;
    });
  }
  function renderPerfumeDisplay() {
    var layer = $('#pfDisplay'); if (!layer) return;
    var G = pfGeo();
    if (!G || !G.nicheX) return;
    var loaded = pfDisplayLoaded();
    var placed = pfAssign();
    var html = '';
    Object.keys(placed.owned).forEach(function (s) {
      var rect = pfSlotRect(Number(s));
      if (rect) html += pfBottleHTML(placed.owned[s], rect, loaded);
    });
    [['L', 'sampled'], ['R', 'wish']].forEach(function (z) {
      placed[z[1]].forEach(function (p, idx) {
        if (!p) return;
        var rect = pfShelfRect(z[0], idx);
        if (rect) html += pfBottleHTML(p, rect, loaded);
      });
    });
    layer.innerHTML = html;
    if (loaded) pfHydrateDisplay();
  }
  function refreshPerfumeMarks() {
    var G = pfGeo();
    if (!G || !G.nicheX) return;
    var placed = pfAssign();
    renderPerfumeDisplay();
    $$('.hotspot.pf-niche').forEach(function (b) {
      var s = Number(b.dataset.slot);
      var p = placed.owned[s];
      b.classList.toggle('has-item', !!p);
      b.setAttribute('aria-label', '향수 칸 ' + (s + 1) + (p ? ' — ' + (p.name || '향수') + ' 보기' : ' — 이 칸에 소장 향수 놓기'));
    });
    $$('.hotspot.pf-shelf').forEach(function (b) {
      var side = b.dataset.side || 'R', idx = Number(b.dataset.idx);
      var st = side === 'L' ? 'sampled' : 'wish';
      var zone = st === 'sampled' ? '시향' : '위시';
      var p = placed[st][idx];
      b.classList.toggle('has-item', !!p);
      b.setAttribute('aria-label', zone + ' 선반 ' + (idx + 1) + '번째 칸' + (p ? ' — ' + (p.name || '향수') + ' 보기' : ' — 이 칸에 ' + zone + ' 향수 놓기'));
    });
  }

  /* ────────────────────────── 북커버 책 선반 (La Bibliothèque de Couvertures) ────────────────────────── */
  function bcItems() {
    /* v34 · 실제 작품만 선반에: 초기 예시(sample) 북커버는 선반에서 제외(공방 아카이브 목록에는 그대로) */
    return AT.items.filter(function (a) { return a.cat === '북커버' && !a.sample; });
  }
  /* v46 · 사용자가 드래그로 바꾼 선반 위치(아이템 id → 슬롯 0..15)를 localStorage에 보관 */
  var BC_SLOT_KEY = 'sol_bookcover_slots_v1';
  function bcSlotOverrides() {
    var v = LS.get(BC_SLOT_KEY, null);
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  }
  /* 북커버를 16칸 선반(0..15)에 배치: v46 저장된 위치 → 명시한 slot → 오래된 순서대로 빈 칸에 앉힌다. */
  function bcAssign() {
    var placed = {};
    var overflow = [];
    var over = bcSlotOverrides();
    bcItems().slice().sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); }).forEach(function (a) {
      var hasOver = !!(a && a.id != null && over[a.id] != null && over[a.id] !== '');
      var raw = hasOver ? Number(over[a.id]) : ((a.slot === '' || a.slot == null) ? NaN : Number(a.slot));
      if (!hasOver && raw >= 0 && raw < 16 && placed[raw]) raw = NaN;   /* 다른 책이 이미 앉은 자리면 빈 칸으로 */
      if (raw >= 0 && raw < 16 && !placed[raw]) placed[raw] = a;
      else overflow.push(a);
    });
    overflow.forEach(function (a) {
      for (var i = 0; i < 16; i++) { if (!placed[i]) { placed[i] = a; break; } }
    });
    return placed;
  }
  function bcSaveSlotMap(placed, swaps) {
    var next = {};
    Object.keys(placed).forEach(function (s) { var a = placed[s]; if (a && a.id != null) next[String(a.id)] = Number(s); });
    (swaps || []).forEach(function (sw) { if (sw && sw.id != null) next[String(sw.id)] = Number(sw.slot); });
    return LS.set(BC_SLOT_KEY, next);
  }
  /* 두 칸의 북커버 위치를 맞바꾼다(빈 칸이면 그 칸으로 옮김). 성공하면 true. */
  function bcSwapSlots(fromSlot, toSlot) {
    fromSlot = Number(fromSlot); toSlot = Number(toSlot);
    if (!(fromSlot >= 0 && fromSlot < 16) || !(toSlot >= 0 && toSlot < 16) || fromSlot === toSlot) return false;
    var placed = bcAssign();
    var a = placed[fromSlot];
    if (!a || a.id == null) return false;
    var b = placed[toSlot];
    var swaps = [{ id: a.id, slot: toSlot }];
    if (b && b.id != null) swaps.push({ id: b.id, slot: fromSlot });
    return bcSaveSlotMap(placed, swaps);
  }
  function bcSlotRect(slot) {
    var G = bcGeo(); if (!G || !G.cols || !G.rows) return null;
    var n = Number(slot);
    if (!(n >= 0 && n < 16)) return null;
    var c = n % 4, r = Math.floor(n / 4);
    var row = G.rows[r]; if (!row) return null;
    return { x: G.cols[c], y: row.y, w: G.colW, h: row.h };
  }
  function bcMediaHTML(a) {
    if (a && a.photo) return '<img src="' + esc(a.photo) + '" alt="" draggable="false">';
    return bcCoverSVG(a || {});
  }
  function renderBookcoverDisplay() {
    var layer = $('#bcDisplay'); if (!layer) return;
    var G = bcGeo(); if (!G || !G.cols) return;
    var placed = bcAssign();
    var html = '';
    /* v36 · 줄마다 슬롯 높이가 달라도(1단 108 vs 2~4단 118 등) 모든 북커버가 같은 크기로 보이도록 가장 낮은 슬롯 높이에 맞춰 아래에 붙입니다. */
    var uniformH = G.rows.reduce(function (m, r) { return Math.min(m, r.h); }, Infinity);
    if (!isFinite(uniformH) || uniformH <= 0) uniformH = 0;
    Object.keys(placed).forEach(function (s) {
      var rect = bcSlotRect(Number(s)); if (!rect) return;
      var bh = (uniformH && uniformH < rect.h) ? uniformH : rect.h;
      var btop = rect.y + (rect.h - bh);
      html += '<span class="bc-book" data-slot="' + esc(s) + '" style="left:' + rect.x + 'px;top:' + btop + 'px;width:' + rect.w + 'px;height:' + bh + 'px">' +
        '<span class="bc-book-shadow"></span>' + bcMediaHTML(placed[s]) + '</span>';
    });
    layer.innerHTML = html;
  }
  function refreshBookcoverMarks() {
    var G = bcGeo(); if (!G || !G.cols) return;
    renderBookcoverDisplay();
    var placed = bcAssign();
    $$('.hotspot.bc-slot').forEach(function (b) {
      var s = Number(b.dataset.slot);
      var a = placed[s];
      b.classList.toggle('has-item', !!a);
      b.setAttribute('aria-label', '북커버 칸 ' + (s + 1) + (a ? ' — ' + (a.name || '북커버') + ' 보기' : ' — 이 칸에 새 북커버 놓기'));
    });
  }

  /* ────────────── v46 · 북커버 선반 탭=상세 바로 열기, 드래그/길게 누름=자리 바꾸기 ──────────────
     - 포인터가 10px 미만으로만 움직인 짧은 탭은 상세를 즉시 연다(뷰포트 팬 제스처보다 먼저 잡아 8~10px 잡음에도 끊기지 않음).
     - 10px 넘게 움직이거나 360ms 이상 누르고 있으면 들린 미리보기(고스트)를 띄우고, 다른 칸(빈 칸 포함 0~15)에 놓으면 두 칸을 맞바꾼다. */
  var BC_TAP_MAX = 10;
  var BC_HOLD_MS = 360;
  var bcDrag = null;

  function bcSlotAtPoint(x, y) {
    var best = null, bestOver = -Infinity;
    $$('.hotspot.bc-slot').forEach(function (el) {
      var r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = Math.abs(x - cx), dy = Math.abs(y - cy);
      var inX = dx <= r.width / 2 + 18, inY = dy <= r.height / 2 + 26;
      if (!inX || !inY) return;
      /* 칸 사각형 안에 있으면 우선, 아니면 가까운 칸 */
      var inside = (x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6);
      var score = inside ? 10000 - Math.hypot(dx, dy) : -Math.hypot(dx, dy);
      if (score > bestOver) { bestOver = score; best = el; }
    });
    return best;
  }
  function bcDragGhostMove(d, x, y) {
    if (!d.ghost) return;
    d.ghost.style.left = (x - d.grabDX) + 'px';
    d.ghost.style.top = (y - d.grabDY) + 'px';
  }
  function bcDragHover(d, x, y) {
    var el = bcSlotAtPoint(x, y);
    if (d.target !== el) {
      if (d.target) d.target.classList.remove('is-drop');
      d.target = el;
      if (el) el.classList.add('is-drop');
    }
  }
  function bcDragClear() {
    var d = bcDrag; if (!d) return;
    bcDrag = null;
    clearTimeout(d.holdTimer);
    if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
    if (d.bookEl) d.bookEl.classList.remove('is-lifted');
    $$('.hotspot.bc-slot.is-drop').forEach(function (el) { el.classList.remove('is-drop'); });
    var sc = $('.scene[data-room="bookcovers"]'); if (sc) sc.classList.remove('is-bc-dragging');
    try { if (d.el && d.el.hasPointerCapture && d.el.hasPointerCapture(d.id)) d.el.releasePointerCapture(d.id); } catch (e) {}
  }
  function bcDragBegin(d) {
    if (!d || bcDrag !== d || d.dragging) return;
    clearTimeout(d.holdTimer);
    d.dragging = true;
    var sc = $('.scene[data-room="bookcovers"]'); if (sc) sc.classList.add('is-bc-dragging');
    if (d.bookEl) d.bookEl.classList.add('is-lifted');
    var g = document.createElement('div');
    g.className = 'bc-drag-ghost';
    g.style.width = d.w + 'px'; g.style.height = d.h + 'px';
    if (d.src) { var im = document.createElement('img'); im.src = d.src; im.alt = ''; im.draggable = false; g.appendChild(im); }
    else if (d.bookEl) g.innerHTML = d.bookEl.innerHTML;
    document.body.appendChild(g);
    d.ghost = g;
    bcDragGhostMove(d, d.lastX, d.lastY);
    bcDragHover(d, d.lastX, d.lastY);
  }
  function bcShelfPointerDown(e) {
    if (!window.__sol || window.__sol.room !== 'bookcovers' || window.__sol.busy) return;
    if (bcDrag) { if (e.pointerId !== bcDrag.id) bcDragClear(); return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var t = e.target;
    var slotEl = (t && t.closest) ? t.closest('.hotspot.bc-slot') : null;
    var bookEl = (t && t.closest) ? t.closest('#bcDisplay .bc-book') : null;
    var slot = -1;
    if (slotEl) slot = Number(slotEl.dataset.slot);
    else if (bookEl) slot = Number(bookEl.dataset.slot);
    if (!(slot >= 0 && slot < 16)) return;
    var placed = bcAssign();
    if (!placed[slot]) return;   /* 빈 칸은 기존 핫스팟(새 북커버 놓기)이 그대로 받는다 */
    /* 본체(버튼)를 누르든 가름끈(이미지)을 누르든 같은 책의 .bc-book을 찾아 미리보기에 쓴다 */
    if (!bookEl) bookEl = $('#bcDisplay .bc-book[data-slot="' + slot + '"]');
    e.stopPropagation();
    e.preventDefault();
    var img = bookEl ? bookEl.querySelector('img') : null;
    var el = slotEl || bookEl;
    var ir = img ? img.getBoundingClientRect() : el.getBoundingClientRect();
    var d = bcDrag = {
      id: e.pointerId, el: el, slot: slot, slotEl: slotEl, bookEl: bookEl, img: img,
      startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY,
      pointerType: e.pointerType || '', t0: performance.now(),
      grabDX: e.clientX - ir.left, grabDY: e.clientY - ir.top,
      w: ir.width, h: ir.height, src: img ? (img.getAttribute('src') || '') : '',
      dragging: false, target: null, ghost: null, holdTimer: 0
    };
    try { if (el.setPointerCapture) el.setPointerCapture(e.pointerId); } catch (err) {}
    d.holdTimer = setTimeout(function () {
      if (bcDrag !== d || d.dragging) return;
      bcDragBegin(d);
    }, BC_HOLD_MS);
  }
  function bcShelfPointerMove(e) {
    var d = bcDrag; if (!d || e.pointerId !== d.id) return;
    d.lastX = e.clientX; d.lastY = e.clientY;
    if (!d.dragging) {
      var dist = Math.hypot(d.lastX - d.startX, d.lastY - d.startY);
      if (dist <= BC_TAP_MAX) return;
      bcDragBegin(d);
      return;
    }
    bcDragGhostMove(d, d.lastX, d.lastY);
    bcDragHover(d, d.lastX, d.lastY);
  }
  function bcShelfPointerUp(e) {
    var d = bcDrag; if (!d || e.pointerId !== d.id) return;
    var wasDragging = d.dragging;
    var toSlot = (wasDragging && d.target) ? Number(d.target.dataset.slot) : -1;
    var dist = Math.hypot(d.lastX - d.startX, d.lastY - d.startY);
    var dt = performance.now() - d.t0;
    var slotEl = d.slotEl;
    var pointerType = d.pointerType;
    var fromSlot = d.slot;
    bcDragClear();
    if (wasDragging) {
      if (toSlot >= 0 && toSlot !== fromSlot) {
        if (bcSwapSlots(fromSlot, toSlot)) {
          refreshBookcoverMarks();
          toast('북커버 자리를 바꿨어요');
        }
      }
      return;
    }
    if (dist <= BC_TAP_MAX && dt < 700) {
      if (!slotEl) slotEl = $('.hotspot.bc-slot[data-slot="' + fromSlot + '"]');
      handleHotspot(slotEl, pointerType);
    }
  }
  function bcShelfPointerCancel(e) {
    var d = bcDrag; if (!d || e.pointerId !== d.id) return;
    bcDragClear();
  }
  function bindBookcoverShelfGestures() {
    var vp = $('.scene[data-room="bookcovers"] .viewport');
    if (!vp) return;
    /* 캡처 단계에서 먼저 받아, 북커버 위에서 시작한 포인터는 뷰포트 팬·핀치로 넘어가지 않게 한다. */
    vp.addEventListener('pointerdown', bcShelfPointerDown, true);
    window.addEventListener('pointermove', bcShelfPointerMove, true);
    window.addEventListener('pointerup', bcShelfPointerUp, true);
    window.addEventListener('pointercancel', bcShelfPointerCancel, true);
  }

  /* ────────────────────────── room action pill ────────────────────────── */
  var ROOM_KIND = { cabinet: 'perfume', armoire: 'armoire', atelier: 'atelier', bookcovers: 'bookcovers' };
  var KIND_META = {
    perfume: { eyebrow: 'LE CABINET · PARFUMS DE PARIS', action: '전체 컬렉션 보기', listTitle: '나의 향수 컬렉션' },
    armoire: { eyebrow: "L'ARMOIRE · COLLECTION BALLET", action: '전체 옷장 보기', listTitle: '나의 발레복 옷장' },
    atelier: { eyebrow: "L'ATELIER · ARCHIVE DE COUTURE", action: '전체 공방 보기', listTitle: '미싱 공방 아카이브' },
    bookcovers: { eyebrow: 'LA BIBLIOTHÈQUE · COUVERTURES', action: '북커버 전체 보기', listTitle: '북커버 책 선반' }
  };
  function currentRoom() { return (window.__sol && window.__sol.room) || 'salon'; }
  /* v24 · 겹창이 열리고 닫힐 때 index.html에 알려 기록(뒤로가기) 칸을 맞춥니다. */
  function layersChanged() { if (window.__solLayersChanged) window.__solLayersChanged(); }
  function openLayerCount() {
    var n = 0;
    if (sheet.kind) n++;
    if (spotEl && spotEl.classList.contains('is-open')) n++;
    if (zoomEl && zoomEl.classList.contains('is-open')) n++;
    if (lbEl && !lbEl.hidden) n++;
    return n;
  }
  function closeTopLayer() {
    if (zoomEl && zoomEl.classList.contains('is-open')) { closeZoom(); return; }
    if (spotEl && spotEl.classList.contains('is-open')) { closeSpotlight(); return; }
    if (lbEl && !lbEl.hidden) { closeLightbox(); return; }
    if (sheet.kind) closeSheet();
  }
  function kindCount(kind) {
    if (kind === 'perfume') return PF.items.length;
    if (kind === 'armoire') return AR.items.length + AR.wishes.length;
    if (kind === 'bookcovers') return bcItems().length;
    return AT.items.length;
  }
  function onRoomChange(room) {
    var kind = ROOM_KIND[room];
    var btn = $('#roomAction');
    if (!btn) return;
    /* 보조 진입 pill: 공방 → 「북커버 책 선반 보기」 · 북커버 선반 → 「＋ 새 북커버 놓기」 */
    var sub = $('#subAction'), subLab = $('#subActionLabel');
    if (sub) {
      if (room === 'atelier') { sub.hidden = false; sub.dataset.mode = 'shelf'; if (subLab) subLab.textContent = '북커버 책 선반 보기'; }
      else if (room === 'bookcovers') { sub.hidden = false; sub.dataset.mode = 'add-bc'; if (subLab) subLab.textContent = '＋ 새 북커버 놓기'; }
      else { sub.hidden = true; sub.dataset.mode = ''; }
    }
    if (!kind) { btn.hidden = true; return; }
    btn.hidden = false;
    var lab = $('#roomActionLabel');
    if (lab) lab.textContent = KIND_META[kind].action;
    var cnt = kindCount(kind);
    var c = $('#roomActionCount');
    if (c) { c.textContent = String(cnt); c.hidden = !cnt; }
    refreshPerfumeMarks();
    refreshBookcoverMarks();
  }
  function handleHotspot(el, pointerType) {
    if (!el || !el.dataset) return false;
    if (el.dataset.action === 'pf-slot' || el.dataset.action === 'pf-shelf' || el.dataset.action === 'bc-slot' || el.dataset.action === 'ar-zone' || el.dataset.action === 'at-zone') solTapHintHide();
    var a = el.dataset.action;
    /* A finger/pen tap opens the sheet on pointerup (before the browser's trailing
       compatibility click). Guard that one ghost click so it can't land on the newly
       opened veil/sheet and close it immediately. */
    var guard = pointerType === 'touch' || pointerType === 'pen';
    if (a === 'pf-slot') {
      var slot = Number(el.dataset.slot);
      var placed = pfAssign();
      var item = placed.owned[slot];
      if (item) openPerfumeSpotlight(item, el, guard);
      else openSheet('perfume', { view: 'form', param: 'new', presetSlot: slot, presetStatus: 'owned', guardClick: guard });
      return true;
    }
    if (a === 'pf-shelf') {
      var side = el.dataset.side || 'R';
      var st = side === 'L' ? 'sampled' : 'wish';
      var idx = Number(el.dataset.idx);
      var placed2 = pfAssign();
      var item2 = placed2[st][idx];
      if (item2) openPerfumeSpotlight(item2, el, guard);
      else openSheet('perfume', { view: 'form', param: 'new', presetSlot: idx, presetStatus: st, guardClick: guard });
      return true;
    }
    if (a === 'ar-zone') { openSheet('armoire', { view: 'list', tab: 'closet', filter: el.dataset.cat || '전체', guardClick: guard }); return true; }
    if (a === 'at-zone') { openSheet('atelier', { view: 'list', filter: el.dataset.cat || '전체', guardClick: guard }); return true; }
    if (a === 'bc-slot') {
      var bSlot = Number(el.dataset.slot);
      var bPlaced = bcAssign();
      var bItem = bPlaced[bSlot];
      /* v28 · 책장에서 누르면 스포트라이트를 건너뛰고 바로 뜨왈 배경 상세 페이지(atDetailHTML)를 엽니다. */
      if (bItem) openSheet('atelier', { view: 'detail', param: String(bItem.id), guardClick: guard });
      else openSheet('atelier', { view: 'form', param: 'new', cat: '북커버', guardClick: guard });
      return true;
    }
    return false;
  }

  /* ────────────────────────── sheet framework ────────────────────────── */
  var modal = null, body = null, sheetEl = null, lbEl = null;
  var photoForm = null;
  var ghostGuardUntil = 0;

  function parkStaticLinks() {
    var home = $('#solStaticLinks'); if (!home || !body) return;
    $$('.sol-static-slot > a', body).forEach(function (a) { home.appendChild(a); });
  }
  function mountStaticLinks() {
    if (!body) return;
    $$('.sol-static-slot', body).forEach(function (slot) {
      var key = slot.getAttribute('data-slot');
      var a = key ? document.getElementById(key) : null;
      if (a) slot.appendChild(a);
    });
  }

  function openSheet(kind, opts) {
    opts = opts || {};
    /* Swallow the single trailing compatibility click a touch tap produces right after
       pointerup opens the sheet (otherwise it hits .sol-veil and closes it at once). */
    ghostGuardUntil = opts.guardClick ? performance.now() + 700 : 0;
    sheet.kind = kind;
    sheet.hist = [];
    sheet.view = opts.view || 'list';
    sheet.param = opts.param != null ? String(opts.param) : null;
    sheet.armed = null;
    sheet.notice = '';
    sheet.form = null;
    sheet.manualSel = null;

    if (kind === 'perfume') { PF.query = ''; PF.filter = opts.filter || '전체'; PF.brand = '전체'; }
    if (kind === 'armoire') { AR.query = ''; AR.tab = opts.tab || 'closet'; AR.filter = opts.filter || '전체'; AR.wishFilter = '전체'; }
    if (kind === 'atelier') { AT.query = ''; AT.filter = opts.filter || '전체'; AT.status = '전체'; }

    if (sheet.view === 'detail') sheet.hist = [{ view: 'list', param: null }];
    if (sheet.view === 'form') { sheet.hist = [{ view: 'list', param: null }]; startForm(kind, sheet.param, opts); }

    /* 첫 진입(목록)만 비균일 스태거, 그 뒤 열림·상세 이동은 조용한 크로스페이드 */
    if (sheet.view === 'list') {
      pendingEnter = enteredKinds[kind] ? 'view' : 'first';
      enteredKinds[kind] = true;
    } else {
      pendingEnter = 'view';
    }

    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    resetSheetDragInline();
    inkMemory = {};
    requestAnimationFrame(function () { modal.classList.add('is-open'); });
    render(true);
    layersChanged();
  }
  function closeSheet() {
    if (!sheet.kind) return;
    spinTeardown();
    if (zoomEl && !zoomEl.hidden) closeZoom(true);
    if (spotEl && !spotEl.hidden) closeSpotlight(true);
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    parkStaticLinks();
    var wasKb = sheet.kind;
    sheet.kind = null; sheet.view = 'list'; sheet.param = null; sheet.hist = []; sheet.form = null;
    setTimeout(function () {
      if (!sheet.kind) {
        modal.hidden = true; if (body) body.innerHTML = '';
        resetSheetDragInline();
        clearGhosts();
      }
    }, 340);
    if (wasKb && window.__solCabinet_onClose) window.__solCabinet_onClose();
    layersChanged();
  }
  /* v20 · 시트 스와이프 닫기·뷰 크로스페이드가 남긴 인라인 스타일·고스트 정리 */
  function resetSheetDragInline() {
    if (!sheetEl) return;
    sheetEl.style.transition = ''; sheetEl.style.transform = '';
    sheetEl.classList.remove('is-dragging');
    if (modal) {
      modal.classList.remove('is-dragging');
      var v = $('.sol-veil', modal);
      if (v) { v.style.transition = ''; v.style.opacity = ''; }
    }
  }
  function clearGhosts() {
    if (!sheetEl) return;
    $$('.sol-view-ghost', sheetEl).forEach(function (g) { if (g.parentNode) g.parentNode.removeChild(g); });
  }
  function goView(view, param, opts) {
    sheet.hist.push({ view: sheet.view, param: sheet.param });
    sheet.view = view;
    sheet.param = param != null ? String(param) : null;
    sheet.armed = null; sheet.notice = '';
    pendingEnter = 'view';
    inkMemory = {};
    if (view === 'form') startForm(sheet.kind, sheet.param, opts || {});
    render(true);
  }
  function replaceView(view, param, opts) {
    sheet.view = view;
    sheet.param = param != null ? String(param) : null;
    if (view === 'list') sheet.hist = [];
    sheet.armed = null; sheet.notice = '';
    pendingEnter = 'view';
    inkMemory = {};
    if (view === 'form') startForm(sheet.kind, sheet.param, opts || {});
    else sheet.form = null;
    render(true);
  }
  function backView() {
    if (!sheet.hist.length) { closeSheet(); return; }
    var p = sheet.hist.pop();
    sheet.view = p.view; sheet.param = p.param;
    sheet.armed = null; sheet.notice = '';
    if (sheet.view === 'form') { /* keep existing form state if we came from it */ }
    else sheet.form = null;
    pendingEnter = 'view';
    inkMemory = {};
    render(true);
  }

  function headerInfo() {
    var kind = sheet.kind;
    var meta = KIND_META[kind] || { eyebrow: '', listTitle: '' };
    var title = meta.listTitle;
    if (sheet.view === 'detail') {
      var id = sheet.param;
      if (kind === 'perfume') {
        var p = PF.items.filter(function (x) { return String(x.id) === String(id); })[0];
        title = p ? p.name : '향수';
      } else if (kind === 'armoire') {
        var f = findBallet(id);
        title = f ? f.item.name : (AR.tab === 'wish' ? '위시리스트' : '발레복');
      } else {
        var a = AT.items.filter(function (x) { return String(x.id) === String(id); })[0];
        title = a ? a.name : '공방 작품';
      }
    } else if (sheet.view === 'form') {
      var f2 = sheet.form;
      if (kind === 'perfume') title = (f2 && f2.editing) ? '향수 정보 수정' : '향수 놓기';
      else if (kind === 'armoire') {
        if (f2 && f2.editing) title = f2.wish ? '위시 수정' : '옷 정보 수정';
        else title = (f2 && f2.wish) ? '위시 추가' : '새 옷 등록';
      } else title = (f2 && f2.editing) ? '작품 정보 수정' : '새 작품 기록';
    } else if (sheet.view === 'manual') {
      title = '직접 고르기';
    } else if (kind === 'armoire') {
      if (AR.tab === 'coord') title = '오늘의 코디';
      else if (AR.tab === 'wish') title = '위시리스트';
    }
    return { eyebrow: meta.eyebrow, title: title };
  }

  function render(resetScroll) {
    if (!modal || !body) return;
    spinTeardown();
    body = $('#solBody');
    var prevScroll = body ? body.scrollTop : 0;
    var h = headerInfo();
    var eb = $('#solEyebrow'), tt = $('#solTitle'), bk = $('#solBack');
    if (eb) eb.textContent = h.eyebrow;
    if (tt) tt.textContent = h.title;
    if (bk) { bk.hidden = !sheet.hist.length; bk.disabled = !sheet.hist.length; }

    var html = '';
    if (sheet.view === 'list') html = listHTML(sheet.kind);
    else if (sheet.view === 'detail') html = detailHTML(sheet.kind, sheet.param);
    else if (sheet.view === 'form') html = formHTML(sheet.kind);
    else if (sheet.view === 'manual') html = manualHTML();

    /* v28 · minimal 상세(밤비 북커버)는 모바일 바텀시트가 내용 높이에 맞춰 짧게 뜹니다. */
    if (sheetEl) {
      var isMinimal = false;
      if (sheet.view === 'detail' && sheet.kind === 'atelier') {
        var minIt = AT.items.filter(function (x) { return String(x.id) === String(sheet.param); })[0];
        isMinimal = !!(minIt && minIt.minimal);
      }
      sheetEl.classList.toggle('is-minimal', isMinimal);
    }

    parkStaticLinks();

    /* v20 · 같은 시트 안 뷰 전환 — 옛 내용을 고스트 레이어로 옮겨 180ms 크로스페이드로
       빼고, 새 내용은 translateY(6px)에서 180ms ease-out 으로 떠오릅니다. */
    var ghost = null;
    if (pendingEnter === 'view' && !prefersReduce() && body.childNodes.length && sheetEl) {
      var bodyRect = body.getBoundingClientRect();
      var sheetRect = sheetEl.getBoundingClientRect();
      if (bodyRect.width > 0 && bodyRect.height > 0) {
        ghost = document.createElement('div');
        ghost.className = 'sol-view-ghost';
        ghost.setAttribute('aria-hidden', 'true');
        ghost.style.left = (bodyRect.left - sheetRect.left) + 'px';
        ghost.style.top = (bodyRect.top - sheetRect.top) + 'px';
        ghost.style.width = bodyRect.width + 'px';
        ghost.style.height = bodyRect.height + 'px';
        var gcs = getComputedStyle(body);
        ghost.style.padding = gcs.padding;
        var holder = ghost;
        if (prevScroll > 0) {
          holder = document.createElement('div');
          holder.style.transform = 'translateY(' + (-prevScroll) + 'px)';
          ghost.appendChild(holder);
        }
        while (body.firstChild) holder.appendChild(body.firstChild);
        var gid = ghost.querySelectorAll('[id]');
        for (var gi = 0; gi < gid.length; gi++) gid[gi].removeAttribute('id');
        sheetEl.appendChild(ghost);
      }
    }

    body.innerHTML = html;
    mountStaticLinks();
    initSpinViewer();
    initHeroGallery();
    body.scrollTop = resetScroll ? 0 : prevScroll;

    if (ghost) {
      var gout = ghost.animate([
        { opacity: 1, transform: 'translateY(0)' },
        { opacity: 0, transform: 'translateY(-5px)' }
      ], { duration: 180, easing: EASE_OUT_JS, fill: 'both' });
      var gfin = function () { if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost); };
      gout.finished.then(gfin, gfin);
      setTimeout(gfin, 320);
    }

    if (pendingEnter) {
      var enterMode = pendingEnter; pendingEnter = 0;
      body.classList.remove('is-enter');
      body.setAttribute('data-enter', enterMode);
      void body.offsetWidth;
      body.classList.add('is-enter');
      var grid = $('#solListBox', body);
      if (grid && enterMode === 'first') {
        grid.classList.add('is-stagger');
        setTimeout(function () { if (grid) grid.classList.remove('is-stagger'); }, 760);
      }
      clearTimeout(enterTimer);
      enterTimer = setTimeout(function () { if (body) body.classList.remove('is-enter'); }, enterMode === 'view' ? 300 : 400);
    }
    syncInkIndicators();
    if (sheet.view === 'form') afterPhotoBoxRender();
    /* v22 · '기억의 한 조각' 인장 — 상세가 열릴 때 한 번 쾅-하고 찍히듯 내려앉음 */
    var stampEl = $('.sol-stamp', body);
    if (stampEl) {
      stampEl.classList.remove('is-stamping');
      void stampEl.getBoundingClientRect();
      stampEl.classList.add('is-stamping');
      setTimeout(function () { if (stampEl) stampEl.classList.remove('is-stamping'); }, 980);
    }
  }

  /* v20 · 세그먼트(.sol-statusseg) · 탭(.sol-tabs) 활성 알약이 미끄러져 이동 (FLIP) */
  function paintInk(container, key) {
    if (!container) return;
    var active = container.querySelector('.is-on, .is-active');
    var ink = null;
    var kids = container.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].classList && kids[i].classList.contains('sol-ink')) { ink = kids[i]; break; }
    }
    if (!ink) {
      ink = document.createElement('span');
      ink.className = 'sol-ink';
      ink.setAttribute('aria-hidden', 'true');
      container.insertBefore(ink, container.firstChild);
    }
    if (!active) { ink.style.opacity = '0'; return; }
    ink.style.opacity = '';
    var x = active.offsetLeft, y = active.offsetTop, w = active.offsetWidth, h = active.offsetHeight;
    ink.setAttribute('data-val', active.getAttribute('data-val') || '');
    var prev = inkMemory[key];
    if (prev && Math.abs(prev.w - w) < 0.5 && Math.abs(prev.h - h) < 0.5 && Math.abs(prev.x - x) > 0.5) {
      ink.style.transition = 'none';
      ink.style.transform = 'translate(' + prev.x + 'px,' + y + 'px)';
      ink.style.width = prev.w + 'px';
      ink.style.height = h + 'px';
      void ink.offsetWidth;
      ink.style.transition = '';
      ink.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      ink.style.width = w + 'px';
    } else {
      ink.style.transition = 'none';
      ink.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      ink.style.width = w + 'px';
      ink.style.height = h + 'px';
      void ink.offsetWidth;
      ink.style.transition = '';
    }
    inkMemory[key] = { x: x, y: y, w: w, h: h };
  }
  function syncInkIndicators() {
    if (!body) return;
    paintInk($('.sol-statusseg', body), 'seg:' + (sheet.kind || ''));
    paintInk($('.sol-tabs', body), 'tabs:' + (sheet.kind || ''));
  }

  /* ────────────────────────── LIST VIEWS ────────────────────────── */
  function listHTML(kind) {
    if (kind === 'perfume') return pfListHTML();
    if (kind === 'armoire') return arListHTML();
    return atListHTML();
  }
  function updateListBox() {
    var box = $('#solListBox'); if (!box) return;
    box.classList.remove('is-stagger');
    if (sheet.kind === 'perfume') box.innerHTML = pfCardsHTML();
    else if (sheet.kind === 'armoire') {
      if (AR.tab === 'wish') box.innerHTML = arWishCardsHTML();
      else if (AR.tab === 'closet') box.innerHTML = arCardsHTML();
    } else if (sheet.kind === 'atelier') box.innerHTML = atCardsHTML();
  }

  /* ── perfume list ── */
  function pfMatchesQuery(p, q) {
    if (!q) return true;
    q = q.toLowerCase();
    var hay = [p.brand, p.name, p.name_en, p.summary, p.memo].concat(p.top || [], p.middle || [], p.base || [], p.families || []).join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }
  function pfFiltered() {
    var q = PF.query.trim();
    return PF.items.filter(function (p) {
      var st = pfStatus(p);
      if (PF.filter === '소장' && st !== 'owned') return false;
      if (PF.filter === '위시' && st !== 'wish') return false;
      if (PF.filter === '시향' && st !== 'sampled') return false;
      if (PF.brand !== '전체' && String(p.brand || '기타') !== PF.brand) return false;
      return pfMatchesQuery(p, q);
    });
  }
  function pfThumbHTML(p) {
    if (p.photo) return '<img src="' + esc(p.photo) + '" alt="' + esc(p.name) + '">';
    if (p.image) return '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + ' 향수병">';
    return bottleSvg(p.color);
  }
  function pfOrnHTML() {
    return '<span class="pf-arch-orn orn-tl" aria-hidden="true"></span>' +
      '<span class="pf-arch-orn orn-tr" aria-hidden="true"></span>' +
      '<span class="pf-arch-orn orn-bl" aria-hidden="true"></span>' +
      '<span class="pf-arch-orn orn-br" aria-hidden="true"></span>' +
      '<span class="pf-arch-key" aria-hidden="true"></span>';
  }
  function pfFrameHTML(inner, cls) {
    return '<span class="pf-arch' + (cls ? ' ' + cls : '') + '">' +
      '<span class="pf-arch-in">' + inner + '</span>' + pfOrnHTML() + '</span>';
  }
  function pfCardHTML(p) {
    var zone = PF_ZONE[pfStatus(p)];
    return '<button type="button" class="sol-card pf-card" data-act="pf-open" data-id="' + esc(p.id) + '">' +
      '<span class="sol-badge' + (zone.badge ? ' ' + zone.badge : '') + '">' + zone.label + '</span>' +
      pfFrameHTML(pfThumbHTML(p), 'pf-thumb') +
      '<span class="sol-kicker">' + esc(p.brand || 'Maison') + '</span>' +
      '<span class="sol-name">' + esc(p.name) + '</span>' +
      '<span class="sol-meta">' + ((p.families || []).slice(0, 2).join(' · ') || (p.name_en || '')) + '</span>' +
      '</button>';
  }
  function pfCardsHTML() {
    var list = pfFiltered();
    if (!list.length) {
      return '<div class="sol-empty" style="grid-column:1/-1"><span class="big">✦</span>' +
        (PF.items.length ? '이 조건에 맞는 향수가 없어요.<br>다른 필터나 검색어로 찾아보세요.' :
          '아직 향수가 없어요.<br><b>＋</b> 버튼으로 첫 향수를 진열해 보세요.') + '</div>';
    }
    return list.map(pfCardHTML).join('');
  }
  function pfListHTML() {
    var total = PF.items.length;
    var counts = { '전체': total, '소장': 0, '위시': 0, '시향': 0 };
    PF.items.forEach(function (p) { counts[PF_ZONE[pfStatus(p)].label]++; });
    var chip = function (label, n, active, act, val) {
      return '<button type="button" class="sol-chip' + (active ? ' is-active' : '') + '" data-act="' + act + '" data-val="' + esc(val) + '">' +
        esc(label) + '<span class="n">' + n + '</span></button>';
    };
    var chips = '<div class="sol-chips" role="group" aria-label="소장·위시·시향 필터">' +
      chip('전체', total, PF.filter === '전체', 'pf-filter', '전체') +
      chip('소장', counts['소장'], PF.filter === '소장', 'pf-filter', '소장') +
      chip('위시', counts['위시'], PF.filter === '위시', 'pf-filter', '위시') +
      chip('시향', counts['시향'], PF.filter === '시향', 'pf-filter', '시향') + '</div>';

    var brands = {};
    PF.items.forEach(function (p) { var b = String(p.brand || '기타').trim() || '기타'; brands[b] = (brands[b] || 0) + 1; });
    var brandNames = Object.keys(brands).sort(function (a, b) { return brands[b] - brands[a] || a.localeCompare(b, 'ko'); });
    var brandChips = '';
    if (brandNames.length > 1) {
      brandChips = '<div class="sol-chips" role="group" aria-label="브랜드 필터">' +
        chip('전체 브랜드', total, PF.brand === '전체', 'pf-brand', '전체') +
        brandNames.map(function (b) { return chip(b, brands[b], PF.brand === b, 'pf-brand', b); }).join('') + '</div>';
    }

    var toolbar = '<div class="sol-toolbar">' +
      '<input id="solSearch" class="sol-input" type="search" inputmode="search" placeholder="향수·브랜드·노트 검색" value="' + esc(PF.query) + '" aria-label="향수 검색">' +
      '<button type="button" class="sol-btn brass sol-add" data-act="pf-add" aria-label="새 향수 놓기">＋</button></div>';

    return chips + brandChips + toolbar + '<div id="solListBox" class="sol-grid">' + pfCardsHTML() + '</div>';
  }

  /* ── armoire list ── */
  function arMatchFilter(it, f) {
    if (f === '전체') return true;
    if (f === '니트·워머') return it.cat === '상의워머' || it.cat === '레그워머' || it.cat === '니트' || it.cat === '워머';
    return it.cat === f;
  }
  function arMatchesQuery(it, q) {
    if (!q) return true;
    q = q.toLowerCase();
    return [it.name, it.brand, it.color, it.cat, it.size, it.memo, it.status].join(' ').toLowerCase().indexOf(q) >= 0;
  }
  function arFiltered() {
    var q = AR.query.trim();
    return AR.items.filter(function (it) { return arMatchFilter(it, AR.filter) && arMatchesQuery(it, q); });
  }
  function arWishFiltered() {
    var q = AR.query.trim();
    return AR.wishes.filter(function (it) {
      if (AR.wishFilter !== '전체' && !arMatchFilter(it, AR.wishFilter)) return false;
      return arMatchesQuery(it, q);
    });
  }
  function arCardHTML(it) {
    var meta = [it.color || '미지정'];
    if (it.size) meta.push(it.size);
    if (it.status && it.status !== '보유') meta.push(it.status);
    return '<button type="button" class="sol-card ar-card" data-act="ar-open" data-id="' + esc(it.id) + '">' +
      '<span class="sol-badge">' + esc(it.cat) + '</span>' +
      '<span class="thumb">' + itemArt(it) + '</span>' +
      '<span class="sol-kicker">' + esc(it.brand || '기타') + '</span>' +
      '<span class="sol-name">' + esc(it.name) + '</span>' +
      '<span class="sol-meta"><i class="dot" style="background:' + esc(/^#[0-9a-fA-F]{6}$/.test(it.hex || '') ? it.hex : '#ddd') + '"></i>' + esc(meta.join(' · ')) + '</span>' +
      '</button>';
  }
  function arCardsHTML() {
    var list = arFiltered();
    if (!list.length) {
      return '<div class="sol-empty" style="grid-column:1/-1"><span class="big">✦</span>' +
        (AR.items.length ? '이 조건에 맞는 옷이 없어요.' : '옷장이 비어 있어요.<br><b>＋</b> 버튼으로 첫 발레복을 걸어 보세요.') + '</div>';
    }
    return list.map(arCardHTML).join('');
  }
  function arWishCardHTML(w) {
    var url = safeUrl(w.url);
    return '<div class="sol-card ar-card wish-card">' +
      '<button type="button" class="card-main" data-act="ar-open" data-id="' + esc(w.id) + '">' +
      '<span class="sol-badge wish">위시</span>' +
      '<span class="thumb">' + itemArt(w) + '</span>' +
      '<span class="sol-kicker">' + esc(w.brand || '기타') + '</span>' +
      '<span class="sol-name">' + esc(w.name) + '</span>' +
      '<span class="sol-meta"><i class="dot" style="background:' + esc(/^#[0-9a-fA-F]{6}$/.test(w.hex || '') ? w.hex : '#ddd') + '"></i>' +
      esc([w.cat, w.color || '미지정', w.size || ''].filter(Boolean).join(' · ')) + '</span>' +
      (Number(w.price) ? '<span class="sol-name" style="font-size:13px">' + fmtWon(w.price) + '</span>' : '') +
      '</button>' +
      '<div class="sol-card-actions">' +
      (url ? '<a class="sol-mini" href="' + esc(url) + '">상품 ↗</a>' : '') +
      '<button type="button" class="sol-mini brass" data-act="ar-wish-to-closet" data-id="' + esc(w.id) + '">옷장으로</button>' +
      '<button type="button" class="sol-mini" data-act="ar-del-wish" data-id="' + esc(w.id) + '" aria-label="위시 삭제">✕</button>' +
      '</div></div>';
  }
  function arWishCardsHTML() {
    var list = arWishFiltered();
    if (!list.length) {
      return '<div class="sol-empty" style="grid-column:1/-1"><span class="big">✦</span>' +
        (AR.wishes.length ? '이 조건에 맞는 위시가 없어요.' : '갖고 싶은 발레복을 담아 두면<br>무엇을 먼저 살지 순위로 알려드려요.') + '</div>';
    }
    return list.map(arWishCardHTML).join('');
  }
  function arListHTML() {
    var way = function (t, label) {
      return '<button type="button" class="sol-tab' + (AR.tab === t ? ' is-active' : '') + '" data-act="ar-tab" data-tab="' + t + '" role="tab" aria-selected="' + (AR.tab === t ? 'true' : 'false') + '">' + label + '</button>';
    };
    var tabs = '<div class="sol-tabs" role="tablist" aria-label="옷장 구분">' + way('closet', '옷장') + way('coord', '코디') + way('wish', '위시') + '</div>';
    if (AR.tab === 'coord') return tabs + arCoordHTML();
    if (AR.tab === 'wish') return tabs + arWishHTML();
    return tabs + arClosetHTML();
  }
  function arClosetHTML() {
    var counts = {};
    AR_FILTERS.forEach(function (f) { counts[f] = AR.items.filter(function (it) { return arMatchFilter(it, f); }).length; });
    var chips = '<div class="sol-chips" role="group" aria-label="카테고리 필터">' + AR_FILTERS.map(function (f) {
      return '<button type="button" class="sol-chip' + (AR.filter === f ? ' is-active' : '') + '" data-act="ar-filter" data-val="' + esc(f) + '">' + esc(f) + '<span class="n">' + counts[f] + '</span></button>';
    }).join('') + '</div>';
    var toolbar = '<div class="sol-toolbar">' +
      '<input id="solSearch" class="sol-input" type="search" inputmode="search" placeholder="이름·브랜드·색상 검색" value="' + esc(AR.query) + '" aria-label="옷장 검색">' +
      '<button type="button" class="sol-btn brass sol-add" data-act="ar-add" aria-label="새 옷 등록">＋</button></div>';
    return chips + toolbar + '<div id="solListBox" class="sol-grid">' + arCardsHTML() + '</div>';
  }
  function arWishHTML() {
    var total = AR.wishes.reduce(function (a, w) { return a + (Number(w.price) || 0); }, 0);
    var counts = {};
    AR_FILTERS.forEach(function (f) { counts[f] = AR.wishes.filter(function (w) { return arMatchFilter(w, f); }).length; });
    var chips = '<div class="sol-chips" role="group" aria-label="위시 카테고리 필터">' + AR_FILTERS.map(function (f) {
      return '<button type="button" class="sol-chip' + (AR.wishFilter === f ? ' is-active' : '') + '" data-act="ar-wish-filter" data-val="' + esc(f) + '">' + esc(f) + '<span class="n">' + counts[f] + '</span></button>';
    }).join('') + '</div>';
    var toolbar = '<div class="sol-toolbar">' +
      '<input id="solSearch" class="sol-input" type="search" inputmode="search" placeholder="위시 검색" value="' + esc(AR.query) + '" aria-label="위시 검색">' +
      '<button type="button" class="sol-btn brass sol-add" data-act="ar-add-wish" aria-label="위시 추가">＋</button></div>';
    return '<div class="sol-wish-summary"><div><div class="ws-count">' + AR.wishes.length + '개</div>' +
      '<div class="ws-price">예상 합계 ' + fmtWon(total) + '</div></div>' +
      '<button type="button" class="sol-btn brass" data-act="ar-add-wish">＋ 위시 추가</button></div>' +
      arAnalysisHTML() + chips + toolbar + '<div id="solListBox" class="sol-grid">' + arWishCardsHTML() + '</div>';
  }

  /* ── atelier list ── */
  function atMatchesQuery(a, q) {
    if (!q) return true;
    q = q.toLowerCase();
    return [a.name, a.cat, a.fabric, a.pattern, a.size, a.memo, a.status].join(' ').toLowerCase().indexOf(q) >= 0;
  }
  function atFiltered() {
    var q = AT.query.trim();
    return AT.items.filter(function (a) {
      if (AT.filter !== '전체' && a.cat !== AT.filter) return false;
      if (AT.status !== '전체' && a.status !== AT.status) return false;
      return atMatchesQuery(a, q);
    });
  }
  function atStatusClass(st) {
    if (st === '완성') return 'done';
    if (st === '진행중') return 'progress';
    return 'idea';
  }
  function atThumbHTML(a) {
    if (a.photo) return '<img src="' + esc(a.photo) + '" alt="' + esc(a.name) + '">';
    if (a.cat === '북커버') return bcCoverSVG(a);
    return atelierIcon(a.cat);
  }
  function atCardHTML(a) {
    return '<button type="button" class="sol-card at-card" data-act="at-open" data-id="' + esc(a.id) + '">' +
      '<span class="at-thumb">' + atThumbHTML(a) + '</span>' +
      '<span class="at-body">' +
      '<span class="sol-kicker">' + esc(a.cat) + '</span>' +
      '<span class="sol-name">' + esc(a.name) + '</span>' +
      '<span class="sol-meta">' + esc([a.fabric, a.size || a.pattern, a.date ? a.date.slice(0, 10).replace(/-/g, '.') : ''].filter(Boolean).join(' · ')) + '</span>' +
      '</span>' +
      '<span class="sol-badge ' + atStatusClass(a.status) + '">' + esc(a.status || '만들고싶은것') + '</span>' +
      '</button>';
  }
  function atCardsHTML() {
    var list = atFiltered();
    if (!list.length) {
      return '<div class="sol-empty"><span class="big">✦</span>' +
        (AT.items.length ? '이 조건에 맞는 작품이 없어요.' : '공방 기록이 비어 있어요.<br><b>＋</b> 버튼으로 첫 작품을 남겨 보세요.') + '</div>';
    }
    return list.map(atCardHTML).join('');
  }
  function atListHTML() {
    var cats = ['전체'].concat(AT_CATS);
    var counts = {};
    cats.forEach(function (c) { counts[c] = AT.items.filter(function (a) { return c === '전체' || a.cat === c; }).length; });
    var bcCount = bcItems().length;
    var shelfBanner = '<button type="button" class="at-shelf-banner" data-act="at-open-shelf" aria-label="북커버 책 선반 보기">' +
      '<span class="at-shelf-orn" aria-hidden="true">✦</span>' +
      '<span class="at-shelf-text"><span class="at-shelf-fr">La Bibliothèque de Couvertures</span>' +
      '<span class="at-shelf-ko">북커버 책 선반 보기 · ' + bcCount + '권</span></span>' +
      '<span class="at-shelf-arrow" aria-hidden="true">→</span></button>';
    var chips = '<div class="sol-chips" role="group" aria-label="공방 카테고리 필터">' + cats.map(function (c) {
      return '<button type="button" class="sol-chip' + (AT.filter === c ? ' is-active' : '') + '" data-act="at-filter" data-val="' + esc(c) + '">' + esc(c) + '<span class="n">' + counts[c] + '</span></button>';
    }).join('') + '</div>';
    var stCounts = {};
    ['전체'].concat(AT_STATUS).forEach(function (s) { stCounts[s] = AT.items.filter(function (a) { return s === '전체' || a.status === s; }).length; });
    var statusChips = '<div class="sol-chips" role="group" aria-label="상태 필터">' + ['전체'].concat(AT_STATUS).map(function (s) {
      return '<button type="button" class="sol-chip' + (AT.status === s ? ' is-active' : '') + '" data-act="at-status" data-val="' + esc(s) + '">' + esc(s) + '<span class="n">' + stCounts[s] + '</span></button>';
    }).join('') + '</div>';
    var toolbar = '<div class="sol-toolbar">' +
      '<input id="solSearch" class="sol-input" type="search" inputmode="search" placeholder="작품·원단·메모 검색" value="' + esc(AT.query) + '" aria-label="공방 검색">' +
      '<button type="button" class="sol-btn brass sol-add" data-act="at-add" aria-label="새 작품 기록">＋</button></div>';
    return shelfBanner + chips + statusChips + toolbar + '<div id="solListBox" class="sol-grid list">' + atCardsHTML() + '</div>';
  }

  /* ────────────────────────── DETAIL VIEWS ────────────────────────── */
  function detailHTML(kind, id) {
    if (kind === 'perfume') return pfDetailHTML(id);
    if (kind === 'armoire') return arDetailHTML(id);
    return atDetailHTML(id);
  }

  /* Atelier Fiche — 프렌치 메종 제품 명세표 (2열 브라스 헤어라인 스펙 시트) */
  function ficheHTML(fr, ko, rows) {
    var body = '';
    rows.forEach(function (r) {
      if (!r || r[1] == null || r[1] === '') return;
      body += '<div class="sol-row' + (r[2] ? ' row-wide' : '') + '"><span class="k">' + esc(r[0]) + '</span><span class="v">' + r[1] + '</span></div>';
    });
    if (!body) return '';
    return '<div class="sol-fiche"><div class="fiche-head"><span class="fiche-fr">' + esc(fr) + '</span><span class="fiche-ko">' + esc(ko) + '</span></div>' +
      '<div class="sol-rows">' + body + '</div></div>';
  }

  /* v22 · Rawpetal 무드 — 로마 숫자 인덱스 · 시적 한 줄 캡션 · '기억의 한 조각' 인장 */
  function solRoman(n) {
    if (!(n > 0)) return 'I';
    var table = [[100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    var out = '';
    for (var i = 0; i < table.length; i++) {
      while (n >= table[i][0]) { out += table[i][1]; n -= table[i][0]; }
    }
    return out;
  }
  function solRomanIndex(kind, id) {
    var arr;
    if (kind === 'perfume') arr = PF.items;
    else if (kind === 'armoire') arr = AR.items.concat(AR.wishes);
    else arr = AT.items;
    for (var i = 0; i < arr.length; i++) {
      if (String(arr[i].id) === String(id)) return solRoman(i + 1);
    }
    return 'I';
  }
  function solMoodLine(kind, item) {
    if (!item) return '';
    if (item.mood) return String(item.mood);
    if (kind === 'perfume') {
      var fams = (item.families || []).slice(0, 2).join(' · ');
      return fams ? fams + '의 잔향' : '기억에 남는 한 모금의 향';
    }
    if (kind === 'armoire') {
      return item.status === '입고예정' ? '언젠가 함께할 날을 기다리는 한 벌' : '옷장 속, 나를 닮은 한 벌';
    }
    if (item.status === '완성') return '손끝에서 완성된 작은 정성';
    if (item.status === '진행중') return '바늘과 실이 이어 가는 중';
    return '언젠가 만들어 볼 작은 상상';
  }
  function solMoodlineHTML(kind, item) {
    if (!item) return '';
    var line = solMoodLine(kind, item);
    if (!line) return '';
    var idx = solRomanIndex(kind, item.id);
    return '<div class="sol-moodline" role="note" aria-label="인상 한 줄 · ' + esc(idx) + '">' +
      '<span class="mood-roman" aria-hidden="true">' + esc(idx) + '</span>' +
      '<p class="mood-line">' + esc(line) + '</p></div>';
  }
  var solStampSeq = 0;
  function souvenirStampHTML(kind) {
    var word = kind === 'armoire' ? 'Ballet' : (kind === 'atelier' ? 'Atelier' : 'Parfum');
    var a1 = 'solStampArc' + (++solStampSeq);
    var a2 = 'solStampArc' + solStampSeq + 'b';
    return '<div class="sol-stamp-wrap">' +
      '<svg class="sol-stamp" viewBox="0 0 120 120" role="img" aria-label="기억의 한 조각 — Souvenir de Sol 2026 인장">' +
        '<defs>' +
          '<path id="' + a1 + '" d="M 60 60 m -41 0 a 41 41 0 1 1 82 0"/>' +
          '<path id="' + a2 + '" d="M 60 60 m -38.5 0 a 38.5 38.5 0 1 0 77 0"/>' +
        '</defs>' +
        '<circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" stroke-width="1.7"/>' +
        '<circle cx="60" cy="60" r="52.4" fill="none" stroke="currentColor" stroke-width=".7" stroke-dasharray="1.5 2.3"/>' +
        '<circle cx="60" cy="60" r="30" fill="none" stroke="currentColor" stroke-width=".9"/>' +
        '<text class="stamp-arc"><textPath href="#' + a1 + '" startOffset="50%" text-anchor="middle">SOUVENIR DE SOL · 2026</textPath></text>' +
        '<text class="stamp-arc"><textPath href="#' + a2 + '" startOffset="50%" text-anchor="middle">LA CHAMBRE DE SOL</textPath></text>' +
        '<path d="M17.6 60 l2.2 2.2 -2.2 2.2 -2.2 -2.2z M102.4 60 l2.2 2.2 -2.2 2.2 -2.2 -2.2z" fill="currentColor"/>' +
        '<text x="60" y="57.5" text-anchor="middle" class="stamp-kind">' + word + '</text>' +
        '<path d="M60 63.5 l1.9 1.9 -1.9 1.9 -1.9 -1.9z" fill="currentColor"/>' +
        '<text x="60" y="75" text-anchor="middle" class="stamp-year">MMXXVI</text>' +
      '</svg>' +
      '<span class="sol-stamp-cap">기억의 한 조각</span>' +
    '</div>';
  }
  function solTapHintHide() {
    if (window.__solTapHint && window.__solTapHint.hide) window.__solTapHint.hide();
  }
  /* Atelier Vitrine — 아치형 몰딩 프레임 · 브라스 이중 헤어라인 · 파우더 블루 실크 매트 */
  /* v24 · 360° 턴테이블 뷰어 — 항목 데이터의 spinFrames(또는 turntable)가 2장 이상이면
     상세 히어로를 좌우 드래그·스와이프로 도는 턴테이블로 바꿉니다. */
  var pendingSpinFrames = null;
  var SPIN_ZOOM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M9 4H4v5"/><path d="M15 4h5v5"/><path d="M9 20H4v-5"/><path d="M15 20h5v-5"/></svg>';
  var SPIN_360_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4.5V11h-6.2"/></svg>';
  var SPIN_PAUSE_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><rect x="2.5" y="2" width="2.4" height="8" rx=".6" fill="currentColor"/><rect x="7.1" y="2" width="2.4" height="8" rx=".6" fill="currentColor"/></svg>';
  var SPIN_PLAY_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3.4 2.2 L9.6 6 L3.4 9.8 Z" fill="currentColor"/></svg>';
  function spinFramesOf(item) {
    if (!item) return null;
    var raw = item.spinFrames || item.turntable;
    if (raw && !Array.isArray(raw) && Array.isArray(raw.frames)) raw = raw.frames;
    if (!Array.isArray(raw)) return null;
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var f = raw[i];
      if (typeof f === 'string' && f.trim()) out.push(f.trim());
      else if (f && typeof f === 'object' && typeof f.src === 'string' && f.src.trim()) out.push(f.src.trim());
    }
    return out.length >= 2 ? out : null;
  }
  function spinArtHTML(frames, name) {
    return '<img class="spin-img" src="' + esc(frames[0]) + '" alt="' + esc((name || '제품') + ' 360° 회전 이미지') + '" draggable="false" decoding="async">';
  }
  function vitrineHTML(room, tag, art, name, spinFrames, opts) {
    opts = opts || {};
    var spin = spinFrames && spinFrames.length >= 2;
    if (!spin) {
      pendingSpinFrames = null;
      var heroAttrs = ' data-act="' + esc(opts.heroAct || 'zoom-hero') + '"';
      if (opts.heroId != null) heroAttrs += ' data-id="' + esc(opts.heroId) + '"';
      if (opts.heroIdx != null) heroAttrs += ' data-idx="' + esc(opts.heroIdx) + '"';
      var heroAria = opts.ariaLabel || ((name || '대표 이미지') + ' 크게 보기');
      return '<button type="button" class="sol-detail-hero vitrine vt-' + room + '"' + heroAttrs + ' aria-label="' + esc(heroAria) + '">' +
        '<span class="vt-mat" aria-hidden="true"></span>' +
        (tag ? '<span class="tag">' + tag + '</span>' : '') +
        '<span class="vt-stage">' + art + '</span>' +
        '<span class="shelf-line" aria-hidden="true"></span>' +
        pfOrnHTML() +
        '<span class="vt-zoom-hint" aria-hidden="true">' + SPIN_ZOOM_SVG + '</span></button>';
    }
    pendingSpinFrames = spinFrames;
    return '<div class="sol-detail-hero vitrine vt-' + room + ' vt-spin" data-act="spin-hero" data-frame="0" tabindex="0" role="group" aria-roledescription="360도 회전 뷰어" aria-label="' + esc((name || '제품') + ' 360° 회전 뷰어 — 좌우로 드래그하거나 양쪽 화살표 키로 돌려 보세요') + '">' +
      '<span class="vt-mat" aria-hidden="true"></span>' +
      (tag ? '<span class="tag">' + tag + '</span>' : '') +
      '<span class="vt-stage">' + art + '</span>' +
      '<span class="shelf-line" aria-hidden="true"></span>' +
      pfOrnHTML() +
      '<span class="spin-badge" aria-hidden="true">' + SPIN_360_SVG + '<b>360°</b></span>' +
      '<span class="spin-hint" aria-hidden="true"><i>←</i> 좌우로 드래그해 돌려 보기 <i>→</i></span>' +
      '<button type="button" class="spin-auto is-on" data-act="spin-auto" aria-pressed="true" aria-label="자동 회전 멈추기">' +
        '<span class="spin-auto-ico" aria-hidden="true">' + SPIN_PAUSE_SVG + '</span><span class="spin-auto-txt">자동 회전</span></button>' +
      '<button type="button" class="spin-zoom" data-act="zoom-hero" aria-label="' + esc((name || '대표 이미지') + ' 크게 보기') + '">' +
        '<span class="spin-zoom-disc" aria-hidden="true">' + SPIN_ZOOM_SVG + '</span></button>' +
      '</div>';
  }
  function pfSlotLabel(p) {
    var pl = pfAssign();
    var st = pfStatus(p);
    var i;
    if (st === 'owned') {
      for (i = 0; i < 24; i++) if (pl.owned[i] && String(pl.owned[i].id) === String(p.id)) return (i + 1) + '번 돔 칸';
    } else {
      var arr = pl[st] || [];
      for (i = 0; i < arr.length; i++) if (String(arr[i].id) === String(p.id)) return (st === 'wish' ? '오른쪽 선반 ' : '왼쪽 선반 ') + (i + 1) + '번째 칸';
    }
    return st === 'owned' ? '돔형 아치' : (st === 'wish' ? '오른쪽 선반' : '왼쪽 선반');
  }

  function pfDetailHTML(id) {
    var p = PF.items.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!p) return '<div class="sol-empty"><span class="big">◆</span>향수를 찾을 수 없어요.</div>';
    var st = pfStatus(p);
    var spin = spinFramesOf(p);
    var heroImg = spin ? spinArtHTML(spin, p.name) : (p.photo ? '<img src="' + esc(p.photo) + '" alt="' + esc(p.name) + '">'
      : (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + ' 향수병">' : bottleSvg(p.color)));
    var html = vitrineHTML('pf', p.source === 'blog' ? '블로그 리뷰' : '직접 담은 향', heroImg, p.name, spin);
    html += '<div class="sol-brandline">' + esc(p.brand || '—') + '</div>';
    html += '<h2 class="sol-h1">' + esc(p.name) + '</h2>';
    if (p.name_en) html += '<div class="sol-h1-en">' + esc(p.name_en) + '</div>';
    html += solMoodlineHTML('perfume', p);
    if (p.price_text) {
      var parts = String(p.price_text).split('·');
      html += '<div class="sol-price">' + esc(parts[0].trim()) +
        (parts.length > 1 ? '<small>' + esc(parts.slice(1).join(' · ').trim()) + '</small>' : '') + '</div>';
    }
    if ((p.families || []).length) {
      html += '<div class="sol-tags">' + p.families.map(function (f) { return '<span>' + esc(f) + '</span>'; }).join('') + '</div>';
    }
    html += '<div class="sol-statusseg" role="group" aria-label="향수 상태">' +
      PF_STATUS.map(function (k) {
        var on = st === k;
        return '<button type="button" class="sol-segbtn' + (on ? ' is-on' : '') + '" data-act="pf-set-status" data-id="' + esc(p.id) + '" data-val="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + PF_ZONE[k].label + '</button>';
      }).join('') + '</div>';
    html += '<div class="sol-seg-note">' + (st === 'owned' ? '가운데 돔형 칸 · 소장' : (st === 'wish' ? '오른쪽 선반 · 위시' : '왼쪽 선반 · 시향')) + '</div>';

    var dated = p.published_at ? { label: '리뷰 발행', value: p.published_at } : (p.createdAt ? { label: '기록일', value: p.createdAt } : null);
    html += ficheHTML('Fiche de Parfum', '향수 명세', [
      ['브랜드', esc(p.brand || 'Maison')],
      ['용량', esc(p.volume || '—')],
      ['가격', p.price_text ? esc(p.price_text) : '—', true],
      ['향조', (p.families || []).length ? esc(p.families.join(' · ')) : '—'],
      ['진열 위치', esc(PF_ZONE[st].label + ' · ' + pfSlotLabel(p))],
      [dated ? dated.label : '기록일', dated ? esc(fmtDate(dated.value)) : '—']
    ]);
    html += souvenirStampHTML('perfume');

    if ((p.top || []).length || (p.middle || []).length || (p.base || []).length) {
      html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">향 노트</span><em>Notes</em></div><div class="sol-pyr">';
      [['Top', '탑 노트', p.top], ['Heart', '미들 노트', p.middle], ['Base', '베이스 노트', p.base]].forEach(function (row) {
        if (!(row[2] || []).length) return;
        html += '<div class="sol-pyr-row"><span class="sol-pyr-lab"><b>' + row[0] + '</b><i>' + row[1] + '</i></span><span class="sol-notes">' +
          row[2].map(function (n) { return '<i>' + esc(n) + '</i>'; }).join('') + '</span></div>';
      });
      html += '</div>';
    }
    if (p.summary) {
      html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">리뷰 한 조각</span><em>Review</em></div><div class="sol-quote">' + esc(p.summary) + '</div>';
    }
    if (p.review_url) {
      var sid = 'sl-pf-' + p.id;
      if (document.getElementById(sid)) {
        html += '<div class="sol-link-row"><span class="sol-static-slot" data-slot="' + esc(sid) + '"></span></div>';
      } else {
        html += '<div class="sol-link-row"><a class="sol-btn wide brass" href="' + esc(safeUrl(p.review_url)) + '">블로그 원문 보기 ↗</a></div>';
      }
    }
    var gal = (DATA.gallery && p.post_id && DATA.gallery[p.post_id]) || null;
    if (gal && gal.length) {
      html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">블로그 속 사진</span><em>Blog Photos</em><span class="count">' + gal.length + '장</span></div>' +
        '<div class="sol-gallery">' + gal.map(function (n) {
          return '<button type="button" data-act="pf-gal" data-post="' + esc(p.post_id) + '" data-n="' + n + '" aria-label="사진 ' + n + ' 크게 보기">' +
            '<img src="assets/items/gallery/' + esc(p.post_id) + '/g' + pad2(n) + '.jpg" alt="" loading="lazy" decoding="async"></button>';
        }).join('') + '</div><p class="sol-gallery-note">사진을 누르면 크게 볼 수 있어요</p>';
    }

    html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">나의 기록</span><em>Mes Notes</em></div><div class="sol-mine">';
    html += '<div class="sol-mine-row"><span class="sol-label">평점</span><div class="sol-stars">';
    for (var i = 1; i <= 5; i++) {
      html += '<button type="button" class="sol-star' + (i <= (p.rating || 0) ? ' on' : '') + '" data-act="pf-star" data-v="' + i + '" data-id="' + esc(p.id) + '" aria-label="별 ' + i + '개">★</button>';
    }
    html += '</div></div>';
    html += '<div class="sol-field"><label class="sol-label" for="pfMemo">메모</label>' +
      '<textarea id="pfMemo" class="sol-textarea" placeholder="이 향을 뿌린 날, 어울렸던 것들…">' + esc(p.memo || '') + '</textarea></div>';
    html += '<div class="sol-wear"><span>착향 횟수 <b>' + (p.wear || 0) + '</b>회</span>' +
      '<button type="button" class="sol-btn brass" data-act="pf-wear" data-id="' + esc(p.id) + '">오늘 한 번 +1</button></div>';
    html += '<div class="sol-note" id="pfNotice"></div>';
    html += '<div class="sol-btn-row"><button type="button" class="sol-btn dark" data-act="pf-save-note" data-id="' + esc(p.id) + '">메모 저장</button></div>';
    html += '</div>';

    html += '<div class="sol-btn-row">' +
      '<button type="button" class="sol-btn" data-act="pf-edit" data-id="' + esc(p.id) + '">수정</button>' +
      '<button type="button" class="sol-btn danger" data-act="pf-del" data-id="' + esc(p.id) + '"' + (sheet.armed === String(p.id) ? ' data-armed="1"' : '') + '>' + (sheet.armed === String(p.id) ? '정말 삭제할까요?' : '삭제') + '</button></div>';
    if (sheet.armed === String(p.id)) html += '<div class="sol-note">한 번 더 누르면 이 향수가 컬렉션에서 사라져요. 블로그 글은 그대로 남습니다.</div>';
    if (p.source === 'blog') {
      html += '<div class="sol-meta" style="justify-content:center;margin-top:12px;text-align:center">' + esc(String(p.published_at || '').replace(/-/g, '.')) + ' · solely_only 블로그에서</div>';
    }
    return html;
  }

  function arDetailHTML(id) {
    var f = findBallet(id);
    if (!f) return '<div class="sol-empty"><span class="big">◆</span>옷 정보를 찾을 수 없어요.</div>';
    var it = f.item, wish = f.wish;
    var url = safeUrl(it.url);
    var stTxt = it.status || (wish ? '입고예정' : '보유');
    var hex = /^#[0-9a-fA-F]{6}$/.test(it.hex || '') ? it.hex : '#ddd';
    var spin = spinFramesOf(it);
    var heroArt = spin ? spinArtHTML(spin, it.name) : itemArt(it);
    var html = vitrineHTML('ar', wish ? '위시리스트' : "L'Armoire", heroArt, it.name, spin);
    html += '<div class="sol-brandline">' + esc(it.brand || '기타') + '</div>';
    html += '<h2 class="sol-h1">' + esc(it.name) + '</h2>';
    html += solMoodlineHTML('armoire', it);
    if (Number(it.price)) html += '<div class="sol-price">' + fmtWon(it.price) + '</div>';
    html += '<div class="sol-tags"><span>' + esc(it.cat) + '</span><span class="is-brass">' + esc(stTxt) + '</span></div>';
    if (it.sample) html += '<div class="sol-meta" style="text-align:center;justify-content:center;margin-top:6px">샘플 옷 · 자유롭게 수정하거나 삭제할 수 있어요</div>';

    var coordCount = AR.coords.filter(function (c) {
      return (c.items || []).some(function (i) { return String(i.id) === String(it.id); });
    }).length;
    html += ficheHTML('Fiche de Ballet', '발레복 명세', [
      ['구분', esc(it.cat)],
      ['브랜드', esc(it.brand || '기타')],
      ['색상', '<i class="dot" style="background:' + esc(hex) + ';margin-right:6px"></i>' + esc(it.color || '미지정')],
      ['사이즈', esc(it.size || '—')],
      ['상태', esc(stTxt)],
      ['등록일', fmtDate(it.createdAt || Date.now())],
      ['코디 기록', coordCount ? esc(coordCount + '벌의 저장 코디에 등장') : '아직 저장된 코디가 없어요', true]
    ]);
    html += souvenirStampHTML('armoire');

    if (!wish) {
      var wear = Number(it.wear) || 0;
      html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">착용 기록</span><em>Porté</em></div>' +
        '<div class="sol-wearlog"><div class="wear-count"><b>' + wear + '</b><span>번 입었어요</span>' +
        '<small>' + (it.lastWear ? '마지막 착용 · ' + esc(fmtDate(it.lastWear)) : '아직 착용 기록이 없어요') + '</small></div>' +
        '<button type="button" class="sol-btn brass" data-act="ar-wear" data-id="' + esc(it.id) + '">오늘 입은 날 +1</button></div>';
    }

    if (it.memo) {
      html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">메모</span><em>Mémo</em></div><div class="sol-quote">' + esc(it.memo).replace(/\n/g, '<br>') + '</div>';
    }

    if (url) {
      if (wish) {
        var sid = 'sl-bw-' + it.id;
        if (document.getElementById(sid)) {
          html += '<div class="sol-link-row"><span class="sol-static-slot" data-slot="' + esc(sid) + '"></span></div>';
        } else {
          html += '<div class="sol-link-row"><a class="sol-btn wide brass" href="' + esc(url) + '">상품 주소 보기 ↗</a></div>';
        }
      } else {
        html += '<div class="sol-link-row"><a class="sol-btn wide brass" href="' + esc(url) + '">상품 주소 보기 ↗</a></div>';
      }
    }

    if (wish) {
      html += '<div class="sol-btn-row"><button type="button" class="sol-btn dark" data-act="ar-wish-to-closet" data-id="' + esc(it.id) + '">옷장으로 옮기기</button></div>';
    }
    html += '<div class="sol-btn-row">' +
      '<button type="button" class="sol-btn" data-act="ar-edit" data-id="' + esc(it.id) + '">수정</button>' +
      '<button type="button" class="sol-btn danger" data-act="ar-del" data-id="' + esc(it.id) + '"' + (sheet.armed === String(it.id) ? ' data-armed="1"' : '') + '>' + (sheet.armed === String(it.id) ? '정말 삭제할까요?' : '삭제') + '</button></div>';
    if (sheet.armed === String(it.id)) html += '<div class="sol-note">한 번 더 누르면 ' + (wish ? '위시리스트' : '옷장') + '에서 사라져요.</div>';
    return html;
  }

  function atDetailHTML(id) {
    var a = AT.items.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!a) return '<div class="sol-empty"><span class="big">◆</span>작품을 찾을 수 없어요.</div>';
    var spin = spinFramesOf(a);
    var art = spin ? spinArtHTML(spin, a.name) : (a.photo ? '<img src="' + esc(a.photo) + '" alt="' + esc(a.name) + '">' : (a.cat === '북커버' ? bcCoverSVG(a) : atelierIcon(a.cat)));
    /* v28 · minimal — 뜨왈 아치 히어로 아래에 제목과 한 줄 설명만 남기는 간결한 상세.
       히어로(뜨왈 배경)를 누르면 작품 사진(스튜디오 제품컷)을 라이트박스로 좌우로 넘겨 봅니다. */
    if (a.minimal) {
      var mPhotos = (a.photos || []).map(function (ph) { return typeof ph === 'string' ? ph : ((ph && ph.src) || ''); }).filter(Boolean);
      var mLabels = (a.photos || []).map(function (ph) { return (ph && typeof ph === 'object' && ph.label) ? String(ph.label) : ''; });
      var mHtml;
      /* v35 · 사진이 2장 이상이면 뜨왈 히어로 자체가 사진 갤러리(좌우 스와이프 · 이전/다음 · 점 인디케이터) — 전체화면 라이트박스 없이도
         앞모습 → 옆모습 → 펼친 모습을 넘겨 봅니다. 히어로를 탭하면 지금 보고 있는 사진부터 전체화면으로 이어집니다. */
      if (!spin && mPhotos.length >= 2) {
        mHtml = atHeroGalleryHTML(a, mPhotos, mLabels);
      } else {
        var heroOpts = (!spin && mPhotos.length) ? { heroAct: 'at-gal', heroId: a.id, heroIdx: 0, ariaLabel: (a.name || '작품') + ' 제품 사진 ' + mPhotos.length + '장 넘겨 보기' } : null;
        mHtml = vitrineHTML('at', '', art, a.name, spin, heroOpts);
      }
      mHtml += '<h2 class="sol-h1">' + esc(a.name) + '</h2>';
      if (a.mood) mHtml += '<div class="sol-moodline sol-moodline-min"><p class="mood-line">' + esc(a.mood) + '</p></div>';
      return mHtml;
    }
    var stTxt = a.status || '만들고싶은것';
    var AT_FLOW = ['만들고싶은것', '진행중', '완성'];
    var curIdx = AT_FLOW.indexOf(stTxt);
    if (curIdx < 0) curIdx = 0;
    var html = vitrineHTML('at', esc(a.cat), art, a.name, spin);
    html += '<div class="sol-brandline">L\'Atelier · 작품 기록</div>';
    html += '<h2 class="sol-h1">' + esc(a.name) + '</h2>';
    html += solMoodlineHTML('atelier', a);
    html += '<div class="sol-tags"><span class="is-brass">' + esc(stTxt) + '</span>' + (a.date ? '<span>' + esc(String(a.date).replace(/-/g, '.')) + '</span>' : '') + '</div>';

    html += '<div class="sol-steps" role="list" aria-label="제작 진행 상태">' + AT_FLOW.map(function (s, i) {
      var cls = i < curIdx ? 'done' : (i === curIdx ? 'now' : '');
      return '<span class="step' + (cls ? ' ' + cls : '') + '" role="listitem"><i>' + (i < curIdx ? '✓' : (i + 1)) + '</i>' + esc(s) + '</span>';
    }).join('') + '</div>';

    html += ficheHTML('Fiche d\'Atelier', '작품 명세', [
      ['카테고리', esc(a.cat)],
      ['상태', esc(stTxt)],
      ['원단·부자재', a.fabric ? esc(a.fabric) : '—', true],
      ['패턴', esc(a.pattern || '—')],
      ['사이즈', esc(a.size || '—')],
      ['완성일', a.date ? esc(String(a.date).replace(/-/g, '.')) : '—'],
      ['기록일', fmtDate(a.createdAt || Date.now())]
    ]);
    html += souvenirStampHTML('atelier');

    if (a.memo) {
      html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">제작 메모</span><em>Note d\'Atelier</em></div><div class="sol-quote">' + esc(a.memo).replace(/\n/g, '<br>') + '</div>';
    }
    if (a.url) html += '<div class="sol-link-row"><a class="sol-btn wide brass" href="' + esc(safeUrl(a.url)) + '">블로그 글 보기 ↗</a></div>';
    if ((a.photos || []).length) {
      html += '<div class="sol-rule"></div><div class="sol-sec"><span class="sec-ko">작품 사진</span><em>Photos d\'Atelier</em><span class="count">' + a.photos.length + '장</span></div>' +
        '<div class="sol-gallery at-gallery">' + a.photos.map(function (ph, i) {
          var psrc = typeof ph === 'string' ? ph : (ph && ph.src) || '';
          var pcap = (ph && typeof ph === 'object' && ph.label) ? String(ph.label) : '';
          if (!psrc) return '';
          return '<button type="button" data-act="at-gal" data-id="' + esc(a.id) + '" data-idx="' + i + '" aria-label="' + esc((pcap || '작품 사진') + ' 크게 보기') + '">' +
            '<img src="' + esc(psrc) + '" alt="' + esc(pcap || a.name) + '" loading="lazy" decoding="async">' +
            (pcap ? '<span class="at-gal-cap">' + esc(pcap) + '</span>' : '') + '</button>';
        }).join('') + '</div><p class="sol-gallery-note">사진을 누르면 크게 볼 수 있어요</p>';
    }
    if (a.sample) html += '<div class="sol-meta" style="justify-content:center;margin-top:10px;text-align:center">초기 예시 항목 · 자유롭게 고치거나 지울 수 있어요</div>';
    html += '<div class="sol-btn-row">' +
      '<button type="button" class="sol-btn" data-act="at-edit" data-id="' + esc(a.id) + '">수정</button>' +
      '<button type="button" class="sol-btn danger" data-act="at-del" data-id="' + esc(a.id) + '"' + (sheet.armed === String(a.id) ? ' data-armed="1"' : '') + '>' + (sheet.armed === String(a.id) ? '정말 삭제할까요?' : '삭제') + '</button></div>';
    if (sheet.armed === String(a.id)) html += '<div class="sol-note">한 번 더 누르면 이 작품 기록이 사라져요.</div>';
    return html;
  }

  /* ────────────────────────── COORD (ported) ────────────────────────── */
  function pairHarmony(a, b) {
    if (a.neutral && b.neutral) {
      var dl0 = Math.abs(a.l - b.l);
      return { score: dl0 > 55 ? 66 : 60, type: 'neutral' };
    }
    if (a.neutral || b.neutral) return { score: 80, type: 'accent' };
    var dh = Math.abs(a.h - b.h);
    dh = Math.min(dh, 360 - dh);
    var dl = Math.abs(a.l - b.l);
    if (dh <= 16) return { score: 90 - Math.min(16, dl * 0.4), type: 'tonal' };
    if (dh <= 42) return { score: 82 - Math.min(10, dl * 0.25), type: 'analogous' };
    if (dh <= 90) return { score: 62, type: 'mixed' };
    if (dh <= 150) return { score: 46, type: 'contrast' };
    return { score: 74, type: 'complement' };
  }
  function coordScore(items) {
    var infos = items.map(function (i) { return colorInfo(i.hex); });
    var pairs = [];
    for (var i = 0; i < items.length; i++) for (var j = i + 1; j < items.length; j++) pairs.push(pairHarmony(infos[i], infos[j]));
    var base = pairs.length ? pairs.reduce(function (a, p) { return a + p.score; }, 0) / pairs.length : 72;
    var neutralCount = infos.filter(function (c) { return c.neutral; }).length;
    var colorCount = infos.length - neutralCount;
    if (neutralCount >= 1 && colorCount === 1) base += 5;
    if (colorCount === 0) base -= 7;
    if (colorCount >= 3) base -= 5;
    var ls = infos.map(function (c) { return c.l; });
    var spread = Math.max.apply(null, ls) - Math.min.apply(null, ls);
    if (spread > 60) base -= 4;
    else if (spread < 20 && items.length > 1) base += 3;
    var tally = {}, dominant = 'mixed', best = -1;
    pairs.forEach(function (p) {
      tally[p.type] = (tally[p.type] || 0) + p.score;
      if (tally[p.type] > best) { best = tally[p.type]; dominant = p.type; }
    });
    if (!pairs.length) dominant = 'solo';
    return { score: Math.round(clamp(base, 38, 99)), dominant: dominant, pairs: pairs, spread: spread };
  }
  var TYPE_LABEL = {
    tonal: '톤온톤', accent: '뉴트럴+포인트', analogous: '아날로그', complement: '보색 대비',
    mixed: '믹스매치', contrast: '강한 대비', neutral: '뉴트럴', solo: '단품'
  };
  function styleNote(items) {
    var cats = items.map(function (i) { return i.cat; });
    function has(c) { return cats.indexOf(c) >= 0; }
    var s = '';
    if (has('레오타드') && has('스커트')) s = '레오타드 위로 스커트가 짧게 떨어져 다리 라인이 길어 보이는 실루엣이에요.';
    else if (has('레오타드') && has('팬츠')) s = '레오타드에 레깅스를 받쳐 입어 라인이 깔끔하고 동작하기 편해요.';
    else if (has('레오타드')) s = '레오타드 하나로 정돈된 클래식한 수업 룩이 완성돼요.';
    else s = '가볍게 걸치기 좋은 조합이에요.';
    if (has('상의워머')) s += ' 워머가 어깨를 덮어 몸이 풀리기 전까지 따뜻하게 해줘요.';
    if (has('레그워머')) s += ' 레그워머가 종아리를 감싸 바닥이 찬 스튜디오에서도 든든하고요.';
    if (has('슈즈')) s += ' 발레 슈즈가 룩을 깔끔하게 마무리해요.';
    return s;
  }
  function reasonFor(items, an) {
    var colors = items.map(function (i) { return { it: i, c: colorInfo(i.hex) }; });
    var colored = colors.filter(function (x) { return !x.c.neutral; });
    var neutrals = colors.filter(function (x) { return x.c.neutral; });
    var fams = [];
    colored.forEach(function (x) { if (fams.indexOf(x.c.family) < 0) fams.push(x.c.family); });
    var accent = colored.slice().sort(function (a, b) { return b.c.s - a.c.s; })[0];
    var head;
    switch (an.dominant) {
      case 'tonal': head = '‘' + (fams[0] || '한 가지') + '’ 계열을 밝기만 살짝 다르게 맞춘 <b>톤온톤</b> 조합이에요.'; break;
      case 'accent': head = (neutrals[0] ? '‘' + esc(neutrals[0].it.color) + '’' + josa(neutrals[0].it.color, '이가') + ' 중심을 잡고 ' : '') +
        (accent ? '‘' + esc(accent.it.color) + '’' + josa(accent.it.color, '이가') + ' 포인트가 되어 ' : '') +
        '차분하면서도 시선이 머무는 <b>뉴트럴 + 포인트</b> 조합이에요.'; break;
      case 'analogous': head = '이웃한 색상끼리 모인 <b>아날로그</b> 조합이라 부드럽고 자연스러워요.'; break;
      case 'complement': head = '서로 반대편 색이 만나 <b>보색 대비</b>로 또렷한 인상을 줘요.'; break;
      case 'neutral': head = '무채색만 모아 <b>뉴트럴</b>하게 정돈한 조합이에요.'; break;
      case 'contrast': head = '색 대비가 큰 <b>믹스매치</b>라 무대에서도 존재감이 확실해요.'; break;
      case 'solo': head = '한 벌로 완성한 <b>심플</b>한 코디예요.'; break;
      default: head = '서로 다른 색을 자연스럽게 섞은 조합이에요.';
    }
    return head + ' ' + styleNote(items) + ' 색 조화 <b>' + an.score + '점</b>이에요.';
  }
  function snapshot(it) {
    return {
      id: it.id, cat: it.cat, brand: it.brand || '', name: it.name || '',
      color: it.color || '', hex: it.hex || '#E39AB2', photo: it.photo || '', url: it.url || ''
    };
  }
  function coordGroups() {
    return CATS.filter(function (c) { return AR.settings.include.indexOf(c) >= 0; })
      .map(function (cat) { return { cat: cat, list: AR.items.filter(function (i) { return i.cat === cat; }) }; })
      .filter(function (g) { return g.list.length; });
  }
  function commitCoord(items, an, mode) {
    if (!items.length) { toast('코디에 넣을 옷이 없어요.'); return; }
    var coord = {
      id: newId('cd'), date: isoToday(new Date()), createdAt: Date.now(), mode: mode || 'random',
      items: items.map(snapshot), score: an.score, type: an.dominant, reason: reasonFor(items, an)
    };
    AR.coord = coord;
    LS.set('bc.current', coord);
    render(false);
  }
  function pickRandomCoord() {
    var groups = coordGroups();
    if (!groups.length) { toast('코디에 넣을 옷이 없어요. 옷장에 먼저 등록해 주세요.'); return; }
    var lockItem = AR.items.filter(function (i) { return String(i.id) === String(AR.settings.lock); })[0];
    var best = null;
    for (var n = 0; n < 80; n++) {
      var picked = [];
      groups.forEach(function (g) {
        if (lockItem && g.cat === '레오타드') { picked.push(lockItem); return; }
        picked.push(g.list[Math.floor(Math.random() * g.list.length)]);
      });
      var uniq = [];
      picked.forEach(function (p) { if (!uniq.some(function (u) { return String(u.id) === String(p.id); })) uniq.push(p); });
      var an = coordScore(uniq);
      if (!best || an.score > best.an.score) best = { items: uniq, an: an };
    }
    if (!best) return;
    commitCoord(best.items, best.an, 'random');
    toast('오늘의 코디를 골랐어요');
  }
  function coordResultHTML(c) {
    return '<div class="sol-coord-grid">' + c.items.map(function (it) {
      return '<div class="sol-coord-tile"><div class="g-wrap">' + itemArt(it) + '</div>' +
        '<div class="t-cat">' + esc(it.cat) + '</div><div class="t-name">' + esc(it.name) + '</div></div>';
    }).join('') + '</div>' +
      '<div class="sol-reason">' + c.reason + '</div>' +
      '<div class="sol-tagrow"><span class="dark">색 조화 ' + c.score + '점</span>' +
      '<span>' + esc(TYPE_LABEL[c.type] || '코디') + '</span><span>' + c.items.length + '벌</span></div>' +
      '<div class="sol-btn-row"><button type="button" class="sol-btn brass" data-act="save-coord">이 코디 저장</button></div>';
  }
  function arCoordHTML() {
    var c = AR.coord;
    var html = '<div class="sol-coord-card"><div class="sol-coord-head"><h3>오늘의 발레 코디</h3>' +
      '<span class="date">' + fmtDate(new Date()) + '</span></div>' +
      (c ? coordResultHTML(c) :
        '<div class="sol-empty" style="padding:20px 6px 14px"><span class="big">✦</span>아래 <b>코디 뽑기</b>를 누르면<br>색 조화까지 계산해 한 벌 골라 드려요.</div>') +
      '<div class="sol-btn-row">' +
      '<button type="button" class="sol-btn" data-act="pick-manual">직접 고르기</button>' +
      '<button type="button" class="sol-btn dark" data-act="pick-random">코디 뽑기</button></div></div>';

    html += '<div class="sol-panel"><h4>포함할 옷 종류</h4><div class="sol-checks">' +
      CATS.map(function (cat) {
        var on = AR.settings.include.indexOf(cat) >= 0;
        return '<button type="button" class="' + (on ? 'is-on' : '') + '" data-act="toggle-cat" data-cat="' + esc(cat) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + (on ? '✓ ' : '') + esc(cat) + '</button>';
      }).join('') + '</div>';
    var leos = AR.items.filter(function (i) { return i.cat === '레오타드'; });
    html += '<h4 style="margin-top:12px">레오타드 고정 <span class="opt">선택</span></h4><div class="sol-lockrow">' +
      '<button type="button" class="sol-lockchip' + (AR.settings.lock === 'random' ? ' is-on' : '') + '" data-act="lock" data-id="random"><span class="g-wrap" style="align-items:center;justify-content:center;display:flex;font-size:17px;color:var(--brass)">✦</span><div>랜덤</div></button>' +
      leos.map(function (l) {
        return '<button type="button" class="sol-lockchip' + (String(AR.settings.lock) === String(l.id) ? ' is-on' : '') + '" data-act="lock" data-id="' + esc(l.id) + '">' +
          '<span class="g-wrap">' + itemArt(l) + '</span><div>' + esc(l.color || l.brand || '레오타드') + '</div></button>';
      }).join('') + '</div></div>';

    html += '<div class="sol-panel"><h4>저장한 코디 <span class="opt">' + AR.coords.length + '개</span></h4>';
    if (!AR.coords.length) {
      html += '<p class="sol-meta" style="margin:0">마음에 드는 조합은 <b>이 코디 저장</b>으로 모아 둘 수 있어요.</p>';
    } else {
      html += AR.coords.map(function (sc) {
        return '<div class="sol-saved"><div class="mini">' +
          sc.items.slice(0, 4).map(function (it) { return '<span>' + itemArt(it) + '</span>'; }).join('') +
          '</div><div class="sc-body"><div class="sc-title">' + fmtDate(sc.savedAt || sc.createdAt || Date.now()) + ' · ' + sc.score + '점</div>' +
          '<div class="sc-sub">' + esc(sc.items.map(function (i) { return i.cat; }).join(' + ')) + '</div></div>' +
          '<button type="button" class="sol-mini" data-act="load-coord" data-id="' + esc(sc.id) + '" aria-label="이 코디 보기">보기</button>' +
          '<button type="button" class="sol-mini" data-act="del-coord" data-id="' + esc(sc.id) + '" aria-label="저장한 코디 삭제">✕</button></div>';
      }).join('');
    }
    html += '</div>';
    return html;
  }

  function manualHTML() {
    var sel = sheet.manualSel || {};
    var rows = CATS.filter(function (cat) { return AR.items.some(function (i) { return i.cat === cat; }); }).map(function (cat) {
      var list = AR.items.filter(function (i) { return i.cat === cat; });
      return '<div class="sol-field"><label class="sol-label">' + esc(cat) + '</label><div class="sol-lockrow">' +
        list.map(function (it) {
          return '<button type="button" class="sol-lockchip' + (String(sel[cat]) === String(it.id) ? ' is-on' : '') + '" data-act="manual-pick" data-cat="' + esc(cat) + '" data-id="' + esc(it.id) + '">' +
            '<span class="g-wrap">' + itemArt(it) + '</span><div>' + esc(it.color || it.brand || it.name) + '</div></button>';
        }).join('') + '</div></div>';
    }).join('');
    var count = Object.keys(sel).filter(function (k) { return sel[k]; }).length;
    return '<p class="sol-meta" style="margin-top:0">카테고리마다 한 벌씩 골라 주세요. 비워 둔 카테고리는 코디에서 빠져요.</p>' +
      (rows || '<div class="sol-empty">옷장에 옷이 없어요. 먼저 옷을 등록해 주세요.</div>') +
      '<div class="sol-btn-row"><button type="button" class="sol-btn dark" data-act="manual-save"' + (count ? '' : ' disabled') + '>이 코디로 정하기 (' + count + '벌)</button></div>';
  }

  /* ── wish analysis (ported) ── */
  function arAnalysisHTML() {
    var body;
    if (!AR.wishes.length) {
      body = '<p class="sol-reason" style="margin:8px 0 0">위시를 담으면 지금 옷장과 비교해 무엇을 먼저 사야 할지 계산해 드려요.</p>';
    } else if (!AR.analysis || !AR.analysis.rows.length) {
      body = '<p class="sol-reason" style="margin:8px 0 0"><b>분석하기</b>를 누르면 카테고리 보유량, 색상 분포, 가격을 함께 계산해 순위를 매겨요.</p>';
    } else {
      body = '<div style="margin-top:8px">' + AR.analysis.rows.map(function (r, i) {
        return '<div class="sol-rank' + (i === 0 ? ' top' : '') + '"><div class="no">' + (i + 1) + '</div><div class="body">' +
          '<div class="rt"><span>' + esc(r.brand) + ' ' + esc(r.name) + '</span><span>' + r.score.toFixed(0) + '점</span></div>' +
          '<div class="rr">' + r.reason + '</div><div class="bar"><i style="width:' + clamp(Math.round(r.score), 6, 100) + '%"></i></div></div></div>';
      }).join('') + '</div>' +
        '<p class="sol-meta" style="margin-top:8px">' + fmtDate(AR.analysis.at || Date.now()) + ' 기준 · 옷장 ' + AR.items.length + '벌, 위시 ' + AR.wishes.length + '개</p>';
    }
    return '<div class="sol-panel" style="margin-bottom:10px"><div class="sol-coord-head"><div>' +
      '<h4 style="margin:0">위시리스트 구매 우선순위 분석</h4>' +
      '<p class="sol-meta" style="margin:2px 0 0">내 옷장의 카테고리별 보유량과 색상 분포에 비추어 계산해요</p></div>' +
      (AR.wishes.length ? '<button type="button" class="sol-btn brass" style="flex:0 0 auto" data-act="analyze">' + (AR.analysis ? '다시 분석' : '분석하기') + '</button>' : '') +
      '</div>' + body + '</div>';
  }
  function analyzeWishes() {
    if (!AR.wishes.length) { toast('위시리스트가 비어 있어요.'); return; }
    var catCount = {};
    CATS.forEach(function (c) { catCount[c] = 0; });
    AR.items.forEach(function (i) { if (catCount[i.cat] != null) catCount[i.cat]++; });
    var prices = AR.wishes.map(function (w) { return Number(w.price) || 0; }).filter(function (p) { return p > 0; });
    var avgPrice = prices.length ? prices.reduce(function (a, b) { return a + b; }, 0) / prices.length : 0;
    var rows = AR.wishes.map(function (w) {
      var have = catCount[w.cat] || 0;
      var needCat = 100 * Math.pow(0.62, have);
      var ci = colorInfo(w.hex);
      var sameCatColor = AR.items.filter(function (i) { return i.cat === w.cat && colorsSimilar(i.hex, w.hex); }).length;
      var sameHueAll = AR.items.filter(function (i) {
        var ii = colorInfo(i.hex);
        if (ci.neutral || ii.neutral) return false;
        return hueClose(ii.h, ci.h);
      }).length;
      var needColor = 100 * Math.pow(0.5, sameCatColor) * (1 - Math.min(0.3, sameHueAll * 0.03));
      var price = Number(w.price) || 0;
      var priceScore = price > 0 ? clamp(100 - price / 2500, 25, 100) : 70;
      var score = needCat * 0.45 + needColor * 0.35 + priceScore * 0.2;
      var bits = [];
      bits.push(have === 0
        ? '<b>' + esc(w.cat) + '</b>' + josa(w.cat, '은는') + ' 아직 한 벌도 없어 필요도가 ' + needCat.toFixed(0) + '점으로 가장 높아요.'
        : '<b>' + esc(w.cat) + '</b>' + josa(w.cat, '은는') + ' ' + have + '벌 보유 중이라 필요도 ' + needCat.toFixed(0) + '점이에요.');
      bits.push(sameCatColor === 0
        ? '이 색상과 겹치는 ' + esc(w.cat) + josa(w.cat, '이가') + ' 없어 새 조합이 크게 늘어나요.'
        : '같은 색 계열 ' + esc(w.cat) + josa(w.cat, '이가') + ' ' + sameCatColor + '벌 있어 조합이 조금 겹쳐요.');
      if (sameHueAll >= 3) bits.push('옷장 전체에 비슷한 색이 ' + sameHueAll + '벌이라 색은 이미 충분해요.');
      if (price > 0 && avgPrice > 0) {
        var diff = price - avgPrice;
        if (Math.abs(diff) < avgPrice * 0.1) bits.push('가격은 위시 평균(' + fmtWon(Math.round(avgPrice)) + ')과 비슷해요.');
        else if (diff > 0) bits.push('가격은 위시 평균보다 ' + fmtWon(Math.round(diff)) + ' 높아요.');
        else bits.push('가격은 위시 평균보다 ' + fmtWon(Math.round(-diff)) + ' 낮아서 부담이 적어요.');
      }
      return { id: w.id, brand: w.brand || '기타', name: w.name, cat: w.cat, score: score, reason: bits.join(' ') };
    }).sort(function (a, b) { return b.score - a.score; });
    AR.analysis = { at: Date.now(), rows: rows };
    LS.set('bc.analysis', AR.analysis);
    render(false);
    toast('구매 우선순위를 계산했어요');
  }

  /* ────────────────────────── FORMS & PHOTO ────────────────────────── */
  function startForm(kind, param, opts) {
    opts = opts || {};
    var editing = null;
    var f = {
      kind: kind, editing: null, wish: false, photo: '', rawImage: null, cutout: false, tolerance: 30,
      presetSlot: opts.presetSlot != null ? opts.presetSlot : null,
      presetStatus: opts.presetStatus || null,
      presetCat: opts.cat || null,
      notice: ''
    };
    if (param && param !== 'new') {
      if (kind === 'perfume') editing = PF.items.filter(function (x) { return String(x.id) === String(param); })[0] || null;
      else if (kind === 'armoire') { var r = findBallet(param); if (r) { editing = r.item; f.wish = r.wish; } }
      else editing = AT.items.filter(function (x) { return String(x.id) === String(param); })[0] || null;
    }
    f.editing = editing;
    if (editing && editing.photo) f.photo = editing.photo;
    if (kind === 'armoire' && !editing) f.wish = opts.mode === 'wish';
    var studioCat = kind === 'atelier' ? ((editing && editing.cat) || opts.cat || f.presetCat || '북커버') : '';
    f.studio = studioState(kind, studioCat);
    sheet.form = f;
  }

  /* ────────────────────────── STUDIO (사진 보정) ──────────────────────────
     v16: 제품컷 정면·스튜디오 보정(SolStudio)을 사진 선택 흐름에 연결.
       · 평면(북커버·파우치): 4점 원근 펴기(자동 제안 + 손잡이 드래그) → 조명 정돈 → WebP
       · 입체(옷)·향수병: 자동 조명/화이트밸런스 + 배경 정리(누끼), 실패 시 아이보리 카드 폴백
       · 모든 모드: 아이보리 스튜디오 카드/접촉 그림자/배경 선택, 저장 예산(380,000자) 안의 고화질 WebP */
  var STUDIO_BUDGET = 380000;
  var studioQuadDrag = null;

  function studioDefaultMode(kind, cat) {
    if (kind === 'perfume') return 'bottle';
    if (kind === 'atelier' && /북커버|파우치/.test(String(cat || ''))) return 'flat';
    return 'object';
  }
  function studioState(kind, cat) {
    return {
      mode: studioDefaultMode(kind, cat),
      modeAuto: true,
      cutout: true,
      autoTol: true,
      tol: 22,
      bg: 'transparent',
      shadow: 'none',
      level: true,
      quad: null,
      quadDirty: false,
      work: null,
      meta: null,
      suggest: null,
      busy: false,
      error: '',
      version: 0
    };
  }
  function studioSourceSize(img) {
    return { w: img.naturalWidth || img.width || 0, h: img.naturalHeight || img.height || 0 };
  }
  function studioMakeWork(img) {
    var sz = studioSourceSize(img);
    if (!sz.w || !sz.h) return null;
    var s = Math.min(1, 1400 / Math.max(sz.w, sz.h));
    var w = Math.max(1, Math.round(sz.w * s)), h = Math.max(1, Math.round(sz.h * s));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return cv;
  }
  function studioPreviewCanvas(work, maxEdge) {
    var s = Math.min(1, maxEdge / Math.max(work.width, work.height));
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(work.width * s));
    cv.height = Math.max(1, Math.round(work.height * s));
    var ctx = cv.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(work, 0, 0, cv.width, cv.height);
    }
    return cv;
  }
  function studioDefaultQuad(work) {
    var w = work.width, h = work.height, m = 0.14;
    return [{ x: w * m, y: h * m }, { x: w * (1 - m), y: h * m }, { x: w * (1 - m), y: h * (1 - m) }, { x: w * m, y: h * (1 - m) }];
  }
  function studioEnsureQuad(f) {
    var st = f.studio;
    if (!st.work) st.work = studioMakeWork(f.rawImage);
    if (!st.work) return null;
    if (!st.quad || st.quad.length !== 4) {
      var sg = null;
      try { sg = SolStudio.suggestQuad(st.work); } catch (e) { sg = null; }
      st.suggest = sg ? { ok: !!sg.ok, area: sg.area, reason: sg.reason } : null;
      st.quad = (sg && sg.ok && sg.quad) ? SolStudio.orderQuad(sg.quad) : studioDefaultQuad(st.work);
    }
    return st.quad;
  }
  function studioStatusText(f) {
    var st = f.studio;
    if (!st) return '';
    if (st.busy) return '스튜디오 보정 중…';
    if (st.error) return st.error;
    var m = st.meta;
    if (!m) return '';
    var bits = [], steps = m.steps || [];
    if (steps.indexOf('warp') >= 0) bits.push('4점 펴기');
    if (steps.indexOf('level') >= 0) bits.push('조명·화이트밸런스');
    if (m.cutout && m.cutout.ok === false) bits.push('누끼 건너뜀' + (m.fallbackBg ? ' → 아이보리 카드' : ' (배경 유지)'));
    else if (steps.indexOf('cutout') >= 0) bits.push('배경 정리(누끼)');
    if (steps.indexOf('compose') >= 0 && !m.fallbackBg) bits.push('아이보리 스튜디오');
    if (m.size) bits.push(m.size[0] + '×' + m.size[1] + 'px');
    if (f.photo) {
      var isWebp = String(f.photo).indexOf('data:image/webp') === 0;
      bits.push((isWebp ? 'WebP' : 'PNG') + ' · ' + Math.max(1, Math.round(f.photo.length / 1024)) + 'KB');
    }
    if (m.elapsedMs != null) bits.push((m.elapsedMs / 1000).toFixed(1) + '초');
    return bits.join(' · ');
  }
  function studioSwitchHTML(act, label, on, disabled) {
    return '<button type="button" class="sol-switch-line sol-studio-switch" data-act="' + act + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + (disabled ? ' disabled' : '') + '>' +
      '<span class="sol-switch' + (on ? ' is-on' : '') + '"></span>' + esc(label) + '</button>';
  }
  function photoBoxHTML() {
    var f = sheet.form;
    if (!f) return '';
    var input = '<input type="file" id="solFile" accept="image/*" hidden>';
    if (!f.photo) {
      return '<button type="button" class="sol-photo-drop" data-act="pick-photo">사진 추가' +
        '<small>앨범에서 고르거나 바로 찍을 수 있어요 · 정면 펴기·조명·배경 정리</small></button>' + input;
    }
    var st = f.studio;
    var html = '<div class="sol-photo-frame sol-photo-result"><img id="solPhotoImg" src="' + esc(f.photo) + '" alt="선택한 사진"></div>' +
      '<div class="sol-btn-row" style="margin-top:8px">' +
      '<button type="button" class="sol-btn" data-act="pick-photo">다른 사진</button>' +
      '<button type="button" class="sol-btn ghost" data-act="clear-photo">사진 빼기</button>' + input + '</div>';
    if (!f.rawImage || !st || !SolStudio) {
      return html + '<p class="sol-meta sol-studio-hint">새 사진을 고르면 정면 펴기·조명·배경 정리를 바로 해 드려요.</p>';
    }
    html += '<div class="sol-studio-panel" id="solStudioPanel">';
    html += '<div class="sol-studio-head"><span class="sol-studio-title">스튜디오 보정</span>' +
      '<div class="sol-studio-seg" role="group" aria-label="보정 종류">' +
      [['flat', '평면'], ['object', '입체'], ['bottle', '향수병']].map(function (m) {
        var on = st.mode === m[0];
        return '<button type="button" class="sol-studio-chip' + (on ? ' is-on' : '') + '" data-act="studio-mode" data-val="' + m[0] + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + m[1] + '</button>';
      }).join('') + '</div></div>';
    html += '<p class="sol-studio-status' + (st.busy ? ' is-busy' : '') + (st.error ? ' is-error' : '') + '" id="solStudioStatus" aria-live="polite">' + esc(studioStatusText(f)) + '</p>';
    if (st.mode === 'flat') {
      html += '<div class="sol-studio-quad" id="solStudioQuad">' +
        '<canvas id="solStudioSrc" aria-label="4점 펴기 원본 사진"></canvas>' +
        '<svg class="sol-quad-svg" id="solQuadSvg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
        '<polygon id="solQuadPoly" points=""></polygon></svg>' +
        '<button type="button" class="sol-quad-handle" data-qi="0" aria-label="왼쪽 위 모서리 손잡이"></button>' +
        '<button type="button" class="sol-quad-handle" data-qi="1" aria-label="오른쪽 위 모서리 손잡이"></button>' +
        '<button type="button" class="sol-quad-handle" data-qi="2" aria-label="오른쪽 아래 모서리 손잡이"></button>' +
        '<button type="button" class="sol-quad-handle" data-qi="3" aria-label="왼쪽 아래 모서리 손잡이"></button>' +
        '</div>' +
        '<p class="sol-meta sol-studio-hint">파란 손잡이를 북커버·파우치 네 모서리에 맞추고 ‘정면 펴기 적용’을 눌러요. 평평하게 펴서 찍을수록 잘 펴져요.</p>' +
        '<div class="sol-btn-row">' +
        '<button type="button" class="sol-btn brass" data-act="studio-apply"' + (st.busy ? ' disabled' : '') + '>정면 펴기 적용</button>' +
        '<button type="button" class="sol-btn ghost" data-act="studio-auto-quad"' + (st.busy ? ' disabled' : '') + '>자동 4점</button>' +
        '<button type="button" class="sol-btn ghost" data-act="studio-reset-quad"' + (st.busy ? ' disabled' : '') + '>기본 사각형</button>' +
        '</div>';
    }
    html += '<div class="sol-studio-opts">';
    html += '<div class="sol-studio-opt-row"><span class="sol-studio-opt-label">배경</span><div class="sol-studio-seg">' +
      '<button type="button" class="sol-studio-chip' + (st.bg === 'transparent' ? ' is-on' : '') + '" data-act="studio-bg" data-val="transparent" aria-pressed="' + (st.bg === 'transparent' ? 'true' : 'false') + '">투명(누끼)</button>' +
      '<button type="button" class="sol-studio-chip' + (st.bg !== 'transparent' ? ' is-on' : '') + '" data-act="studio-bg" data-val="#FBF8F2" aria-pressed="' + (st.bg !== 'transparent' ? 'true' : 'false') + '">아이보리 스튜디오</button>' +
      '</div></div>';
    html += '<div class="sol-studio-opt-row"><span class="sol-studio-opt-label">보정</span><div class="sol-studio-toggles">' +
      studioSwitchHTML('studio-level', '자동 조명·화이트밸런스', st.level !== false, st.busy) +
      (st.mode !== 'flat' ? studioSwitchHTML('studio-cutout', '배경 정리(누끼)', st.cutout, st.busy) : '') +
      (st.bg !== 'transparent' ? studioSwitchHTML('studio-shadow', '접촉 그림자', st.shadow === 'soft', st.busy) : '') +
      '</div></div>';
    if (st.mode !== 'flat' && st.cutout) {
      html += '<div class="sol-studio-tol">' +
        studioSwitchHTML('studio-tol-auto', '누끼 강도 자동', st.autoTol, st.busy) +
        '<input type="range" id="solStudioTol" min="4" max="60" step="1" value="' + (Number(st.tol) || 22) + '" aria-label="누끼 강도"' + (st.autoTol ? ' disabled' : '') + '>' +
        '<span class="sol-studio-tolval" id="solStudioTolVal">' + (st.autoTol ? '자동' : (Number(st.tol) || 22)) + '</span></div>';
    }
    html += '</div></div>';
    return html;
  }
  function refreshPhotoBox() {
    var box = $('#solPhotoBox');
    if (box) { box.innerHTML = photoBoxHTML(); afterPhotoBoxRender(); }
  }
  function studioLayoutQuad(f) {
    var st = f.studio;
    var wrap = $('#solStudioQuad');
    var work = st && st.work, quad = st && st.quad;
    if (!wrap || !work || !quad) return;
    var poly = $('#solQuadPoly');
    if (poly) {
      poly.setAttribute('points', quad.map(function (p) {
        return (p.x / work.width * 100).toFixed(2) + ',' + (p.y / work.height * 100).toFixed(2);
      }).join(' '));
    }
    $$('.sol-quad-handle', wrap).forEach(function (h) {
      var i = Number(h.getAttribute('data-qi'));
      var p = quad[i]; if (!p) return;
      h.style.left = (p.x / work.width * 100) + '%';
      h.style.top = (p.y / work.height * 100) + '%';
      if (h.getAttribute('data-bound')) return;
      h.setAttribute('data-bound', '1');
      h.addEventListener('pointerdown', function (ev) {
        var ff = sheet.form;
        if (!ff || !ff.studio || ff.studio.busy) return;
        studioQuadDrag = { qi: i, pointerId: ev.pointerId, el: h };
        try { h.setPointerCapture(ev.pointerId); } catch (e) {}
        ev.preventDefault();
        ev.stopPropagation();
      });
      h.addEventListener('pointermove', function (ev) {
        if (!studioQuadDrag || studioQuadDrag.qi !== i) return;
        var ff = sheet.form;
        if (!ff || !ff.studio || !ff.studio.work || !ff.studio.quad) return;
        var r = wrap.getBoundingClientRect();
        if (!r.width || !r.height) return;
        var x = clamp((ev.clientX - r.left) / r.width * ff.studio.work.width, 0, ff.studio.work.width);
        var y = clamp((ev.clientY - r.top) / r.height * ff.studio.work.height, 0, ff.studio.work.height);
        ff.studio.quad[i] = { x: x, y: y };
        ff.studio.quadDirty = true;
        studioLayoutQuad(ff);
        var stt = $('#solStudioStatus');
        if (stt && !ff.studio.busy && !ff.studio.error) stt.textContent = '손잡이를 옮겼어요 — ‘정면 펴기 적용’을 눌러 다시 펴요.';
      });
      function endDrag(ev) {
        if (!studioQuadDrag || studioQuadDrag.qi !== i) return;
        try { h.releasePointerCapture(ev.pointerId); } catch (e) {}
        studioQuadDrag = null;
      }
      h.addEventListener('pointerup', endDrag);
      h.addEventListener('pointercancel', endDrag);
    });
  }
  function afterPhotoBoxRender() {
    var f = sheet.form;
    if (!f || !f.studio || !f.rawImage || !SolStudio) return;
    var st = f.studio;
    if (st.mode !== 'flat') return;
    var wrap = $('#solStudioQuad');
    if (!wrap) return;
    if (!st.work) st.work = studioMakeWork(f.rawImage);
    if (!st.work) return;
    studioEnsureQuad(f);
    var cv = $('#solStudioSrc');
    if (cv) {
      var pv = studioPreviewCanvas(st.work, 800);
      cv.width = pv.width; cv.height = pv.height;
      var ctx = cv.getContext('2d');
      if (ctx) ctx.drawImage(pv, 0, 0);
    }
    studioLayoutQuad(f);
  }
  function studioSetBusyUI(f, busy) {
    var stt = $('#solStudioStatus');
    if (stt) {
      stt.textContent = studioStatusText(f);
      stt.classList.toggle('is-busy', !!busy);
      stt.classList.remove('is-error');
    }
    var panel = $('#solStudioPanel');
    if (!panel) return;
    $$('button[data-act^="studio-"]', panel).forEach(function (b) {
      if (busy) b.setAttribute('disabled', 'disabled');
      else b.removeAttribute('disabled');
    });
    var tol = $('#solStudioTol', panel);
    if (tol) tol.disabled = !!busy || f.studio.autoTol;
  }
  function studioFitBudget(canvas, dataUrl, maxEdge, fmt) {
    if (!dataUrl || dataUrl.length <= STUDIO_BUDGET) return dataUrl;
    var steps = [0.85, 0.72, 0.6, 0.5];
    for (var i = 0; i < steps.length; i++) {
      var cv = SolStudio.resize(canvas, Math.max(160, Math.round(maxEdge * steps[i])));
      var u = SolStudio.encode(cv, { format: fmt, quality: 0.82, flatBg: '#FBF8F2' });
      if (u.length <= STUDIO_BUDGET) return u;
    }
    var cv2 = SolStudio.resize(canvas, 240);
    return SolStudio.encode(cv2, { format: fmt, quality: 0.7, flatBg: '#FBF8F2' });
  }
  function legacyPhotoFallback(f) {
    try {
      var prevCut = f.cutout, prevTol = f.tolerance;
      f.cutout = false;
      var out = processPhoto(f.rawImage);
      f.cutout = prevCut; f.tolerance = prevTol;
      if (out) f.photo = out;
    } catch (e) {}
  }
  function studioApply() {
    var f = sheet.form;
    if (!f || !f.studio || !f.rawImage) return;
    var st = f.studio;
    if (!SolStudio) { legacyPhotoFallback(f); refreshPhotoBox(); return; }
    if (!st.work) st.work = studioMakeWork(f.rawImage);
    if (!st.work) { legacyPhotoFallback(f); refreshPhotoBox(); return; }
    if (st.mode === 'flat') studioEnsureQuad(f);
    st.busy = true; st.error = '';
    var token = ++st.version;
    studioSetBusyUI(f, true);
    var maxEdge = f.kind === 'perfume' ? 1000 : 760;
    var flowOpts = {
      mode: st.mode,
      quad: st.mode === 'flat' ? st.quad : null,
      autoQuad: false,
      cutout: st.mode === 'flat' ? true : !!st.cutout,
      bg: st.bg,
      shadow: st.bg !== 'transparent' ? st.shadow : 'none',
      level: st.level !== false,
      tolerance: st.autoTol ? 'auto' : clamp(Number(st.tol) || 22, 4, 60),
      workEdge: 1400,
      maxEdge: maxEdge,
      format: 'auto'
    };
    SolStudio.studioFlow(st.work, flowOpts).then(function (res) {
      if (!sheet.form || sheet.form !== f || st.version !== token) return;
      st.busy = false;
      st.quadDirty = false;
      st.meta = res.meta || null;
      var url = res.dataUrl;
      var fmt = (res.encode && res.encode.format) || (SolStudio.supportsWebp() ? 'webp' : 'png');
      try { url = studioFitBudget(res.canvas, url, maxEdge, fmt); } catch (e) {}
      f.photo = url;
      st.photoMeta = { w: res.canvas.width, h: res.canvas.height, fmt: fmt };
      refreshPhotoBox();
      var m = res.meta || {};
      if (m.cutout && m.cutout.ok === false) {
        toast(m.fallbackBg ? '배경이 복잡해 누끼를 건너뛰고 아이보리 스튜디오 카드로 정리했어요' : '배경 정리를 건너뛰었어요 — 챗에서 고화질 누끼를 부탁해 주세요');
      }
    }).catch(function () {
      if (!sheet.form || sheet.form !== f || st.version !== token) return;
      st.busy = false;
      st.error = '스튜디오 보정에서 문제가 생겨 기본 방식으로 저장했어요.';
      legacyPhotoFallback(f);
      refreshPhotoBox();
    });
  }
  function readFileAsDataURL(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(fr.result); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(file);
    });
  }
  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }
  function cutBackground(ctx, w, h, tol) {
    var data = ctx.getImageData(0, 0, w, h);
    var px = data.data;
    var pts = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
    var r = 0, g = 0, b = 0;
    pts.forEach(function (p) {
      var i = (p[1] * w + p[0]) * 4;
      r += px[i]; g += px[i + 1]; b += px[i + 2];
    });
    r /= 4; g /= 4; b /= 4;
    var soft = Math.max(8, tol), hard = soft * 2.1;
    for (var i = 0; i < px.length; i += 4) {
      var d = Math.sqrt(Math.pow(px[i] - r, 2) + Math.pow(px[i + 1] - g, 2) + Math.pow(px[i + 2] - b, 2));
      var a;
      if (d <= soft) a = 0;
      else if (d >= hard) a = 255;
      else a = Math.round(255 * (d - soft) / (hard - soft));
      px[i + 3] = Math.min(px[i + 3], a);
    }
    ctx.putImageData(data, 0, 0);
  }
  function trimCanvas(cv, transparentOnly) {
    var w = cv.width, h = cv.height;
    var ctx = cv.getContext('2d');
    if (!ctx) return cv;
    var px = ctx.getImageData(0, 0, w, h).data;
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var i = (y * w + x) * 4;
        var a = px[i + 3];
        if (a <= 12) continue;
        if (!transparentOnly && px[i] >= 248 && px[i + 1] >= 248 && px[i + 2] >= 248) continue;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (maxX < minX || maxY < minY) return cv;
    var cw = maxX - minX + 1, ch = maxY - minY + 1;
    if (cw >= w - 2 && ch >= h - 2) return cv;
    var outCv = document.createElement('canvas');
    outCv.width = cw; outCv.height = ch;
    var octx = outCv.getContext('2d');
    if (!octx) return cv;
    octx.drawImage(cv, minX, minY, cw, ch, 0, 0, cw, ch);
    return outCv;
  }
  function processPhoto(img) {
    var f = sheet.form;
    if (!f) return null;
    var sizes = [760, 600, 460];
    var sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    if (!sw || !sh) return null;
    var last = null;
    for (var k = 0; k < sizes.length; k++) {
      var max = sizes[k];
      var scale = Math.min(1, max / Math.max(sw, sh));
      var w = Math.max(1, Math.round(sw * scale));
      var h = Math.max(1, Math.round(sh * scale));
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      var ctx = cv.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, w, h);
      var cut = f.cutout;
      if (cut) { try { cutBackground(ctx, w, h, f.tolerance); } catch (e) { cut = false; } }
      try { cv = trimCanvas(cv, cut); } catch (e) {}
      var out;
      try { out = cut ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.8); } catch (e) { return null; }
      last = out;
      if (out.length <= 380000) return out;
    }
    return last;
  }
  function reprocessPhoto() {
    if (!sheet.form || !sheet.form.rawImage) return;
    studioApply();
  }
  function onFileChosen(input) {
    var file = input && input.files && input.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('이미지 파일만 넣을 수 있어요'); return; }
    input.value = '';
    readFileAsDataURL(file).then(function (dataUrl) {
      return loadImage(dataUrl).then(function (img) {
        if (!img) { toast('사진을 읽지 못했어요'); return; }
        var f = sheet.form;
        if (!f) return;
        f.rawImage = img;
        if (!f.studio) f.studio = studioState(f.kind, f.presetCat);
        var st = f.studio;
        st.version++;
        st.work = studioMakeWork(img);
        st.quad = null; st.quadDirty = false; st.meta = null; st.suggest = null; st.error = ''; st.busy = false;
        /* 보정 중에는 작은 미리보기로 프레임을 먼저 채워요(원본 대용량 dataURL은 저장하지 않음). */
        try {
          f.photo = st.work ? studioPreviewCanvas(st.work, 760).toDataURL('image/jpeg', 0.82) : dataUrl;
        } catch (e) { f.photo = dataUrl; }
        refreshPhotoBox();
        studioApply();
      });
    }).catch(function () { toast('사진을 읽지 못했어요'); });
  }

  function formNotice(msg) {
    var el = $('#solFormNotice');
    if (el) el.textContent = msg || '';
    if (msg) toast(msg);
  }

  function formHTML(kind) {
    var f = sheet.form;
    if (!f) return '';
    if (kind === 'perfume') return pfFormHTML(f);
    if (kind === 'armoire') return arFormHTML(f);
    return atFormHTML(f);
  }
  function pfSlotOptionsHTML(status, curSlot, presetSlot, exceptId) {
    var st = (status === 'wish' || status === 'sampled') ? status : 'owned';
    var cap = PF_ZONE[st].cap;
    var used = {};
    PF.items.forEach(function (p) {
      if (exceptId != null && String(p.id) === String(exceptId)) return;
      if (pfStatus(p) !== st) return;
      var s = Number(p.slot);
      if (p.slot !== '' && p.slot != null && s >= 0 && s < cap) used[s] = true;
    });
    var cur = (curSlot === '' || curSlot == null) ? null : Number(curSlot);
    if (cur != null && !(cur >= 0 && cur < cap)) cur = null;
    var pre = (presetSlot === '' || presetSlot == null) ? null : Number(presetSlot);
    if (pre != null && !(pre >= 0 && pre < cap)) pre = null;
    var html = '<option value="">자동 (빈 ' + (st === 'owned' ? '칸' : '선반 칸') + '에 놓기)</option>';
    for (var i = 0; i < cap; i++) {
      var sel = cur != null ? (cur === i) : (pre != null && pre === i);
      var label = st === 'owned' ? ((i + 1) + '번 칸') : ('선반 ' + (i + 1) + '번째 칸');
      html += '<option value="' + i + '"' + (sel ? ' selected' : '') + '>' + label + (used[i] ? ' (사용 중)' : '') + '</option>';
    }
    return html;
  }
  function pfFormHTML(f) {
    var it = f.editing || {};
    var st = f.editing ? pfStatus(it) : (f.presetStatus || 'owned');
    if (PF_STATUS.indexOf(st) < 0) st = 'owned';
    var curSlot = f.editing ? it.slot : null;
    var preSlot = (!f.editing && f.presetStatus && st === f.presetStatus) ? f.presetSlot : null;
    var slotOpts = pfSlotOptionsHTML(st, curSlot, preSlot, it.id);
    var html = '<div class="sol-form">';
    html += '<div class="sol-field"><label class="sol-label" for="f-brand">브랜드</label><input class="sol-input" id="f-brand" type="text" placeholder="예: 딥디크" value="' + esc(it.brand || '') + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-name">향수 이름 <span class="hint">필수</span></label><input class="sol-input" id="f-name" type="text" placeholder="예: 도손" value="' + esc(it.name || '') + '"></div>';
    html += '<div class="sol-row2"><div class="sol-field"><label class="sol-label" for="f-name_en">영문명</label><input class="sol-input" id="f-name_en" type="text" placeholder="Do Son" value="' + esc(it.name_en || '') + '"></div>' +
      '<div class="sol-field"><label class="sol-label" for="f-volume">용량</label><input class="sol-input" id="f-volume" type="text" placeholder="50ml" value="' + esc(it.volume || '') + '"></div></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-price">가격 <span class="hint">선택</span></label><input class="sol-input" id="f-price" type="text" placeholder="270,000원 (100ml)" value="' + esc(it.price_text || '') + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-top">탑 노트 <span class="hint">쉼표로 구분</span></label><input class="sol-input" id="f-top" type="text" placeholder="베르가못, 라벤더" value="' + esc((it.top || []).join(', ')) + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-mid">미들 노트</label><input class="sol-input" id="f-mid" type="text" placeholder="튜베로즈, 오렌지블라썸" value="' + esc((it.middle || []).join(', ')) + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-base">베이스 노트</label><input class="sol-input" id="f-base" type="text" placeholder="머스크, 샌달우드" value="' + esc((it.base || []).join(', ')) + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-families">향조 <span class="hint">비우면 노트에서 자동</span></label><input class="sol-input" id="f-families" type="text" placeholder="플로럴, 우디" value="' + esc((it.families || []).join(', ')) + '"></div>';
    html += '<div class="sol-row2"><div class="sol-field"><label class="sol-label" for="f-status">상태</label><select class="sol-select" id="f-status">' +
      '<option value="owned"' + (st === 'owned' ? ' selected' : '') + '>소장</option>' +
      '<option value="wish"' + (st === 'wish' ? ' selected' : '') + '>위시</option>' +
      '<option value="sampled"' + (st === 'sampled' ? ' selected' : '') + '>시향</option></select></div>' +
      '<div class="sol-field"><label class="sol-label" for="f-slot">진열 칸</label><select class="sol-select" id="f-slot">' + slotOpts + '</select></div></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-memo">한 줄 메모 <span class="hint">선택</span></label><input class="sol-input" id="f-memo" type="text" placeholder="어떤 날 뿌리고 싶은지" value="' + esc(it.memo || '') + '"></div>';
    html += '<div class="sol-field"><label class="sol-label">사진 <span class="hint">선택 · 향수병 사진</span></label><div id="solPhotoBox">' + photoBoxHTML() + '</div></div>';
    html += '<div class="sol-note" id="solFormNotice">' + esc(f.notice || '') + '</div>';
    html += '<div class="sol-btn-row"><button type="button" class="sol-btn dark" data-act="pf-save">' + (f.editing ? '저장' : '진열장에 놓기') + '</button></div>';
    if (f.editing) html += '<div class="sol-btn-row"><button type="button" class="sol-btn danger" data-act="pf-del" data-id="' + esc(it.id) + '"' + (sheet.armed === String(it.id) ? ' data-armed="1"' : '') + '>' + (sheet.armed === String(it.id) ? '정말 삭제할까요?' : '이 향수 삭제') + '</button></div>';
    html += '</div>';
    return html;
  }
  function arFormHTML(f) {
    var it = f.editing || {};
    var isWish = f.wish;
    var cat = it.cat || f.presetCat || '레오타드';
    var cats = CATS.map(function (c) { return '<option value="' + esc(c) + '"' + (cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
    var statusOpts = ['보유', '입고예정', '세탁', '대여중'].map(function (s) {
      return '<option value="' + esc(s) + '"' + ((it.status || '보유') === s ? ' selected' : '') + '>' + esc(s) + '</option>';
    }).join('');
    var swatches = SWATCHES.map(function (s) {
      return '<button type="button" class="sol-swatch' + (String(it.hex || '').toLowerCase() === s.hex.toLowerCase() ? ' is-on' : '') + '" data-act="ar-swatch" data-hex="' + s.hex + '" data-name="' + esc(s.name) + '" style="background:' + s.hex + '" aria-label="' + esc(s.name) + '"></button>';
    }).join('');
    var html = '<div class="sol-form">';
    html += '<div class="sol-field"><label class="sol-label">사진 <span class="hint">선택 · 옷 사진</span></label><div id="solPhotoBox">' + photoBoxHTML() + '</div></div>';
    html += '<div class="sol-row2"><div class="sol-field"><label class="sol-label" for="f-cat">구분</label><select class="sol-select" id="f-cat">' + cats + '</select></div>' +
      '<div class="sol-field"><label class="sol-label" for="f-brand">브랜드</label><input class="sol-input" id="f-brand" type="text" placeholder="예: 블로크" value="' + esc(it.brand || '') + '"></div></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-name">상품명 <span class="hint">필수</span></label><input class="sol-input" id="f-name" type="text" placeholder="예: 시어 랩 스커트" value="' + esc(it.name || '') + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-color">색상</label><div class="sol-color-row">' +
      '<input type="color" id="f-hex" value="' + esc(/^#[0-9a-fA-F]{6}$/.test(it.hex || '') ? it.hex : '#E39AB2') + '" aria-label="색상 선택">' +
      '<input class="sol-input" id="f-color" type="text" placeholder="예: 로즈핑크" value="' + esc(it.color || '') + '"></div>' +
      '<div class="sol-swatches">' + swatches + '</div></div>';
    html += '<div class="sol-row2"><div class="sol-field"><label class="sol-label" for="f-size">사이즈</label><input class="sol-input" id="f-size" type="text" placeholder="예: M · 160" value="' + esc(it.size || '') + '"></div>' +
      '<div class="sol-field"><label class="sol-label" for="f-status">상태</label><select class="sol-select" id="f-status">' + statusOpts + '</select></div></div>';
    if (isWish) {
      html += '<div class="sol-field"><label class="sol-label" for="f-price">가격 <span class="hint">원</span></label><input class="sol-input" id="f-price" type="number" inputmode="numeric" min="0" step="1000" placeholder="78000" value="' + esc(it.price || '') + '"></div>';
    }
    html += '<div class="sol-field"><label class="sol-label" for="f-url">상품 링크 <span class="hint">선택</span></label><input class="sol-input" id="f-url" type="url" inputmode="url" placeholder="https://…" value="' + esc(it.url || '') + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-memo">메모 <span class="hint">선택</span></label><textarea class="sol-textarea" id="f-memo" placeholder="입었던 날, 어울렸던 것들…">' + esc(it.memo || '') + '</textarea></div>';
    html += '<div class="sol-note" id="solFormNotice">' + esc(f.notice || '') + '</div>';
    html += '<div class="sol-btn-row"><button type="button" class="sol-btn dark" data-act="ar-save">' + (f.editing ? '저장' : (isWish ? '위시에 담기' : '옷장에 넣기')) + '</button></div>';
    if (f.editing) html += '<div class="sol-btn-row"><button type="button" class="sol-btn danger" data-act="ar-del" data-id="' + esc(it.id) + '"' + (sheet.armed === String(it.id) ? ' data-armed="1"' : '') + '>' + (sheet.armed === String(it.id) ? '정말 삭제할까요?' : (isWish ? '이 위시 삭제' : '이 옷 삭제')) + '</button></div>';
    html += '</div>';
    return html;
  }
  function atFormHTML(f) {
    var it = f.editing || {};
    var cat = it.cat || f.presetCat || '북커버';
    var cats = AT_CATS.map(function (c) { return '<option value="' + esc(c) + '"' + (cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
    var st = it.status || '만들고싶은것';
    var stOpts = AT_STATUS.map(function (s) { return '<option value="' + esc(s) + '"' + (st === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('');
    var html = '<div class="sol-form">';
    html += '<div class="sol-field"><label class="sol-label">사진 <span class="hint">선택 · 작품 사진</span></label><div id="solPhotoBox">' + photoBoxHTML() + '</div></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-name">작품명 <span class="hint">필수</span></label><input class="sol-input" id="f-name" type="text" placeholder="예: 프렌치 뜨왈 북커버 · 프릴 강아지 옷" value="' + esc(it.name || '') + '"></div>';
    html += '<div class="sol-row2"><div class="sol-field"><label class="sol-label" for="f-cat">카테고리</label><select class="sol-select" id="f-cat">' + cats + '</select></div>' +
      '<div class="sol-field"><label class="sol-label" for="f-status">상태</label><select class="sol-select" id="f-status">' + stOpts + '</select></div></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-fabric">원단·부자재</label><input class="sol-input" id="f-fabric" type="text" placeholder="예: 파우더블루 뜨왈 면 · 골드 지퍼" value="' + esc(it.fabric || '') + '"></div>';
    html += '<div class="sol-row2"><div class="sol-field"><label class="sol-label" for="f-pattern">패턴</label><input class="sol-input" id="f-pattern" type="text" placeholder="예: 접이식 북커버 패턴 · 다이아몬드 퀼팅" value="' + esc(it.pattern || '') + '"></div>' +
      '<div class="sol-field"><label class="sol-label" for="f-size">사이즈</label><input class="sol-input" id="f-size" type="text" placeholder="예: 152×225mm · 13인치" value="' + esc(it.size || '') + '"></div></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-date">완성일 <span class="hint">선택</span></label><input class="sol-input" id="f-date" type="date" value="' + esc(it.date || '') + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-url">블로그 링크 <span class="hint">선택</span></label><input class="sol-input" id="f-url" type="url" inputmode="url" placeholder="https://m.blog.naver.com/solely_only/…" value="' + esc(it.url || '') + '"></div>';
    html += '<div class="sol-field"><label class="sol-label" for="f-memo">메모</label><textarea class="sol-textarea" id="f-memo" placeholder="만든 과정, 선물한 분, 어울리는 책·노트북…">' + esc(it.memo || '') + '</textarea></div>';
    html += '<div class="sol-note" id="solFormNotice">' + esc(f.notice || '') + '</div>';
    html += '<div class="sol-btn-row"><button type="button" class="sol-btn dark" data-act="at-save">' + (f.editing ? '저장' : '작품 기록하기') + '</button></div>';
    if (f.editing) html += '<div class="sol-btn-row"><button type="button" class="sol-btn danger" data-act="at-del" data-id="' + esc(it.id) + '"' + (sheet.armed === String(it.id) ? ' data-armed="1"' : '') + '>' + (sheet.armed === String(it.id) ? '정말 삭제할까요?' : '이 작품 삭제') + '</button></div>';
    html += '</div>';
    return html;
  }

  function savePfForm() {
    var f = sheet.form; if (!f) return;
    var name = val('f-name');
    if (!name) { f.notice = '향수 이름을 적어 주세요.'; formNotice(f.notice); var n = $('#f-name'); if (n) n.focus(); return; }
    var top = splitNotes(val('f-top')), mid = splitNotes(val('f-mid')), base = splitNotes(val('f-base'));
    var families = splitNotes(val('f-families'));
    if (!families.length) families = deriveFamilies(top.concat(mid, base).join(' '));
    var it = f.editing ? clone(f.editing) : {};
    it.id = f.editing ? it.id : newId('p');
    it.brand = val('f-brand') || 'Maison';
    it.name = name;
    it.name_en = val('f-name_en');
    it.volume = val('f-volume');
    it.price_text = val('f-price');
    it.price_krw = priceFromText(it.price_text);
    it.top = top; it.middle = mid; it.base = base; it.families = families;
    it.status = val('f-status') || 'owned';
    if (PF_STATUS.indexOf(it.status) < 0) it.status = 'owned';
    it.memo = val('f-memo');
    var slotRaw = val('f-slot');
    var cap = PF_ZONE[it.status].cap;
    it.slot = slotRaw === '' ? nextFreeSlot(it.status, it.id) : Number(slotRaw);
    if (it.slot == null || isNaN(it.slot) || it.slot < 0 || it.slot >= cap) it.slot = nextFreeSlot(it.status, it.id);
    if (it.slot == null) it.slot = '';
    if (f.photo) it.photo = f.photo;
    if (!f.editing) {
      it.source = 'manual'; it.color = colorFromFamilies(families); it.rating = 0; it.wear = 0;
      it.post_id = ''; it.review_url = ''; it.summary = ''; it.published_at = ''; it.createdAt = Date.now();
    }
    if (!savePerfume(it)) { f.notice = '저장하지 못했어요.'; formNotice(f.notice); return; }
    toast(f.editing ? '향수 정보를 고쳤어요' : (it.name + '을(를) 진열했어요'));
    replaceView('detail', String(it.id));
  }
  function colorFromFamilies(fams) {
    var map = { '플로럴': '#b8707c', '프루티': '#c98a6a', '우디': '#8f7657', '앰버': '#a97b45', '시트러스': '#b9a55e', '스파이시': '#a4674f', '구르망': '#a46f42', '프레시': '#8ba196' };
    for (var i = 0; i < (fams || []).length; i++) if (map[fams[i]]) return map[fams[i]];
    return '#b99a6b';
  }
  function saveArForm() {
    var f = sheet.form; if (!f) return;
    var name = val('f-name');
    if (!name) { f.notice = '상품명을 적어 주세요.'; formNotice(f.notice); var n = $('#f-name'); if (n) n.focus(); return; }
    var cat = val('f-cat');
    if (CATS.indexOf(cat) < 0) { f.notice = '구분을 골라 주세요.'; formNotice(f.notice); return; }
    var hexRaw = val('f-hex');
    var hex = /^#[0-9a-fA-F]{6}$/.test(hexRaw) ? hexRaw : '#E39AB2';
    var it = f.editing ? clone(f.editing) : {};
    var isWish = f.wish;
    it.id = f.editing ? it.id : newId(isWish ? 'w' : 'i');
    it.cat = cat;
    it.brand = val('f-brand') || '기타';
    it.name = name;
    it.color = val('f-color') || '미지정';
    it.hex = hex;
    it.size = val('f-size');
    it.status = val('f-status') || '보유';
    it.url = safeUrl(val('f-url'));
    it.memo = val('f-memo');
    if (isWish) it.price = Number(String(val('f-price')).replace(/[^0-9]/g, '')) || 0;
    if (!f.editing) it.createdAt = Date.now();
    else delete it.sample;
    if (f.photo) it.photo = f.photo;
    var key = (isWish ? 'bc.wish.' : 'bc.item.') + it.id;
    if (!saveBalletKey(key, it)) { f.notice = '저장하지 못했어요.'; formNotice(f.notice); return; }
    toast(f.editing ? '옷 정보를 고쳤어요' : (isWish ? '위시에 담았어요' : '옷장에 넣었어요'));
    replaceView('detail', String(it.id));
  }
  function saveAtForm() {
    var f = sheet.form; if (!f) return;
    var name = val('f-name');
    if (!name) { f.notice = '작품명을 적어 주세요.'; formNotice(f.notice); var n = $('#f-name'); if (n) n.focus(); return; }
    var a = f.editing ? clone(f.editing) : {};
    a.id = f.editing ? a.id : newId('a');
    a.name = name;
    a.cat = val('f-cat') || '기타';
    a.status = val('f-status') || '만들고싶은것';
    a.fabric = val('f-fabric');
    a.pattern = val('f-pattern');
    a.size = val('f-size');
    a.date = val('f-date');
    a.url = safeUrl(val('f-url'));
    a.memo = val('f-memo');
    if (!f.editing) a.createdAt = Date.now();
    else delete a.sample;
    if (f.photo) a.photo = f.photo;
    if (!saveAtelier(a)) { f.notice = '저장하지 못했어요.'; formNotice(f.notice); return; }
    toast(f.editing ? '작품 정보를 고쳤어요' : '작품을 기록했어요');
    replaceView('detail', String(a.id));
  }

  /* ────────────────────────── ACTIONS ────────────────────────── */
  function arWishToCloset(id) {
    var w = AR.wishes.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!w) return;
    var it = {
      id: newId('i'), cat: w.cat, brand: w.brand || '기타', name: w.name, color: w.color || '미지정',
      hex: w.hex || '#E39AB2', url: w.url || '', photo: w.photo || '', size: w.size || '',
      status: '보유', memo: w.memo || '', price: w.price || 0, createdAt: Date.now()
    };
    if (w.spinFrames || w.turntable) it.spinFrames = clone(w.spinFrames || w.turntable);
    LS.set('bc.wish.' + w.id, { id: w.id, deleted: true });
    if (!saveBalletKey('bc.item.' + it.id, it)) return;
    if (sheet.kind === 'armoire') {
      if (sheet.view === 'detail') replaceView('detail', String(it.id));
      else render(false);
    }
    toast('옷장으로 옮겼어요');
  }
  function arDeleteWish(id) {
    if (!LS.set('bc.wish.' + id, { id: id, deleted: true })) return;
    loadBallet();
    onRoomChange(currentRoom());
    render(false);
    toast('위시에서 지웠어요');
  }

  function handleAction(act, el, e) {
    var a = act.getAttribute('data-act');

    /* ── common ── */
    if (a === 'close-sheet') { closeSheet(); return; }
    if (a === 'zoom-hero') { openHeroZoom(act); return; }
    if (a === 'spin-auto') { toggleSpinAuto(act); return; }
    if (a === 'spin-hero') {
      if (performance.now() < spinSuppressClickUntil) return;
      openHeroZoom(act);
      return;
    }
    if (a === 'at-hero-prev') { if (heroGal) heroGalleryGo(heroGal, -1); return; }
    if (a === 'at-hero-next') { if (heroGal) heroGalleryGo(heroGal, 1); return; }

    /* ── perfume ── */
    if (a === 'pf-filter') { PF.filter = act.getAttribute('data-val'); render(false); return; }
    if (a === 'pf-brand') { PF.brand = act.getAttribute('data-val'); render(false); return; }
    if (a === 'pf-add') { goView('form', 'new', {}); return; }
    if (a === 'pf-open') { goView('detail', act.getAttribute('data-id')); return; }
    if (a === 'pf-edit') { goView('form', act.getAttribute('data-id'), {}); return; }
    if (a === 'pf-set-status') {
      var p = PF.items.filter(function (x) { return String(x.id) === String(act.getAttribute('data-id')); })[0];
      if (!p) return;
      var nextSt = act.getAttribute('data-val');
      if (PF_STATUS.indexOf(nextSt) < 0 || pfStatus(p) === nextSt) return;
      var oldSt = pfStatus(p);
      p.status = nextSt;
      var free = nextFreeSlot(nextSt, p.id);
      p.slot = free == null ? '' : free;
      if (savePerfume(p)) {
        render(false);
        toast(nextSt === 'wish' ? '위시리스트에 담았어요' : (nextSt === 'sampled' ? '시향으로 옮겼어요' : (oldSt === 'owned' ? '소장으로 두었어요' : '소장 칸으로 옮겼어요')));
      }
      return;
    }
    if (a === 'pf-star') {
      var p2 = PF.items.filter(function (x) { return String(x.id) === String(act.getAttribute('data-id')); })[0];
      if (!p2) return;
      p2.rating = Number(act.getAttribute('data-v')) || 0;
      if (savePerfume(p2)) render(false);
      return;
    }
    if (a === 'pf-wear') {
      var p3 = PF.items.filter(function (x) { return String(x.id) === String(act.getAttribute('data-id')); })[0];
      if (!p3) return;
      p3.wear = (Number(p3.wear) || 0) + 1;
      if (savePerfume(p3)) { render(false); toast('오늘 한 번 뿌렸어요 · ' + p3.wear + '회'); }
      return;
    }
    if (a === 'pf-save-note') {
      var p4 = PF.items.filter(function (x) { return String(x.id) === String(act.getAttribute('data-id')); })[0];
      if (!p4) return;
      var memoEl = $('#pfMemo');
      p4.memo = memoEl ? memoEl.value : (p4.memo || '');
      if (savePerfume(p4)) {
        var nt = $('#pfNotice'); if (nt) { nt.textContent = '메모를 저장했어요'; nt.className = 'sol-note ok'; }
        toast('기록을 남겼어요');
      }
      return;
    }
    if (a === 'pf-del') {
      var id = act.getAttribute('data-id');
      if (sheet.armed !== String(id)) {
        sheet.armed = String(id);
        if (sheet.view === 'form') { sheet.form.notice = '한 번 더 누르면 이 향수가 컬렉션에서 사라져요.'; formNotice(sheet.form.notice); }
        render(false);
        return;
      }
      if (deletePerfume(id)) {
        sheet.armed = null;
        if (sheet.view === 'form') replaceView('list', null);
        else replaceView('list', null);
        toast('향수장에서 뺐어요');
      }
      return;
    }
    if (a === 'pf-save') { savePfForm(); return; }
    if (a === 'pf-gal') {
      openLightbox(act.getAttribute('data-post'), Number(act.getAttribute('data-n')));
      return;
    }

    /* ── armoire ── */
    if (a === 'ar-tab') { AR.tab = act.getAttribute('data-tab'); AR.query = ''; AR.filter = '전체'; AR.wishFilter = '전체'; pendingEnter = 'view'; render(true); return; }
    if (a === 'ar-filter') { AR.filter = act.getAttribute('data-val'); render(false); return; }
    if (a === 'ar-wish-filter') { AR.wishFilter = act.getAttribute('data-val'); render(false); return; }
    if (a === 'ar-add') { goView('form', 'new', { mode: 'item', cat: (AR.filter !== '전체' && AR.filter !== '니트·워머') ? AR.filter : (AR.filter === '니트·워머' ? '상의워머' : undefined) }); return; }
    if (a === 'ar-add-wish') { goView('form', 'new', { mode: 'wish' }); return; }
    if (a === 'ar-open') { goView('detail', act.getAttribute('data-id')); return; }
    if (a === 'ar-edit') { goView('form', act.getAttribute('data-id'), {}); return; }
    if (a === 'ar-del') {
      var did = act.getAttribute('data-id');
      if (sheet.armed !== String(did)) {
        sheet.armed = String(did);
        if (sheet.view === 'form') { sheet.form.notice = '한 번 더 누르면 삭제돼요.'; formNotice(sheet.form.notice); }
        render(false);
        return;
      }
      var fnd = findBallet(did);
      if (!fnd) return;
      LS.set((fnd.wish ? 'bc.wish.' : 'bc.item.') + did, { id: did, deleted: true });
      loadBallet();
      onRoomChange(currentRoom());
      sheet.armed = null;
      replaceView('list', null);
      toast(fnd.wish ? '위시에서 지웠어요' : '옷장에서 지웠어요');
      return;
    }
    if (a === 'ar-del-wish') { arDeleteWish(act.getAttribute('data-id')); return; }
    if (a === 'ar-wish-to-closet') { arWishToCloset(act.getAttribute('data-id')); return; }
    if (a === 'ar-wear') {
      var wearsid = act.getAttribute('data-id');
      var wf = findBallet(wearsid);
      if (!wf || wf.wish) return;
      var wi = wf.item;
      wi.wear = (Number(wi.wear) || 0) + 1;
      wi.lastWear = isoToday();
      if (saveBalletKey('bc.item.' + wi.id, wi)) {
        render(false);
        toast('오늘 입은 날을 기록했어요 · ' + wi.wear + '번');
      }
      return;
    }
    if (a === 'ar-swatch') {
      var hx = act.getAttribute('data-hex'), nm = act.getAttribute('data-name');
      var hi = $('#f-hex'), ci = $('#f-color');
      if (hi) hi.value = hx; if (ci) ci.value = nm;
      $$('.sol-swatch', body).forEach(function (s) { s.classList.toggle('is-on', s === act); });
      return;
    }
    if (a === 'ar-save') { saveArForm(); return; }
    if (a === 'pick-random') { pickRandomCoord(); return; }
    if (a === 'pick-manual') {
      sheet.manualSel = {};
      if (AR.coord) AR.coord.items.forEach(function (i) { if (CATS.indexOf(i.cat) >= 0) sheet.manualSel[i.cat] = i.id; });
      if (!AR.items.length) { toast('옷장에 옷이 없어요. 먼저 옷을 등록해 주세요.'); return; }
      goView('manual', null, {});
      return;
    }
    if (a === 'toggle-cat') {
      var c = act.getAttribute('data-cat');
      var idx = AR.settings.include.indexOf(c);
      if (idx >= 0) AR.settings.include.splice(idx, 1); else AR.settings.include.push(c);
      if (!AR.settings.include.length) { AR.settings.include = [c]; toast('옷 종류는 하나 이상 골라 주세요'); }
      LS.set('bc.settings', AR.settings);
      render(false);
      return;
    }
    if (a === 'lock') {
      AR.settings.lock = act.getAttribute('data-id');
      LS.set('bc.settings', AR.settings);
      render(false);
      return;
    }
    if (a === 'save-coord') {
      if (!AR.coord) return;
      var sc = Object.assign({}, AR.coord, { id: newId('cd'), savedAt: Date.now(), date: AR.coord.date || isoToday() });
      if (!LS.set('bc.coord.' + sc.id, sc)) return;
      loadBallet();
      render(false);
      toast('코디를 저장했어요');
      return;
    }
    if (a === 'load-coord') {
      var lc = AR.coords.filter(function (c) { return String(c.id) === String(act.getAttribute('data-id')); })[0];
      if (!lc) return;
      AR.coord = clone(lc);
      LS.set('bc.current', AR.coord);
      render(false);
      toast('저장한 코디를 불러왔어요');
      return;
    }
    if (a === 'del-coord') {
      var cid = act.getAttribute('data-id');
      if (!LS.set('bc.coord.' + cid, { id: cid, deleted: true })) return;
      loadBallet();
      render(false);
      toast('저장한 코디를 지웠어요');
      return;
    }
    if (a === 'manual-pick') {
      var cat = act.getAttribute('data-cat'), mid = act.getAttribute('data-id');
      if (!sheet.manualSel) sheet.manualSel = {};
      if (String(sheet.manualSel[cat]) === String(mid)) delete sheet.manualSel[cat];
      else sheet.manualSel[cat] = mid;
      render(false);
      return;
    }
    if (a === 'manual-save') {
      var ids = Object.keys(sheet.manualSel || {}).map(function (k) { return sheet.manualSel[k]; });
      var picked = ids.map(function (id) { return AR.items.filter(function (i) { return String(i.id) === String(id); })[0]; }).filter(Boolean);
      if (!picked.length) { toast('옷을 한 벌 이상 골라 주세요'); return; }
      var an = coordScore(picked);
      sheet.manualSel = null;
      /* replace manual view with list + coord tab */
      sheet.view = 'list'; sheet.param = null; sheet.hist = [{ view: 'list', param: null }];
      AR.tab = 'coord';
      commitCoord(picked, an, 'manual');
      toast('오늘의 코디를 정했어요');
      return;
    }
    if (a === 'analyze') { analyzeWishes(); return; }

    /* ── atelier ── */
    if (a === 'at-filter') { AT.filter = act.getAttribute('data-val'); render(false); return; }
    if (a === 'at-status') { AT.status = act.getAttribute('data-val'); render(false); return; }
    if (a === 'at-add') {
      var pc = (AT.filter !== '전체') ? AT.filter : undefined;
      goView('form', 'new', { cat: pc });
      return;
    }
    if (a === 'at-open') { goView('detail', act.getAttribute('data-id')); return; }
    if (a === 'at-gal') {
      var gid = act.getAttribute('data-id');
      var git = AT.items.filter(function (x) { return String(x.id) === String(gid); })[0];
      if (git && (git.photos || []).length) {
        var gurls = git.photos.map(function (ph) { return typeof ph === 'string' ? ph : ((ph && ph.src) || ''); });
        openPhotoLightbox(gurls, Number(act.getAttribute('data-idx')) || 0);
      }
      return;
    }
    if (a === 'at-edit') { goView('form', act.getAttribute('data-id'), {}); return; }
    if (a === 'at-del') {
      var aid = act.getAttribute('data-id');
      if (sheet.armed !== String(aid)) {
        sheet.armed = String(aid);
        if (sheet.view === 'form') { sheet.form.notice = '한 번 더 누르면 삭제돼요.'; formNotice(sheet.form.notice); }
        render(false);
        return;
      }
      if (deleteAtelier(aid)) {
        sheet.armed = null;
        replaceView('list', null);
        toast('작품 기록을 지웠어요');
      }
      return;
    }
    if (a === 'at-save') { saveAtForm(); return; }
    if (a === 'at-open-shelf') {
      closeSheet();
      if (window.__sol && window.__sol.goTo) window.__sol.goTo('bookcovers');
      return;
    }

    /* ── photo controls ── */
    if (a === 'pick-photo') {
      var fi = $('#solFile');
      if (fi) fi.click();
      return;
    }
    if (a === 'clear-photo') {
      if (!sheet.form) return;
      sheet.form.photo = ''; sheet.form.rawImage = null;
      if (sheet.form.studio) {
        var stc = sheet.form.studio;
        stc.version++; stc.work = null; stc.quad = null; stc.quadDirty = false; stc.meta = null; stc.error = ''; stc.busy = false;
      }
      refreshPhotoBox();
      return;
    }
    /* ── studio controls (v16) ── */
    if (a === 'studio-mode') {
      if (!sheet.form || !sheet.form.studio) return;
      var stm = sheet.form.studio;
      var mv = act.getAttribute('data-val');
      if (['flat', 'object', 'bottle'].indexOf(mv) < 0 || stm.mode === mv) return;
      stm.mode = mv; stm.modeAuto = false;
      refreshPhotoBox();
      if (sheet.form.rawImage) studioApply();
      return;
    }
    if (a === 'studio-bg') {
      if (!sheet.form || !sheet.form.studio) return;
      var stb = sheet.form.studio;
      var bv = act.getAttribute('data-val') === 'transparent' ? 'transparent' : '#FBF8F2';
      if (stb.bg === bv) return;
      stb.bg = bv;
      if (bv === 'transparent') stb.shadow = 'none';
      refreshPhotoBox();
      if (sheet.form.rawImage) studioApply();
      return;
    }
    if (a === 'studio-shadow' || a === 'studio-level' || a === 'studio-cutout' || a === 'studio-tol-auto') {
      if (!sheet.form || !sheet.form.studio) return;
      var stt2 = sheet.form.studio;
      if (a === 'studio-shadow') {
        stt2.shadow = stt2.shadow === 'soft' ? 'none' : 'soft';
        if (stt2.shadow === 'soft' && stt2.bg === 'transparent') stt2.bg = '#FBF8F2';
      } else if (a === 'studio-level') stt2.level = stt2.level === false;
      else if (a === 'studio-cutout') stt2.cutout = !stt2.cutout;
      else if (a === 'studio-tol-auto') stt2.autoTol = !stt2.autoTol;
      refreshPhotoBox();
      if (sheet.form.rawImage) studioApply();
      return;
    }
    if (a === 'studio-apply') {
      if (sheet.form && sheet.form.rawImage && sheet.form.studio) {
        sheet.form.studio.modeAuto = false;
        studioApply();
      }
      return;
    }
    if (a === 'studio-auto-quad') {
      if (!sheet.form || !sheet.form.rawImage || !sheet.form.studio) return;
      var stq = sheet.form.studio;
      if (!stq.work) stq.work = studioMakeWork(sheet.form.rawImage);
      if (!stq.work) return;
      if (stq.mode !== 'flat') { stq.mode = 'flat'; stq.modeAuto = false; }
      var sgq = null;
      try { sgq = SolStudio.suggestQuad(stq.work); } catch (e) { sgq = null; }
      stq.suggest = sgq ? { ok: !!sgq.ok, area: sgq.area, reason: sgq.reason } : null;
      if (sgq && sgq.ok && sgq.quad) stq.quad = SolStudio.orderQuad(sgq.quad);
      else {
        toast('자동으로 모서리를 찾지 못했어요 — 손잡이를 직접 맞춰 주세요');
        if (!stq.quad) stq.quad = studioDefaultQuad(stq.work);
      }
      refreshPhotoBox();
      studioApply();
      return;
    }
    if (a === 'studio-reset-quad') {
      if (!sheet.form || !sheet.form.rawImage || !sheet.form.studio) return;
      var str = sheet.form.studio;
      if (!str.work) str.work = studioMakeWork(sheet.form.rawImage);
      if (!str.work) return;
      str.quad = studioDefaultQuad(str.work);
      str.modeAuto = false;
      refreshPhotoBox();
      studioApply();
      return;
    }
  }

  /* ────────────────────────── SPOTLIGHT ZOOM (선반 위 그 물건 하나만) ──────────────────────────
     · 향수장·북커버 선반의 채워진 물건을 누르면, 시트가 덮기 전에 그 물건만 크게 솟아오른다.
     · 아래 캡션의 「상세 명세 보기」 또는 확대된 물건을 다시 탭하면 상세 시트로 이어진다.
     · 빈 칸은 기존대로 새 추가 폼이 열린다(handleHotspot). */
  var spotEl = null, zoomEl = null;
  var spotState = null, zoomState = null;
  var spotCloseTimer = 0, zoomCloseTimer = 0;

  /* 일러스트 SVG(발레복 등)는 viewBox 안에 여백이 커서 작게 보인다 —
     스포트라이트·줌에서만 실제 그림 영역(getBBox)에 맞게 viewBox를 조여 '아주 크게' 채운다. */
  function tightenArtSvg(root) {
    if (!root) return;
    $$('svg', root).forEach(function (svg) {
      try {
        var vb = svg.getAttribute('viewBox');
        if (!vb) return;
        var parts = vb.trim().split(/[\s,]+/).map(Number);
        if (parts.length !== 4 || !(parts[2] > 0) || !(parts[3] > 0)) return;
        var bb = svg.getBBox();
        if (!bb || !(bb.width > 0) || !(bb.height > 0)) return;
        var pad = Math.max(bb.width, bb.height) * 0.05;
        var x0 = Math.max(parts[0], bb.x - pad), y0 = Math.max(parts[1], bb.y - pad);
        var x1 = Math.min(parts[0] + parts[2], bb.x + bb.width + pad);
        var y1 = Math.min(parts[1] + parts[3], bb.y + bb.height + pad);
        if (!(x1 - x0 > 0) || !(y1 - y0 > 0)) return;
        var round = function (n) { return Math.round(n * 100) / 100; };
        svg.setAttribute('viewBox', round(x0) + ' ' + round(y0) + ' ' + round(x1 - x0) + ' ' + round(y1 - y0));
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      } catch (err) { /* measure not available — leave the SVG as is */ }
    });
  }

  function ensureSpotlight() {
    if (spotEl) return spotEl;
    var d = document.createElement('div');
    d.id = 'solSpotlight'; d.className = 'sol-spotlight';
    d.hidden = true; d.setAttribute('aria-hidden', 'true');
    d.tabIndex = -1;
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'solSpotTitle');
    d.innerHTML = '<div class="sol-spot-bg" data-spot="close"></div>' +
      '<button type="button" class="sol-spot-x" data-spot="close" aria-label="닫기">✕</button>' +
      '<div class="sol-spot-stage"><span class="sol-spot-glow" aria-hidden="true"></span>' +
      '<button type="button" class="sol-spot-art" data-spot="detail"></button></div>' +
      '<div class="sol-spot-cap">' +
      '<span class="sol-spot-roman" aria-hidden="true"></span>' +
      '<span class="sol-spot-kicker"></span>' +
      '<h3 class="sol-spot-name" id="solSpotTitle"></h3>' +
      '<p class="sol-spot-mood"></p>' +
      '<span class="sol-spot-badge" hidden></span>' +
      '<div class="sol-spot-meta"></div>' +
      '<div class="sol-spot-actions">' +
      '<button type="button" class="sol-btn brass" data-spot="detail">상세 명세 보기</button>' +
      '<button type="button" class="sol-btn ghost" data-spot="close">닫기</button>' +
      '</div></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-spot]') : null;
      if (!t) return;
      var act = t.getAttribute('data-spot');
      if (act === 'close') closeSpotlight();
      else if (act === 'detail') spotToDetail();
    });
    spotEl = d;
    return d;
  }

  function openSpotlight(opts) {
    opts = opts || {};
    var el = ensureSpotlight();
    clearTimeout(spotCloseTimer);
    if (spotState && spotState.anim) { try { spotState.anim.cancel(); } catch (err) {} }
    if (opts.guardClick) ghostGuardUntil = performance.now() + 700;
    var q = function (sel) { return el.querySelector(sel); };
    var art = q('.sol-spot-art');
    art.innerHTML = opts.artHTML || '';
    art.classList.toggle('is-photo', !!opts.photo);
    art.setAttribute('aria-label', (opts.name || '물건') + ' — 상세 명세 보기');
    q('.sol-spot-kicker').textContent = opts.kicker || '';
    q('.sol-spot-name').textContent = opts.name || '';
    var romanEl = q('.sol-spot-roman');
    romanEl.textContent = opts.roman || '';
    romanEl.hidden = !opts.roman;
    var moodEl = q('.sol-spot-mood');
    moodEl.textContent = opts.mood || '';
    moodEl.hidden = !opts.mood;
    var badge = q('.sol-spot-badge');
    if (opts.badge) {
      badge.hidden = false;
      badge.textContent = opts.badge;
      badge.className = 'sol-spot-badge' + (opts.badgeCls ? ' ' + opts.badgeCls : '');
    } else { badge.hidden = true; badge.textContent = ''; }
    var meta = (opts.meta || []).filter(Boolean);
    q('.sol-spot-meta').innerHTML = meta.map(function (m) { return '<span>' + esc(m) + '</span>'; }).join('');
    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');
    void el.offsetWidth;
    tightenArtSvg(art);
    el.classList.add('is-open');
    spotState = { kind: opts.kind, id: opts.id, sourceEl: opts.sourceEl || null, anim: null };
    /* 클릭한 물건의 화면 위치에서 중앙으로 솟아오르는 FLIP 줌 (--ease-expo) */
    if (!prefersReduce() && opts.sourceEl && opts.sourceEl.getBoundingClientRect) {
      var target = art.getBoundingClientRect();
      var src = opts.sourceEl.getBoundingClientRect();
      if (target.width > 4 && target.height > 4 && src.width > 0) {
        var dx = (src.left + src.width / 2) - (target.left + target.width / 2);
        var dy = (src.top + src.height / 2) - (target.top + target.height / 2);
        var sc = Math.max(0.1, Math.min(1, Math.max(src.width / target.width, src.height / target.height)));
        var anim = art.animate([
          { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')' },
          { transform: 'none' }
        ], { duration: 520, easing: EASE_EXPO_JS, fill: 'both' });
        spotState.anim = anim;
        anim.onfinish = function () { try { anim.cancel(); } catch (err) {} if (spotState && spotState.anim === anim) spotState.anim = null; };
      }
    }
    setTimeout(function () { try { el.focus({ preventScroll: true }); } catch (err) {} }, 40);
    layersChanged();
  }

  function closeSpotlight(instant) {
    if (!spotEl || spotEl.hidden) return;
    var el = spotEl;
    var st = spotState; spotState = null;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    if (st && st.anim) { try { st.anim.cancel(); } catch (err) {} }
    var art = el.querySelector('.sol-spot-art');
    if (art && !instant && !prefersReduce()) {
      var a = art.animate([
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scale(.94)' }
      ], { duration: 220, easing: EASE_OUT_JS, fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (err) {} };
    }
    clearTimeout(spotCloseTimer);
    spotCloseTimer = setTimeout(function () {
      if (spotEl && !spotEl.classList.contains('is-open')) {
        spotEl.hidden = true;
        var ar = spotEl.querySelector('.sol-spot-art');
        if (ar) ar.innerHTML = '';
      }
    }, instant ? 0 : 260);
    if (st && st.sourceEl && document.documentElement.contains(st.sourceEl)) {
      try { st.sourceEl.focus({ preventScroll: true }); } catch (err) {}
    }
    layersChanged();
  }

  function spotToDetail() {
    if (!spotState) return;
    var st = spotState;
    var kind = st.kind, id = st.id;
    closeSpotlight(true);
    if (kind === 'perfume') openSheet('perfume', { view: 'detail', param: String(id) });
    else openSheet('atelier', { view: 'detail', param: String(id) });
  }

  function openPerfumeSpotlight(p, el, guard) {
    var st = pfStatus(p);
    var zone = PF_ZONE[st];
    /* 스포트라이트에는 향수병 대신 블로그 글의 마지막 종합사진을 크게 띄운다.
       summary_image가 있으면 우선 사용하고, 없으면 블로그 갤러리(DATA.gallery)의 마지막 번호를 쓴다.
       블로그 갤러리가 없는 사용자 추가 향수만 기존 사진·누끼 병으로 폴백. */
    var gal = (DATA.gallery && p.post_id && DATA.gallery[p.post_id]) || null;
    var summarySrc = p.summary_image || '';
    if (!summarySrc && gal && gal.length) {
      summarySrc = 'assets/items/gallery/' + esc(p.post_id) + '/g' + pad2(gal[gal.length - 1]) + '.jpg';
    }
    var art, isPhoto = false;
    if (summarySrc) {
      isPhoto = true;
      art = '<img src="' + esc(summarySrc) + '" alt="' + esc((p.name || '향수') + ' 종합사진') + '" draggable="false">';
    } else if (p.photo) {
      isPhoto = true;
      art = '<img src="' + esc(p.photo) + '" alt="' + esc(p.name || '향수') + '" draggable="false">';
    } else if (p.image) {
      art = '<img src="' + esc(p.image) + '" alt="' + esc((p.name || '향수') + ' 향수병') + '" draggable="false">';
    } else {
      art = bottleSvg(p.color);
    }
    var meta = [];
    if (p.volume) meta.push(p.volume);
    if ((p.families || []).length) meta.push(p.families.slice(0, 3).join(' · '));
    openSpotlight({
      kind: 'perfume', id: p.id, artHTML: art, photo: isPhoto,
      kicker: p.brand || 'Maison',
      name: p.name || '향수',
      roman: solRomanIndex('perfume', p.id),
      mood: solMoodLine('perfume', p),
      badge: zone.label, badgeCls: zone.badge || '',
      meta: meta, sourceEl: el, guardClick: guard
    });
  }

  function openBookcoverSpotlight(a, el, guard) {
    var art = a.photo ? '<img src="' + esc(a.photo) + '" alt="' + esc(a.name || '북커버') + '" draggable="false">' : bcCoverSVG(a);
    var meta = [];
    if (a.fabric) meta.push(a.fabric);
    if (a.size) meta.push(a.size);
    var stTxt = a.status || '만들고싶은것';
    openSpotlight({
      kind: 'atelier', id: a.id, artHTML: art,
      kicker: 'La Bibliothèque · 북커버',
      name: a.name || '북커버',
      roman: solRomanIndex('atelier', a.id),
      mood: solMoodLine('atelier', a),
      badge: stTxt, badgeCls: atStatusClass(stTxt),
      meta: meta, sourceEl: el, guardClick: guard
    });
  }

  /* ── 상세 히어로 비트리느 확대(라이트박스 줌) — 향수·발레복·공방·북커버 공통 ── */
  function ensureZoom() {
    if (zoomEl) return zoomEl;
    var d = document.createElement('div');
    d.id = 'solZoom'; d.className = 'sol-spotlight sol-zoom';
    d.hidden = true; d.setAttribute('aria-hidden', 'true');
    d.tabIndex = -1;
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', '크게 보기');
    d.innerHTML = '<div class="sol-spot-bg" data-zoom="close"></div>' +
      '<button type="button" class="sol-spot-x" data-zoom="close" aria-label="닫기">✕</button>' +
      '<div class="sol-spot-stage"><span class="sol-spot-glow" aria-hidden="true"></span>' +
      '<button type="button" class="sol-spot-art" data-zoom="close" aria-label="닫기"></button></div>' +
      '<div class="sol-spot-cap">' +
      '<span class="sol-spot-kicker"></span>' +
      '<h3 class="sol-spot-name"></h3>' +
      '</div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-zoom]') : null;
      if (!t) return;
      closeZoom();
    });
    zoomEl = d;
    return d;
  }

  /* ────────────────────────── v24 · 360° TURNTABLE VIEWER ──────────────────────────
     상세 히어로 `.vt-spin` — spinFrames(또는 turntable) 프레임 배열을 좌우 드래그·터치 스와이프·
     양쪽 화살표 키로 한 장씩 넘기며 360° 회전. 8초에 한 바퀴 천천히 자동 회전(토글)하고,
     관성 플릭으로 살짝 미끄러지듯 멈춥니다. prefers-reduced-motion에서는 자동 회전을 끈 채로 시작합니다. */
  var spinView = null;
  var spinSuppressClickUntil = 0;
  function spinTeardown() {
    var v = spinView;
    spinView = null;
    if (!v) return;
    if (v.autoTimer) { clearInterval(v.autoTimer); v.autoTimer = null; }
    if (v.resumeTimer) { clearTimeout(v.resumeTimer); v.resumeTimer = null; }
    if (v.hintTimer) { clearTimeout(v.hintTimer); v.hintTimer = null; }
    if (v.raf) { cancelAnimationFrame(v.raf); v.raf = null; }
  }
  function paintSpinFrame(v) {
    var src = v.frames[v.idx];
    if (v.img.getAttribute('src') !== src) v.img.setAttribute('src', src);
    v.el.setAttribute('data-frame', String(v.idx));
  }
  function spinStep(v, dir) {
    if (!v || v.n < 2) return;
    v.idx = ((v.idx + dir) % v.n + v.n) % v.n;
    paintSpinFrame(v);
  }
  function paintSpinAuto(v, btn) {
    if (!btn) btn = v.el.querySelector('.spin-auto');
    if (!btn) return;
    btn.classList.toggle('is-on', !!v.auto);
    btn.setAttribute('aria-pressed', v.auto ? 'true' : 'false');
    btn.setAttribute('aria-label', v.auto ? '자동 회전 멈추기' : '자동 회전 시작');
    var ico = btn.querySelector('.spin-auto-ico');
    if (ico) ico.innerHTML = v.auto ? SPIN_PAUSE_SVG : SPIN_PLAY_SVG;
  }
  function stopSpinAuto(v) {
    if (v && v.autoTimer) { clearInterval(v.autoTimer); v.autoTimer = null; }
  }
  function startSpinAuto(v) {
    stopSpinAuto(v);
    if (!v || v.n < 2) return;
    var stepMs = Math.max(90, Math.min(520, 8000 / v.n));
    v.autoTimer = setInterval(function () {
      if (spinView !== v || v.drag || v.raf || document.hidden) return;
      spinStep(v, 1);
    }, stepMs);
  }
  function scheduleSpinResume(v, delay) {
    if (!v || !v.auto) return;
    if (v.resumeTimer) clearTimeout(v.resumeTimer);
    v.resumeTimer = setTimeout(function () {
      v.resumeTimer = null;
      if (spinView === v && v.auto && !v.drag && !v.raf) startSpinAuto(v);
    }, delay || 900);
  }
  function toggleSpinAuto(btn) {
    var v = spinView;
    if (!v) return;
    v.auto = !v.auto;
    paintSpinAuto(v, btn);
    if (v.auto) {
      if (v.drag || v.raf) return;
      if (v.resumeTimer) { clearTimeout(v.resumeTimer); v.resumeTimer = null; }
      startSpinAuto(v);
    } else {
      stopSpinAuto(v);
      if (v.resumeTimer) { clearTimeout(v.resumeTimer); v.resumeTimer = null; }
    }
  }
  function spinFling(v, framesPerMs) {
    if (prefersReduce() || !framesPerMs || Math.abs(framesPerMs) < 0.004) return;
    if (v.raf) { cancelAnimationFrame(v.raf); v.raf = null; }
    v.vel = clamp(framesPerMs, -0.18, 0.18);
    var last = performance.now();
    var acc = 0;
    function tick(now) {
      if (spinView !== v) { v.raf = null; return; }
      var dt = Math.min(34, Math.max(0, now - last));
      last = now;
      v.vel *= Math.pow(0.94, dt / 16);
      acc += v.vel * dt;
      if (Math.abs(acc) >= 1) {
        var whole = acc < 0 ? -Math.floor(-acc) : Math.floor(acc);
        spinStep(v, whole);
        acc -= whole;
      }
      if (Math.abs(v.vel) > 0.002) {
        v.raf = requestAnimationFrame(tick);
      } else {
        v.raf = null; v.vel = 0;
        if (v.auto && !v.drag) scheduleSpinResume(v, 700);
      }
    }
    v.raf = requestAnimationFrame(tick);
  }
  function bindSpinPointer(v) {
    var el = v.el;
    el.addEventListener('pointerdown', function (e) {
      if (spinView !== v) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (v.raf) { cancelAnimationFrame(v.raf); v.raf = null; }
      var rect = el.getBoundingClientRect();
      var w = rect.width || 300;
      v.pxPerFrame = Math.max(5, Math.min(18, w / (v.n * 1.35)));
      v.drag = {
        id: e.pointerId, x: e.clientX, y: e.clientY, startIdx: v.idx,
        axis: '', moved: false, lastX: e.clientX, lastT: performance.now(), vx: 0
      };
    });
    el.addEventListener('pointermove', function (e) {
      var d = v.drag;
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.axis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        d.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        if (d.axis !== 'x') { v.drag = null; return; }
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        d.moved = true;
        el.classList.add('is-dragging', 'is-hint-off');
        if (v.hintTimer) { clearTimeout(v.hintTimer); v.hintTimer = null; }
        if (v.resumeTimer) { clearTimeout(v.resumeTimer); v.resumeTimer = null; }
        stopSpinAuto(v);
        if (v.raf) { cancelAnimationFrame(v.raf); v.raf = null; }
      }
      if (d.axis !== 'x') return;
      var now = performance.now(), dt = now - d.lastT;
      if (dt > 0) {
        var inst = (e.clientX - d.lastX) / dt;
        d.vx = d.vx * 0.65 + inst * 0.35;
        d.lastX = e.clientX; d.lastT = now;
      }
      var delta = Math.round(-dx / v.pxPerFrame);
      var target = ((d.startIdx + delta) % v.n + v.n) % v.n;
      if (target !== v.idx) { v.idx = target; paintSpinFrame(v); }
      e.preventDefault();
    });
    function spinEnd(e) {
      var d = v.drag;
      if (!d || e.pointerId !== d.id) return;
      v.drag = null;
      try { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
      el.classList.remove('is-dragging');
      if (d.axis !== 'x') return;
      spinSuppressClickUntil = performance.now() + 420;
      spinFling(v, -d.vx / v.pxPerFrame);
      if (v.auto && !v.raf) scheduleSpinResume(v, 950);
    }
    el.addEventListener('pointerup', spinEnd);
    el.addEventListener('pointercancel', spinEnd);
    el.addEventListener('keydown', function (e) {
      if (spinView !== v || e.target !== el) return;
      if (e.key === 'ArrowLeft') { spinStep(v, -1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { spinStep(v, 1); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        if (performance.now() < spinSuppressClickUntil) { e.preventDefault(); return; }
        openHeroZoom(el); e.preventDefault();
      }
    });
  }
  function initSpinViewer() {
    var frames = pendingSpinFrames;
    pendingSpinFrames = null;
    if (!body) return;
    var el = body.querySelector('.vt-spin');
    if (!el || !frames || frames.length < 2) return;
    var img = el.querySelector('.spin-img');
    if (!img) return;
    var n = frames.length;
    var v = {
      el: el, img: img, frames: frames, n: n, idx: 0,
      auto: !prefersReduce(), autoTimer: null, resumeTimer: null, hintTimer: null,
      raf: null, drag: null, pxPerFrame: 10, vel: 0
    };
    spinView = v;
    for (var i = 1; i < n; i++) { var pre = new Image(); pre.decoding = 'async'; pre.src = frames[i]; }
    paintSpinFrame(v);
    paintSpinAuto(v);
    bindSpinPointer(v);
    if (el.getBoundingClientRect().width > 0) {
      v.hintTimer = setTimeout(function () {
        if (spinView === v) el.classList.add('is-hint-off');
      }, 6500);
    }
    if (v.auto) startSpinAuto(v);
  }

  /* ─────────── v35 · minimal 상세 뜨왈 히어로 사진 갤러리 ─────────── */
  function atHeroGalleryHTML(a, urls, labels) {
    var n = urls.length;
    var slides = urls.map(function (u, i) {
      var lab = labels[i] || ('사진 ' + (i + 1));
      var cls = i === 0 ? ' is-active' : (i === 1 ? ' is-next' : ' is-far');
      return '<span class="vt-gslide' + cls + '" data-idx="' + i + '">' +
        '<img src="' + esc(u) + '" alt="' + esc((a.name || '작품') + ' — ' + lab) + '" draggable="false" decoding="async"' + (i === 0 ? '' : ' loading="lazy"') + '></span>';
    }).join('');
    var dots = urls.map(function (_, i) { return '<i' + (i === 0 ? ' class="is-on"' : '') + '></i>'; }).join('');
    var firstLabel = labels[0] ? '<span class="vt-glbl">' + esc(labels[0]) + '</span>' : '';
    /* v47 · aria-label 닫는 따옴표·괄호가 esc() 안에 들어가 태그가 깨지던 것 수정(그래서 .vt-mat 이 속성으로 먹혀 뜨왈 배경이 안 보였음) */
    return '<div class="sol-detail-hero vitrine vt-at vt-gal" data-gal-id="' + esc(a.id) + '" data-idx="0" tabindex="0" role="group" aria-roledescription="사진 갤러리" aria-label="' + esc((a.name || '작품') + ' 제품 사진 ' + n + '장 — 좌우로 넘겨 보기') + '">' +
      '<span class="vt-mat" aria-hidden="true"></span>' +
      '<span class="vt-stage vt-gal-stage">' + slides + '</span>' +
      '<span class="shelf-line" aria-hidden="true"></span>' +
      pfOrnHTML() +
      '<button type="button" class="vt-gnav prev" data-act="at-hero-prev" aria-label="이전 사진"><span aria-hidden="true">\u2039</span></button>' +
      '<button type="button" class="vt-gnav next" data-act="at-hero-next" aria-label="다음 사진"><span aria-hidden="true">\u203A</span></button>' +
      '<span class="vt-gind" aria-hidden="true">' +
        '<span class="vt-gdots">' + dots + '</span>' +
        '<span class="vt-gcount" aria-live="polite">' + firstLabel + '<b>1</b> / ' + n + '</span>' +
      '</span>' +
      '<button type="button" class="spin-zoom vt-gzoom" data-act="at-gal" data-id="' + esc(a.id) + '" data-idx="0" aria-label="' + esc((a.name || '작품') + ' 사진 전체 화면으로 크게 보기">') +
        '<span class="spin-zoom-disc" aria-hidden="true">' + SPIN_ZOOM_SVG + '</span></button>' +
    '</div>';
  }
  var heroGal = null, heroGalSuppressClickUntil = 0;
  function heroGalleryPaint(v) {
    var n = v.urls.length;
    var idx = v.idx;
    v.slides.forEach(function (sl, i) {
      var cls = 'vt-gslide';
      if (i === idx) cls += ' is-active';
      else {
        var d = (i - idx + n) % n;
        if (d === 1) cls += ' is-next';
        else if (d === n - 1) cls += ' is-prev';
        else cls += ' is-far';
      }
      sl.className = cls;
    });
    v.dots.forEach(function (dt, i) { dt.classList.toggle('is-on', i === idx); });
    if (v.countEl) v.countEl.innerHTML = (v.labels[idx] ? '<span class="vt-glbl">' + esc(v.labels[idx]) + '</span>' : '') + '<b>' + (idx + 1) + '</b> / ' + n;
    if (v.zoomBtn) v.zoomBtn.setAttribute('data-idx', String(idx));
    v.el.setAttribute('data-idx', String(idx));
    v.el.setAttribute('aria-label', (v.name || '작품') + ' 제품 사진 ' + n + '장 중 ' + (idx + 1) + '번째' + (v.labels[idx] ? ' (' + v.labels[idx] + ')' : '') + ' — 좌우로 넘겨 보기');
  }
  function heroGalleryGo(v, dir) {
    if (!v || !v.urls || v.urls.length < 2) return;
    var n = v.urls.length;
    v.idx = (v.idx + dir + n) % n;
    heroGalleryPaint(v);
  }
  function bindHeroGallery(v) {
    var el = v.el;
    el.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (v.urls.length < 2) return;
      v.down = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), dx: 0, vx: 0, axis: '' };
    });
    el.addEventListener('pointermove', function (e) {
      var d = v.down; if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (!d.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        d.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        if (d.axis === 'x') {
          try { el.setPointerCapture(e.pointerId); } catch (err) {}
          el.classList.add('is-dragging');
          var cur0 = v.slides[v.idx];
          cur0.style.transition = 'none';
        }
      }
      if (d.axis !== 'x') return;
      var now = performance.now(), dt = now - d.lt;
      if (dt > 0) { d.vx = d.vx * 0.6 + ((e.clientX - d.lx) / dt) * 0.4; d.lx = e.clientX; d.lt = now; }
      d.dx = dx;
      var W = el.clientWidth || 320;
      var out = Math.max(-W * 0.42, Math.min(W * 0.42, dx));
      var cur = v.slides[v.idx];
      cur.style.transform = 'translateX(' + out.toFixed(1) + 'px)';
      cur.style.opacity = String(Math.max(0.15, 1 - Math.abs(out) / (W * 0.62)));
      e.preventDefault();
    });
    function galEnd(e) {
      var d = v.down; if (!d || e.pointerId !== d.id) return;
      v.down = null;
      try { if (el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId); } catch (err) {}
      el.classList.remove('is-dragging');
      var cur = v.slides[v.idx];
      cur.style.transition = ''; cur.style.opacity = ''; cur.style.transform = '';
      if (d.axis !== 'x') return;
      heroGalSuppressClickUntil = performance.now() + 380;
      var goNext = (d.dx < -44 || d.vx < -0.42);
      var goPrev = (d.dx > 44 || d.vx > 0.42);
      if (goNext || goPrev) heroGalleryGo(v, goNext ? 1 : -1);
    }
    el.addEventListener('pointerup', galEnd);
    el.addEventListener('pointercancel', galEnd);
    el.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (performance.now() < heroGalSuppressClickUntil) return;
      openPhotoLightbox(v.urls, v.idx);
    });
    el.addEventListener('keydown', function (e) {
      if (e.target !== el) return;
      if (e.key === 'ArrowLeft') { heroGalleryGo(v, -1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { heroGalleryGo(v, 1); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') { openPhotoLightbox(v.urls, v.idx); e.preventDefault(); }
    });
  }
  function initHeroGallery() {
    heroGal = null;
    heroGalSuppressClickUntil = 0;
    if (!body) return;
    var el = body.querySelector('.vt-gal');
    if (!el) return;
    var gid = el.getAttribute('data-gal-id');
    var a = AT.items.filter(function (x) { return String(x.id) === String(gid); })[0];
    if (!a) return;
    var phs = a.photos || [];
    var urls = phs.map(function (ph) { return typeof ph === 'string' ? ph : ((ph && ph.src) || ''); }).filter(Boolean);
    if (urls.length < 2) return;
    var labels = phs.map(function (ph) { return (ph && typeof ph === 'object' && ph.label) ? String(ph.label) : ''; });
    var v = { el: el, id: String(a.id), name: a.name || '작품', urls: urls, labels: labels, idx: 0, down: null,
      slides: Array.prototype.slice.call(el.querySelectorAll('.vt-gslide')),
      dots: Array.prototype.slice.call(el.querySelectorAll('.vt-gdots i')),
      countEl: el.querySelector('.vt-gcount'), zoomBtn: el.querySelector('.vt-gzoom') };
    heroGal = v;
    bindHeroGallery(v);
    heroGalleryPaint(v);
  }

  function openHeroZoom(heroBtn) {
    if (!heroBtn) return;
    var hero = (heroBtn.closest && heroBtn.closest('.sol-detail-hero')) || heroBtn;
    var stage = hero.querySelector('.vt-stage');
    if (!stage) return;
    var el = ensureZoom();
    clearTimeout(zoomCloseTimer);
    if (zoomState && zoomState.anim) { try { zoomState.anim.cancel(); } catch (e) {} }
    var art = el.querySelector('.sol-spot-art');
    art.innerHTML = stage.innerHTML;
    var tagEl = hero.querySelector('.tag');
    var brandEl = document.querySelector('#solBody .sol-brandline');
    var h1El = document.querySelector('#solBody .sol-h1');
    el.querySelector('.sol-spot-kicker').textContent = (tagEl ? tagEl.textContent : '') || (brandEl ? brandEl.textContent : '') || '';
    el.querySelector('.sol-spot-name').textContent = h1El ? h1El.textContent : '';
    el.hidden = false;
    el.setAttribute('aria-hidden', 'false');
    void el.offsetWidth;
    tightenArtSvg(art);
    el.classList.add('is-open');
    zoomState = { sourceEl: stage, anim: null };
    if (!prefersReduce()) {
      var target = art.getBoundingClientRect();
      var src = stage.getBoundingClientRect();
      if (target.width > 4 && target.height > 4 && src.width > 0) {
        var dx = (src.left + src.width / 2) - (target.left + target.width / 2);
        var dy = (src.top + src.height / 2) - (target.top + target.height / 2);
        var sc = Math.max(0.12, Math.min(1, Math.max(src.width / target.width, src.height / target.height)));
        var anim = art.animate([
          { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + sc.toFixed(3) + ')' },
          { transform: 'none' }
        ], { duration: 480, easing: EASE_EXPO_JS, fill: 'both' });
        zoomState.anim = anim;
        anim.onfinish = function () { try { anim.cancel(); } catch (e) {} if (zoomState && zoomState.anim === anim) zoomState.anim = null; };
      }
    }
    setTimeout(function () { try { el.focus({ preventScroll: true }); } catch (e) {} }, 40);
    layersChanged();
  }

  function closeZoom(instant) {
    if (!zoomEl || zoomEl.hidden) return;
    var el = zoomEl;
    var z = zoomState; zoomState = null;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    if (z && z.anim) { try { z.anim.cancel(); } catch (e) {} }
    var art = el.querySelector('.sol-spot-art');
    if (art && !instant && !prefersReduce()) {
      var a = art.animate([
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'scale(.94)' }
      ], { duration: 220, easing: EASE_OUT_JS, fill: 'both' });
      a.onfinish = function () { try { a.cancel(); } catch (e) {} };
    }
    clearTimeout(zoomCloseTimer);
    zoomCloseTimer = setTimeout(function () {
      if (zoomEl && !zoomEl.classList.contains('is-open')) {
        zoomEl.hidden = true;
        var ar = zoomEl.querySelector('.sol-spot-art');
        if (ar) ar.innerHTML = '';
      }
    }, instant ? 0 : 260);
    layersChanged();
  }

  /* ────────────────────────── LIGHTBOX ────────────────────────── */
  /* 라이트박스는 사진 주소 목록(lb.urls)을 넘기며 본다. 블로그 갤러리(post+n)도 같은 틀을 쓴다. */
  function openPhotoLightbox(urls, idx) {
    var list = (urls || []).filter(function (u) { return !!u; });
    if (!list.length) return;
    var i = Number(idx) || 0;
    if (i < 0 || i >= list.length) i = 0;
    lb = { urls: list, idx: i };
    if (!lbEl) return;
    lbDrag = null; lbBusy = false;
    lbEl.hidden = false;
    paintLightbox();
    layersChanged();
  }
  function openLightbox(post, n) {
    var list = (DATA.gallery && DATA.gallery[post]) || [];
    var idx = list.indexOf(Number(n));
    if (idx < 0) idx = 0;
    openPhotoLightbox(list.map(function (num) { return 'assets/items/gallery/' + post + '/g' + pad2(num) + '.jpg'; }), idx);
  }
  function paintLightbox() {
    if (!lbEl) return;
    var img = $('#solLbImg');
    if (img) { img.style.transform = ''; img.src = lb.urls[lb.idx]; }
    var cnt = $('#solLbCount');
    if (cnt) cnt.textContent = (lb.idx + 1) + ' / ' + lb.urls.length;
    var prev = $('[data-lb="prev"]', lbEl), next = $('[data-lb="next"]', lbEl);
    if (prev) prev.hidden = lb.idx <= 0;
    if (next) next.hidden = lb.idx >= lb.urls.length - 1;
  }
  function closeLightbox() {
    if (!lbEl) return;
    lbDrag = null; lbBusy = false;
    lbEl.hidden = true;
    var img = $('#solLbImg');
    if (img) { img.style.transform = ''; img.removeAttribute('src'); }
    layersChanged();
  }

  /* v20 · 라이트박스 좌우 스와이프 — 1:1 추적, 50px 또는 빠른 플릭으로 이전/다음,
     양 끝에서는 탄성 저항(러버밴딩). */
  var lbDrag = null, lbBusy = false, lbSuppressClickUntil = 0;
  function lbRubber(o, dim, c) {
    c = c == null ? 0.55 : c;
    return (o * dim * c) / (dim + c * Math.abs(o));
  }
  function initLightboxSwipe() {
    if (!lbEl) return;
    lbEl.addEventListener('pointerdown', function (e) {
      if (lbBusy) return;
      if (e.target && e.target.closest && e.target.closest('button')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (!lb || !lb.urls || lb.urls.length < 2) return;
      lbDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), dx: 0, vx: 0, axis: '' };
    });
    lbEl.addEventListener('pointermove', function (e) {
      if (!lbDrag || e.pointerId !== lbDrag.id) return;
      var dx = e.clientX - lbDrag.x, dy = e.clientY - lbDrag.y;
      if (!lbDrag.axis) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        lbDrag.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        /* 가로 드래그임이 확인된 뒤에만 포인터 캡처 — 단순 탭이 배경 클릭으로 오인돼 닫히지 않게 */
        if (lbDrag.axis === 'x') { try { lbEl.setPointerCapture(e.pointerId); } catch (err) {} }
      }
      if (lbDrag.axis !== 'x') return;
      var now = performance.now(), dt = now - lbDrag.lt;
      if (dt > 0) {
        lbDrag.vx = lbDrag.vx * 0.6 + ((e.clientX - lbDrag.lx) / dt) * 0.4;
        lbDrag.lx = e.clientX; lbDrag.lt = now;
      }
      lbDrag.dx = dx;
      var img = $('#solLbImg');
      if (!img) return;
      var W = lbEl.clientWidth || window.innerWidth;
      var atStart = lb.idx <= 0, atEnd = lb.idx >= lb.urls.length - 1;
      var out = dx;
      if ((atStart && dx > 0) || (atEnd && dx < 0)) out = lbRubber(dx, W, 0.55);
      img.style.transform = 'translateX(' + out.toFixed(1) + 'px)';
      e.preventDefault();
    });
    function end(e) {
      if (!lbDrag || e.pointerId !== lbDrag.id) return;
      var d = lbDrag; lbDrag = null;
      try { if (lbEl.hasPointerCapture && lbEl.hasPointerCapture(e.pointerId)) lbEl.releasePointerCapture(e.pointerId); } catch (err) {}
      var img = $('#solLbImg');
      if (!img) return;
      img.style.transform = '';
      if (d.axis !== 'x') return;
      lbSuppressClickUntil = performance.now() + 400;   /* 스와이프 뒤 따라오는 click이 배경 닫기로 처리되지 않게 */
      var W = lbEl.clientWidth || window.innerWidth;
      var atStart = lb.idx <= 0, atEnd = lb.idx >= lb.urls.length - 1;
      var goNext = (d.dx < -50 || d.vx < -0.45) && !atEnd;
      var goPrev = (d.dx > 50 || d.vx > 0.45) && !atStart;
      var dist = d.dx;
      if ((d.dx > 0 && atStart) || (d.dx < 0 && atEnd)) dist = lbRubber(d.dx, W, 0.55);
      if (prefersReduce()) {
        if (goNext) { lb.idx++; paintLightbox(); } else if (goPrev) { lb.idx--; paintLightbox(); }
        return;
      }
      if (goNext || goPrev) {
        lbBusy = true;
        var dir = goNext ? -1 : 1;
        var a = img.animate([
          { transform: 'translateX(' + dist.toFixed(1) + 'px)', opacity: 1 },
          { transform: 'translateX(' + (dir * W * 0.32) + 'px)', opacity: 0.25 }
        ], { duration: 150, easing: EASE_OUT_JS, fill: 'both' });
        var settle = function () {
          try { a.cancel(); } catch (err) {}
          if (goNext) lb.idx++; else lb.idx--;
          paintLightbox();
          var im2 = $('#solLbImg');
          if (im2) {
            var b = im2.animate([
              { transform: 'translateX(' + (-dir * W * 0.32) + 'px)', opacity: 0.25 },
              { transform: 'translateX(0)', opacity: 1 }
            ], { duration: 200, easing: EASE_OUT_JS, fill: 'both' });
            b.finished.catch(function () {}).then(function () { try { b.cancel(); } catch (err) {} lbBusy = false; });
          } else lbBusy = false;
          setTimeout(function () { lbBusy = false; }, 340);
        };
        a.finished.then(settle, settle);
        setTimeout(function () { lbBusy = false; }, 650);
      } else {
        var back = img.animate([
          { transform: 'translateX(' + dist.toFixed(1) + 'px)' },
          { transform: 'translateX(0)' }
        ], { duration: 340, easing: EASE_EXPO_JS, fill: 'both' });
        back.finished.catch(function () {}).then(function () { try { back.cancel(); } catch (err) {} });
      }
    }
    lbEl.addEventListener('pointerup', end);
    lbEl.addEventListener('pointercancel', end);
  }

  /* ────────────────────────── v20 · SHEET DRAG-DISMISS ──────────────────────────
     모바일 바텀시트 상단(손잡이·헤더)을 아래로 끌면 손가락에 1:1로 따라오고
     배경 .sol-veil 투명도도 드래그 비율만큼 옅어집니다. 110px 이상 또는
     빠른 아래 플릭(vy > 0.55px/ms)이면 닫히고, 그 미만이면 --ease-expo로 제자리 복귀.
     드래그 도중 다시 잡으면 지금의 translateY에서 시작합니다(인터럽션). */
  var SHEET_DRAG_CLOSE = 110;      // px
  var SHEET_DRAG_VEL = 0.55;       // px/ms
  var sheetDrag = null;
  function isBottomSheetMode() {
    try { return !window.matchMedia('(min-width: 900px)').matches; } catch (e) { return true; }
  }
  function curTranslateY(el) {
    var t = '';
    try { t = getComputedStyle(el).transform; } catch (e) {}
    if (!t || t === 'none') return 0;
    var m = t.match(/matrix\(([^)]+)\)/);
    if (m) { var p = m[1].split(','); return parseFloat(p[5]) || 0; }
    var m3 = t.match(/matrix3d\(([^)]+)\)/);
    if (m3) { var p3 = m3[1].split(','); return parseFloat(p3[13]) || 0; }
    return 0;
  }
  function initSheetDrag() {
    if (!sheetEl || !modal) return;
    var head = $('.sol-head', sheetEl);
    var veil = $('.sol-veil', modal);

    sheetEl.addEventListener('pointerdown', function (e) {
      if (sheetDrag) return;
      if (!sheet.kind || !modal.classList.contains('is-open')) return;
      if (!isBottomSheetMode()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var t = e.target;
      if (t && t.closest && t.closest('button, a, input, textarea, select')) return;
      var inHead = !!(t && t.closest && t.closest('.sol-head'));
      /* .sol-sheet::after 손잡이(의사요소)는 e.target이 .sol-sheet 자신 — 상단 28px 이내면 그립존으로 인정 */
      var onGrip = (t === sheetEl) && (e.clientY - sheetEl.getBoundingClientRect().top <= 28);
      if (!inHead && !onGrip) return;
      var baseY = Math.max(0, curTranslateY(sheetEl));
      var h = sheetEl.getBoundingClientRect().height || 1;
      sheetDrag = {
        id: e.pointerId, startY: e.clientY, baseY: baseY, y: baseY, h: h,
        vy: 0, lastY: e.clientY, lastT: performance.now(), moved: false, node: sheetEl
      };
      try { sheetEl.setPointerCapture(e.pointerId); } catch (err) {}
      modal.classList.add('is-dragging');
      sheetEl.classList.add('is-dragging');
      sheetEl.style.transition = 'none';
      if (veil) veil.style.transition = 'none';
      e.preventDefault();
    });

    function onMove(e) {
      if (!sheetDrag || e.pointerId !== sheetDrag.id) return;
      var dy = e.clientY - sheetDrag.startY;
      var now = performance.now(), dt = now - sheetDrag.lastT;
      if (dt > 0) {
        var inst = (e.clientY - sheetDrag.lastY) / dt;
        sheetDrag.vy = sheetDrag.vy * 0.65 + inst * 0.35;
        sheetDrag.lastY = e.clientY; sheetDrag.lastT = now;
      }
      var y = sheetDrag.baseY + dy;
      if (y < 0) y = y * 0.22;                       /* 위로는 살짝 탄성 저항 */
      sheetDrag.y = y;
      if (Math.abs(dy) > 3) sheetDrag.moved = true;
      sheetEl.style.transform = 'translateY(' + y.toFixed(1) + 'px)';
      if (veil) {
        var ratio = clamp(y / sheetDrag.h, 0, 1);
        veil.style.opacity = String(Math.max(0.04, 1 - ratio * 0.95));
      }
      e.preventDefault();
    }
    function onEnd(e) {
      if (!sheetDrag || e.pointerId !== sheetDrag.id) return;
      var d = sheetDrag; sheetDrag = null;
      try { if (sheetEl.hasPointerCapture && sheetEl.hasPointerCapture(e.pointerId)) sheetEl.releasePointerCapture(e.pointerId); } catch (err) {}
      modal.classList.remove('is-dragging');
      sheetEl.classList.remove('is-dragging');
      var vel = Math.max(0, d.vy);
      var cancel = e.type === 'pointercancel';
      var shouldClose = !cancel && (d.y >= SHEET_DRAG_CLOSE || vel > SHEET_DRAG_VEL);
      var snapBackMs = prefersReduce() ? 160 : 420;
      var snapEase = prefersReduce() ? 'ease' : 'var(--ease-expo)';
      if (shouldClose) {
        /* 지금 위치에서 그대로 관성대로 닫힘 — .sol-sheet 닫힘 곡선 300ms ease-out */
        sheetEl.style.transition = 'transform 300ms var(--ease-out)';
        sheetEl.style.transform = 'translateY(103%)';
        if (veil) { veil.style.transition = 'opacity 300ms var(--ease-out)'; veil.style.opacity = '0'; }
        closeSheet();
      } else {
        sheetEl.style.transition = 'transform ' + snapBackMs + 'ms ' + snapEase;
        sheetEl.style.transform = 'translateY(0px)';
        if (veil) { veil.style.transition = 'opacity ' + snapBackMs + 'ms ' + snapEase; veil.style.opacity = '1'; }
      }
      setTimeout(function () {
        if (sheetDrag) return;
        if (shouldClose) {
          if (!sheet.kind) resetSheetDragInline();
        } else if (sheet.kind) {
          sheetEl.style.transition = ''; sheetEl.style.transform = '';
          var v2 = veil;
          if (v2) { v2.style.transition = ''; v2.style.opacity = ''; }
        }
      }, snapBackMs + 40);
    }
    sheetEl.addEventListener('pointermove', onMove);
    sheetEl.addEventListener('pointerup', onEnd);
    sheetEl.addEventListener('pointercancel', onEnd);
  }

  /* ────────────────────────── EVENTS ────────────────────────── */
  function bindEvents() {
    modal = $('#solModal');
    body = $('#solBody');
    sheetEl = $('.sol-sheet', modal);
    lbEl = $('#solLightbox');
    initToastSwipe();
    initSheetDrag();
    initLightboxSwipe();

    var role = $('#roomAction');
    if (role) role.addEventListener('click', function () {
      var kind = ROOM_KIND[currentRoom()];
      if (!kind) return;
      if (kind === 'bookcovers') openSheet('atelier', { view: 'list', filter: '북커버' });
      else openSheet(kind, { view: 'list' });
    });
    var sub = $('#subAction');
    if (sub) sub.addEventListener('click', function () {
      var mode = sub.dataset.mode;
      if (mode === 'shelf') { if (window.__sol && window.__sol.goTo) window.__sol.goTo('bookcovers'); }
      else if (mode === 'add-bc') openSheet('atelier', { view: 'form', param: 'new', cat: '북커버' });
    });

    var closeBtn = $('#solClose');
    if (closeBtn) closeBtn.addEventListener('click', closeSheet);
    var backBtn = $('#solBack');
    if (backBtn) backBtn.addEventListener('click', backView);
    var veil = $('.sol-veil', modal);
    if (veil) veil.addEventListener('click', closeSheet);

    document.addEventListener('click', function (e) {
      if (e.detail === 0) return; // keyboard / assistive activation
      if (ghostGuardUntil && performance.now() < ghostGuardUntil) {
        ghostGuardUntil = 0;
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);

    body.addEventListener('click', function (e) {
      var act = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!act) return;
      handleAction(act, e);
    });

    body.addEventListener('input', function (e) {
      var t = e.target;
      if (!t) return;
      if (t.id === 'solSearch') {
        var q = t.value || '';
        if (sheet.kind === 'perfume') PF.query = q;
        else if (sheet.kind === 'armoire') AR.query = q;
        else if (sheet.kind === 'atelier') AT.query = q;
        updateListBox();
      } else if (t.id === 'solStudioTol') {
        var tv = $('#solStudioTolVal');
        if (tv) tv.textContent = String(Number(t.value) || 22);
        if (sheet.form && sheet.form.studio) {
          sheet.form.studio.tol = Number(t.value) || 22;
          sheet.form.studio.autoTol = false;
        }
      }
    });

    body.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.id === 'solFile') onFileChosen(t);
      if (t && t.id === 'solStudioTol' && sheet.form && sheet.form.studio && sheet.form.rawImage) {
        var stTol = sheet.form.studio;
        stTol.tol = Number(t.value) || 22;
        stTol.autoTol = false;
        studioApply();
      }
      if (t && t.id === 'f-cat' && sheet.kind === 'atelier' && sheet.view === 'form' && sheet.form && sheet.form.studio) {
        var stcat = sheet.form.studio;
        if (stcat.modeAuto) {
          var nextMode = studioDefaultMode('atelier', t.value);
          if (nextMode !== stcat.mode) {
            stcat.mode = nextMode;
            refreshPhotoBox();
            if (sheet.form.rawImage) studioApply();
          }
        }
      }
      if (t && t.id === 'f-status' && sheet.kind === 'perfume' && sheet.view === 'form') {
        var sel = $('#f-slot');
        if (sel) {
          var f = sheet.form || {};
          var pre = (f.presetStatus && t.value === f.presetStatus) ? f.presetSlot : null;
          sel.innerHTML = pfSlotOptionsHTML(t.value, null, pre, f.editing ? f.editing.id : null);
        }
      }
    });

    if (lbEl) {
      lbEl.addEventListener('click', function (e) {
        if (performance.now() < lbSuppressClickUntil) return;
        var btn = e.target.closest ? e.target.closest('[data-lb]') : null;
        if (btn) {
          var k = btn.getAttribute('data-lb');
          if (k === 'close') { closeLightbox(); return; }
          if (k === 'prev' && lb.idx > 0) { lb.idx--; paintLightbox(); return; }
          if (k === 'next' && lb.idx < lb.urls.length - 1) { lb.idx++; paintLightbox(); return; }
          return;
        }
        if (e.target === lbEl) closeLightbox();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (zoomEl && !zoomEl.hidden) { closeZoom(); return; }
        if (spotEl && !spotEl.hidden) { closeSpotlight(); return; }
        if (lbEl && !lbEl.hidden) { closeLightbox(); return; }
        if (sheet.kind) closeSheet();
      }
    });
  }

  /* ────────────────────────── INIT ────────────────────────── */
  function init() {
    loadPerfumes();
    loadBallet();
    loadAtelier();
    buildHotspots();
    bindEvents();
    bindBookcoverShelfGestures();
    refreshPerfumeMarks();
    onRoomChange(currentRoom());
    window.__solCabinet = {
      handleHotspot: handleHotspot,
      onRoomChange: onRoomChange,
      applyLayout: function () { buildHotspots(true); refreshPerfumeMarks(); refreshBookcoverMarks(); },
      open: function (kind) { openSheet(kind || 'perfume', { view: 'list' }); },
      bcAssign: bcAssign,
      bcSwapSlots: bcSwapSlots,
      openLightbox: openLightbox,
      openCount: openLayerCount,
      closeTop: closeTopLayer,
    };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
