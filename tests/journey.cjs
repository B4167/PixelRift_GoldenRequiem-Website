const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const out='tests/artifacts/'+(process.argv[2]||'route');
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
 const shot=async n=>{await sleep(330);await p.screenshot({path:out+'/'+n+'.png'})};
 const act=async k=>{
   if(k.startsWith('group:')){
    const tab=await p.evaluate(i=>Journey.chapters.findIndex(c=>c[3].includes(JOJO_STAGES[i].id)),+k.slice(6));
    await p.locator('.chapter').nth(tab).click();
   }
   await click('[data-action="'+k+'"]');
 };
 await p.goto(pathToFileURL(process.argv[3]||'index.local.html').href);
 await p.click('[data-lang=ru]');await p.click('#gateContinue');

 await click('#bootStart');await act('starter:josuke');
 await shot('start');
 await p.locator('.journey').scrollIntoViewIfNeeded();
 await sleep(300);await p.locator('.journey').locator('..').screenshot({path:out+'/journey.png'});
 for(const [i,key] of [[9,'cairo'],[6,'ruins'],[5,'mansion'],[0,'morioh']]){
  await act('group:'+i);
  await p.evaluate(()=>scrollTo(0,0));
  await p.waitForSelector('[data-scene="'+key+'"]');
  await shot(key);
 }
 await act('page:settings');await p.selectOption('#airMotion','off');
 await act('page:battle');await act('group:9');
 if(await p.locator('[data-air]').count())throw Error('air');
 await act('group:0');
 for(let i=0;i<3;i++)await act('speed');
 await act('start');await p.waitForFunction(()=>!B,null,{timeout:16000});
 console.log('first',await p.evaluate(()=>[S.wins,S.loss,S.units.length]));
 await p.evaluate(()=>{S.pity.josuke=12;save()});
 await act('start');await p.waitForFunction(()=>!B,null,{timeout:16000});
 await act('page:inventory');
 await click('[data-action^="team:"]:not([disabled])');
 await act('page:dex');await shot('dex');
 await act('page:battle');
 const before=await p.evaluate(()=>[S.wins,S.team.length,S.units.length,S.settings.air]);
 await p.reload();await click('#bootStart');await p.waitForSelector('.arena');
 const after=await p.evaluate(()=>[S.wins,S.team.length,S.units.length,S.settings.air]);
 if(JSON.stringify(before)!==JSON.stringify(after))throw Error('reload');
 const overflow=[];
 for(const [width,height] of [[1024,768],[1366,768],[1920,1080],[2560,1440]]){
   await p.setViewportSize({width,height});
   for(const tab of ['inventory','dex','copy','modes','shop','quests','asc','settings','codex','battle']){
    await act('page:'+tab);await sleep(80);
    if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))overflow.push([width,tab]);
   }
   await shot('battle-'+width);
 }
 console.log(JSON.stringify({after,errors,overflow}));
 if(errors.length||overflow.length)process.exitCode=1;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
