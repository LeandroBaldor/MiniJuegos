export const ships = [
  ['Aguja', '#55f5fc', 'Pulso', 'Sobremarcha', 'Aceleración instantánea'],
  ['Manta', '#fb7adb', 'Abanico', 'Escudo prismático', 'Inmunidad a disparos'],
  ['Bastión', '#ffc266', 'Cañón pesado', 'Blindaje activo', 'Inmunidad a trampas'],
  ['Espectro', '#ad93ff', 'Torpedo guiado', 'Fase', 'Cruza los bordes sin perder velocidad'],
  ['Ícaro', '#ff765d', 'Ráfaga triple', 'Postquemador', 'Velocidad máxima superior'],
  ['Vórtice', '#6cf2a3', 'Disruptor', 'Giroscopio', 'Anula la deriva en curvas'],
  ['Leviatán', '#74adff', 'Mina de plasma', 'Ancla magnética', 'Mantiene la línea central'],
  ['Vector', '#fafa79', 'Lanza iónica', 'Doble motor', 'Aceleración sostenida'],
  ['Quimera', '#ff9ce4', 'Doble paralelo', 'Amplificador', 'Disparos más potentes'],
  ['Nómada', '#74f9d9', 'Disco de rebote', 'Recarga rápida', 'Cadencia de disparo superior'],
  ['Fénix', '#ff9870', 'Carga térmica', 'Purga', 'Elimina efectos y recupera velocidad'],
  ['Órbita', '#b1c8ff', 'Láser perforante', 'Dron interceptor', 'Destruye disparos cercanos'],
  ['Tridente', '#56eeeb', 'Tres torpedos', 'Propulsores laterales', 'Respuesta lateral superior'],
  ['Sombra', '#cbacf9', 'Pulso silencioso', 'Camuflaje', 'Evita que los rivales apunten'],
  ['Centella', '#e0fd7b', 'Ametralladora', 'Capacitor', 'Activa y prolonga el turbo de pista'],
  ['Titán', '#f2a5b3', 'Onda expansiva', 'Campo de repulsión', 'Frena a los rivales cercanos'],
] as const;

// Number of projectiles, spread, parallel offset, speed, radius, slowing duration, cooldown.
export const weapons = [
  [1,0,0,300,4,.6,.31], [5,.24,0,230,3,.45,.84], [1,0,0,185,9,1.25,1.1],
  [1,0,0,205,6,.85,.95], [3,.07,0,325,4,.62,.59], [1,0,0,250,8,1.4,.98],
  [1,0,0,0,12,1.22,1.6], [1,0,0,460,3,.68,.52], [2,0,16,275,4,.69,.64],
  [1,0,0,220,7,.85,.73], [1,0,0,198,10,1.32,1.14], [1,0,0,510,4,.79,.78],
  [3,.22,0,205,5,.85,1.08], [1,0,0,360,3,.51,.25], [1,.04,0,390,3,.26,.14],
  [1,0,0,130,21,.99,1.45],
] as const;

type Point = readonly [number, number];
const maps: readonly (readonly [string,string,string,readonly Point[]])[] = [
  ['Distrito Neón','#20d9f1','Descarga',[[170,490],[105,340],[170,125],[375,95],[540,245],[685,130],[880,190],[890,430],[700,520],[445,460]]],
  ['Cráter Rojo','#ff865a','Mina',[[270,490],[105,400],[120,205],[310,110],[510,60],[785,145],[915,300],[805,490],[560,535]]],
  ['Glaciar Europa','#a4cfff','Hielo',[[145,540],[95,280],[200,95],[445,130],[360,305],[580,375],[675,140],[880,110],[925,370],[790,530],[520,505],[325,540]]],
  ['Astillero Órbita','#ae86ff','Pulso',[[170,510],[85,385],[100,180],[280,90],[310,255],[500,320],[590,115],[800,85],[915,210],[875,480],[625,515],[460,430]]],
  ['Manglar Bioluz','#56e6a1','Lodo',[[170,520],[95,360],[190,205],[350,105],[555,145],[695,75],[900,185],[870,345],[710,315],[655,515],[385,540]]],
  ['Dunas de Titanio','#edb86c','Arena',[[190,525],[85,300],[195,100],[430,95],[385,255],[540,330],[730,285],[770,95],[910,185],[930,445],[735,520],[535,485],[355,540]]],
  ['Ciudad Sumergida','#45a8ff','Corriente',[[225,525],[100,415],[155,245],[115,100],[350,70],[510,200],[715,90],[880,150],[915,355],[755,445],[570,390],[430,515]]],
  ['Anillo Volcánico','#ff516e','Magma',[[210,510],[95,340],[130,150],[350,65],[580,95],[530,250],[710,275],[875,185],[945,375],[810,525],[550,510],[370,540]]],
  ['Jardín de Cristal','#ee91ff','Esquirlas',[[160,510],[90,355],[220,270],[165,115],[380,90],[520,205],[670,100],[880,160],[915,360],[770,520],[600,390],[420,535]]],
  ['Puerto Estelar','#b6f878','Gravedad',[[195,520],[95,390],[105,170],[275,85],[460,140],[540,270],[695,150],[900,105],[930,345],[780,515],[590,495],[420,415]]],
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n,max));
const distance = (a: Point, b: Point) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const wrap = (value: number, size: number) => ((value % size) + size) % size;

export const tracks = maps.map(([name,color,trap,points], id) => {
  const samples: Point[] = [];
  const offsets: number[] = [];
  let length = 0;
  for (let i=0; i<points.length; i++) {
    offsets.push(length);
    const [a,b,c,d] = [-1,0,1,2].map(step => points[wrap(i+step,points.length)]);
    for (let j=0; j<24; j++) {
      const t=j/24;
      const axis = (k: number) => .5*(2*b[k]+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t);
      const point: Point = [axis(0),axis(1)];
      if (samples.length) length += distance(samples[samples.length-1],point);
      samples.push(point);
    }
  }
  length += distance(samples[samples.length-1],samples[0]);
  let best = -Infinity;
  let from = 1;
  for (let i=1; i<points.length-2; i++) {
    const saved = offsets[i+2]-offsets[i]-distance(points[i],points[i+2]);
    if (saved > best) { best=saved; from=i; }
  }
  const cumulative = [0];
  for (let i=1; i<samples.length; i++) cumulative.push(cumulative[i-1]+distance(samples[i-1],samples[i]));
  cumulative.push(length);
  return {
    name,color,trap,length,samples,cumulative,
    shortcut:{ start:cumulative[from*24], end:cumulative[(from+2)*24], a:points[from], b:points[from+2] },
    hazards:[.17,.42,.7,.83].map((fraction,i)=>({at:length*(fraction+id*.003), lane:((i+id)%3-1)*24, phase:i+id})),
    boosts:[{at:length*.29,lane:22},{at:length*.61,lane:-22}],
  };
});
export type Track = typeof tracks[number];

export function pose(track: Track, progress: number, lane = 0, shortcut = false) {
  const at = wrap(progress,track.length);
  const branch = track.shortcut;
  if (shortcut && at >= branch.start && at <= branch.end) {
    const t = (at-branch.start)/(branch.end-branch.start);
    const angle = Math.atan2(branch.b[1]-branch.a[1],branch.b[0]-branch.a[0]);
    const offset = lane*Math.sin(t*Math.PI)*.45;
    return { x:mix(branch.a[0],branch.b[0],t)-Math.sin(angle)*offset, y:mix(branch.a[1],branch.b[1],t)+Math.cos(angle)*offset, angle };
  }
  let lo=0, hi=track.samples.length;
  while (hi-lo>1) {
    const middle=(lo+hi)>>1;
    if (track.cumulative[middle]<=at) lo=middle;
    else hi=middle;
  }
  const a=track.samples[lo], b=track.samples[hi%track.samples.length];
  const t=(at-track.cumulative[lo])/(track.cumulative[hi]-track.cumulative[lo]);
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
  return { x:mix(a[0],b[0],t)-Math.sin(angle)*lane, y:mix(a[1],b[1],t)+Math.cos(angle)*lane, angle };
}

export const tournamentPoints = [15,12,10,8,7,6,5,4,3,2,1];
export const laps = 3;
