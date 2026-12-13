// Compile the owner's numbered, transparent Gemini sheets. Build-time only.
// node tools/pack-dio.cjs <source directory> <output directory>
const fs=require('node:fs'),path=require('node:path');
const {PNG}=require('playwright-core/lib/utilsBundle');
const [root,out]=process.argv.slice(2);
function parts(img,y0,y1,min){
 const {width:w,height:h,data:d}=img;
 const marked=new Uint8Array(w*h),groups=[];
 for(let k=w*y0;k<w*y1;k++){
   if(marked[k]||d[4*k+3]<min)continue;
   const pixels=[k];marked[k]=1;
   let left=w,right=0,top=h,bottom=0;
   for(let z=0;z<pixels.length;z++){
     const n=pixels[z],x=n%w,y=Math.floor(n/w);
     left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
     for(const row of [-w,0,w])for(const dx of [-1,0,1]){
       const j=n+row+dx;
       if(j>=w*y0&&j<w*y1&&Math.abs(j%w-x)<=1&&!marked[j]&&d[j*4+3]>=min){marked[j]=1;pixels.push(j)}
     }
   }
   groups.push({left,right,top,bottom,pixels});
 }
 return groups;
}

const poses={
 // Normalization height and horizontal anchor in the source sheet per pose.
 idle:[310,75,302,522,739,960,1181],
 attack:[292,72,303,520,760,980,1187],
 skill:[306,75,308,519,747,967,1184],
 world:[272,54,221,389,550,728,908,1091,1264],
 muda:[192,49,210,387,552,716,873,1040,1233],
 hurt:[448,110,448,775,1099],
 victory:[342,82,315,540,756,968,1192],
 defeat:[268,74,298,506,718,970,1212]
};
const effects={
 flame:[0,158,319,478,666,851,1010,1172,1344],
 rise:[0,115,247,440,676,867,1030,1192,1344],
 streak:[0,144,370,677,957,1170,1344],
 spark:[0,200,440,672,898,1126,1344],
 flare:[0,120,271,463,650,837,1015,1180,1344],
 fists:[0,168,336,504,670,840,1011,1190,1344],
 charge:[0,166,338,504,676,846,1008,1176,1344],
 wave:[0,60,117,193,288,397,516,645,782,918,1056,1171,1344],
 clock:[0,168,337,504,668,839,1007,1176,1344],
 shatter:[0,167,331,500,672,841,1010,1176,1344],
 blood:[0,166,340,501,673,837,1008,1170,1344],
 resume:[0,114,271,463,658,847,1031,1193,1344]
};
const frames={},tiles=[];
for(const [i,key] of [...Object.keys(poses),...Object.keys(effects)].entries()){
 const img=PNG.sync.read(fs.readFileSync(path.join(root,String(i+1).padStart(2,'0')+'.png')));
 if(img.width!==1344||img.height!==756)throw Error(key);
 const actor=poses[key], spec=actor||effects[key], count=spec.length-1;
 const chunks=parts(img,150,630,actor?104:24);
 const main=chunks.filter(o=>o.pixels.length>3000).sort((a,b)=>a.left-b.left);
 if(actor&&main.length!==count)throw Error(key+main.length);
 frames[key]=[];
 for(let j=0;j<count;j++){
   const group=actor?[main[j]]:chunks.filter(o=>o.pixels.length>=5&&(o.left+o.right)/2>=spec[j]&&(o.left+o.right)/2<spec[j+1]);
   if(key==='defeat'&&j===1)group.push(...chunks.filter(o=>o.left>=350&&o.right<=429&&o.pixels.length>14));
   if(!group.length)throw Error(key+j);
   const x=Math.min(...group.map(o=>o.left)),y=Math.min(...group.map(o=>o.top));
   const w=Math.max(...group.map(o=>o.right))-x+1,h=Math.max(...group.map(o=>o.bottom))-y+1;
   const rec=[0,0,w,h,actor?spec[j+1]-x:w/2,actor?h:0,actor?spec[0]:0];
   frames[key].push(rec);tiles.push({group,rec,x,y,img});
 }
 if(!actor){
   const bottom=['flame','rise','blood','resume'].includes(key);
   const span=Math.max(...frames[key].map(r=>Math.max(r[2],r[3])));
   for(const r of frames[key]){r[5]=r[3]*(bottom?1:.5);r[6]=span}
 }
}
let x=1,y=1,row=0;
for(const {rec:r} of tiles.sort((a,b)=>b.rec[3]-a.rec[3])){
 if(x+r[2]>=2048){y+=row+2;x=1;row=0}
 r[0]=x;r[1]=y;x+=r[2]+2;row=Math.max(row,r[3]);
}
const atlas=new PNG({width:2048,height:y+row+1});
atlas.data.fill(0);
for(const tile of tiles){
 const {group,rec:[a,b],x,y,img}=tile;
 for(const o of group)for(const k of o.pixels){
   const dst=((b+Math.floor(k/img.width)-y)*atlas.width+a+k%img.width-x)*4;
   img.data.copy(atlas.data,dst,k*4,k*4+4);
 }
}
console.log(atlas.width,atlas.height,tiles.length);
fs.writeFileSync(path.join(out,'dio.png'),PNG.sync.write(atlas));
fs.writeFileSync(path.join(out,'dio.json'),JSON.stringify(frames));
