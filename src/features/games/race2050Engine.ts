import { clamp, laps, pose, ships, tracks, weapons, type Track } from './race2050Data';

export type Action = 'gas' | 'brake' | 'left' | 'right' | 'fire' | 'tech' | 'shortcut';
export type Mode = 'Amistoso' | 'Carrera' | 'Torneo';
type Pilot = {
  id:number; progress:number; lane:number; speed:number; slow:number; boost:number;
  fire:number; tech:number; active:number; branch:boolean; finish?:number;
};
type Shot = {owner:number; x:number; y:number; angle:number; speed:number; radius:number; slow:number; life:number; hits:Set<number>};

const gap = (a:number,b:number,length:number) => ((a-b+length/2)%length+length)%length-length/2;
const angleDiff = (a:number,b:number) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const standings = (pilots: Pilot[]) => [...pilots].sort((a,b)=>
  (a.finish ?? Infinity)-(b.finish ?? Infinity) || b.progress-a.progress || a.id-b.id);

export function createRace(ship:number, circuit:number, mode:Mode) {
  const field = Array.from({length: ships.length-1},(_,i)=>(ship+i+1)%ships.length);
  const ids = [ship,...field.slice(0,mode==='Amistoso'?1:10)];
  return {
    track:tracks[circuit], time:-3, shots:[] as Shot[], done:false,
    pilots:ids.map((id,i):Pilot=>({
      id, progress:-15-Math.floor(i/2)*23, lane:i%2?18:-18, speed:0, slow:0,
      boost:0, fire:i*.4, tech:0, active:0, branch:false,
    })),
    firstPlayerFinish:undefined as number|undefined,
  };
}
export type Race = ReturnType<typeof createRace>;

export function advance(race:Race, dt:number, keys:ReadonlySet<Action>) {
  if (race.done) return;
  race.time += dt;
  if (race.time<0) return;
  const {track,pilots,shots,time}=race;
  for (const [index,p] of pilots.entries()) {
    if (p.finish!==undefined) continue;
    const cpu=index>0;
    p.slow=Math.max(0,p.slow-dt);
    p.boost=Math.max(0,p.boost-dt);
    p.active=Math.max(0,p.active-dt);
    p.fire-=dt;
    p.tech-=dt;
    const at=((p.progress%track.length)+track.length)%track.length;
    const previousProgress=p.progress;
    const before=pose(track,p.progress-8).angle;
    const after=pose(track,p.progress+10).angle;
    const turn=angleDiff(after,before);
    const active=(id:number)=>p.id===id&&p.active>0;
    if (p.tech<=0 && (cpu? time>3+index*.4 && p.slow>0 : keys.has('tech'))) {
      p.active=3;
      p.tech=8;
      if (p.id===0) p.speed+=90;
      if (p.id===10) {p.slow=0;p.speed=Math.max(p.speed,170);}
      if (p.id===14) p.boost=4;
    }
    const nearest = track.hazards.find(h=>Math.abs(gap(at,h.at,track.length))<48);
    const targetLane=nearest ? (nearest.lane>=0?-29:29) : Math.sin(time*.7+index)*25;
    const steer=cpu?clamp((targetLane-p.lane)/14,-1,1):Number(keys.has('right'))-Number(keys.has('left'));
    p.lane+=dt*(steer*(active(12)?150:95)+(active(5)||cpu||p.branch?0:-turn*p.speed*1.35));
    if (active(6)) p.lane*=Math.max(0,1-dt*5);
    const edge=Math.abs(p.lane)>40;
    p.lane=clamp(p.lane,-44,44);
    const braking=!cpu&&keys.has('brake');
    const cap=(cpu?157+(index*7%13)*3+Math.sin(time*.9+index)*12:220)+(p.id%4)*3+
      (p.boost>0?58:0)+(active(4)?78:0);
    const limit=cap*(p.slow>0?.46:edge&&!active(3)?.59:1);
    if (braking) p.speed=Math.max(0,p.speed-390*dt);
    else if (cpu||keys.has('gas')) p.speed=Math.min(limit,p.speed+dt*((active(7)?245:150)+(p.id%5)*7));
    else p.speed=Math.max(0,Math.min(limit,p.speed)-80*dt);
    if (!p.branch) {
      for (const h of track.hazards) {
        if (Math.abs(gap(at,h.at,track.length))<13 && Math.abs(p.lane-h.lane)<16 &&
          Math.sin(time*2+h.phase)>-.35 && !active(2)) p.slow=Math.max(p.slow,.56+(tracks.indexOf(track)%5)*.09);
      }
      for (const b of track.boosts) {
        if (Math.abs(gap(at,b.at,track.length))<14 && Math.abs(p.lane-b.lane)<14) p.boost=active(14)?4:1.3;
      }
    }
    const branch=track.shortcut;
    const ratio=p.branch?(branch.end-branch.start)/Math.hypot(branch.b[0]-branch.a[0],branch.b[1]-branch.a[1]):1;
    p.progress+=p.speed*dt*ratio;
    const branchStart=previousProgress-at+branch.start;
    if (previousProgress<=branchStart && p.progress>branchStart &&
      (cpu?(index+Math.floor(p.progress/track.length))%4===0:keys.has('shortcut'))) p.branch=true;
    if (p.branch && p.progress>previousProgress-at+branch.end) {p.branch=false;p.lane=0;}
    if (p.progress>=track.length*laps) {
      p.finish=time-dt*(p.progress-track.length*laps)/Math.max(1,p.progress-previousProgress);
      if (!cpu) race.firstPlayerFinish=time;
      continue;
    }
    const origin=pose(track,p.progress,p.lane,p.branch);
    if (active(15)) for (const rival of pilots) {
      if (rival===p||rival.finish!==undefined) continue;
      const target=pose(track,rival.progress,rival.lane,rival.branch);
      if (Math.hypot(origin.x-target.x,origin.y-target.y)<56) rival.slow=Math.max(rival.slow,.25);
    }
    if (p.fire<=0 && (cpu ? Math.sin(time*2+index*1.7)>.97 : keys.has('fire'))) {
      const [count,spread,offset,speed,radius,slow,cooldown]=weapons[p.id];
      p.fire=cooldown*(cpu?2.8:active(9)?.34:1);
      for(let i=0;i<count;i++) {
        const n=i-(count-1)/2;
        shots.push({ owner:p.id,x:origin.x+Math.cos(origin.angle)*(speed?17:-20)-Math.sin(origin.angle)*offset*n,
          y:origin.y+Math.sin(origin.angle)*(speed?17:-20)+Math.cos(origin.angle)*offset*n,
          angle:origin.angle+n*spread,speed,radius:radius*(active(8)?1.75:1),slow:slow*(active(8)?1.5:1),
          life:speed?(p.id===9?2.5:1.4):4,hits:new Set(),
        });
      }
    }
  }
  for (const shot of shots) {
    shot.life-=dt;
    let closest=140;
    let guidance=shot.angle;
    for (const p of pilots) {
      if (p.id===shot.owner || p.finish!==undefined || shot.hits.has(p.id)) continue;
      const target=pose(track,p.progress,p.lane,p.branch);
      const dx=target.x-shot.x,dy=target.y-shot.y;
      const distance=Math.hypot(dx,dy);
      if (p.id===11&&p.active>0&&distance<36) {shot.life=0;break;}
      if (distance<shot.radius+10) {
        if (!(p.id===1&&p.active>0)) p.slow=Math.max(p.slow,shot.slow);
        shot.hits.add(p.id);
        if (![11,15].includes(shot.owner)) {shot.life=0;break;}
      }
      const aim=Math.atan2(dy,dx);
      if (distance<closest && Math.abs(angleDiff(aim,shot.angle))<1.1 && !(p.id===13&&p.active>0)) {
        closest=distance;guidance=aim;
      }
    }
    if ([3,12].includes(shot.owner)) shot.angle+=clamp(angleDiff(guidance,shot.angle),-2.8*dt,2.8*dt);
    shot.x+=Math.cos(shot.angle)*shot.speed*dt;
    shot.y+=Math.sin(shot.angle)*shot.speed*dt;
    if (shot.owner===9) {
      if (shot.x<10||shot.x>990) {shot.x=clamp(shot.x,10,990);shot.angle=Math.PI-shot.angle;}
      if (shot.y<10||shot.y>590) {shot.y=clamp(shot.y,10,590);shot.angle=-shot.angle;}
    }
  }
  race.shots=shots.filter(shot=>shot.life>0);
  const player=pilots[0];
  if (player.finish===undefined && time>150) race.firstPlayerFinish??=time;
  race.done=pilots.every(p=>p.finish!==undefined) ||
    (race.firstPlayerFinish!==undefined && time-race.firstPlayerFinish>=12) ||
    (pilots.slice(1).every(p=>p.finish!==undefined) && time-(standings(pilots)[0].finish??time)>=28);
}

const line = (ctx:CanvasRenderingContext2D, points:readonly (readonly [number,number])[], color:string, width:number, close=false) => {
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  if(close) ctx.closePath();
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
};

export function drawShip(ctx:CanvasRenderingContext2D,id:number,x:number,y:number,angle:number,scale=1,active=false) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.scale(scale,scale);
  const color=ships[id][1];
  const nose=[20,14,12,22][id%4];
  const wing=[9,17,13,19][Math.floor(id/4)];
  const tail=[-14,-19,-11,-16][id%4];
  const fin=[-7,-3,2,-10][Math.floor(id/4)];
  ctx.shadowBlur=active?22:9;
  ctx.shadowColor=color;
  ctx.beginPath();
  for (const [i,[px,py]] of [[nose,0],[2,5],[fin,wing],[tail,wing*.82],[-9,3],[tail-3,0],[-9,-3],[tail,-wing*.82],[fin,-wing],[2,-5]].entries()) {
    if(i) ctx.lineTo(px,py);else ctx.moveTo(px,py);
  }
  ctx.closePath();
  ctx.fillStyle='#14233b';
  ctx.fill();
  ctx.strokeStyle=color;
  ctx.lineWidth=1.6;
  ctx.stroke();
  ctx.fillStyle=color;
  ctx.fillRect(-5,-2.5,11,5);
  ctx.fillStyle='#ffffff';
  ctx.fillRect(2,-1,4,2);
  ctx.fillStyle=color;
  ctx.fillRect(tail-7,-5,7,2);
  ctx.fillRect(tail-7,3,7,2);
  ctx.restore();
}

export function terrain(track:Track) {
  const canvas=document.createElement('canvas');
  canvas.width=1000;canvas.height=600;
  const ctx=canvas.getContext('2d')!;
  const gradient=ctx.createRadialGradient(500,290,40,500,300,560);
  gradient.addColorStop(0,track.color+'35');
  gradient.addColorStop(1,'#060a18');
  ctx.fillStyle='#090e20';ctx.fillRect(0,0,1000,600);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1000,600);
  ctx.lineJoin='round';ctx.lineCap='round';
  for(let x=0;x<1000;x+=32) line(ctx,[[x,0],[x,600]],'#b3d4ff13',1);
  for(let y=0;y<600;y+=32) line(ctx,[[0,y],[1000,y]],'#b3d4ff13',1);
  const style=tracks.indexOf(track);
  for(let i=0;i<90;i++) {
    const x=(i*137+style*183)%1000,y=(i*283+style*79)%600;
    const size=5+(i*7%23);
    ctx.fillStyle=i%3===0?track.color+'45':track.color+'1e';
    ctx.strokeStyle=track.color+'42';
    if(style%3===0) {ctx.fillRect(x,y,size*2,size);ctx.strokeRect(x,y,size*2,size);}
    else {ctx.beginPath();ctx.ellipse(x,y,size,style%3===1?size*.45:size*1.25,style*.4,0,Math.PI*2);ctx.fill();ctx.stroke();}
  }
  line(ctx,track.samples,track.color+'23',115,true);
  line(ctx,track.samples,track.color,92,true);
  line(ctx,track.samples,'#11192b',87,true);
  line(ctx,track.samples,'#1f2b43',75,true);
  ctx.setLineDash([12,13]);line(ctx,track.samples,'#93adc865',1.5,true);ctx.setLineDash([]);
  const {a,b}=track.shortcut;
  line(ctx,[a,b],'#0c2831',30);
  ctx.setLineDash([7,9]);line(ctx,[a,b],'#5ffadc',2);ctx.setLineDash([]);
  const start=pose(track,0);
  ctx.save();ctx.translate(start.x,start.y);ctx.rotate(start.angle);
  for(let i=0;i<11;i++) for(let j=0;j<2;j++) {
    ctx.fillStyle=(i+j)%2?'#e6f8ff':'#101523';ctx.fillRect(j*6-6,8*i-44,6,8);
  }
  ctx.restore();
  for(const b of track.boosts) {
    const point=pose(track,b.at,b.lane);
    ctx.save();ctx.translate(point.x,point.y);ctx.rotate(point.angle);
    for(let i=-12;i<=12;i+=8) line(ctx,[[i-3,-8],[i+2,0],[i-3,8]],'#56ffd0',2);
    ctx.restore();
  }
  return canvas;
}

export function drawRace(ctx:CanvasRenderingContext2D,race:Race,background:HTMLCanvasElement) {
  ctx.drawImage(background,0,0);
  for(const h of race.track.hazards) {
    const p=pose(race.track,h.at,h.lane);
    const armed=Math.sin(race.time*2+h.phase)>-.35;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle+Math.PI/4);
    ctx.fillStyle=armed?'#ff506a66':'#5e344c';ctx.fillRect(-9,-9,18,18);
    ctx.strokeStyle=armed?'#ff7890':'#aa6d82';ctx.strokeRect(-9,-9,18,18);
    ctx.restore();
  }
  for (const shot of race.shots) {
    ctx.fillStyle=ships[shot.owner][1];
    ctx.beginPath();ctx.arc(shot.x,shot.y,shot.radius,0,Math.PI*2);ctx.fill();
  }
  for (const [index,p] of race.pilots.entries()) {
    if(p.finish!==undefined) continue;
    const location=pose(race.track,p.progress,p.lane,p.branch);
    drawShip(ctx,p.id,location.x,location.y,location.angle,index===0?1:.75,p.active>0);
    if(index===0) {
      ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 13px system-ui';
      ctx.fillText('VOS',location.x,location.y-24);
    }
  }
}
