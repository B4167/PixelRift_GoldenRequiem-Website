const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
  const errors=[];
  p.setDefaultTimeout(7500);
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await p.context().setOffline(true);
  await p.goto(pathToFileURL(process.argv[2]||'index.html').href+'#jojo-lab');
  const lang=process.argv[3]||'ru';
  for(const s of ['[data-lang='+lang+']','#gateContinue','#bootStart'])await p.click(s);
  await p.waitForSelector('#labSetup');
  const ids=await p.evaluate(()=>{
    const paint=RiftCombatArt.paint;
    window.framesSeen={};
    RiftCombatArt.paint=(c,e,v)=>{
      const key=e.id+'/'+e.kind;
      if(![e.x,e.y,e.to.x,e.to.y,e.age,e.ttl,v].every(Number.isFinite))throw Error(key);
      framesSeen[key]=(framesSeen[key]||0)+1;
      paint(c,e,v);
    };
    return [...ACTIVE_JOJO,...PILLARS_PREVIEW];
  });
  assert.equal(ids.length,14);
  const click=s=>p.locator(s).first().evaluate(n=>n.click());
  const arena=p.locator('.arena');
  for(let n=1;n<=(process.env.FULL_ART?4:1);n++){
   await p.evaluate(n=>RiftFront.updatePreferences({scale:[100,90,110,120][n-1]}),n);
   await p.selectOption('#labArena',['cairo','ruins','mansion','morioh'][n-1]);
   assert.equal(await p.evaluate(()=>speed),n);
   for(const id of ids){
    await p.selectOption('[data-lab-side=a]',id);
    for(const action of (process.env.FULL_ART?['hit','skill','ult']:['ult'])){
     await click('[data-media=lab-reset]');
     await arena.evaluate(el=>el.scrollIntoView({block:'center'}));
     await p.evaluate(()=>{window.framesSeen={}});
     await click('[data-media^="lab-move:"][data-media$=":'+action+'"]');
     if(n===1&&action==='ult'&&process.env.ART_SHOTS){
       await p.waitForTimeout(210);
       const clip=await arena.boundingBox();
       await p.screenshot({clip,path:'tests/artifacts/'+process.env.ART_SHOTS+'/'+lang+'-'+id+'.png'});
     }
     await p.waitForFunction(()=>B.manual&&!RiftMedia.queueRunning);
     const seen=await p.evaluate(()=>framesSeen);
     const kind=action==='ult'?'ultimate':action;
     assert.ok(seen[id+'/'+kind],JSON.stringify({id,action,n,seen,errors}));
    }
   }
   console.log(lang,n,ids.length,'fighters OK');
   if(n<4)await click('[data-media=demo-speed]');
  }
  await click('[data-media="lab-preset:team"]');
  await p.selectOption('[data-lab-side=a][data-lab-slot="0"]','kakyoin');
  await click('[data-media=lab-reset]');
  await click('[data-media^="lab-move:"][data-media$=":ult"]');
  const clear=await arena.evaluate(el=>{
    const banner=el.querySelector('.ultimate-cut').getBoundingClientRect();
    const sprites=[...el.querySelectorAll('.actor-body')];
    return sprites.length>=6&&sprites.every(s=>s.getBoundingClientRect().top>=banner.bottom-1);
  });
  assert.ok(clear,'team announcement overlaps a fighter');
  await p.waitForFunction(()=>B.manual&&!RiftMedia.queueRunning);
  await p.emulateMedia({reducedMotion:'reduce'});
  await click('[data-media=lab-reset]');
  await p.evaluate(()=>{window.framesSeen={}});
  await click('[data-media^="lab-move:"][data-media$=":ult"]');
  await p.waitForFunction(()=>B.manual&&!RiftMedia.queueRunning);
  assert.deepEqual(await p.evaluate(()=>framesSeen),{});
  assert.equal(await p.evaluate(()=>localStorage.getItem(KEY)),null);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
