const urls = import.meta.glob<string>(['./assets/trepaluna/*.webp', './assets/trepaluna/*.png', './assets/trepaluna/facade.jpg'], { eager: true, query: '?url', import: 'default' });

type Photo = 'gear' | 'zapMachine' | 'flameMachine' | 'plane' | 'chain' | 'construction' | 'city' | 'balloon' | 'stone' | 'moon' | 'wood'
  | 'truss' | 'planks' | 'perforated' | 'cars' | 'tower' | 'ornament' | 'skyline'
  | 'flowers' | 'trampoline' | 'ladder' | 'wreckingBall'
  | 'shutters' | 'glazing' | 'moreWindows' | 'tree'
  | 'facade' | 'steel' | 'sky' | 'highSky' | 'cloud' | 'storm' | 'pigeon' | 'zeppelin';

const photos = new Map<Photo, HTMLImageElement>();

export function sceneryPhoto(name: Photo) {
  let image = photos.get(name);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    const path = `./assets/trepaluna/${name}`;
    image.src = urls[`${path}.webp`] ?? urls[`${path}.png`] ?? urls[`${path}.jpg`];
    photos.set(name, image);
  }
  return image.complete && image.naturalWidth > 0 ? image : null;
}

export function drawSkyPhoto(ctx: CanvasRenderingContext2D, name: 'sky' | 'highSky' | 'storm', w: number, h: number, shift: number, opacity: number) {
  const image = opacity > 0 && sceneryPhoto(name);
  if (!image) return;
  ctx.save();
  ctx.globalAlpha *= opacity;
  if (name === 'storm') {
    ctx.drawImage(image, 34, 165, 589, 260, 0, h * -0.15, w, h * 0.95);
  } else {
    const scale = Math.max(w / image.width, h / image.height) * 1.18;
    const dw = image.width * scale, dh = image.height * scale;
    ctx.drawImage(image, (w - dw) / 2, (h - dh) / 2 + (dh - h) * shift, dw, dh);
  }
  ctx.restore();
}

export function drawSkylinePhoto(ctx: CanvasRenderingContext2D, w: number, base: number, scale: number, near: boolean) {
  const image = sceneryPhoto(near ? 'construction' : 'city');
  if (!image) return false;
  ctx.save();
  if (near) {
    const height = scale * 12, width = height * 514 / 600;
    ctx.globalAlpha *= 0.68;
    ctx.drawImage(image, w * 0.67 - width * 0.5, base - height, width, height);
  } else {
    const height = Math.max(scale * 9.5, w * 0.22), width = height * 1250 / 384;
    ctx.globalAlpha *= 0.72;
    const left = (w - width) / 2;
    ctx.drawImage(image, 0, 228, 1250, 384, left, base - height, width, height);
    const skyline = sceneryPhoto('skyline');
    if (skyline) {
      const skylineHeight = Math.max(scale * 13, w * 0.4);
      const skylineWidth = skylineHeight * 4 / 3;
      ctx.globalAlpha *= 0.8;
      ctx.drawImage(skyline, w * 0.47 - skylineWidth / 2, base - skylineHeight, skylineWidth, skylineHeight);
    }
  }
  ctx.restore();
  return true;
}

export function drawAircraftPhoto(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, time: number) {
  const image = sceneryPhoto('plane');
  if (!image) return false;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(-dir, 1);
  const wake = ctx.createLinearGradient(s * 1.35, 0, s * 7, 0);
  wake.addColorStop(0, '#edf7f79c');
  wake.addColorStop(1, '#edf7f700');
  ctx.fillStyle = wake;
  ctx.fillRect(s * 1.35, s * 0.28, s * 5.65, s * 0.06);
  ctx.rotate(-0.36);
  ctx.drawImage(image, 149, 26, 801, 349, -s * 2.25, -s * 0.98, s * 4.5, s * 1.96);
  if (time % 1.15 < 0.13) {
    ctx.fillStyle = '#ffdbb5';
    ctx.beginPath();
    ctx.arc(s * 0.93, -s * 0.22, s * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return true;
}

const pigeonFrames = [[31, 312, 208, 195, 161, 132], [312, 129, 171, 197, 126, 145], [506, 357, 163, 174, 121, 131]] as const;

export function drawPigeonPhoto(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, time: number) {
  const image = sceneryPhoto('pigeon');
  if (!image) return false;
  const phase = Math.floor(time * 15) % 4;
  const [sx, sy, w, h, pivotX, pivotY] = pigeonFrames[phase === 3 ? 1 : phase];
  const scale = s / 103;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.drawImage(image, sx, sy, w, h, -pivotX * scale, -pivotY * scale, w * scale, h * scale);
  ctx.restore();
  return true;
}

const buildings = [
  ['tower', 0, 0, 361, 640, 16],
  ['ornament', 0, 0, 443, 820, 5],
  ['facade', 38, 143, 472, 435, 4],
  ['glazing', 0, 0, 800, 628, 5],
  ['moreWindows', 143, 8, 420, 327, 4],
] as const;

export function drawBuildingPhoto(ctx: CanvasRenderingContext2D, variant: number, x: number, y: number, w: number, h: number, scale: number, screenHeight: number) {
  const [name, sx, sy, sw, sh, floors] = buildings[variant % buildings.length];
  const image = sceneryPhoto(name);
  if (!image) return false;
  const section = floors * scale * (name === 'tower' ? 1.12 : 1.65);
  const first = Math.max(0, Math.floor(-y / section));
  const bottom = Math.min(screenHeight, y + h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let offset = first; y + offset * section < bottom; offset++) {
    const top = y + offset * section;
    ctx.drawImage(image, sx, sy, sw, sh, x, top, w, section);
    if (name === 'ornament' || name === 'facade') {
      const glazing = sceneryPhoto('glazing');
      const shutters = sceneryPhoto('shutters');
      const columns = name === 'ornament' ? [0.075, 0.38, 0.69] : [0.048, 0.21, 0.38, 0.51, 0.675, 0.84];
      const rows = name === 'ornament' ? [0.108, 0.257, 0.44, 0.60, 0.76] : [0.027, 0.276, 0.525, 0.763];
      const ww = w * (name === 'ornament' ? 0.23 : 0.10), wh = section * (name === 'ornament' ? 0.087 : 0.135);
      for (const [row, insetY] of rows.entries()) {
        for (const [col, insetX] of columns.entries()) {
          const wx = x + insetX * w, wy = top + insetY * section;
          if (wy + wh < 0 || wy > bottom) continue;
          if (glazing) ctx.drawImage(glazing, col % 2 ? 105 : 22, row % 2 ? 398 : 26, 70, 72, wx, wy, ww, wh);
          if (shutters && (row + col + offset) % 5 === 0) {
            // El recorte lateral contiene la cortina y el marco, fuera de los paneles cuadriculados.
            ctx.drawImage(shutters, 11, 62, 41, 333, wx, wy, ww * 0.34, wh);
            ctx.drawImage(shutters, 370, 64, 38, 330, wx + ww * 0.68, wy, ww * 0.32, wh);
          }
        }
      }
    }
  }
  const shade = ctx.createLinearGradient(x, 0, x + w, 0);
  shade.addColorStop(0, '#19233255');
  shade.addColorStop(0.54, '#26344304');
  shade.addColorStop(1, '#19233244');
  ctx.fillStyle = shade;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  return true;
}

export function drawPlatformChains(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, s: number, id: number) {
  const chain = sceneryPhoto('chain');
  if (!chain) return;
  const width = Math.min(w * 0.19, s * 0.2);
  for (const [index, position] of [0.21, 0.79].entries()) {
    const cropHeight = 124 + ((id + index) % 3) * 16;
    const height = width * cropHeight / 31;
    ctx.drawImage(chain, 0, 0, 34, cropHeight, x + w * position - width / 2, y, width, height);
  }
}

export function drawPlankPhoto(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, id: number) {
  const image = sceneryPhoto('planks');
  if (!image) return false;
  const plankY = [54, 237, 417, 606][id % 4];
  ctx.drawImage(image, 55, plankY + 4, 630, 100, x, y, w, h);
  return true;
}

export function drawMovingDeck(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#282f36';
  ctx.fillRect(x, y, w, h);
  const image = sceneryPhoto('perforated');
  if (image) ctx.drawImage(image, 0, 0, image.width, Math.round(image.width * h / w), x, y, w, h);
  ctx.fillStyle = '#a3aab0';
  ctx.fillRect(x, y, w, Math.max(1, h * 0.11));
}

export function drawTrepaChain(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, width: number) {
  const image = sceneryPhoto('chain');
  if (!image) return false;
  const length = Math.hypot(x2 - x1, y2 - y1), segment = width * 10;
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(Math.atan2(x1 - x2, y2 - y1));
  for (let y = 0; y < length; y += segment) {
    const height = Math.min(segment, length - y);
    ctx.drawImage(image, 3, 47, 27, 270 * height / segment, -width / 2, y, width, height);
  }
  ctx.restore();
  return true;
}
