const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out='tests/artifacts/'+(process.argv[3]||'alpha-check');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const p=await browser.newPage({viewport:{width:1600,height:1000}});
 p.setDefaultTimeout(7500);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 const sleep=ms=>p.waitForTimeout(ms);
 const click=s=>p.locator(s).first().click();
 const shot=async n=>{await sleep(330);await p.screenshot({path:out+'/'+n+'.png'})};
 const act=k=>click('[data-action="'+k+'"]');
 const cue=k=>click('[data-media="'+k+'"]');
 await p.context().setOffline(true);
 await p.goto(pathToFileURL(process.argv[2]||'index.local.html').href);
 await p.click('[data-lang=ru]');await p.click('#gateContinue');

 await p.waitForSelector('#bootStart:enabled');await shot('menu');
 assert.equal(await p.textContent('.alpha-label'),'Alpha 0.2');
 await click('#bootStart');await act('starter:josuke');
 assert.deepEqual(await p.evaluate(()=>WORLDS.map(w=>w.name)),['JoJo','Naruto','Dragon Ball']);
 const results=await p.evaluate(()=>{
   const ids=Journey.chapters.flatMap(c=>c[3]);
   const map=ids.length===11&&new Set(ids).size===11&&JOJO_STAGES.every((s,i)=>ids.includes(s.id)&&s.reward===Math.min(i+1,5)&&s.chance===(i?35:45)&&s.enemies.every(activeFighter));
   const legacy=initial('jotaro');legacy.opened=2;legacy.claims.world1=true;legacy.money=731;
   for(const id of ['joseph','kars']){legacy.units.push(mk(id));legacy.dex[id]=[0]}
   const compat=JSON.stringify(parseSave(JSON.stringify(legacy)))===JSON.stringify(legacy);
   let check=true;
   for(const [hp,expected] of [[6,true],[7,false]]){
     const a=combat(mk('okuyasu'),'ally'),k=combat(mk('kira'),'enemy');
     B={a:[a],b:[k],round:1};a.atk=9;k.shield=4;k.hp=hp;
     hit(a,k);check&&=k.rewindUsed===expected&&!!a.bomb===expected&&k.hp>0;
   }
   B=null;const before=JSON.stringify(S);
   start();clearTimeout(timer);B.round=151;auto=true;run={kind:'challenge',n:10};tick();
   const draw=!B&&!auto&&!run&&!next&&last.includes('Ничья')&&JSON.stringify(S)===before;
   return {map,compat,check,draw,embedded:RiftAssets.embedded,errors:RiftMedia.failed};
 });
 console.log(results);assert.equal(results.errors.length,0);
 for(const key of ['map','compat','check','draw'])assert.ok(results[key],key);
 assert.ok(await p.locator('.atlas-banner').evaluate(e=>getComputedStyle(e).backgroundImage.startsWith('url(')));
 await p.locator('.journey').screenshot({path:out+'/map.png'});
 await act('page:studio');await p.waitForSelector('#labSetup');
 const before=await p.evaluate(()=>[JSON.stringify(S),localStorage.getItem(KEY)]);
 await cue('lab-preset:six');await p.waitForFunction(()=>B.a.length===6&&B.b.length===6);
 await p.selectOption('#labArena','cairo');
 for(const [width,height] of [[1024,768],[1366,768],[1920,1080],[2560,1440]]){
   await p.setViewportSize({width,height});await sleep(200);
   const fit=await p.evaluate(()=>{
    const r=document.querySelector('.arena').getBoundingClientRect();
    const actors=[...document.querySelectorAll('.fighter')].map(e=>e.getBoundingClientRect());
    return {n:actors.length,overflow:document.documentElement.scrollWidth-innerWidth,clipped:actors.filter(a=>a.y<r.y-1||a.bottom>r.bottom+1||a.left<r.left-1||a.right>r.right+1).length};
   });console.log(width,fit);
   await p.locator('.arena').screenshot({path:out+'/six-'+width+'.png'});
   assert.equal(fit.n,12);assert.ok(fit.overflow<2&&fit.clipped===0);
 }
 await p.setViewportSize({width:1600,height:1000});
 await cue('lab-step');await p.waitForFunction(()=>B.orderPos===1&&!RiftMedia.queueRunning);
 await cue('lab-preset:team');
 await p.locator('#labTargets summary').click();await p.selectOption('[data-target-team=b]',{index:2});
 await click('[data-media^="lab-move:"][data-media$=":hit"]');
 await p.waitForFunction(()=>B.manual&&!RiftMedia.queueRunning);
 assert.ok(await p.evaluate(()=>B.b[1].hp<B.b[1].max));
 await cue('lab-auto');await sleep(650);await cue('lab-stop');await sleep(400);
 await p.evaluate(()=>scrollTo(0,0));await shot('lab');
 assert.deepEqual(await p.evaluate(()=>[JSON.stringify(S),localStorage.getItem(KEY)]),before);
 await cue('lab-exit');await p.waitForSelector('.journey');
 await act('page:codex');await cue('lab:dio');await p.waitForSelector('#labSetup');
 await click('#frontReturn');await p.waitForSelector('.record-grid');
 assert.deepEqual(errors,[]);console.log('offline, compatibility, lab and draw OK');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
