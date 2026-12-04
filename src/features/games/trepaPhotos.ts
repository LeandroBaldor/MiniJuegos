const urls = import.meta.glob<string>(['./assets/trepaluna/*.webp', './assets/trepaluna/facade.jpg'], { eager: true, query: '?url', import: 'default' });

type Photo = 'plane' | 'chain' | 'construction' | 'city' | 'balloon' | 'stone' | 'moon' | 'wood'
  | 'facade' | 'steel' | 'sky' | 'highSky' | 'cloud' | 'storm' | 'pigeon' | 'zeppelin';

const photos = new Map<Photo, HTMLImageElement>();

export function sceneryPhoto(name: Photo) {
  let image = photos.get(name);
  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.src = urls[`./assets/trepaluna/${name}.${name === 'facade' ? 'jpg' : 'webp'}`];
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
