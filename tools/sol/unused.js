#!/usr/bin/env node
/* 솔의 방에서 안 쓰는 것 「후보」를 찾는다. 지우지 않는다. 지워도 되는지는 tools/sol/CLEANUP.md 의 증명을 거친다.
 *   node tools/sol/unused.js [--site 저장소 폴더] */
const fs = require('fs'), path = require('path'), vm = require('vm');
const i = process.argv.indexOf('--site'), D = path.join(i > 0 ? process.argv[i + 1] : path.resolve(__dirname, '..', '..'), 'la-chambre-de-sol');
const rd = f => fs.readFileSync(path.join(D, f), 'utf8'), walk = d => fs.readdirSync(path.join(D, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);
const html = rd('index.html'), js = ['cabinet.js', 'sol-studio.js'].map(rd).join('\n') + html, css = rd('cabinet.css'), all = [js, css, rd('room-data.js'), rd('sw.js').replace(/\/\*[\s\S]*?\*\//g, ''), rd('manifest.webmanifest')].join('\n');
const w = {}; vm.runInNewContext(rd('room-data.js'), { window: w });
const built = new Set(Object.entries(w.SOL_ROOM_DATA.gallery || {}).flatMap(([p, l]) => l.map(n => `assets/items/gallery/${p}/g${String(n).padStart(2, '0')}.jpg`)));
const kb = f => Math.round(fs.statSync(path.join(D, f)).size / 1024), n = (s, x) => s.split(new RegExp('(?<![\\w$-])' + x.replace(/\$/g, '\\$') + '(?![\\w$-])')).length - 1;
console.log('사진·소리 (코드·자료에 이름이 없음)'); for (const f of walk('assets')) if (!built.has(f) && !all.includes(f)) console.log(`  ${f} ${kb(f)}KB`);
const names = new Set([...js.matchAll(/function ([A-Za-z_$][\w$]*)\(|(?:const|let|var) ([A-Za-z_$][\w$]*) =/g)].map(m => m[1] || m[2]));
console.log('함수·변수 (이름이 한 번만 나옴)'); for (const x of names) if (n(js, x) === 1) console.log('  ' + x);
const cls = new Set([...(css + html.split('<style>')[1].split('</style>')[0]).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}').matchAll(/\.([a-zA-Z][\w-]+)/g)].map(m => m[1]));
const body = js.replace(/<style>[\s\S]*?<\/style>/, '');
console.log('CSS 이름 (코드에 그대로는 없음 — vt-ar 처럼 이어 붙여 만드는 이름은 쓰는 것이다)'); for (const c of cls) if (!body.includes(c)) console.log('  .' + c);
