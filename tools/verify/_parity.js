// 임시: main 과 작업 가지의 화면 글이 같은지 견준다
const fs=require('fs'),path=require('path'),http=require('http');const {chromium}=require('playwright');
const T={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css','.json':'application/json'};
const serve=root=>new Promise(res=>{const s=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));try{if(fs.statSync(f).isDirectory())f=path.join(f,'index.html');const b=fs.readFileSync(f);r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream'});r.end(b)}catch(e){r.writeHead(404);r.end()}});s.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+s.address().port))});
const FLOWS=[
 ['/MCQ/criminal.html',['형법총론','시작']],['/MCQ/criminal.html',['형사소송법','시작']],['/MCQ/public-law.html',['css:.module-name','시작']],
 ['/MCQ/',['css:.module-name','시작']],
 ['/Core_Notes/',[]],['/Core_Notes/#/민법/소멸시효',['O·X']],['/Core_Notes/',['css:.q-home-bname']],
];
(async()=>{const b=await chromium.launch();const S={main:await serve('../base'),site:await serve('../site')};let bad=0;fs.mkdirSync('shots',{recursive:true});
for(const [url,cl] of FLOWS){const got={};for(const n of ['main','site']){const c=await b.newContext({viewport:{width:390,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
await c.addInitScript(()=>{localStorage.setItem('law_auth',JSON.stringify({uid:'verify',name:'점검',token:'a'.repeat(64)}));localStorage.setItem('lawhub_uid','verify');localStorage.setItem('hub_last_uid','verify');localStorage.setItem('lawhub_install_guide_v1','seen');let s=7;Math.random=()=>{s=(s*16807)%2147483647;return s/2147483647}});
await c.route(u=>/workers\.dev|firebasedatabase|law\.go\.kr/.test(u.hostname),r=>r.fulfill({status:503,body:''}));
const p=await c.newPage(),err=[];p.on('pageerror',e=>err.push(String(e).slice(0,150)));const tx=[];
await p.goto(S[n]+encodeURI(url),{waitUntil:'load'});await p.waitForTimeout(4000);tx.push(await p.evaluate(()=>document.body.innerText));
for(const t of cl){try{await (t.startsWith('css:')?p.locator(t.slice(4)):p.getByText(t)).filter({visible:true}).first().click({timeout:4000})}catch(e){tx.push('못 누름 '+t)}await p.waitForTimeout(1500);tx.push(await p.evaluate(()=>document.body.innerText));}
await p.screenshot({path:`shots/${n}-${FLOWS.findIndex(f=>f[0]===url&&f[1]===cl)}.png`});
got[n]={tx,err};await c.close();}
const same=JSON.stringify(got.main.tx)===JSON.stringify(got.site.tx);if(!same||got.site.err.length)bad=1;
console.log(`PARITY ${same?'같음':'다름'} ${url} [${cl}] 글자 ${got.site.tx.map(x=>x.length)} / main ${got.main.tx.map(x=>x.length)} 오류 main ${got.main.err} site ${got.site.err} ${got.site.tx.filter(x=>x.startsWith('못 누름'))}`);
if(!same)got.site.tx.forEach((x,i)=>{const a=(got.main.tx[i]||'').split('\n'),d=x.split('\n');d.forEach((l,j)=>{if(l!==a[j]&&j<400&&i<3)console.log('   DIFF',i,j,JSON.stringify(a[j]||'').slice(0,80),'→',JSON.stringify(l).slice(0,80))})});
}await b.close();process.exit(bad)})();
