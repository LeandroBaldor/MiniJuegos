import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { laps, ships, tracks, tournamentPoints } from './race2050Data';
import { advance, createRace, drawRace, drawShip, standings, terrain, type Action, type Mode, type Race } from './race2050Engine';
import './race2050.css';

const modes: readonly [Mode,string][] = [
  ['Amistoso','Vos contra una nave de la computadora'],
  ['Carrera','Vos contra 10 naves de la computadora'],
  ['Torneo','5 carreras con puntos para los 11 pilotos'],
];
const keyMap: Record<string, Action> = {
  ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ArrowLeft:'left',KeyA:'left',
  ArrowRight:'right',KeyD:'right',Space:'fire',KeyE:'tech',ShiftLeft:'shortcut',ShiftRight:'shortcut',
};
const controls: readonly [Action,string][] = [
  ['left','◀'],['right','▶'],['brake','Freno'],['gas','Acelerar'],
  ['fire','Disparo'],['tech','Tecnología'],['shortcut','Atajo'],
];
type Result = {id:number; points:number; total:number; wins:number; finished:boolean; time?:number};
type Session = {mode:Mode; round:number; circuit:number; ship:number; totals:Result[]};
const describe = (seconds:number) => {
  const whole=Math.floor(seconds);
  return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,'0')}.${Math.floor((seconds-whole)*10)}`;
};

function ShipIcon({id}:{id:number}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(ctx) {ctx.clearRect(0,0,84,62);drawShip(ctx,id,42,32,-Math.PI/2,1.25);}
  },[id]);
  return <canvas ref={canvas} width="84" height="62" aria-hidden="true"/>;
}

function RaceView({race,session,onFinish,onExit}:{race:Race;session:Session;onFinish:(race:Race)=>void;onExit:()=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const keys=useRef(new Set<string>());
  const touch=useRef(new Map<number, Action>());
  const [paused,setPaused]=useState(false);
  const [hud,setHud]=useState({time:-3,place:1,lap:1,speed:0,tech:0,shortcut:false});
  useEffect(()=>{
    const element=canvas.current;
    const ctx=element?.getContext('2d');
    if(!element||!ctx) return;
    const background=terrain(race.track);
    let frame=0,previous=0,lastHud=-Infinity;
    const down=(event:KeyboardEvent)=>{
      if(event.altKey||event.ctrlKey||event.metaKey) return;
      if(event.code==='Escape'&&!event.repeat) {
        setPaused(value=>!value);keys.current.clear();touch.current.clear();
      }
      if(keyMap[event.code]) {event.preventDefault();keys.current.add(event.code);}
    };
    const up=(event:KeyboardEvent)=>{keys.current.delete(event.code);};
    const blur=()=>{keys.current.clear();touch.current.clear();setPaused(true);};
    const tick=(now:number)=>{
      const dt=previous?Math.min(.04,(now-previous)/1000):0;
      previous=now;
      if(!paused) {
        const input=new Set([...Array.from(keys.current,key=>keyMap[key]),...touch.current.values()]);
        advance(race,dt,input);
      }
      drawRace(ctx,race,background);
      if(now-lastHud>85) {
        lastHud=now;
        const player=race.pilots[0];
        setHud({time:race.time,place:standings(race.pilots).indexOf(player)+1,
          lap:Math.min(laps,Math.max(1,Math.floor(player.progress/race.track.length)+1)),
          speed:Math.round(player.speed*2),tech:Math.max(0,Math.ceil(player.tech)),shortcut:player.branch});
      }
      if(race.done) onFinish(race);
      else frame=requestAnimationFrame(tick);
    };
    window.addEventListener('keydown',down); window.addEventListener('keyup',up); window.addEventListener('blur',blur);
    frame=requestAnimationFrame(tick);
    return ()=>{
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown',down); window.removeEventListener('keyup',up); window.removeEventListener('blur',blur);
    };
  },[race,paused,onFinish]);
  return <>
    <div className="r2050-toolbar">
      <div><strong>{race.track.name}</strong><small>{session.mode}{session.mode==='Torneo'&&` · Fecha ${session.round+1}/5`}</small></div>
      <div><small>POSICIÓN</small><strong>{hud.place}/{race.pilots.length}</strong></div>
      <div><small>VUELTA</small><strong>{hud.lap}/{laps}</strong></div>
      <div><small>VELOCIDAD</small><strong>{hud.speed} km/h</strong></div>
      <button type="button" onClick={()=>{keys.current.clear();touch.current.clear();setPaused(value=>!value);}}>{paused?'Reanudar':'Pausa'}</button>
    </div>
    <div className="r2050-screen">
      <canvas ref={canvas} width="1000" height="600" aria-label={`Carrera en ${race.track.name}, vista desde arriba`}/>
      {hud.time<0&&!paused&&<div className="r2050-count">{Math.ceil(-hud.time)}</div>}
      {paused&&<div className="r2050-overlay"><h2>Carrera en pausa</h2><button type="button" onClick={()=>setPaused(false)}>Continuar</button><button type="button" onClick={onExit}>Salir al menú</button></div>}
    </div>
    <div className="r2050-toolbar"><span>{hud.shortcut?'Atajo en uso':'Shift · Entrá al atajo turquesa'}</span>
      <span>{ships[session.ship][3]} · {hud.tech?`${hud.tech} s`:'lista'}</span><span>{describe(Math.max(0,hud.time))}</span></div>
    <div className="r2050-touch" aria-label="Controles táctiles">
      {controls.map(([action,label])=><button type="button" key={action} aria-label={label} disabled={paused}
        onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);touch.current.set(event.pointerId,action);}}
        onPointerUp={event=>touch.current.delete(event.pointerId)}
        onPointerCancel={event=>touch.current.delete(event.pointerId)}
        onLostPointerCapture={event=>touch.current.delete(event.pointerId)}>{label}</button>)}
    </div>
  </>;
}

export function Race2050Game() {
  const [ship,setShip]=useState(0);
  const [circuit,setCircuit]=useState(0);
  const [session,setSession]=useState<Session>();
  const [race,setRace]=useState<Race>();
  const [results,setResults]=useState<Result[]>();
  const [view,setView]=useState<'race'|'total'>('race');
  const start=(mode:Mode)=>{
    setSession({mode,round:0,circuit,ship,totals:[]});
    setRace(createRace(ship,circuit,mode));setResults(undefined);setView('race');
  };
  const exit=()=>{setSession(undefined);setRace(undefined);setResults(undefined);};
  const finish=(finished:Race)=>{
    if(!session) return;
    const board=standings(finished.pilots).map((pilot,index)=>{
      const previous=session.totals.find(row=>row.id===pilot.id);
      const points=tournamentPoints[index];
      return {id:pilot.id,points,total:(previous?.total??0)+points,wins:(previous?.wins??0)+Number(index===0),
        finished:pilot.finish!==undefined,time:pilot.finish};
    });
    setResults(board);
    setSession({...session,totals:[...board].sort((a,b)=>b.total-a.total||b.wins-a.wins||a.id-b.id)});
    setView(session.mode==='Torneo'&&session.round===4?'total':'race');
  };
  const next=()=>{
    if(!session) return;
    const nextCircuit=(session.circuit+1)%tracks.length;
    setSession({...session,round:session.round+1,circuit:nextCircuit});
    setRace(createRace(session.ship,nextCircuit,session.mode));
    setResults(undefined);setView('race');
  };
  const track=tracks[circuit];
  const selected=ships[ship];
  const final=session?.mode==='Torneo'&&session.round===4;
  return <section className="r2050">
    <header className="r2050-header">
      <Link to="/juegos">← Juegos</Link>
      <h1>Race <em>2050</em></h1>
    </header>
    {!session&&<>
      <div className="r2050-grid">
        <div>
          <h2>Elegí tu nave</h2>
          <div className="r2050-ships">{ships.map(([name,color],id)=><button type="button" key={name}
            aria-pressed={ship===id} onClick={()=>setShip(id)} style={{borderColor:ship===id?color:undefined}}>
            <ShipIcon id={id}/><span>{name}</span>
          </button>)}</div>
          <div className="r2050-details"><strong>{selected[0]}</strong><span>Disparo · {selected[2]}</span><span>{selected[3]} · {selected[4]}</span></div>
        </div>
        <div>
          <label className="r2050-label" htmlFor="r2050-track">Circuito inicial</label>
          <select id="r2050-track" value={circuit} onChange={event=>setCircuit(Number(event.target.value))}>
            {tracks.map((item,index)=><option key={item.name} value={index}>{item.name}</option>)}
          </select>
          <TrackPreview circuit={circuit}/>
          <p>{laps} vueltas · Trampa: {track.trap} · Atajo y zonas de turbo</p>
          <h2>Modo de juego</h2>
          <div className="r2050-modes">{modes.map(([mode,label])=><button type="button" key={mode}
            onClick={()=>start(mode)}><strong>{mode}</strong><small>{label}</small></button>)}</div>
        </div>
      </div>
      <p className="r2050-help">Flechas o WASD para pilotar · Espacio para disparar · E para tecnología · Shift para el atajo · Esc para pausar</p>
    </>}
    {session&&race&&!results&&<RaceView key={session.round} race={race} session={session} onFinish={finish} onExit={exit}/>}
    {session&&results&&<div className="r2050-results">
      <h2>{final?'Torneo terminado':session.mode==='Torneo'?`Resultados · Fecha ${session.round+1} de 5`:'Resultados de la carrera'}</h2>
      {final&&<p>Campeón: <strong>{ships[session.totals[0].id][0]}</strong></p>}
      {session.mode==='Torneo'&&<div className="r2050-tabs">
        <button type="button" aria-pressed={view==='race'} onClick={()=>setView('race')}>Última carrera</button>
        <button type="button" aria-pressed={view==='total'} onClick={()=>setView('total')}>Tabla general</button>
      </div>}
      <table>
        <thead><tr><th>Puesto</th><th>Nave</th><th>{view==='total'?'Victorias':'Tiempo'}</th>{session.mode==='Torneo'&&<th>Puntos</th>}</tr></thead>
        <tbody>{(view==='total'?session.totals:results).map((row,index)=><tr key={row.id}>
          <td>{index+1}</td><td>{ships[row.id][0]}{row.id===ship?' · Vos':''}</td>
          <td>{view==='total'?row.wins:row.finished?describe(row.time??0):'Sin completar'}</td>
          {session.mode==='Torneo'&&<td>{view==='total'?row.total:row.points}</td>}
        </tr>)}</tbody>
      </table>
      {session.mode==='Torneo'&&!final&&<button type="button" onClick={next}>Siguiente carrera</button>}
      {session.mode!=='Torneo'&&<button type="button" onClick={()=>start(session.mode)}>Revancha</button>}
      <button type="button" onClick={exit}>Volver al menú</button>
    </div>}
  </section>;
}

function TrackPreview({circuit}:{circuit:number}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const context=canvas.current?.getContext('2d');
    if(context) context.drawImage(terrain(tracks[circuit]),0,0,500,300);
  },[circuit]);
  return <canvas className="r2050-preview" ref={canvas} width="500" height="300" aria-label={`Mapa de ${tracks[circuit].name}`}/>;
}
