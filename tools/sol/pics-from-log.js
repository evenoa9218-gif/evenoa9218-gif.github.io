#!/usr/bin/env node
/* 「솔의 방 점검」 로그에서 모음 그림을 꺼낸다:  gh api repos/…/actions/jobs/번호/logs | node tools/sol/pics-from-log.js 폴더 */
const fs = require('fs'), path = require('path'), out = process.argv[2] || 'pics', got = {};
fs.mkdirSync(out, { recursive: true });
for (const l of fs.readFileSync(0, 'utf8').split('\n')) { const m = l.match(/@@(\S+\.jpg) ([A-Za-z0-9+/=]+)\s*$/); if (m) (got[m[1]] = got[m[1]] || []).push(m[2]); }
for (const [n, v] of Object.entries(got)) { fs.writeFileSync(path.join(out, path.basename(n)), Buffer.from(v.join(''), 'base64')); console.log(path.join(out, path.basename(n))); }
