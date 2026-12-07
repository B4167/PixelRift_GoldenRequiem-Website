'use strict';
// Hand-built pixel illustrations, not official game sprites. DIO retains supplied frames.
const HERO_LOOK={
 josuke:['#28365e','#171e38','#161b30','#e9c15a','pompadour','uniform'],okuyasu:['#3b4a75','#222a46','#272932','#c6bd73','flat','uniform'],koichi:['#4c8b72','#23483d','#d5d9d4','#e8d88e','spike','uniform'],jotaro:['#272c42','#171b2d','#191d2c','#cdb269','cap','coat'],rohan:['#e8e4d7','#9ba59c','#2b7c60','#d7ad4d','band','crop'],kira:['#bd9bd5','#6e598d','#e5c777','#4a3463','part','suit'],joseph:['#ac8c68','#6b5343','#d0d0c8','#a08b59','hat','coat'],yukako:['#84618b','#473852','#231d38','#e4c4a4','long','skirt'],shigechi:['#849d4e','#475c30','#d8b27e','#e7d28a','round','uniform'],mik:['#9daebd','#536477','#e5e8b3','#9d8bd4','long','uniform'],reimi:['#e7a5bb','#9b597b','#b17d55','#f4e0ce','bob','skirt'],giorno:['#c5529d','#713465','#e8c34f','#e9d372','curls','heart'],ger:['#b958a2','#70346c','#f5d163','#fff0a1','curls','heart'],pucci:['#343e64','#22243e','#dcdcd7','#d6bd71','priest','priest'],cmoon:['#34465b','#22273c','#dcdcd7','#b2df91','priest','priest'],mih:['#343e64','#252943','#e5e0d9','#fff1a8','priest','priest'],heaven:['#f0e5cf','#aeb6bc','#f2d371','#7bbfa5','spike','heart'],valentine:['#d4a0bc','#875875','#e7ca7b','#f4e6a2','curls','coat'],kars:['#6d478d','#39294e','#593977','#d3ac67','long','bare'],diavolo:['#c36e9f','#773d6d','#d675a7','#bce0a4','spots','mesh']};
const legacyArtGolden=art;
const legacyPicGolden=pic;
pic=function(u,cls='mini'){const h=legacyPicGolden(u,cls);return HERO_LOOK[u.id]?h.replace('width="40" height="50"','width="80" height="100"'):h;};
function drawHero(c,canvas){const [coat,shade,hair,gold,style,clothes]=HERO_LOOK[c.id],g=canvas.getContext('2d');g.clearRect(0,0,canvas.width,canvas.height);g.save();g.scale(canvas.width/80,canvas.height/100);g.imageSmoothingEnabled=false;
 const ink='#201a2c',skin=['pucci','cmoon','mih'].includes(c.id)?'#b68166':'#e5af85',skinShade=['pucci','cmoon','mih'].includes(c.id)?'#805443':'#b77b64';
 const P=(p,f,s=ink,w=1.6)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=f;g.fill();if(s){g.strokeStyle=s;g.lineWidth=w;g.stroke();}};
 const R=(x,y,w,h,f)=>{g.fillStyle=f;g.fillRect(x,y,w,h)};const L=(p,f,w=1.5)=>{g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=f;g.lineWidth=w;g.stroke()};
 const circle=(x,y,r,f,s=ink)=>{g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=f;g.fill();if(s){g.strokeStyle=s;g.lineWidth=1.3;g.stroke()}};
 // A three-quarter fighting stance, with readable silhouette and individual costumes.
 if(['long','spots'].includes(style))P([[26,7],[49,6],[57,17],[61,49],[48,55],[26,47],[20,28]],hair);
 P([[30,61],[42,61],[42,75],[35,92],[24,93],[25,84]],shade);P([[42,61],[53,60],[55,78],[62,90],[52,94],[44,85],[39,73]],coat);
 L([[31,69],[29,84]],coat,3);L([[48,67],[50,79],[55,86]],gold,1.3);
 P([[25,89],[35,89],[37,96],[19,96],[18,93]],ink);P([[52,89],[61,88],[66,94],[65,97],[49,97]],ink);R(21,93,12,2,shade);R(52,94,11,2,shade);
 if(clothes==='coat'||clothes==='priest')P([[25,31],[52,30],[57,68],[49,80],[40,67],[30,79],[19,73]],shade);
 if(clothes==='skirt')P([[28,54],[49,53],[57,75],[22,76]],coat);
 P([[27,29],[46,27],[54,35],[52,55],[48,65],[31,65],[25,51],[21,37]],clothes==='bare'?skin:coat);
 P([[26,31],[31,33],[33,55],[29,63],[25,51],[21,37]],clothes==='bare'?skinShade:shade,null);
 P([[29,29],[35,25],[44,25],[49,31],[40,38],[35,37]],skin);
 if(clothes==='suit'||clothes==='coat'){P([[31,29],[39,36],[44,29],[47,34],[41,53],[34,47]],clothes==='suit'?'#f0e4d7':shade);P([[39,35],[43,36],[41,49],[38,51],[37,46]],gold);L([[26,34],[35,45],[30,50]],gold,1);}
 if(clothes==='uniform'){L([[35,36],[35,59]],shade,2);for(let y=38;y<58;y+=6)circle(38,y,1.3,gold,null);P([[44,33],[49,35],[46,40],[42,36]],gold);}
 if(clothes==='heart'){P([[32,34],[36,31],[40,35],[44,31],[48,34],[45,42],[40,48],[34,41]],skin);circle(30,40,2.4,gold);circle(49,40,2.4,gold);circle(40,56,2,gold);}
 if(clothes==='priest'){R(34,30,10,3,'#e4e3db');L([[39,35],[39,54]],gold,2);L([[34,41],[44,41]],gold,2);}
 if(clothes==='mesh'){P([[32,30],[48,30],[48,55],[31,54]],skin);for(let y=32;y<54;y+=5){L([[31,y],[47,y+5]],ink,1);L([[47,y],[31,y+5]],ink,1);}}
 if(clothes==='bare'){L([[31,36],[37,42],[44,37],[48,41]],skinShade,2);L([[36,45],[39,59],[44,45]],skinShade,2);R(29,60,21,5,gold);}
 if(clothes==='crop'){R(31,52,17,7,skin);L([[34,34],[45,34]],gold,3);}
 if(clothes==='skirt'){L([[29,58],[39,73],[48,58]],shade,2);L([[24,73],[55,73]],gold,2);}
 // Rear arm bent and front arm extended, both with angular shading.
 P([[25,33],[17,38],[12,51],[18,58],[28,50],[26,43],[22,48],[22,39]],clothes==='bare'?skin:shade);P([[12,49],[18,49],[22,54],[17,59],[11,56]],skin);L([[14,52],[18,54]],skinShade,1);
 P([[49,32],[56,36],[61,45],[70,41],[73,49],[62,56],[53,51],[48,43]],clothes==='bare'?skin:coat);P([[64,44],[70,40],[75,41],[77,47],[72,52],[66,51]],skin);L([[71,43],[75,45],[72,49]],skinShade,1);L([[53,38],[57,45],[62,49]],gold,1.3);
 if(clothes==='bare')P([[66,43],[76,37],[79,32],[77,43],[72,48]],'#d8dce2');
 P([[28,11],[43,7],[53,15],[53,23],[47,31],[39,32],[30,25],[26,18]],skin);P([[28,13],[33,13],[32,22],[38,30],[31,27],[27,22]],skinShade,null);
 // Face in three-quarter view: eyebrow, eye, nose and jaw highlights.
 L([[34,17],[40,16],[43,18]],ink,2);L([[45,17],[50,16]],ink,2);R(37,19,4,2,'#fff2dc');R(39,19,2,2,'#262b38');R(47,18,3,2,'#fff2dc');R(48,18,1,2,'#262b38');L([[44,19],[45,24],[42,24]],skinShade,1.3);L([[40,27],[46,26]],ink,1.3);
 if(style==='pompadour')P([[25,18],[22,10],[24,4],[33,2],[49,3],[57,8],[54,13],[42,12],[32,15],[31,22]],hair);
 else if(style==='cap'){P([[25,15],[24,5],[42,2],[52,7],[55,13],[61,14],[57,17],[37,16],[29,19]],hair);R(43,7,5,4,gold);L([[28,12],[51,12]],shade,2);}
 else if(style==='curls'){P([[26,16],[25,8],[30,3],[49,3],[55,9],[52,16],[46,12],[39,13],[32,16]],hair);for(let i=0;i<3;i++){circle(32+i*8,9,4.6,hair);circle(32+i*8,9,2.1,'#a87937',null);}}
 else if(style==='part'||style==='bob')P([[26,18],[24,8],[32,3],[45,3],[54,9],[54,17],[48,11],[40,9],[34,15],[31,25]],hair);
 else if(style==='long'||style==='spots'){P([[25,20],[23,9],[31,3],[46,4],[55,12],[51,17],[43,10],[37,12],[32,19],[30,28]],hair);if(style==='spots'){for(const [x,y] of [[30,8],[47,9],[25,26],[54,23],[56,34]])circle(x,y,2.1,'#473248',null);}}
 else if(style==='hat'){P([[23,14],[29,4],[47,3],[54,12],[62,15],[57,19],[20,18]],coat);L([[28,12],[53,12]],gold,3);}
 else if(style==='band'){P([[26,15],[24,8],[31,2],[36,5],[42,1],[49,5],[54,12],[50,16],[31,15]],hair);P([[26,11],[33,8],[39,12],[46,8],[53,12],[51,15],[28,15]],'#e4e4cb');}
 else if(style==='round')P([[26,16],[26,7],[30,5],[34,1],[38,5],[44,1],[49,6],[53,10],[52,16]],hair);
 else if(style==='priest'){P([[26,15],[27,7],[34,3],[47,4],[53,10],[52,16],[45,12],[42,16],[36,12],[31,17]],hair);L([[35,7],[39,13],[44,7]],shade,1.5);}
 else P([[25,17],[23,9],[28,3],[34,6],[39,1],[45,5],[50,3],[54,10],[52,16],[43,11],[34,15],[30,21]],hair);
 L([[30,7],[36,5],[44,6]],'#ffffff55',1.8);if(style==='flat')L([[28,8],[49,8]],'#5a5965',3);
 if(c.id==='jotaro'){for(let i=0;i<4;i++)circle(26+i*2,32+i*3,2,gold);}
 if(c.id==='kira'){for(let i=0;i<3;i++)circle(39+i%2,39+i*4,1.2,'#d7c3df',null);}
 g.restore();}
art=function(c,canvas){if(HERO_LOOK[c.id])drawHero(c,canvas);else legacyArtGolden(c,canvas);};
const baseStandArtGolden=standArt;
standArt=function(id){const s=STANDS[id];if(!s)return'';const [name,c,d,k]=s;if(['vine','hair','swarm'].includes(k))return baseStandArtGolden(id);let head='',chest='',legs='';
 const eyes='<path d="M22 24l7 2m4 0 7-3" stroke="#fff8cf" stroke-width="2.8"/>';
 switch(k){case'cat':head='<path d="M17 20L16 3 28 12 35 12 46 3 45 21" fill="'+c+'"/>';chest='<path d="M31 39l-6 7 6 8 6-8Z" fill="#d5bb78"/><circle cx="31" cy="47" r="3" fill="#5b3657"/>';break;
 case'rabbit':head='<path d="M20 17L16 1 24 2 29 15 34 15 40 1 47 2 42 20" fill="'+c+'"/>';chest='<path d="M21 39l10 12 11-12M23 56l8-6 8 6" fill="none" stroke="#f5d4eb" stroke-width="3"/>';break;
 case'world':head='<path d="M16 21L18 5 31 1 44 5 47 21 39 15 31 19 23 15Z" fill="'+d+'"/>';chest='<path d="M31 52l-8-8q0-6 8-2 8-4 8 2Z" fill="#64956e"/><path d="M18 37l-5 15m30-15 5 15" stroke="#e8d779" stroke-width="4"/>';break;
 case'star':head='<path d="M16 20L11 12 20 9 23 1 31 7 39 1 44 11 50 14 43 23" fill="#302b50"/><path d="M17 19l14-6 13 6" stroke="#e5c76d" stroke-width="3"/>';chest='<path d="M31 40l2 5 6 1-4 4 1 5-5-3-5 3 1-5-4-4 6-1Z" fill="#ffe29a"/><path d="M19 40l-5 15m29-15 5 15" stroke="#91d5d4" stroke-width="4"/>';break;
 case'heart':head='<path d="M16 21L15 10 24 4 31 10 38 4 47 10 46 21" fill="'+d+'"/>';chest='<path d="M31 53l-9-9q0-7 9-2 9-5 9 2Z" fill="#fbe3ed"/><path d="M18 38l7 8m19-8-7 8" stroke="#8ed8f4" stroke-width="4"/>';break;
 case'crimson':head='<path d="M17 20L21 6 31 3 42 6 46 20" fill="'+c+'"/><path d="M27 8l4-3 5 4-2 7h-5Z" fill="#efb6a7"/><path d="M29 10h5" stroke="#67273a"/>';chest='<path d="M20 39l22 18m-22-9 22-10m-15 1 13 17m-4-18-11 19" stroke="#f6e5d6" stroke-width="2"/>';break;
 case'beetle':case'requiem':head='<path d="M17 20L19 7 26 3 31 10 36 3 43 7 46 20" fill="'+c+'"/><circle cx="31" cy="12" r="3" fill="#b97aab"/>';chest='<circle cx="23" cy="43" r="4" fill="#a96b9f"/><circle cx="39" cy="43" r="4" fill="#a96b9f"/><path d="M31 41l-4 13h8Z" fill="#b67ba3"/>';break;
 case'hand':head='<path d="M16 20L18 5 44 5 46 20" fill="'+d+'"/><path d="M21 9v8m20-8v8" stroke="#e7edf4" stroke-width="3"/>';chest='<path d="M20 40h22v15H20Z" fill="#6485b6"/><path d="M31 40v15" stroke="#f3e7c7" stroke-width="3"/>';break;
 case'echo':head='<path d="M20 20L22 7 40 7 43 20" fill="'+c+'"/><path d="M23 10h16" stroke="#61966d" stroke-width="3"/>';chest='<path d="M23 40h16l-2 14H25Z" fill="#61966d"/><text x="31" y="51" text-anchor="middle" font-size="10" fill="white" stroke="none">3</text>';break;
 case'hat':head='<path d="M10 19H52L44 5H19Z" fill="#e4d7aa"/><path d="M19 12h25" stroke="#c29c58" stroke-width="3"/>';chest='<path d="M20 39h22v15H20Z" fill="#eadbb7"/><path d="M31 39v15m-8-11h5m6 0h5m-16 5h5m6 0h5" stroke="#9c744e"/>';break;
 case'snake':head='<path d="M16 20L20 4 42 4 46 20" fill="#e7e5df"/><path d="M21 8h20m-20 5h20" stroke="#393b4e" stroke-width="3"/>';chest='<path d="M19 40h24m-23 6h22m-21 6h20" stroke="#393b4e" stroke-width="3"/>';break;
 case'moon':head='<path d="M18 20L20 5 31 1 42 5 45 20" fill="#a4cbb0"/><path d="M34 7q-9 2-4 9-9-3-5-9Z" fill="#f3eee1"/>';chest='<path d="M21 40l10 8 10-8-10 15Z" fill="#f4f0e5"/>';break;
 case'horse':head='<path d="M17 20L20 5 31 2 43 6 46 20" fill="#e8ddc6"/><path d="M22 9h18" stroke="#b79c72" stroke-width="3"/>';chest='<circle cx="31" cy="46" r="8" fill="#b79c72"/><path d="M31 40v6l4 2" stroke="#fff"/>';legs='<path d="M19 59L8 62 3 77 13 79 21 68 42 68 49 79 58 76 52 60Z" fill="'+c+'"/>';break;
 default:head='<path d="M18 20L21 6 41 6 45 20" fill="'+d+'"/>';
 }
 return `<svg viewBox="0 0 64 84" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${name}"><g stroke="#231d35" stroke-width="1.7" stroke-linejoin="round">${head}<path d="M18 17L31 13 44 17 43 29 36 36 26 36 19 29Z" fill="${c}"/>${eyes}<path d="M25 30l6 2 6-2" fill="none"/><path d="M19 37L26 35 36 35 44 37 47 50 40 60 39 65 45 78 34 80 30 66 25 80 15 78 20 61 15 50Z" fill="${c}"/><path d="M19 37L9 38 4 48 9 58 16 54 14 46 22 45M44 37L52 38 61 46 59 55 51 56 48 47 40 45" fill="${d}"/><path d="M22 38L31 43 40 38 37 57H25Z" fill="${d}"/>${chest}<path d="M18 66l8 2m10-2 8-2" stroke="${d}" stroke-width="4"/>${legs}</g></svg>`;
};
