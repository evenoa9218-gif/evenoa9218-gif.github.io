/* 솔의 방 점검 도구가 같이 쓰는 로컬 서버. 저장소 뿌리를 GitHub Pages 처럼 보여 준다(글 파일만 gzip). */
const fs = require('fs'), path = require('path'), http = require('http'), zlib = require('zlib');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
const TEXT = /\.(html|js|css|json|webmanifest|svg)$/;
module.exports = function serve(root) {
  root = path.resolve(root);
  const cache = new Map();                                 // 압축은 한 번만 — 재는 시간에 섞이지 않게
  return new Promise(res => {
    const srv = http.createServer((q, r) => {
      let f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
      if (f !== root && !f.startsWith(root + path.sep)) { r.writeHead(403); return r.end(); }
      try {
        if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
        if (!cache.has(f)) { const b = fs.readFileSync(f); cache.set(f, TEXT.test(f) ? zlib.gzipSync(b, { level: 6 }) : b); }
      } catch (e) { r.writeHead(404); return r.end(); }
      const h = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=600' };
      if (TEXT.test(f)) h['content-encoding'] = 'gzip';
      r.writeHead(200, h); r.end(cache.get(f));
    });
    srv.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() }));
  });
};
