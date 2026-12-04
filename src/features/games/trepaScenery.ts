import { sceneryPhoto } from './trepaPhotos';

const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => value * value * (3 - 2 * value);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function sample(x: number, y: number) {
  const bits = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  return ((Math.imul(bits ^ (bits >>> 13), 1274126177) >>> 0) / 4294967295) * 2 - 1;
}

function noise(x: number, y: number, period = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const nx = period ? (ix + 1) % period : ix + 1;
  const ny = period ? (iy + 1) % period : iy + 1;
  return mix(mix(sample(ix, iy), sample(nx, iy), fx), mix(sample(ix, ny), sample(nx, ny), fx), fy);
}

export function addMaterialDetail(ctx: CanvasRenderingContext2D, size: number, relief: number, streak: number) {
  const image = ctx.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const broad = noise(u * 8, v * 8, 8);
      const fine = noise(u * 64, v * 64, 64);
      const mineral = noise(u * 24, v * 24, 24);
      const patina = noise(u * 20, v * 3);
      const shade = relief * (broad * 0.42 + fine * 0.3 + mineral * 0.28) + streak * patina;
      const i = (y * size + x) * 4;
      image.data[i] += shade + patina * 2;
      image.data[i + 1] += shade;
      image.data[i + 2] += shade - patina * 3;
    }
  }
  ctx.putImageData(image, 0, 0);
}

const cloudCache = new Map<string, HTMLCanvasElement>();
const lobes = [
  [-0.57, 0.05, 0.34, 0.24], [-0.3, -0.11, 0.38, 0.38],
  [0.03, -0.2, 0.38, 0.51], [0.33, -0.08, 0.32, 0.37],
  [0.58, 0.06, 0.27, 0.25], [0.01, 0.19, 0.72, 0.26],
];

function cloudSprite(storm: boolean, variant: number) {
  const key = `${storm}:${variant}`;
  const cached = cloudCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  const width = canvas.width = 384, height = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const seed = 11 + variant * 13 + (storm ? 43 : 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width * 2 - 1, v = (y + 0.5) / height * 2 - 1;
      const billows = noise(u * 5 + seed, v * 5) * 0.22;
      const detail = noise(u * 13 + seed, v * 13) * 0.11 + noise(u * 30, v * 30 + seed) * 0.05;
      let density = 0;
      for (const [cx, cy, rx, ry] of lobes) {
        const dx = (u - cx) / rx, dy = (v - cy) / ry;
        density = Math.max(density, 1 - Math.sqrt(dx * dx + dy * dy));
      }
      const edge = clamp((1 - Math.abs(u)) * 14) * clamp((1 - Math.abs(v)) * 14);
      const alpha = smooth(clamp((density + billows + detail + 0.04) * 3.2)) * edge;
      const light = clamp(0.56 - v * 0.75 - u * 0.13 + billows * 0.9 + detail * 0.6);
      const i = (y * width + x) * 4;
      image.data[i] = storm ? mix(16, 104, light) : mix(120, 255, light);
      image.data[i + 1] = storm ? mix(22, 120, light) : mix(147, 253, light);
      image.data[i + 2] = storm ? mix(34, 145, light) : mix(177, 245, light);
      image.data[i + 3] = alpha * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  cloudCache.set(key, canvas);
  return canvas;
}

export function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, storm = false, variant = 0) {
  const height = width * (storm ? 0.82 : 0.72);
  const photo = !storm && sceneryPhoto('cloud');
  if (photo) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(variant % 2 ? -1 : 1, 1);
    ctx.drawImage(photo, 63, 81, 550, 262, -width * 0.6, -height * 0.48, width * 1.2, height);
    ctx.restore();
    return;
  }
  ctx.drawImage(cloudSprite(storm, variant), x - width * 0.6, y - height * 0.48, width * 1.2, height);
}
