const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const out='tests/artifacts/'+(process.argv[2]||'perf');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const p=await browser.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(7000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const sleep=ms=>p.waitForTimeout(ms);
 const click=s=>p.locator(s).first().click();
 const act=k=>click('[data-action="'+k+'"]');
 await p.goto(pathToFileURL(process.argv[3]||'index.local.html').href);
 await p.click('[data-lang=ru]');await p.click('#gateContinue');

 await click('#bootStart');await act('starter:josuke');
 const session=await p.context().newCDPSession(p);
 await session.send('Performance.enable');
 async function stats(){
  await session.send('HeapProfiler.collectGarbage');
  const metrics=(await session.send('Performance.getMetrics')).metrics;
  const {nodes,jsEventListeners}=await session.send('Memory.getDOMCounters');
  return {nodes,jsEventListeners,heapMiB:+(metrics.find(x=>x.name==='JSHeapUsedSize').value/1048576).toFixed(2),...await p.evaluate(()=>({wins:S.wins,losses:S.loss,voices:RiftMedia.activeVoices,vfx:RiftMedia.activeEffects}))};
 }
 await p.evaluate(()=>{for(const id of ['dio','jotaro','kakyoin'])S.team.push(add(id,7).uid);speed=4;render()});
 await sleep(600);
 const count=Number(process.env.RIFT_ROUNDS||32);
 const before=await stats();
 await p.evaluate(()=>{window.framesMs=[];let last=performance.now();requestAnimationFrame(function f(t){framesMs.push(t-last);last=t;requestAnimationFrame(f)})});
 await act('auto');
 await p.waitForFunction(()=>S.wins>=6||S.loss>0,null,{timeout:60000});
 const middle=await stats();
 await p.waitForFunction(n=>S.wins>=n||S.loss>0,count,{timeout:count*6500});
 if(await p.evaluate(()=>auto))await act('stop');
 await p.waitForFunction(()=>!B&&!auto&&!next);
 const rate=await p.evaluate(()=>({fps:+(framesMs.length*1000/framesMs.reduce((a,b)=>a+b,0)).toFixed(1),p95:Math.round(framesMs.sort((a,b)=>a-b)[Math.floor(framesMs.length*.95)]),...RiftMedia.stats}));
 await session.send('Page.setWebLifecycleState',{state:'frozen'});
 await sleep(600);await session.send('Page.setWebLifecycleState',{state:'active'});
 await sleep(2300);
 const end=await stats();
 const result={before,middle,end,rate,errors};
 fs.writeFileSync(out+'/performance.json',JSON.stringify(result,null,2));
 console.log(result);
 if(end.wins<count||end.vfx||errors.length)process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
