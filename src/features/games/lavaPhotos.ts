const urls = import.meta.glob<string>('./assets/lava-photography/*.webp', { eager: true, query: '?url', import: 'default' });
const photos = new Map<string, HTMLImageElement>();
let loading: Promise<unknown> | undefined;

export function loadLavaPhotos() {
  loading ??= Promise.allSettled(Object.entries(urls).map(async ([path, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    photos.set(path.slice(path.lastIndexOf('/') + 1, -5), image);
  }));
  return loading;
}

export function lavaPhoto(name: string) {
  return photos.get(name);
}

export function drawLavaPhoto(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, w: number, h: number) {
  const image = lavaPhoto(name);
  if (!image) return false;
  ctx.drawImage(image, x, y, w, h);
  return true;
}

export function drawLavaWall(ctx: CanvasRenderingContext2D, bath: boolean, seed: number, x: number, y: number, w: number, h: number, s: number) {
  const image = lavaPhoto(bath ? 'pared_bano' : 'pared_departamentos');
  if (!image) return;
  const col = seed % 3, row = Math.floor(seed / 3) % 3;
  const sx = bath ? 0 : image.width * [0.108, 0.395, 0.683][col];
  const sy = bath ? 0 : image.height * [0.065, 0.325, 0.586][row];
  const sw = bath ? image.width : image.width * 0.23;
  const sh = bath ? image.height : image.height * 0.21;
  const size = s * (bath ? 1.65 : 2.4);
  ctx.save();
  ctx.globalAlpha *= bath ? 0.94 : 0.82;
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let dy = 0; dy < h; dy += size) {
    for (let dx = 0; dx < w; dx += size) {
      ctx.drawImage(image, sx, sy, sw, sh, x + dx, y + dy, size, size);
    }
  }
  ctx.restore();
}

const facades = ['edificios_1', 'edificios_2', 'edificios_3', 'edificios_4', 'edificios_mas_ventanas', 'edificios_ventanas_2'];

export function drawLavaFacade(ctx: CanvasRenderingContext2D, seed: number, x: number, y: number, w: number, h: number, depth: number) {
  const index = Math.abs(seed) % facades.length;
  const image = lavaPhoto(facades[index]);
  if (!image) return false;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha *= 0.54 + depth * 0.15;
  if (index === 1) {
    ctx.drawImage(image, x, y, w, h);
  } else {
    const section = w * image.height / image.width;
    for (let top = y; top < y + h; top += section) ctx.drawImage(image, x, top, w, section);
    const curtains = lavaPhoto('edificios_ventanas');
    if (curtains && index === 0) ctx.drawImage(curtains, x + w * 0.31, y + section * 0.22, w * 0.09, section * 0.15);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = depth ? '#32181c62' : '#371e2e73';
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  return true;
}
