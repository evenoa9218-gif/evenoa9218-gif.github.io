const {chromium}=require('playwright');const fs=require('fs');(async()=>{const b=await chromium.launch();fs.mkdirSync('shots/f',{recursive:true});
const c=await b.newContext({viewport:{width:1280,height:720}});const p=await c.newPage();p.on('pageerror',e=>console.log('EXERR',e));await p.goto('file://'+process.cwd()+'/_ex.html');await p.waitForTimeout(1500);
await p.evaluate(()=>{document.documentElement.dataset.theme='light';document.body.classList.add('video')});await p.evaluate(()=>document.fonts.ready);
for(let i=0;i<24*15;i++){await p.evaluate(t=>renderAt(t),i/15);await p.screenshot({path:`shots/f/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:90});}
for(const [w,th] of [[1100,'light'],[390,'light'],[390,'dark']]){const c2=await b.newContext({viewport:{width:w,height:800}});const q=await c2.newPage();await q.goto('file://'+process.cwd()+'/_ex.html');await q.waitForTimeout(1200);await q.evaluate(t=>{document.documentElement.dataset.theme=t;renderAt(12.4)},th);await q.waitForTimeout(500);await q.screenshot({path:`shots/page-${w}-${th}.png`,fullPage:true});console.log('EXW',w,await q.evaluate(()=>document.documentElement.scrollWidth));}
await b.close()})();
