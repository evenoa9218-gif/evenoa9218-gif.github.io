/* ──────────────────────────────────────────────────────────────────────────
   SolStudio — 인앱 <canvas> 제품컷 보정 모듈 v1.0.0
   사진을 새로 넣을 때만 쓰므로 cabinet.js 에서 떼어, 추가·수정 화면을 열 때 받습니다(v50, cabinet.js loadStudio).
   전역 window.SolStudio 로 노출합니다.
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
