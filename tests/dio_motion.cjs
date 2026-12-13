const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']});
 try{
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
 p.setDefaultTimeout(7200);
 const errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,120))});
 await p.context().setOffline(true);
 await p.addInitScript(()=>{
   window.draws=new Set();
   const draw=CanvasRenderingContext2D.prototype.drawImage;
   CanvasRenderingContext2D.prototype.drawImage=function(img,x,y,...args){
     if(img.width===2048&&img.height===2955)window.draws.add(x+','+y);
     return draw.call(this,img,x,y,...args);
   };
 });
 await p.goto(pathToFileURL(process.argv[2]||'index.html').href+'#jojo-lab');
 for(const s of ['[data-lang=ru]','#gateContinue','#bootStart'])await p.click(s);
 const arena=p.locator('.arena');
 const click=s=>p.locator(s).first().evaluate(n=>n.click());
 const move=k=>click('[data-media^="lab-move:"][data-media$=":'+k+'"]');
 const end=()=>p.waitForFunction(()=>B.manual&&!RiftMedia.queueRunning);

 const center=()=>arena.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 const sleep=ms=>p.waitForTimeout(ms);
 const preview=async k=>{await p.evaluate(k=>{document.querySelector('#dioClip').value=k;document.querySelector('[data-media=lab-dio]').click()},k)};
 await p.waitForSelector('#dioClip',{state:'attached'});
 await p.selectOption('#labArena','mansion');await center();await sleep(250);

 const clips=await p.evaluate(()=>RiftAssets.entries['motion.dio'].meta);
 assert.equal(Object.values(clips).flat().length,146);
 const initial=await p.evaluate(()=>JSON.stringify([B.a,B.b,B.journal]));
 for(const [name,frames] of Object.entries(clips)){
   await p.evaluate(()=>draws.clear());
   await preview(name);
   await p.waitForFunction(frames=>frames.some(([x,y])=>draws.has(x+','+y)),frames);
 }
 assert.equal(await p.evaluate(()=>JSON.stringify([B.a,B.b,B.journal])),initial);
 await p.selectOption('[data-lab-side=b]','dio');
 for(let n=1;n<=4;n++){
   await p.evaluate(scale=>RiftFront.updatePreferences({scale}),[90,100,110,120][n-1]);
   await p.selectOption('#labArena',['mansion','cairo','ruins','morioh'][n-1]);
   for(let v=0;v<8;v++){
     await p.evaluate(v=>{
       for(const el of document.querySelectorAll('[data-start] select'))el.value=v;
       document.querySelector('[data-media=lab-apply]').click();
     },v);
     await p.waitForFunction(v=>B.a[0].v===v&&B.b[0].v===v&&document.querySelectorAll('.dio-live').length===2,v);
     const mirror=await p.evaluate(()=>[...document.querySelectorAll('[data-dio-motion]')].map(n=>getComputedStyle(n).scale));
     assert.ok(mirror[0]!==mirror[1]&&mirror[1].startsWith('-1'));
   }
   for(const [action,hits] of [['hit',1],['skill',4],['ult',7]]){
     await click('[data-media=lab-reset]');
     await p.evaluate(()=>{
       window.countHits=0;
       const record=B.observe;
       B.observe=e=>{if(e.type==='attack'&&e.a===B.a[0])countHits++;record(e)};
     });
     await move(action);await end();
     const result=await p.evaluate(()=>[speed,countHits,!!document.querySelector('[data-dio-time]')]);
     assert.deepEqual(result,[n,hits,false]);
   }
   console.log(n,'8 variants, both sides, 1/4/7');
   if(n<4)await click('[data-media=demo-speed]');
 }
 await click('[data-media="lab-preset:team"]');
 await p.selectOption('[data-lab-side=a][data-lab-slot="0"]','dio');
 await p.selectOption('[data-lab-side=b][data-lab-slot="0"]','dio');
 await click('[data-media=lab-reset]');await move('ult');
 await p.waitForSelector('[data-dio-time]');
 await click('[data-media=lab-stop]');
 await p.waitForFunction(()=>!RiftMedia.queueRunning&&!document.querySelector('[data-dio-time]'));
 await p.emulateMedia({reducedMotion:'reduce'});
 await p.waitForFunction(()=>!document.querySelector('.dio-live'));
 assert.equal(await p.evaluate(()=>localStorage.getItem(KEY)),null);
 assert.deepEqual(errors,[]);
 console.log('20 isolated previews, reset, reduced motion and saves OK');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
