const urls = import.meta.glob<string>('./assets/shark-city/*.{png,jpg}', { eager: true, query: '?url', import: 'default' });
const images = new Map<string, HTMLImageElement>();
let loading: Promise<unknown> | undefined;

export function loadSharkScenery() {
  loading ??= Promise.allSettled(Object.entries(urls).map(async ([path, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    images.set(path.slice(path.lastIndexOf('/') + 1, -4), image);
  }));
  return loading;
}

export function sharkScenery(name: string) {
  return images.get(name);
}

const props = {
  // Contornos en coordenadas de la imagen para las fotos con fondo opaco.
  'house-1': {
    crop: [150, 205, 2235, 2115],
    outline: [[158,2275],[345,2110],[350,1950],[405,1880],[414,871],[250,730],[282,700],[681,521],[1180,301],[1210,263],[1245,254],[1286,282],[1310,310],[1688,470],[1697,310],[1677,308],[1692,256],[1769,207],[1856,258],[1852,304],[1842,519],[2257,723],[2229,774],[2079,906],[2080,1298],[2150,1361],[2138,1414],[2082,1439],[2080,1867],[2071,1959],[2123,1976],[2133,2114],[2373,2269],[2377,2316],[157,2316]],
  },
  'house-2': { crop: [0, 121, 409, 208] },
  kiosk: {
    crop: [0, 0, 706, 383],
    outline: [[55,0],[634,0],[628,9],[661,86],[685,80],[696,85],[696,95],[674,98],[612,167],[612,243],[624,244],[623,251],[617,251],[618,382],[65,382],[66,251],[58,250],[59,243],[72,242],[71,166],[25,109],[20,96],[0,96],[0,85],[25,79],[25,89],[32,87],[61,10],[55,9]],
  },
  log: { crop: [20, 64, 623, 307] },
} satisfies Record<string, { crop: [number, number, number, number]; outline?: [number, number][] }>;

export function drawSharkProp(ctx: CanvasRenderingContext2D, name: keyof typeof props, x: number, y: number, width: number, height: number) {
  const image = sharkScenery(name);
  if (!image) return false;
  const prop = props[name];
  const [sx, sy, sw, sh] = prop.crop;
  if ('outline' in prop) {
    ctx.save();
    ctx.beginPath();
    for (const [index, [px, py]] of prop.outline.entries()) {
      const dx = x + (px - sx) * width / sw;
      const dy = y + (py - sy) * height / sh;
      if (index === 0) ctx.moveTo(dx, dy);
      else ctx.lineTo(dx, dy);
    }
    ctx.closePath();
    ctx.clip();
  }
  ctx.drawImage(image, sx, sy, sw, sh, x, y, width, height);
  if ('outline' in prop) ctx.restore();
  return true;
}
