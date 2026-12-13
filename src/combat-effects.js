'use strict';
// Visual time only. No battle state, timers, external files or gameplay RNG.
const RiftCombatArt = (() => {
  const tones = {
    dio:['#ffad17','#fff5a2'], jotaro:['#8961ff','#92faff'],
    josuke:['#ff73b7','#9efaff'], okuyasu:['#497eff','#caffff'],
    koichi:['#63cf63','#fff783'], kira:['#fa479d','#ffe4c1'],
    kakyoin:['#00c38a','#acffcf'], avdol:['#ff4811','#ffed73'],
    holhorse:['#de8831','#fffac2'], polnareff:['#75afff','#edffff'],
    vanilla_ice:['#9f44de','#f5bcff'], stroheim:['#815cff','#bafaff'],
    kars_base:['#d052ff','#fff3ae'], joseph_young:['#ffa215','#fff9a4']
  };
  const tau=Math.PI*2;
  function paint(c,e,intensity){
    const {id,kind,x,y,to}=e, [color,light]=tones[id];
    const t=e.age/e.ttl, ease=1-(1-t)**3, fade=Math.min(1,(1-t)*3);
    const dx=to.x-x,dy=to.y-y,dir=dx<0?-1:1;
    const power=kind==='ultimate'?1:kind==='skill'?.74:.48;
    const size=e.scale*power;
    c.save();
    if(e.mask)c.clip(e.mask,'evenodd');
    c.globalAlpha=intensity*fade;
    c.translate(x,y);
    function line(points,width=2,ink=color){
      c.beginPath();
      for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.strokeStyle=ink;c.lineWidth=width;c.stroke();
    }
    function ray(points,w=4){
      line(points,w+2,'#16112590');line(points,w,color);line(points,Math.max(1,w*.38),light);
    }
    function ring(r,ink,width=2,start=0,len=tau){
      c.strokeStyle=ink;c.lineWidth=width;c.beginPath();c.arc(0,0,r,start,start+len);c.stroke();
    }
    function halo(a,b,r){
      const glow=c.createRadialGradient(a,b,0,a,b,r);
      glow.addColorStop(0,light+'88');glow.addColorStop(.38,color+'55');glow.addColorStop(1,color+'00');
      c.fillStyle=glow;c.fillRect(a-r,b-r,2*r,2*r);
    }
    function gem(a,b,r){
      c.fillStyle=color;c.beginPath();c.moveTo(a,b-r);c.lineTo(a+r*.7,b);
      c.lineTo(a,b+r);c.lineTo(a-r*.7,b);c.fill();
      line([a-r*.55,b,a,b-r*.76,a+r*.3,b-r*.3],Math.max(1,r*.24),light);
    }
    function spray(count,r,inward=false){
      for(let i=0;i<count;i++){
        const angle=i*2.4, d=r*(.55+(i%5)*.11)*(inward?1-t:ease);
        const a=Math.cos(angle)*d,b=Math.sin(angle)*d;
        line([a*.83,b*.83,a,b],2+i%3,i%2?light:color);
      }
    }
    if(e.motion&&kind!=='passive'){
      if(kind==='ultimate')spray(13,86*size,true);
      if(kind==='hit'&&e.strong)spray(8,38*e.scale);
      c.restore();return;
    }
    // Travelling cues use unscaled arena coordinates so their endpoint never drifts.
    if(kind==='hit'||kind==='passive'||kind==='heal'){
      c.scale(e.scale,e.scale);
      if(kind==='hit'){
        spray(e.strong?12:6,e.strong?47:31);
        if(e.strong)ring(32*ease,light,2);
      }else if(kind==='heal'){
        for(let i=0;i<9;i++)gem(Math.cos(i*2.4)*44*(1-ease),Math.sin(i*2.4)*46*(1-ease),5);
      }else{
        ring(17+ease*9,color,3,-2.8,2.4);gem(0,-24-10*ease,6);
      }
      c.restore();return;
    }
    const travel=Math.min(1,t*1.10);
    if(kind==='ultimate')halo(0,0,65*size);
    switch(id){
      case 'kakyoin':{
        const n=kind==='ultimate'?7:3;
        for(let i=0;i<n;i++){
          const h=(i-(n-1)/2)*15*size;
          const path=[];
          for(let j=0;j<=16;j++){
            const f=j/16;
            path.push(dx*f,dy*f+Math.sin(Math.PI*f)*h*1.7);
          }
          line(path,2,'#063a35');line(path,1,'#6bffca');
          const u=Math.max(0,travel-(i%3)*.06);
          gem(dx*u,dy*u+Math.sin(Math.PI*u)*h*1.7,8*size);
        }
        break;
      }
      case 'holhorse':
        for(let i=0;i<(kind==='ultimate'?3:1);i++){
          const trail=[],f=Math.max(0,travel-i*.09);
          for(let j=0;j<=12;j++){
            const u=Math.max(0,f-j*.022);
            trail.push(dx*u,dy*u-Math.sin(Math.PI*u)*(i===1?-32:40+i*18)*size);
          }
          halo(trail[0],trail[1],19);ray(trail,3);gem(trail[0],trail[1],5);
        }
        break;
      case 'joseph_young':{
        const path=[0,0];
        for(let i=1;i<=22;i++){
          const u=i/22*travel;
          path.push(dx*u,dy*u+Math.sin(i*13+t*24)*Math.sin(u*Math.PI)*15*size);
        }
        ray(path,4);c.translate(dx*travel,dy*travel);c.scale(size,size);
        c.rotate(t*10);ray([-17,0,17,0],2);ring(21,color,2,0,4);gem(-17,0,8);gem(17,0,8);
        break;
      }
      case 'stroheim':
        for(let i=-1;i<=1;i++)ray([0,0,dx*ease,(dy+i*26*size*(1-t))*ease],i===0?6:2);
        break;
      case 'avdol':
        c.translate(dx*travel,dy*travel);c.scale(size,size);
        for(let j=-1;j<=1;j++){
          c.save();c.translate(j*33,j===0?0:8);c.rotate(j*.45);
          const r=j===0?1:.6;c.scale(r,r);
          halo(0,-6,53);
          for(let k=0;k<8;k++){
            const h=(k*11+t*82)%36;
            const x=(k%4-1.5)*9;
            line([x,-10,x+Math.sin(k*3+t*10)*6,-h-9],5,'#ff6a1a');
          }
          ray([0,-31,0,34],11);ray([-19,-10,19,-10],10);
          for(let i=0;i<7;i++)gem(Math.sin(i*4)*20,-((60*t+i*13)%44),4);
          c.restore();
        }
        break;
      case 'dio':
      case 'jotaro':{
        const gold=id==='dio';
        c.scale(size,size);
        if(kind==='ultimate'){
          const radius=30+ease*47;
          halo(0,0,radius);ring(radius,color,4);ring(radius-5,light,1.5);
          c.save();c.rotate((gold?1:-1)*Math.min(t,.42)*3);
          for(let i=0;i<12;i++){
            c.rotate(tau/12);
            if(gold)line([0,radius-10,0,radius-(i%3?16:23)],3,light);
            else ring(radius+6,i%2?light:color,4,0,.32);
          }
          c.restore();
          if(gold)ray([0,-radius*.68,0,0,radius*.52,-radius*.24],3);
          else spray(18,92,true);
        }else{
          for(let i=0;i<6;i++){
            const u=(t*2+i/6)%1, yy=dy/size+Math.sin(i*7)*35;
            const end=dx/size-dir*(1-u)*110;
            ray([end-dir*60,yy+8,end,yy],6);gem(end,yy,9);
          }
        }
        break;
      }
      default:
        c.translate(dx,dy);c.scale(size,size);halo(0,0,56);
        switch(id){
          case 'josuke':
            for(let i=0;i<16;i++){
              const a=i*2.4+t,r=(1-t)*(50+i%4*10)+8;
              gem(Math.cos(a)*r,Math.sin(a)*r,4+i%4);
            }
            ring(55*(1-t),light);break;
          case 'okuyasu':{
            const w=Math.sin(t*Math.PI)*14;
            c.rotate(.36*dir);
            c.fillStyle='#080720';c.fillRect(-w,-65,w*2,130);
            for(const s of [-1,1]){
              ray([0,-69,s*w,-34,s*w,40,0,69],4);
              for(let i=0;i<6;i++)line([s*(w+6),i*19-48,s*(w+27*(1-t)),i*19-48],3,light);
            }
            break;
          }
          case 'koichi':
            for(let i=0;i<3;i++){
              const h=-55+((t*68+i*22)%66);
              ray([-24,h,0,h+11,24,h],6);
            }
            c.translate(0,34);c.scale(1,.22);ring(22+ease*32,light,6);break;
          case 'kira':{
            const r=15+42*(1-t);
            ring(r,color,4);ring(r+5,light,1);
            for(let i=0;i<4;i++){c.rotate(tau/4);ray([0,r-7,0,r+7],3);}
            if(t>.55)spray(16,90*(t-.55)*2);
            break;
          }
          case 'polnareff':
            for(let i=0;i<5;i++){
              c.save();c.rotate((i-2)*.44);
              const f=Math.min(1,Math.max(0,t*3-i*.36));
              if(f>0)ray([-59*dir,i*6-12,(f*122-59)*dir,0],4);
              c.restore();
            }
            break;
          case 'kars_base':
            c.rotate(t*3*dir);
            for(let i=0;i<2;i++){
              c.rotate(Math.PI);
              for(let j=0;j<12;j++)ring(47-j*.42,j<4?light:color,3,j*.16,.18);
            }
            break;
          case 'vanilla_ice':{
            const r=9+Math.sin(t*Math.PI)*27;
            c.fillStyle='#080416';c.beginPath();c.arc(0,0,r,0,tau);c.fill();
            ring(r,light,2);c.rotate(t*5);
            for(let i=0;i<6;i++)ring(r+4+i*3,color,3,i,.8);
            spray(15,77,true);break;
          }
        }
    }
    c.restore();
  }
  return {tones,paint};
})();
