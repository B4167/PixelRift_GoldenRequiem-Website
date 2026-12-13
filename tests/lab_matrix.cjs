const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const p=await browser.newPage({viewport:{width:1366,height:768}});
 p.setDefaultTimeout(7000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const click=s=>p.locator(s).first().click();
 const url=pathToFileURL(process.argv[2]||'index.local.html');
 url.hash='jojo-lab';
 await p.goto(url.href);
 await p.click('[data-lang=ru]');await p.click('#gateContinue');
await click('#bootStart');
 await p.waitForSelector('#labSetup');
 const ids=await p.evaluate(()=>[...PILLARS_PREVIEW]);
 const results=[];
 for(let n=0;n<4;n++){
  const [width,height]=[[1024,768],[1366,768],[1920,1080],[2560,1440]][n];
  await p.setViewportSize({width,height});
  await p.selectOption('#labArena',['ruins','mansion','cairo','morioh'][n]);
  await p.waitForFunction(expected=>speed===expected,n+1);
  for(const id of ids){
   await p.selectOption('[data-lab-side=a]',id);
   for(const type of ['hit','skill','ult']){
    await click('[data-media=lab-reset]');
    await click('[data-media^="lab-move:"][data-media$=":'+type+'"]');
    await p.waitForFunction(()=>B.manual&&!RiftMedia.queueRunning);
    const ok=await p.evaluate(()=>B.journal.length>0&&B.b[0].hp<B.b[0].max&&innerWidth>=document.documentElement.scrollWidth-1);
    results.push({id,type,speed:n+1,width,ok});
   }
  }
  await click('[data-media=demo-speed]');
 }
 const clean=await p.evaluate(()=>!localStorage.getItem(KEY));
 const failed=results.filter(x=>!x.ok);
 console.log({tested:results.length,failed,errors,clean});
 if(failed.length||errors.length||!clean)process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
